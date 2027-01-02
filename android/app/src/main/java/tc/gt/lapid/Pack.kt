package tc.gt.lapid

import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.security.SecureRandom
import java.time.Duration
import java.time.Instant

/** Une partie de morpion (ttt) ou de Puissance 4 (c4). Les coups sont vérifiés par la base. */
data class Game(val id: String, val kind: String, val a: String, val b: String?, val board: String, val turn: Int, val winner: Int, val last: Int, val at: String)

data class Event(val id: String, val server: String, val title: String, val info: String?, val place: String?, val at: Instant, val going: List<String>)

/** Durées proposées pour les messages éphémères, en secondes. */
val DURATIONS: List<Pair<Int, Pair<String, String>>> = listOf(
    0 to ("Désactivé" to "Off"), 300 to ("5 minutes" to "5 minutes"), 3600 to ("1 heure" to "1 hour"), 28800 to ("8 heures" to "8 hours"),
    86400 to ("24 heures" to "24 hours"), 604800 to ("7 jours" to "7 days"), 2592000 to ("30 jours" to "30 days"),
)

fun duration(n: Int): String = DURATIONS.firstOrNull { it.first == n }?.second?.let { two(it.first, it.second) } ?: "${n / 60} min"

/** Jeux, événements, messages éphémères et programmés : les mêmes données que sur le site. */
object Pack {
    const val GAME = "🎮"

    val games = mutableStateMapOf<String, Game>()
    val eph = mutableStateMapOf<String, Int>()
    val events = mutableStateListOf<Event>()
    val walls = mutableStateMapOf<String, String>()

    /** Feuille ouverte au-dessus de la conversation. */
    var open by mutableStateOf<String?>(null)
    var draft = ""
    var after: () -> Unit = {}

    private var playing = false
    private var bell: Job? = null
    private val rnd = SecureRandom()

    fun start() {
        bell?.cancel()
        bell = appScope.launch {
            refresh()
            while (true) {
                remind()
                delay(30_000)
            }
        }
    }

    fun reset() {
        bell?.cancel()
        bell = null
        games.clear()
        eph.clear()
        events.clear()
        open = null
    }

    suspend fun refresh() {
        try {
            loadEph()
            loadEvents()
            val ids = Lapid.chat?.msgs?.map { it.id }?.filter { it in games } ?: emptyList()
            if (ids.isNotEmpty()) Api.select("lapid_games", "select=*&message_id=in.(${ids.takeLast(50).joinToString(",")})").forEach { put(it) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "nouveautés", e)
        }
    }

    suspend fun change(table: String, n: JSONObject) {
        when (table) {
            "lapid_games" -> {
                val id = n.str("message_id") ?: return
                if (id in games || Lapid.chat?.msgs?.any { it.id == id } == true) put(n)
            }
            "lapid_ephemeral" -> loadEph()
            else -> loadEvents()
        }
    }

    // ---------- jeux ----------

    private suspend fun put(o: JSONObject) {
        val g = Game(
            o.getString("message_id"), o.getString("kind"), o.getString("a"), o.str("b"), o.getString("board"),
            o.optInt("turn", 1), o.optInt("winner"), o.optInt("last", -1), o.optString("updated_at"),
        )
        val old = games[g.id]
        if (old != null && parseTime(old.at) > parseTime(g.at)) return
        games[g.id] = g
        Lapid.loadProfiles(listOfNotNull(g.a, g.b))
    }

