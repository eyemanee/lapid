package tc.gt.lapid

import android.net.Uri
import android.provider.OpenableColumns
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID

data class Profile(
    val id: String, val name: String, val display: String?, val avatar: String?, val status: String?, val bio: String?,
    val pronouns: String?, val banner: String?, val accent: String?, val tag: String,
) {
    val shown: String get() = display?.takeIf { it.isNotBlank() } ?: name
}

data class Server(val id: String, val name: String, val icon: String?, val owner: String, val invite: String)
data class Channel(val id: String, val server: String, val name: String, val type: String, val pos: Int, val category: String?, val topic: String?)
data class Dm(val id: String, val other: String, val updated: String, val pendingFor: String?)
data class Friend(val id: String, val requester: String, val addressee: String, val status: String) {
    val other: String get() = if (requester == Api.uid) addressee else requester
}

data class Poll(val q: String, val options: List<String>)
data class FileRef(val path: String, val key: String, val name: String, val mime: String, val size: Long, val voice: Boolean, val dur: Int)
data class Embed(val color: String?, val author: String?, val title: String?, val desc: String?, val image: String?, val thumb: String?, val footer: String?, val bot: String?)

data class Msg(
    val id: String, val user: String, val at: String, val edited: Boolean, val text: String?, val image: String?,
    val reply: String? = null, val forwarded: Boolean = false, val poll: Poll? = null, val file: FileRef? = null, val embed: Embed? = null,
    val locked: Boolean = false, val pending: Boolean = false, val failed: Boolean = false, val raw: String? = null,
) {
    val time: Instant get() = parseTime(at)
}

data class Reaction(val msg: String, val user: String, val emoji: String)
data class Target(val id: String, val server: String?, val other: String?)

fun parseTime(s: String): Instant = try { OffsetDateTime.parse(s.replace(' ', 'T')).toInstant() } catch (e: Exception) { Instant.now() }

class Chat(val t: Target) {
    val msgs = mutableStateListOf<Msg>()
    val reactions = mutableStateListOf<Reaction>()
    val votes = mutableStateMapOf<String, Map<String, Int>>()
    val refs = mutableStateMapOf<String, Msg?>()
    val typing = mutableStateMapOf<String, Long>()
    var loading by mutableStateOf(true)
    var more by mutableStateOf(false)
    var reply by mutableStateOf<Msg?>(null)
    var editing by mutableStateOf<Msg?>(null)
}

object Lapid {
    private const val POLL = "::poll::"
    private const val FILE = "::file::"
    private const val FWD = "::fw::"
    private const val EMBED = "::embed::"
    const val MAX_FILE = 10 * 1024 * 1024

    var started by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
    var toast by mutableStateOf<String?>(null)
    var me by mutableStateOf<Profile?>(null)
    val profiles = mutableStateMapOf<String, Profile>()
    val servers = mutableStateListOf<Server>()
    val channels = mutableStateMapOf<String, List<Channel>>()
    val dms = mutableStateListOf<Dm>()
    val friends = mutableStateListOf<Friend>()
    val blocks = mutableStateListOf<String>()
    val online = mutableStateMapOf<String, String>()
    val unread = mutableStateMapOf<String, Int>()
    var wallet by mutableStateOf<JSONObject?>(null)
    var daily by mutableStateOf<JSONObject?>(null)
    var shop by mutableStateOf<List<JSONObject>>(emptyList())
    var chat by mutableStateOf<Chat?>(null)
        private set
    var presence by mutableStateOf("online")
        private set

    private var onlineChan: Chan? = null
    private var typingChan: Chan? = null
    private var lastTyping = 0L
    private var starting: Job? = null
    private val typingDm = mutableStateMapOf<String, Long>()

    fun say(s: String?) { if (s == null || !(Status.handle(s) || Limits.handle(s))) toast = s }

