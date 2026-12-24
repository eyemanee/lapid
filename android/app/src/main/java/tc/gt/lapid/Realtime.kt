package tc.gt.lapid

import android.os.Handler
import android.os.Looper
import android.util.Log
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject

/** Un canal Supabase Realtime : changements de tables, messages éphémères et présence. */
class Chan(
    val name: String,
    val presenceKey: String? = null,
    val tables: List<String> = emptyList(),
    val onEvent: (String, JSONObject) -> Unit = { _, _ -> },
    val onChange: (table: String, type: String, new: JSONObject, old: JSONObject) -> Unit = { _, _, _, _ -> },
    val onPresence: (Map<String, JSONObject>) -> Unit = {},
) {
    val topic = "realtime:$name"
    var joined = false
    var joinRef = ""
    var track: JSONObject? = null
    val metas = LinkedHashMap<String, MutableList<JSONObject>>()
    var synced = CompletableDeferred<Unit>()
    fun state(): Map<String, JSONObject> = metas.filterValues { it.isNotEmpty() }.mapValues { it.value.last() }
    suspend fun await() = withTimeoutOrNull(10_000) { synced.await(); true } ?: false
}

/** Client minimal du protocole Phoenix utilisé par Supabase Realtime. Tout s'exécute sur le fil principal. */
object RT {
    private val main = Handler(Looper.getMainLooper())
    private val chans = LinkedHashMap<String, Chan>()
    private var ws: WebSocket? = null
    private var open = false
    private var ref = 1
    private var beat: Job? = null
    private var retry: Job? = null
    private var tries = 0
    private var wanted = false
    var onReconnect: () -> Unit = {}