    suspend fun need(id: String) {
        if (id in games) return
        try {
            Api.select("lapid_games", "select=*&message_id=eq.$id").firstOrNull()?.let { put(it) }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "partie", e)
        }
    }

    fun name(kind: String) = if (kind == "ttt") two("Morpion", "Tic-tac-toe") else two("Puissance 4", "Connect Four")

    fun newGame(kind: String) {
        val t = Lapid.chat?.t ?: return
        Lapid.act {
            val row = Lapid.post(t, "$GAME **${name(kind)}** : " + two("qui relève le défi ? Le premier qui joue accepte.", "who is up for it? The first to play accepts."), null)
            val id = row?.str("id") ?: return@act
            (Api.rpc("lapid_game_new", "p_message" to id, "p_kind" to kind) as? JSONObject)?.let { put(it) }
        }
    }

    fun play(id: String, cell: Int) {
        if (playing) return
        playing = true
        Lapid.act {
            try {
                (Api.rpc("lapid_game_play", "p_message" to id, "p_cell" to cell) as? JSONObject)?.let { put(it) }
            } finally {
                playing = false
            }
        }
    }

    // ---------- messages éphémères ----------

    private suspend fun loadEph() {
        val l = Api.select("lapid_ephemeral", "select=scope,seconds")
        eph.clear()
        l.forEach { eph[it.getString("scope")] = it.optInt("seconds") }
    }

    fun chooseEph(t: Target, seconds: Int) = Lapid.act {
        if (seconds == (eph[t.id] ?: 0)) return@act
        Api.rpc("lapid_ephemeral_set", "p_channel" to (if (t.server != null) t.id else null), "p_conv" to (if (t.server == null) t.id else null), "p_seconds" to seconds)
        if (seconds > 0) eph[t.id] = seconds else eph.remove(t.id)
        Lapid.post(t, if (seconds > 0) two("⏱️ Messages éphémères activés : ", "⏱️ Disappearing messages on: ") + duration(seconds) else two("⏱️ Messages éphémères désactivés", "⏱️ Disappearing messages off"), null)
    }

    // ---------- messages programmés ----------

    suspend fun schedule(t: Target, text: String, at: Instant) {
        if (text.length > 4000) throw ApiError(two("Message trop long (4000 caractères maximum)", "Message too long (4000 characters maximum)"))
        val sealed = E2E.seal(t.id, t.server, t.other, text, null)
        Api.rpc(
            "lapid_schedule", "p_channel" to (if (t.server != null) t.id else null), "p_conv" to (if (t.server == null) t.id else null),
            "p_content" to sealed, "p_at" to at.toString(),
        )
    }

    // ---------- événements ----------

    suspend fun loadEvents() {
        val since = Instant.now().minusSeconds(10800).toString()
        val l = Api.select("lapid_events", "select=*,lapid_event_going(user_id)&starts_at=gt.${enc(since)}&order=starts_at&limit=300").map { o ->
            Event(
                o.getString("id"), o.getString("server_id"), o.optString("title"), o.str("info"), o.str("place"), parseTime(o.optString("starts_at")),
                o.optJSONArray("lapid_event_going")?.objs()?.map { it.optString("user_id") } ?: emptyList(),
            )
        }
        events.clear()
        events.addAll(l)
    }

    fun eventsOf(server: String): List<Event> = events.filter { it.server == server }

    fun toggle(e: Event) = Lapid.act {
        if (Api.uid in e.going) Api.delete("lapid_event_going", "event_id=eq.${e.id}&user_id=eq.${Api.uid}")
        else Api.add("lapid_event_going", obj("event_id" to e.id))
        loadEvents()
    }

    private fun remind() {
        if (!LapidApp.foreground) return
        for (e in events.toList()) {
            val s = Duration.between(Instant.now(), e.at).seconds
            if (s > 600 || s < -60 || Api.uid !in e.going) continue
            val k = e.id + e.at
            val done = (Vault.prefs.getString("events", "") ?: "").split("|")
            if (k in done) continue
            Vault.prefs.edit().putString("events", (done + k).takeLast(40).joinToString("|")).apply()
            Lapid.say(e.title + if (s > 60) two(" commence dans ", " starts in ") + "${s / 60} min" else two(" commence", " is starting"))
            return
        }
    }

    // ---------- fonds de conversation ----------

    fun wall(id: String): String = walls[id] ?: Vault.prefs.getString("wall:$id", "") ?: ""

    fun chooseWall(id: String, w: String) {
        walls[id] = w
        Vault.prefs.edit().putString("wall:$id", w).apply()
    }

    // ---------- commandes ----------

    private val BALL = listOf(
        "Oui, sans hésiter" to "Yes, definitely", "C’est bien parti" to "Looking good", "Plutôt oui" to "Probably yes", "Redemande plus tard" to "Ask again later",
        "Je préfère ne rien dire" to "Better not say", "Plutôt non" to "Probably not", "Non" to "No", "N’y compte pas" to "Don’t count on it",
    )

    /** Exécute une commande. Renvoie le texte à envoyer, ou null s'il n'y a rien à envoyer. */
    fun run(raw: String): String? {
        val v = raw.trim()
        val a = v.substringAfter(' ', "").trim()
        when (v.substringBefore(' ').lowercase()) {
            "/morpion", "/tictactoe" -> newGame("ttt")
            "/puissance4", "/connect4" -> newGame("c4")
            "/dessin", "/draw" -> open = "draw"
            "/ephemere", "/disappear" -> open = "eph"
            "/programmer", "/schedule" -> {
                draft = a
                after = {}
                open = "later"
            }
            "/choisir", "/pick" -> {
                val o = a.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                if (o.size > 1) return "🎯 **${o[rnd.nextInt(o.size)]}** (${o.joinToString(", ")})"
                Lapid.say(two("Exemple : /choisir pizza, sushi, tacos", "Example: /pick pizza, sushi, tacos"))
            }
            "/8ball" -> {
                if (a.isNotEmpty()) return "🎱 $a → **${BALL[rnd.nextInt(BALL.size)].let { two(it.first, it.second) }}**"
                Lapid.say(two("Pose une question : /8ball Je vais réussir ?", "Ask a question: /8ball Will I make it?"))
            }
            else -> return raw
        }
        return null
    }
}