    /** Exécute une action et affiche l'erreur s'il y en a une. */
    fun act(done: (() -> Unit)? = null, f: suspend () -> Unit): Job = appScope.launch {
        try {
            f()
            done?.invoke()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "action", e)
            say(if (e is ApiError) e.message else "Connexion impossible, vérifie ton réseau")
        }
    }

    // ---------- démarrage ----------

    fun start(pass: String? = null) {
        if (started || starting?.isActive == true || Api.session == null) return
        error = null
        starting = appScope.launch {
            try {
                val uid = Api.uid
                presence = Vault.prefs.getString("presence", "online") ?: "online"
                loadProfiles(listOf(uid), true)
                if (profiles[uid] == null) {
                    val name = Api.session!!.email.substringBefore("@").replace(Regex("[^A-Za-z0-9._-]"), "").take(24).ifEmpty { "membre" }
                    Api.add("profiles", obj("id" to uid, "username" to name))
                    loadProfiles(listOf(uid), true)
                }
                me = profiles[uid]
                E2E.init(pass)
                loadBlocks()
                loadServers()
                loadDms()
                loadFriends()
                started = true
                realtime()
                registerPush()
                act { Extra.start() }
                Pack.start()
                act { loadWallet() }
                shareKeys()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "démarrage", e)
                error = if (e is ApiError) e.message else "Connexion impossible, vérifie ton réseau"
            }
        }
    }

    private fun shareKeys() {
        if (E2E.ready) appScope.launch { servers.toList().forEach { E2E.share(it.id) } }
    }

    /** Ancien mot de passe perdu : nouvelles clés, après vérification du mot de passe actuel. */
    suspend fun renewKeys(pass: String): Boolean {
        if (!Api.checkPassword(pass)) return false
        E2E.create(pass)
        E2E.newPass = null
        chat?.let { openChat(it.t) }
        shareKeys()
        return true
    }

    suspend fun unlock(pass: String): Boolean {
        if (!E2E.hasBackup && !Api.checkPassword(pass)) return false
        if (!E2E.init(pass)) return false
        chat?.let { openChat(it.t) }
        shareKeys()
        return true
    }

    fun registerPush() {
        if (Api.session == null || FirebaseApp.getApps(Vault.app).isEmpty()) return
        FirebaseMessaging.getInstance().token.addOnSuccessListener { t ->
            appScope.launch { Api.rpc("lapid_register_push", "p_token" to t, "p_platform" to "android") }
            Vault.prefs.edit().putString("fcm", t).apply()
        }
    }

    fun logout() = appScope.launch {
        try {
            Vault.prefs.getString("fcm", null)?.let { Api.rpc("lapid_unregister_push", "p_token" to it) }
        } catch (e: Exception) {
            Log.w(TAG, "push", e)
        }
        Rtc.hang()
        RT.clear()
        closeChat()
        Vault.put("jwk:" + Api.uid, null)
        E2E.reset()
        Api.clear()
        started = false
        me = null
        servers.clear(); channels.clear(); dms.clear(); friends.clear(); blocks.clear(); online.clear(); unread.clear(); profiles.clear()
        wallet = null
        Extra.reset()
        Pack.reset()
        Notifs.clearAll()
    }

    // ---------- chargements ----------

    private fun profile(o: JSONObject) = Profile(
        o.getString("id"), o.optString("username", "?"), o.str("display_name"), o.str("avatar_url"), o.str("status"), o.str("bio"),
        o.str("pronouns"), o.str("banner_url"), o.str("accent"), o.optString("discriminator", "0000"),
    )

    fun prof(id: String): Profile = profiles[id] ?: Profile(id, "…", null, null, null, null, null, null, null, "0000")

    suspend fun loadProfiles(ids: Collection<String>, force: Boolean = false) {
        val want = ids.toSet().filter { it.isNotEmpty() && (force || !profiles.containsKey(it)) }
        want.chunked(80).forEach { part ->
            Api.select("profiles", "select=*&id=in.(${part.joinToString(",")})").forEach { profiles[it.getString("id")] = profile(it) }
        }
        profiles[Api.uid]?.let { me = it }
    }

    private suspend fun loadBlocks() {
        val l = Api.select("lapid_blocks", "select=blocked").map { it.getString("blocked") }
        blocks.clear(); blocks.addAll(l)
    }

    suspend fun loadServers() {
        val ids = Api.select("server_members", "select=server_id&user_id=eq.${Api.uid}").map { it.getString("server_id") }
        val f = if (ids.isEmpty()) "owner_id=eq.${Api.uid}" else "or=(owner_id.eq.${Api.uid},id.in.(${ids.joinToString(",")}))"
        val l = Api.select("servers", "select=*&$f&order=created_at").map {
            Server(it.getString("id"), it.optString("name"), it.str("icon_url") ?: it.str("icon"), it.optString("owner_id"), it.optString("invite_code"))
        }
        val ch = if (l.isEmpty()) emptyList() else Api.select("server_channels", "select=*&server_id=in.(${l.joinToString(",") { it.id }})&order=position,created_at").map {
            Channel(it.getString("id"), it.getString("server_id"), it.optString("name"), it.optString("type", "text"), it.optInt("position"), it.str("category"), it.str("topic"))
        }
        servers.clear(); servers.addAll(l)
        channels.clear()
        ch.groupBy { it.server }.forEach { (k, v) -> channels[k] = v }
    }

    suspend fun loadDms() {
        val uid = Api.uid
        val l = Api.select("dm_conversations", "select=*&order=updated_at.desc.nullslast").map {
            val a = it.getString("user_a")
            Dm(it.getString("id"), if (a == uid) it.getString("user_b") else a, it.optString("updated_at"), it.str("pending_for"))
        }
        loadProfiles(l.map { it.other })
        dms.clear(); dms.addAll(l)
    }

    suspend fun loadFriends() {
        val l = Api.select("lapid_friendships", "select=*").map { Friend(it.getString("id"), it.getString("requester"), it.getString("addressee"), it.getString("status")) }
        loadProfiles(l.map { it.other })
        friends.clear(); friends.addAll(l)
    }

    suspend fun loadWallet() {
        wallet = Api.rpc("lapid_quests") as? JSONObject
        daily = Api.rpc("lapid_daily_status") as? JSONObject
    }

    suspend fun loadShop() {
        shop = Api.select("lapid_shop_items", "select=*&active=eq.true&order=kind,sort")
    }

    suspend fun members(server: String): List<String> {
        val l = Api.select("server_members", "select=user_id&server_id=eq.$server").map { it.getString("user_id") }
        loadProfiles(l)
        return l
    }

    val incoming: List<Friend> get() = friends.filter { it.status == "pending" && it.addressee == Api.uid }
    fun channel(id: String): Channel? = channels.values.firstNotNullOfOrNull { l -> l.firstOrNull { it.id == id } }
    fun isRequest(d: Dm) = d.pendingFor == Api.uid
    fun isTyping(uid: String) = (typingDm[uid] ?: 0) > System.currentTimeMillis()

    // ---------- temps réel ----------

    private fun realtime() {
        val uid = Api.uid
        RT.onReconnect = { act { resync() } }
        RT.add(
            Chan(
                "native-$uid",
                tables = listOf(
                    "messages", "lapid_friendships", "dm_conversations", "servers", "server_members", "server_channels",
                    "lapid_reactions", "lapid_poll_votes", "lapid_key_shares", "lapid_pins",
                    "lapid_games", "lapid_events", "lapid_event_going", "lapid_ephemeral",
                ),
                onChange = { t, ty, n, o -> appScope.launch { change(t, ty, n, o) } },
            ),
        )
        onlineChan = RT.add(
            Chan("lapid-online", presenceKey = uid, onPresence = { st ->
                online.clear()
                st.forEach { (k, v) -> online[k] = v.optString("st", "online") }
            }),
        )
        RT.add(Chan("inbox-$uid", onEvent = { ev, p -> Rtc.inbox(ev, p) }))
        RT.add(Chan("lapid5-$uid", onEvent = { ev, p ->
            val from = p.optString("from")
            if (ev == "vid-off") Rtc.videoOff(from, p.optString("src", "cam"))
        }))
        trackPresence()
        RT.connect()
    }

    fun choosePresence(p: String) {
        presence = p
        Vault.prefs.edit().putString("presence", p).apply()
        trackPresence()
    }

    fun trackPresence() {
        val c = onlineChan ?: return
        val act = when {
            Rtc.voice != null -> obj("k" to "voice", "c" to Rtc.voice!!.name, "s" to (servers.firstOrNull { it.id == Rtc.voice!!.server }?.name ?: ""))
            Rtc.phase == Rtc.Phase.ON -> obj("k" to "call")
            else -> null
        }
        RT.track(c, if (presence == "invisible") null else obj("at" to System.currentTimeMillis(), "st" to presence, "act" to act))
    }

    suspend fun resync() {
        if (!started) return
        Pack.refresh()
        loadServers()
        loadDms()
        loadFriends()
        val c = chat ?: return
        val last = c.msgs.lastOrNull { !it.pending && !it.failed }?.at ?: return
        val rows = Api.select("messages", "select=*&${col(c.t)}=eq.${c.t.id}&created_at=gt.${enc(last)}&order=created_at&limit=100")
        loadProfiles(rows.map { it.optString("user_id") })
        rows.map { read(it, c.t) }.forEach { m -> if (c.msgs.none { it.id == m.id }) c.msgs.add(m) }
    }

    private fun col(t: Target) = if (t.server != null) "channel_id" else "conversation_id"

    private fun targetOf(o: JSONObject): Target? {
        o.str("channel_id")?.let { id -> return channel(id)?.let { Target(id, it.server, null) } }
        return o.str("conversation_id")?.let { id -> dms.firstOrNull { it.id == id }?.let { Target(id, null, it.other) } }
    }

    private suspend fun change(table: String, type: String, n: JSONObject, o: JSONObject) {
        val c = chat
        try {
            when (table) {
                "messages" -> message(type, n, o)
                "lapid_friendships" -> loadFriends()
                "lapid_games", "lapid_events", "lapid_event_going", "lapid_ephemeral" -> Pack.change(table, n)
                "lapid_pins" -> if (c != null) Extra.loadPins(c.t)
                "dm_conversations" -> if (type != "UPDATE" || dms.none { it.id == n.str("id") && it.pendingFor == n.str("pending_for") }) loadDms()
                "servers", "server_channels" -> loadServers()
                "server_members" -> if (n.str("user_id") == Api.uid || o.str("user_id") == Api.uid) loadServers() else n.str("server_id")?.let { if (E2E.ready) E2E.share(it) }
                "lapid_key_shares" -> if (n.str("user_id") == Api.uid) {
                    n.str("scope")?.let { E2E.forget(it) }
                    if (c != null && c.msgs.any { it.locked }) openChat(c.t)
                }
                "lapid_reactions" -> if (c != null) {
                    val r = if (type == "DELETE") o else n
                    val x = Reaction(r.optString("message_id"), r.optString("user_id"), r.optString("emoji"))
                    if (type == "DELETE") c.reactions.remove(x) else if (c.msgs.any { it.id == x.msg } && x !in c.reactions) c.reactions.add(x)
                }
                "lapid_poll_votes" -> if (c != null) {
                    val r = if (type == "DELETE") o else n
                    val id = r.optString("message_id")
                    c.votes[id]?.let { v -> c.votes[id] = if (type == "DELETE") v - r.optString("user_id") else v + (r.optString("user_id") to r.optInt("option")) }
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "temps réel $table", e)
        }
    }

    private suspend fun message(type: String, n: JSONObject, o: JSONObject) {
        if (type == "DELETE") {
            chat?.msgs?.removeAll { it.id == o.str("id") }
            return
        }
        if (n.str("conversation_id") != null && dms.none { it.id == n.str("conversation_id") }) loadDms()
        val t = targetOf(n) ?: return
        val user = n.optString("user_id")
        loadProfiles(listOf(user))
        val c = chat?.takeIf { it.t.id == t.id }
        if (c != null) {
            val m = read(n, t)
            val i = c.msgs.indexOfFirst { it.id == m.id }
            when {
                i >= 0 -> c.msgs[i] = m
                type == "INSERT" -> {
                    c.typing.remove(user)
                    val p = if (user == Api.uid) c.msgs.indexOfFirst { it.pending && it.text == m.text && it.image == m.image } else -1
                    if (p >= 0) c.msgs[p] = m else c.msgs.add(m)
                    if (m.reply != null) loadRefs(c)
                }
            }
        }
        if (type != "INSERT") return
        if (t.server == null) {
            typingDm.remove(user)
            val i = dms.indexOfFirst { it.id == t.id }
            if (i >= 0) dms.add(0, dms.removeAt(i).copy(updated = n.optString("created_at")))
        }
        if (user != Api.uid && user !in blocks && (c == null || !LapidApp.foreground)) unread[t.id] = (unread[t.id] ?: 0) + 1
    }

    // ---------- lecture d'un message ----------

    suspend fun read(o: JSONObject, t: Target): Msg {
        val raw = o.str("content") ?: ""
        val base = Msg(o.getString("id"), o.optString("user_id"), o.optString("created_at"), o.str("edited_at") != null, null, null)
        val text: String?
        val image: String?
        if (raw.startsWith("e2e1:")) {
            val r = E2E.open(raw, t.id, t.server, t.other)
            if (r.locked) return base.copy(locked = true)
            text = r.text
            image = r.image
        } else {
            text = raw
            image = o.str("image_url") ?: o.str("gif_url")
        }
        return decorate(base.copy(image = image?.takeIf { it.startsWith("http") }), text)
    }

    private fun decorate(m: Msg, full: String?): Msg {
        var s = full ?: return m
        var r = m
        if (s.startsWith("::rp::")) {
            val end = s.indexOf("::", 6)
            if (end > 0) {
                r = r.copy(reply = s.substring(6, end))
                s = s.substring(end + 2)
            }
        }
        if (s.startsWith(FWD)) {
            r = r.copy(forwarded = true)
            s = s.removePrefix(FWD)
        }
        try {
            if (s.startsWith(POLL)) {
                val j = JSONObject(s.removePrefix(POLL))
                val a = j.getJSONArray("o")
                return r.copy(poll = Poll(j.getString("q"), (0 until a.length()).map { a.getString(it) }))
            }
            if (s.startsWith(FILE)) {
                val j = JSONObject(s.removePrefix(FILE))
                val v = j.optBoolean("v") || j.optInt("v") == 1
                return r.copy(file = FileRef(j.getString("p"), j.getString("k"), j.str("n") ?: "vocal", j.str("m") ?: "", j.optLong("s"), v, j.optDouble("d", 0.0).toInt()))
            }
            if (s.startsWith(EMBED)) {
                val j = JSONObject(s.removePrefix(EMBED))
                val e = j.optJSONObject("e") ?: JSONObject()
                fun link(k: String) = e.str(k)?.takeIf { it.startsWith("http") }
                return r.copy(
                    text = j.str("t")?.ifEmpty { null },
                    embed = Embed(e.str("color"), e.str("author"), e.str("title"), e.str("desc"), link("image"), link("thumb"), e.str("footer"), e.str("bot")),
                )
            }
        } catch (e: Exception) {
            Log.w(TAG, "message spécial", e)
        }
        return r.copy(text = s.ifEmpty { null })
    }

    fun preview(m: Msg): String = when {
        m.locked -> tr("Message chiffré")
        m.poll != null -> tr("Sondage : ${m.poll.q}")
        m.file != null -> if (m.file.voice) tr("Message vocal") else m.file.name
        !m.text.isNullOrEmpty() -> m.text
        m.image != null -> "Image"
        m.embed != null -> m.embed.title ?: "Embed"
        else -> "Message"
    }

    // ---------- conversation ----------

    fun closeChat() {
        typingChan?.let { RT.remove(it) }
        typingChan = null
        chat = null
    }

    fun openChat(t: Target) {
        closeChat()
        val c = Chat(t)
        chat = c
        unread.remove(t.id)
        Notifs.cancelMessage(t.id)
        typingChan = RT.add(Chan("typing:${t.id}", onEvent = { ev, p ->
            val u = p.optString("uid")
            if (ev == "t" && u != Api.uid && u !in blocks) {
                c.typing[u] = System.currentTimeMillis() + 4500
                if (t.server == null) typingDm[u] = System.currentTimeMillis() + 4500
                appScope.launch {
                    loadProfiles(listOf(u))
                    delay(4600)
                    if ((c.typing[u] ?: 0) <= System.currentTimeMillis()) c.typing.remove(u)
                    if ((typingDm[u] ?: 0) <= System.currentTimeMillis()) typingDm.remove(u)
                }
            }
        }))
        act {
            try {
                val l = page(c, null)
                c.msgs.addAll(0, l.filter { m -> c.msgs.none { it.id == m.id } })
            } finally {
                c.loading = false
            }
            extras(c, c.msgs.toList())
        }
    }

    private suspend fun page(c: Chat, before: String?): List<Msg> {
        val q = "select=*&${col(c.t)}=eq.${c.t.id}&order=created_at.desc&limit=50" + (before?.let { "&created_at=lt." + enc(it) } ?: "")
        val rows = Api.select("messages", q)
        c.more = rows.size == 50
        loadProfiles(rows.map { it.optString("user_id") })
        return rows.reversed().map { read(it, c.t) }
    }

    fun older() {
        val c = chat ?: return
        val first = c.msgs.firstOrNull { !it.pending } ?: return
        if (c.loading || !c.more) return
        c.loading = true
        act {
            try {
                val l = page(c, first.at)
                c.msgs.addAll(0, l)
                extras(c, l)
            } finally {
                c.loading = false
            }
        }
    }

    private suspend fun extras(c: Chat, l: List<Msg>) {
        val ids = l.filter { !it.pending }.map { it.id }
        if (ids.isEmpty()) return
        ids.chunked(50).forEach { part ->
            Api.select("lapid_reactions", "select=message_id,user_id,emoji&message_id=in.(${part.joinToString(",")})").forEach {
                val r = Reaction(it.getString("message_id"), it.getString("user_id"), it.getString("emoji"))
                if (r !in c.reactions) c.reactions.add(r)
            }
        }
        val polls = l.filter { it.poll != null }.map { it.id }
        if (polls.isNotEmpty()) {
            val v = Api.select("lapid_poll_votes", "select=message_id,user_id,option&message_id=in.(${polls.joinToString(",")})")
            polls.forEach { id -> c.votes[id] = v.filter { it.getString("message_id") == id }.associate { it.getString("user_id") to it.getInt("option") } }
        }
        loadRefs(c)
    }

    private suspend fun loadRefs(c: Chat) {
        val want = c.msgs.mapNotNull { it.reply }.distinct().filter { id -> !c.refs.containsKey(id) && Regex("[0-9a-fA-F-]{36}").matches(id) }
        if (want.isEmpty()) return
        val rows = Api.select("messages", "select=*&id=in.(${want.joinToString(",")})")
        loadProfiles(rows.map { it.optString("user_id") })
        want.forEach { id -> c.refs[id] = rows.firstOrNull { it.getString("id") == id }?.let { read(it, c.t) } }
    }

    fun typed() {
        val c = typingChan ?: return
        val now = System.currentTimeMillis()
        if (now - lastTyping < 2500 || presence == "invisible") return
        lastTyping = now
        RT.send(c, "t", obj("uid" to Api.uid))
    }

    suspend fun post(t: Target, text: String?, image: String?): JSONObject? {
        val sealed = E2E.seal(t.id, t.server, t.other, text, image)
        return Api.insert("messages", obj("user_id" to Api.uid, "content" to sealed, col(t) to t.id))
    }

    fun send(raw: String, image: String? = null) {
        val c = chat ?: return
        val body = raw.trim()
        if (body.isEmpty() && image == null) return
        if (body.length > 4000) return say("Message trop long (4000 caractères maximum)")
        val full = (c.reply?.let { "::rp::${it.id}::" } ?: "") + body
        c.reply?.let { c.refs[it.id] = it }
        c.reply = null
        val tmp = decorate(Msg("tmp-" + UUID.randomUUID(), Api.uid, Instant.now().toString(), false, null, image, pending = true, raw = full), full)
        c.msgs.add(tmp)
        appScope.launch {
            try {
                val row = post(c.t, full, image)
                val i = c.msgs.indexOfFirst { it.id == tmp.id }
                if (i >= 0 && row != null) {
                    if (c.msgs.any { it.id == row.getString("id") }) c.msgs.removeAt(i)
                    else c.msgs[i] = tmp.copy(id = row.getString("id"), at = row.optString("created_at"), pending = false)
                    if (tmp.poll != null) c.votes[row.getString("id")] = emptyMap()
                }
            } catch (e: Exception) {
                val i = c.msgs.indexOfFirst { it.id == tmp.id }
                if (i >= 0) c.msgs[i] = tmp.copy(pending = false, failed = true)
                say(if (e is ApiError) e.message else "Message non envoyé, vérifie ton réseau")
            }
        }
    }

    fun retry(m: Msg) {
        val c = chat ?: return
        c.msgs.removeAll { it.id == m.id }
        val head = m.poll?.let { POLL + obj("q" to it.q, "o" to JSONArray(it.options)) }
        send(m.raw ?: head ?: m.text ?: "", m.image)
    }

    fun edit(m: Msg, text: String) = act {
        val c = chat ?: return@act
        val v = text.trim()
        if (v.isEmpty() || v == m.text) return@act
        val full = (m.reply?.let { "::rp::$it::" } ?: "") + (if (m.forwarded) FWD else "") + v
        val sealed = E2E.seal(c.t.id, c.t.server, c.t.other, full, m.image)
        Api.update("messages", "id=eq.${m.id}", obj("content" to sealed, "edited_at" to Instant.now().toString()))
        val i = c.msgs.indexOfFirst { it.id == m.id }
        if (i >= 0) c.msgs[i] = m.copy(text = v, edited = true)
    }

    fun delete(m: Msg) = act {
        if (!m.failed) {
            if (m.user == Api.uid) Api.delete("messages", "id=eq.${m.id}") else Api.rpc("lapid_mod_delete_message", "p_message" to m.id)
        }
        chat?.msgs?.removeAll { it.id == m.id }
    }

    fun react(m: Msg, emoji: String) = act {
        val c = chat ?: return@act
        val r = Reaction(m.id, Api.uid, emoji)
        if (r in c.reactions) {
            c.reactions.remove(r)
            Api.delete("lapid_reactions", "message_id=eq.${m.id}&user_id=eq.${Api.uid}&emoji=eq.${enc(emoji)}")
        } else {
            c.reactions.add(r)
            try {
                Api.add("lapid_reactions", obj("message_id" to m.id, "user_id" to Api.uid, "emoji" to emoji))
            } catch (e: Exception) {
                c.reactions.remove(r)
                throw e
            }
        }
    }

    fun poll(q: String, options: List<String>) = send(POLL + obj("q" to q, "o" to JSONArray(options)))

    fun vote(m: Msg, option: Int) = act {
        val c = chat ?: return@act
        val v = c.votes[m.id] ?: emptyMap()
        if (v[Api.uid] == option) {
            c.votes[m.id] = v - Api.uid
            Api.delete("lapid_poll_votes", "message_id=eq.${m.id}&user_id=eq.${Api.uid}")
        } else {
            c.votes[m.id] = v + (Api.uid to option)
            Api.upsert("lapid_poll_votes", obj("message_id" to m.id, "user_id" to Api.uid, "option" to option), "message_id,user_id")
        }
    }

    // ---------- images, fichiers et vocaux ----------

    suspend fun uploadImage(data: ByteArray): String {
        val b = MultipartBody.Builder().setType(MultipartBody.FORM)
            .addFormDataPart("image", "image", data.toRequestBody("application/octet-stream".toMediaType())).build()
        val (code, raw) = Api.bytes("POST", Cfg.URL + "/functions/v1/lapid-tools/image", b, Api.authHeaders())
        if (code != 200) throw ApiError("Échec de l'envoi de l'image")
        return JSONObject(String(raw)).getString("url")
    }

    suspend fun readUri(u: Uri, max: Int): ByteArray = withContext(Dispatchers.IO) {
        val s = Vault.app.contentResolver.openInputStream(u) ?: throw ApiError("Fichier illisible")
        s.use {
            val d = it.readBytes()
            if (d.size > max) throw ApiError("Fichier trop lourd (${max / 1024 / 1024} Mo maximum)")
            d
        }
    }

    fun sendImage(u: Uri) = act {
        say("Envoi de l'image…")
        val url = uploadImage(readUri(u, 32 * 1024 * 1024))
        say(null)
        send("", url)
    }

    fun sendUri(u: Uri) {
        val r = Vault.app.contentResolver
        val mime = r.getType(u) ?: "application/octet-stream"
        if (mime.startsWith("image/")) {
            sendImage(u)
            return
        }
        val name = r.query(u, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } ?: "fichier"
        act { sendFile(readUri(u, MAX_FILE), name, mime, false, 0) }
    }

    suspend fun sendFile(data: ByteArray, name: String, mime: String, voice: Boolean, dur: Int) {
        val c = chat ?: return
        if (data.isEmpty()) throw ApiError("Fichier vide")
        c.t.server?.let {
            val p = (Api.rpc("lapid_channel_perms", "p_channel" to c.t.id) as? Number)?.toLong() ?: 0L
            if (p and 65536L == 0L) throw ApiError("Tu n'as pas la permission de joindre des fichiers ici")
        }
        say("Chiffrement et envoi…")
        val (ct, k) = withContext(Dispatchers.Default) { E2E.sealFile(data) }
        val path = Api.uid + "/" + UUID.randomUUID()
        val (code, _) = Api.bytes("POST", "${Cfg.URL}/storage/v1/object/lapid-files/$path", ct.toRequestBody("application/octet-stream".toMediaType()), Api.authHeaders())
        if (code !in 200..299) throw ApiError("Envoi du fichier impossible ($code)")
        say(null)
        val f = obj("p" to path, "k" to k, "s" to data.size, "n" to name, "m" to mime)
        if (voice) f.put("v", true).put("d", dur)
        send(FILE + f)
    }

    suspend fun download(f: FileRef): ByteArray {
        val (code, raw) = Api.bytes("GET", "${Cfg.URL}/storage/v1/object/authenticated/lapid-files/${f.path}", null, Api.authHeaders())
        if (code != 200) throw ApiError("Fichier introuvable ou supprimé")
        return withContext(Dispatchers.Default) { E2E.openFile(raw, f.key) }
    }

    // ---------- serveurs, amis, profil ----------

    suspend fun createServer(name: String): String? {
        val r = Api.rpc("create_lapid_server", "p_name" to name) as? JSONObject
        loadServers()
        val id = r?.str("id") ?: return null
        E2E.groupKey(id, true)
        return id
    }

    suspend fun joinServer(code: String): String? {
        val r = Api.rpc("join_lapid_server", "p_code" to code.trim().substringAfterLast("/").substringAfterLast("=")) as? JSONObject
        loadServers()
        return r?.str("id")
    }

    suspend fun leaveServer(id: String) {
        Api.delete("server_members", "server_id=eq.$id&user_id=eq.${Api.uid}")
        loadServers()
    }

    suspend fun createChannel(server: String, name: String, voice: Boolean, category: String?) {
        Api.rpc("lapid_create_channel", "p_server" to server, "p_name" to name, "p_type" to (if (voice) "voice" else "text"), "p_category" to category?.ifBlank { null })
        loadServers()
    }

    suspend fun dmWith(uid: String): Target {
        dms.firstOrNull { it.other == uid }?.let { return Target(it.id, null, uid) }
        val r = Api.rpc("get_or_create_lapid_dm", "p_other" to uid) as JSONObject
        loadDms()
        return Target(r.getString("id"), null, uid)
    }

    suspend fun acceptDm(id: String) {
        Api.rpc("lapid_dm_accept", "p_conv" to id)
        loadDms()
    }

    suspend fun addFriend(name: String) {
        Api.rpc("lapid_friend_request", "p_username" to name.trim())
        loadFriends()
    }

    suspend fun acceptFriend(f: Friend) {
        Api.rpc("lapid_friend_accept", "p_id" to f.id)
        loadFriends()
        loadDms()
    }

    suspend fun removeFriend(f: Friend) {
        Api.delete("lapid_friendships", "id=eq.${f.id}")
        loadFriends()
    }

    suspend fun block(uid: String) {
        Api.rpc("lapid_block_user", "p_user" to uid)
        loadBlocks()
        loadFriends()
    }

    suspend fun unblock(uid: String) {
        Api.delete("lapid_blocks", "blocker=eq.${Api.uid}&blocked=eq.$uid")
        loadBlocks()
    }

    suspend fun saveProfile(vararg v: Pair<String, Any?>) {
        Api.update("profiles", "id=eq.${Api.uid}", obj(*v))
        loadProfiles(listOf(Api.uid), true)
    }

    suspend fun claimQuest(id: String) {
        Api.rpc("lapid_claim_quest", "p_quest" to id)
        loadWallet()
    }

    suspend fun claimDaily() {
        Api.rpc("lapid_daily_claim")
        loadWallet()
    }

    suspend fun buy(id: String) {
        Api.rpc("lapid_shop_buy", "p_item" to id)
        loadWallet()
    }

    suspend fun equip(kind: String, id: String?) {
        Api.rpc("lapid_shop_equip", "p_kind" to kind, "p_item" to id)
        loadWallet()
    }
}