    fun connect() {
        wanted = true
        if (ws != null) return
        retry?.cancel()
        val req = Request.Builder().url(Cfg.URL.replace("https", "wss") + "/realtime/v1/websocket?apikey=${Cfg.KEY}&vsn=1.0.0").build()
        ws = Api.http.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) { main.post { if (webSocket === ws) opened() } }
            override fun onMessage(webSocket: WebSocket, text: String) { main.post { if (webSocket === ws) receive(text) } }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null) }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) { main.post { if (webSocket === ws) lost() } }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) { main.post { if (webSocket === ws) lost() } }
        })
    }

    fun disconnect() {
        wanted = false
        retry?.cancel()
        val s = ws
        ws = null
        down()
        s?.close(1000, null)
    }

    private fun down() {
        open = false
        beat?.cancel()
        chans.values.forEach {
            it.joined = false
            it.metas.clear()
            if (it.synced.isCompleted) it.synced = CompletableDeferred()
        }
    }

    private fun lost() {
        ws = null
        down()
        if (!wanted) return
        tries++
        retry?.cancel()
        retry = appScope.launch {
            delay(minOf(1000L * tries, 15_000L))
            connect()
        }
    }

    private fun opened() {
        open = true
        val again = tries > 0
        tries = 0
        beat?.cancel()
        beat = appScope.launch {
            while (true) {
                delay(25_000)
                push("phoenix", "heartbeat", JSONObject())
            }
        }
        chans.values.toList().forEach { join(it) }
        if (again) onReconnect()
    }

    private fun push(topic: String, event: String, payload: JSONObject, joinRef: String? = null): String {
        val r = (ref++).toString()
        ws?.send(obj("topic" to topic, "event" to event, "payload" to payload, "ref" to r, "join_ref" to (joinRef ?: r)).toString())
        return r
    }

    private fun join(c: Chan) {
        appScope.launch {
            val token = try { Api.token() } catch (e: Exception) { return@launch }
            if (!open || chans[c.topic] !== c || c.joined) return@launch
            val pg = JSONArray()
            c.tables.forEach { pg.put(obj("event" to "*", "schema" to "public", "table" to it)) }
            val cfg = obj(
                "broadcast" to obj("ack" to false, "self" to false),
                "presence" to obj("key" to (c.presenceKey ?: ""), "enabled" to (c.presenceKey != null)),
                "postgres_changes" to pg, "private" to false,
            )
            c.joinRef = push(c.topic, "phx_join", obj("config" to cfg, "access_token" to token))
        }
    }

    fun add(c: Chan): Chan {
        chans[c.topic]?.let { remove(it) }
        chans[c.topic] = c
        if (open) join(c)
        return c
    }

    fun remove(c: Chan) {
        if (chans[c.topic] !== c) return
        chans.remove(c.topic)
        if (c.joined) push(c.topic, "phx_leave", JSONObject(), c.joinRef)
        c.joined = false
    }

    fun clear() {
        chans.values.toList().forEach { remove(it) }
        disconnect()
    }

    fun send(c: Chan, event: String, payload: JSONObject) {
        if (c.joined) push(c.topic, "broadcast", obj("type" to "broadcast", "event" to event, "payload" to payload), c.joinRef)
    }

    fun track(c: Chan, payload: JSONObject?) {
        c.track = payload
        if (!c.joined) return
        if (payload == null) push(c.topic, "presence", obj("type" to "presence", "event" to "untrack"), c.joinRef)
        else push(c.topic, "presence", obj("type" to "presence", "event" to "track", "payload" to payload), c.joinRef)
    }

    fun tokenChanged(t: String) {
        chans.values.filter { it.joined }.forEach { push(it.topic, "access_token", obj("access_token" to t), it.joinRef) }
    }

    private fun metasOf(o: JSONObject?): Map<String, List<JSONObject>> =
        o?.keys()?.asSequence()?.associateWith { k -> o.optJSONObject(k)?.optJSONArray("metas")?.objs() ?: emptyList() } ?: emptyMap()

    private fun receive(text: String) {
        val m = try { JSONObject(text) } catch (e: Exception) { return }
        val c = chans[m.optString("topic")] ?: return
        val p = m.optJSONObject("payload") ?: JSONObject()
        when (m.optString("event")) {
            "phx_reply" -> if (m.optString("ref") == c.joinRef) {
                if (p.optString("status") == "ok") {
                    c.joined = true
                    c.track?.let { track(c, it) }
                    if (c.presenceKey == null) c.synced.complete(Unit)
                } else {
                    Log.w(TAG, "canal ${c.name} refusé : $p")
                    rejoin(c)
                }
            }
            "phx_error", "phx_close" -> if (m.optString("join_ref", c.joinRef).let { it == c.joinRef || it.isEmpty() || it == "null" }) {
                c.joined = false
                rejoin(c)
            }
            "broadcast" -> c.onEvent(p.optString("event"), p.optJSONObject("payload") ?: JSONObject())
            "postgres_changes" -> {
                val d = p.optJSONObject("data") ?: return
                c.onChange(d.optString("table"), d.optString("type"), d.optJSONObject("record") ?: JSONObject(), d.optJSONObject("old_record") ?: JSONObject())
            }
            "presence_state" -> {
                c.metas.clear()
                metasOf(p).forEach { (k, v) -> c.metas[k] = v.toMutableList() }
                c.synced.complete(Unit)
                c.onPresence(c.state())
            }
            "presence_diff" -> {
                metasOf(p.optJSONObject("joins")).forEach { (k, v) ->
                    val l = c.metas.getOrPut(k) { mutableListOf() }
                    v.forEach { n -> if (l.none { it.optString("phx_ref") == n.optString("phx_ref") }) l.add(n) }
                }
                metasOf(p.optJSONObject("leaves")).forEach { (k, v) ->
                    val gone = v.map { it.optString("phx_ref") }
                    c.metas[k]?.removeAll { it.optString("phx_ref") in gone }
                    if (c.metas[k]?.isEmpty() == true) c.metas.remove(k)
                }
                c.onPresence(c.state())
            }
        }
    }

    private fun rejoin(c: Chan) {
        appScope.launch {
            delay(4000)
            if (open && chans[c.topic] === c && !c.joined) join(c)
        }
    }
}