/** Plateau affiché sous le message qui lance la partie. */
@Composable
fun GameCard(id: String) {
    LaunchedEffect(id) { Pack.need(id) }
    val g = Pack.games[id] ?: return
    val me = Api.uid
    val next = if (g.turn == 1) g.a else g.b
    val can = g.winner == 0 && (if (g.turn == 1) g.a == me else if (g.b != null) g.b == me else g.a != me)
    val status = when {
        g.winner == 3 -> two("Match nul", "Draw")
        g.winner != 0 -> (if (g.winner == 1) g.a else g.b ?: "").let { if (it == me) two("Gagné !", "You won!") else Lapid.prof(it).shown + two(" gagne", " wins") }
        next == null -> if (can) two("Joue pour accepter", "Play to accept") else two("En attente d’un adversaire", "Waiting for an opponent")
        next == me -> two("À toi de jouer", "Your turn")
        else -> two("Au tour de ", "Turn: ") + Lapid.prof(next).shown
    }
    val ttt = g.kind == "ttt"
    val cols = if (ttt) 3 else 7
    val gap = if (ttt) 6.dp else 4.dp
    Column(
        Modifier.widthIn(max = 320.dp).fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.raised).border(1.dp, C.line, RoundedCornerShape(20.dp)).padding(14.dp),
        Arrangement.spacedBy(10.dp),
    ) {
        Text(AnnotatedString(status), fontWeight = FontWeight.Bold)
        Text(AnnotatedString(Lapid.prof(g.a).shown + " vs " + (g.b?.let { Lapid.prof(it).shown } ?: "?")), color = C.mut, fontSize = 13.sp)
        Column(Modifier.widthIn(max = if (ttt) 220.dp else 320.dp), Arrangement.spacedBy(gap)) {
            g.board.indices.chunked(cols).forEach { row ->
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(gap)) {
                    row.forEach { i ->
                        val v = g.board[i]
                        val free = can && (if (ttt) v == '0' else g.board[i % 7] == '0')
                        val who = when (v) { '1' -> Lapid.prof(g.a).shown; '2' -> Lapid.prof(g.b ?: "").shown; else -> two("libre", "free") }
                        val place = if (ttt) two("Case ", "Cell ") + (i + 1) else two("Colonne ", "Column ") + (i % 7 + 1) + two(", ligne ", ", row ") + (i / 7 + 1)
                        val shape = if (ttt) RoundedCornerShape(14.dp) else CircleShape
                        val fill = if (ttt || v == '0') C.panel else if (v == '1') C.flame else C.text
                        Box(
                            Modifier.weight(1f).aspectRatio(1f).clip(shape).background(fill).border(if (g.last == i) 3.dp else 1.dp, if (g.last == i) C.mut else C.edge, shape)
                                .semantics { contentDescription = "$place : $who" }.clickable(free) { Pack.play(g.id, i) },
                            Alignment.Center,
                        ) {
                            if (ttt && v != '0') Text(if (v == '1') "✕" else "◯", color = if (v == '1') C.flame else C.text, fontSize = 30.sp, lineHeight = 34.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
        if (g.winner != 0) Btn(two("Nouvelle partie", "New game"), kind = "soft") { Pack.newGame(g.kind) }
    }
}
