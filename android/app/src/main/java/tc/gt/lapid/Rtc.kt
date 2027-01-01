package tc.gt.lapid

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.projection.MediaProjection
import android.os.Build
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpTransceiver
import org.webrtc.ScreenCapturerAndroid
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoCapturer
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.random.Random

/**
 * Appels privés et salons vocaux en WebRTC natif.
 * Parle le protocole du serveur PeerJS utilisé par le site : un appel fonctionne donc entre l'app et le navigateur.
 */
object Rtc {
    enum class Phase { NONE, OUT, IN, LINKING, ON }

    data class Ring(val from: String, val peer: String, val dm: String, val invite: String?, val secret: String?, val name: String, val avatar: String?)

    private class Conn(val id: String, val peer: String, val uid: String, val kind: String, val src: String?, val out: Boolean) {
        var pc: PeerConnection? = null
        var remoteSet = false
        var audio: AudioTrack? = null
        val early = mutableListOf<IceCandidate>()
    }

    private class Capture(val capturer: VideoCapturer, val source: VideoSource, val track: VideoTrack, val helper: SurfaceTextureHelper)

    var phase by mutableStateOf(Phase.NONE)
        private set
    var other by mutableStateOf<String?>(null)
        private set
    var ring by mutableStateOf<Ring?>(null)
        private set
    var voice by mutableStateOf<Channel?>(null)
        private set
    var since by mutableStateOf(0L)
        private set
    var muted by mutableStateOf(false)
        private set
    var deaf by mutableStateOf(false)
        private set
    var speaker by mutableStateOf(false)
        private set
    var frontCam by mutableStateOf(true)
        private set
    val videos = mutableStateMapOf<String, VideoTrack>()
    val speaking = mutableStateMapOf<String, Boolean>()
    val people = mutableStateMapOf<String, Map<String, JSONObject>>()

    val active: Boolean get() = phase != Phase.NONE || voice != null
    val live: Boolean get() = phase == Phase.ON || phase == Phase.LINKING || voice != null
    val camOn: Boolean get() = videos.containsKey(Api.uid + ":cam")
    val screenOn: Boolean get() = videos.containsKey(Api.uid + ":screen")

    private var dmId: String? = null
    private var invite: String? = null
    private var timeout: Job? = null
    private var stats: Job? = null
    private var joinedAt = 0L
    private val seen = HashSet<String>()
    private val conns = LinkedHashMap<String, Conn>()
    private val lost = HashMap<String, MutableList<IceCandidate>>()
    private val watched = HashMap<String, Chan>()
    private val captures = HashMap<String, Capture>()
    private var audioSource: AudioSource? = null
    private var mic: AudioTrack? = null

    // ---------- moteur WebRTC ----------

    val egl: EglBase by lazy { EglBase.create() }
    private val factory: PeerConnectionFactory by lazy {
        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(Vault.app).createInitializationOptions())
        val audio = org.webrtc.audio.JavaAudioDeviceModule.builder(Vault.app)
            .setAudioRecordDataCallback { _, channels, rate, buffer -> Sounds.mix(channels, rate, buffer) }
            .createAudioDeviceModule()
        PeerConnectionFactory.builder()
            .setAudioDeviceModule(audio)
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(egl.eglBaseContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(egl.eglBaseContext))
            .createPeerConnectionFactory()
    }
    /** Serveurs de connexion. Au départ : direct seulement ; loadIce() y ajoute le relais fourni par le serveur. */
    private var ice: List<PeerConnection.IceServer> = listOf(
        PeerConnection.IceServer.builder(listOf("stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302")).createIceServer(),
        PeerConnection.IceServer.builder("stun:stun.cloudflare.com:3478").createIceServer(),
    )
    private var iceUntil = 0L
    private val iceLock = Mutex()

    private suspend fun fetchIce(): List<PeerConnection.IceServer>? {
        val job = appScope.async { Api.bytes("GET", Cfg.URL + "/functions/v1/lapid-tools/ice", null, Api.authHeaders()) }
        val (code, raw) = withTimeoutOrNull(3000) { job.await() } ?: return null
        if (code != 200) return null
        return JSONObject(String(raw)).getJSONArray("iceServers").objs().map { o ->
            val many = o.optJSONArray("urls")
            val urls = if (many != null) (0 until many.length()).map { many.getString(it) } else listOf(o.getString("urls"))
            val b = PeerConnection.IceServer.builder(urls)
            o.str("username")?.let { b.setUsername(it) }
            o.str("credential")?.let { b.setPassword(it) }
            b.createIceServer()
        }
    }

    /** Récupère les identifiants du relais, gardés 6 heures. En cas d'échec, l'appel part quand même en direct. */
    private suspend fun loadIce() {
        iceLock.withLock {
            val now = System.currentTimeMillis()
            if (now >= iceUntil) {
                iceUntil = now + 60_000
                try {
                    val l = fetchIce()
                    if (!l.isNullOrEmpty()) {
                        ice = l
                        iceUntil = now + 6 * 3_600_000L
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "relais d'appels", e)
                }
            }
        }
    }

    private fun micTrack(): AudioTrack = mic ?: run {
        val c = MediaConstraints().apply {
            listOf("googEchoCancellation", "googNoiseSuppression", "googAutoGainControl", "googHighpassFilter").forEach { mandatory.add(MediaConstraints.KeyValuePair(it, "true")) }
        }
        val s = factory.createAudioSource(c)
        audioSource = s
        factory.createAudioTrack("mic", s).also { it.setEnabled(!muted && !deaf); mic = it }
    }

    private open class Sdp : SdpObserver {
        override fun onCreateSuccess(d: SessionDescription) {}
        override fun onSetSuccess() {}
        override fun onCreateFailure(e: String?) {}
        override fun onSetFailure(e: String?) {}
    }

    private suspend fun PeerConnection.create(offer: Boolean): SessionDescription = suspendCancellableCoroutine { k ->
        val o = object : Sdp() {
            override fun onCreateSuccess(d: SessionDescription) { k.resume(d) }
            override fun onCreateFailure(e: String?) { k.resumeWithException(ApiError("WebRTC : $e")) }
        }
        if (offer) createOffer(o, MediaConstraints()) else createAnswer(o, MediaConstraints())
    }

    private suspend fun PeerConnection.apply(local: Boolean, d: SessionDescription): Unit = suspendCancellableCoroutine { k ->
        val o = object : Sdp() {
            override fun onSetSuccess() { k.resume(Unit) }
            override fun onSetFailure(e: String?) { k.resumeWithException(ApiError("WebRTC : $e")) }
        }
        if (local) setLocalDescription(o, d) else setRemoteDescription(o, d)
    }

    private fun open(c: Conn): PeerConnection {
        val cfg = PeerConnection.RTCConfiguration(ice).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
        }
        val pc = factory.createPeerConnection(cfg, object : PeerConnection.Observer {
            override fun onSignalingChange(s: PeerConnection.SignalingState?) {}
            override fun onIceConnectionReceivingChange(b: Boolean) {}
            override fun onIceGatheringChange(s: PeerConnection.IceGatheringState?) {}
            override fun onIceCandidatesRemoved(l: Array<out IceCandidate>?) {}
            override fun onAddStream(s: MediaStream?) {}
            override fun onRemoveStream(s: MediaStream?) {}
            override fun onDataChannel(d: DataChannel?) {}
            override fun onRenegotiationNeeded() {}
            override fun onIceCandidate(i: IceCandidate) {
                signal("CANDIDATE", c.peer, obj(
                    "candidate" to obj("candidate" to i.sdp, "sdpMid" to i.sdpMid, "sdpMLineIndex" to i.sdpMLineIndex),
                    "type" to "media", "connectionId" to c.id,
                ))
            }
            override fun onIceConnectionChange(s: PeerConnection.IceConnectionState?) {
                appScope.launch { iceState(c, s) }
            }
            override fun onTrack(t: RtpTransceiver?) {
                val tr = t?.receiver?.track() ?: return
                appScope.launch {
                    if (conns[c.id] !== c) return@launch
                    if (tr is AudioTrack) {
                        c.audio = tr
                        tr.setEnabled(!deaf)
                    } else if (tr is VideoTrack && c.kind == "vid") videos[c.uid + ":" + c.src] = tr
                }
            }
        }) ?: throw ApiError("Appel impossible sur cet appareil")
        c.pc = pc
        conns[c.id] = c
        lost.remove(c.id)?.let { c.early.addAll(it) }
        return pc
    }

    private fun iceState(c: Conn, s: PeerConnection.IceConnectionState?) {
        if (conns[c.id] !== c) return
        when (s) {
            PeerConnection.IceConnectionState.CONNECTED, PeerConnection.IceConnectionState.COMPLETED ->
                if (c.kind == "dm" && phase == Phase.LINKING) connected()
            PeerConnection.IceConnectionState.FAILED -> {
                close(c)
                if (c.kind == "dm") {
                    Lapid.say("Connexion impossible entre vos deux réseaux")
                    end(true)
                }
            }
            else -> {}
        }
    }

    private fun close(c: Conn) {
        if (conns.remove(c.id) == null) return
        if (c.kind == "vid" && !c.out) videos.remove(c.uid + ":" + c.src)
        val pc = c.pc
        c.pc = null
        appScope.launch { try { pc?.dispose() } catch (e: Exception) { Log.w(TAG, "fermeture", e) } }
    }

    private fun closeUser(uid: String) {
        conns.values.filter { it.uid == uid }.forEach { close(it) }
        speaking.remove(uid)
    }

    // ---------- signalisation PeerJS ----------

    private var ws: WebSocket? = null
    private var myPeer: String? = null
    private var token = ""
    private var opened: CompletableDeferred<Boolean>? = null
    private var beat: Job? = null

    private fun signal(type: String, dst: String, payload: JSONObject) {
        ws?.send(obj("type" to type, "payload" to payload, "dst" to dst).toString())
    }

    /** Identifiant d'appel, connu avant même d'être connecté au serveur : on peut donc faire sonner tout de suite. */
    private fun peerId(): String = myPeer ?: "lapid-${Api.uid}-${Random.nextInt(100000, 999999)}".also {
        myPeer = it
        token = java.lang.Long.toString(Random.nextLong(1, Long.MAX_VALUE), 36)
    }

    private suspend fun ensurePeer(): String {
        appScope.launch { loadIce() }
        val o = opened
        if (ws != null && o != null && o.isCompleted && myPeer != null) return myPeer!!
        if (o == null || ws == null) {
            if (myPeer == null) {
                myPeer = "lapid-${Api.uid}-" + Random.nextInt(100000, 999999)
                token = java.lang.Long.toString(Random.nextLong(1, Long.MAX_VALUE), 36)
            }
            dial()
        }
        val d = opened!!
        val ok = withTimeoutOrNull(12_000) { d.await() } ?: false
        if (!ok) {
            if (opened === d) shut()
            throw ApiError("Serveur d'appel injoignable, réessaie")
        }
        return myPeer!!
    }

    private fun dial() {
        val d = CompletableDeferred<Boolean>()
        opened = d
        val req = Request.Builder().url("wss://0.peerjs.com/peerjs?key=peerjs&id=$myPeer&token=$token&version=1.5.2").build()
        ws = Api.http.newWebSocket(req, object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) { appScope.launch { if (webSocket === ws) receive(text) } }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null) }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) { appScope.launch { if (webSocket === ws) dropped(d) } }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) { appScope.launch { if (webSocket === ws) dropped(d) } }
        })
        beat?.cancel()
        beat = appScope.launch {
            while (true) {
                delay(5000)
                ws?.send("{\"type\":\"HEARTBEAT\"}")
            }
        }
    }

    private fun dropped(d: CompletableDeferred<Boolean>) {
        ws = null
        if (!d.isCompleted) {
            d.complete(false)
            return
        }
        if (active) appScope.launch {
            delay(1500)
            if (active && ws == null && myPeer != null) dial()
        }
    }

    private fun shut() {
        beat?.cancel()
        val s = ws
        ws = null
        val o = opened
        opened = null
        o?.complete(false)
        myPeer = null
        s?.close(1000, null)
    }

    private suspend fun receive(text: String) {
        val m = try { JSONObject(text) } catch (e: Exception) { return }
        val p = m.optJSONObject("payload") ?: JSONObject()
        when (m.optString("type")) {
            "OPEN" -> opened?.complete(true)
            "ID-TAKEN", "INVALID-KEY", "ERROR" -> opened?.complete(false)
            "OFFER" -> try { offered(m.optString("src"), p) } catch (e: Exception) { Log.w(TAG, "offre", e) }
            "ANSWER" -> conns[p.optString("connectionId")]?.let { c ->
                try { remote(c, SessionDescription.Type.ANSWER, p) } catch (e: Exception) { Log.w(TAG, "réponse", e) }
            }
            "CANDIDATE" -> {
                val k = p.optJSONObject("candidate") ?: return
                val i = IceCandidate(k.optString("sdpMid"), k.optInt("sdpMLineIndex"), k.optString("candidate"))
                val id = p.optString("connectionId")
                val c = conns[id]
                if (c == null) lost.getOrPut(id) { mutableListOf() }.add(i)
                else if (c.remoteSet) c.pc?.addIceCandidate(i) else c.early.add(i)
            }
            "EXPIRE" -> if (phase == Phase.LINKING) {
                Lapid.say("Cette personne n'est plus joignable")
                end(false)
            }
        }
    }

    private suspend fun remote(c: Conn, t: SessionDescription.Type, p: JSONObject) {
        val pc = c.pc ?: return
        pc.apply(false, SessionDescription(t, p.getJSONObject("sdp").getString("sdp")))
        c.remoteSet = true
        c.early.forEach { pc.addIceCandidate(it) }
        c.early.clear()
    }

    /** Appelle un pair : audio (dm, voice) ou vidéo seule (vid). */
    private suspend fun dialPeer(peer: String, uid: String, kind: String, meta: JSONObject, video: VideoTrack? = null, src: String? = null) {
        val c = Conn("mc_" + java.lang.Long.toString(Random.nextLong(1, Long.MAX_VALUE), 36), peer, uid, kind, src, true)
        loadIce()
        val pc = open(c)
        pc.addTrack(video ?: micTrack(), listOf("lapid"))
        val d = pc.create(true)
        pc.apply(true, d)
        signal("OFFER", peer, obj("sdp" to obj("type" to "offer", "sdp" to d.description), "type" to "media", "connectionId" to c.id, "metadata" to meta))
    }

    private suspend fun offered(src: String, p: JSONObject) {
        val meta = p.optJSONObject("metadata") ?: return
        loadIce()
        val uid = meta.optString("uid")
        val kind = meta.optString("kind")
        if (uid.isEmpty() || uid in Lapid.blocks) return
        val ok = when (kind) {
            "voice" -> voice != null && meta.optString("chan") == voice?.id
            "dm" -> phase == Phase.OUT && uid == other
            "vid" -> conns.values.any { it.uid == uid && it.kind != "vid" }
            else -> false
        }
        if (!ok) return
        val c = Conn(p.getString("connectionId"), src, uid, kind, if (kind == "vid") (if (meta.optString("src") == "screen") "screen" else "cam") else null, false)
        if (kind != "vid") conns.values.filter { it.uid == uid && it.kind == kind }.forEach { close(it) }
        val pc = open(c)
        remote(c, SessionDescription.Type.OFFER, p)
        if (kind != "vid") pc.addTrack(micTrack(), listOf("lapid"))
        val d = pc.create(false)
        pc.apply(true, d)
        signal("ANSWER", src, obj("sdp" to obj("type" to "answer", "sdp" to d.description), "type" to "media", "connectionId" to c.id))
        if (kind == "dm") {
            ringEnd("answered")
            connected()
        }
        if (kind != "vid") captures.forEach { (s, cap) -> sendVideo(s, cap, c) }
    }

    // ---------- appels privés ----------

    private suspend fun inboxTo(uid: String, event: String, p: JSONObject = JSONObject()) {
        try { Api.broadcast("inbox-$uid", event, p.put("from", Api.uid)) } catch (e: Exception) { Log.w(TAG, "signal $event", e) }
    }

    private fun ringEnd(reason: String) {
        val id = invite ?: return
        invite = null
        appScope.launch { Api.rpc("lapid_ring_end", "p_id" to id, "p_reason" to reason) }
    }

    fun call(t: Target) {
        val uid = t.other ?: return
        if (active) return Lapid.say("Tu es déjà en communication")
        phase = Phase.OUT
        other = uid
        dmId = t.id
        audioOn(false)
        CallService.sync()
        appScope.launch {
            try {
                // Tout part en même temps : signal direct, notification push et connexion au serveur d'appel.
                val peer = peerId()
                launch { inboxTo(uid, "call", obj("peerId" to peer, "dmId" to t.id)) }
                launch {
                    try {
                        ensurePeer()
                    } catch (e: ApiError) {
                        if (phase == Phase.OUT && other == uid) {
                            Lapid.say(e.message)
                            end(true)
                        }
                    }
                }
                val id = Api.rpc("lapid_ring", "p_callee" to uid, "p_dm" to t.id, "p_peer" to peer) as? String
                invite = id
                if (phase == Phase.NONE) ringEnd("cancelled") else if (phase != Phase.OUT) ringEnd("answered")
            } catch (e: Exception) {
                Lapid.say(if (e is ApiError) e.message else "Appel impossible, vérifie ton réseau")
                if (phase == Phase.OUT) end(true)
            }
        }
        timeout = appScope.launch {
            delay(45_000)
            if (phase == Phase.OUT) {
                Lapid.say("Pas de réponse")
                end(true)
            }
        }
    }

    /** Appel entrant, reçu par le temps réel (app ouverte) ou par une notification push. */
    fun incoming(r: Ring, silent: Boolean = false) {
        val cur = ring
        if (phase == Phase.IN && cur != null && cur.from == r.from) {
            ring = cur.copy(invite = r.invite ?: cur.invite, secret = r.secret ?: cur.secret)
            return
        }
        if (r.from in Lapid.blocks || !seen.add(r.peer)) return
        if (active) {
            if (other != r.from) appScope.launch { inboxTo(r.from, "call-busy") }
            return
        }
        phase = Phase.IN
        other = r.from
        dmId = r.dm
        ring = r
        Notifs.incoming(r, silent)
        // Connexion préparée pendant la sonnerie : décrocher est presque instantané.
        appScope.launch { try { ensurePeer() } catch (e: Exception) { Log.w(TAG, "préparation de l'appel", e) } }
        timeout?.cancel()
        timeout = appScope.launch {
            delay(50_000)
            if (phase == Phase.IN && ring?.from == r.from) missed()
        }
    }

    private fun missed() {
        val r = ring
        end(false)
        if (r != null) Notifs.missed(r.name, r.from)
    }

    fun ringOver(id: String?, from: String?, reason: String?, name: String?) {
        if (phase == Phase.IN && ring != null && (ring?.invite == id || ring?.from == from)) {
            if (reason == "answered") end(false) else missed()
        } else if (reason == "cancelled" && phase == Phase.NONE && name != null) {
            Notifs.cancelCall()
            Notifs.missed(name, from ?: "")
        }
    }

    fun inbox(ev: String, p: JSONObject) {
        val from = p.optString("from")
        if (from.isEmpty() || from == Api.uid) return
        appScope.launch {
            try { Lapid.loadProfiles(listOf(from)) } catch (e: Exception) { Log.w(TAG, "profil", e) }
            val pr = Lapid.prof(from)
            if (ev == "call") {
                incoming(Ring(from, p.optString("peerId"), p.optString("dmId"), null, null, pr.shown, pr.avatar), Lapid.presence == "dnd")
                return@launch
            }
            if (phase == Phase.NONE || other != from) return@launch
            when (ev) {
                "call-decline" -> if (phase == Phase.OUT) { ringEnd("declined"); Lapid.say("${pr.shown} a refusé l'appel"); end(false) }
                "call-busy" -> if (phase == Phase.OUT) { ringEnd("declined"); Lapid.say("${pr.shown} est déjà en communication"); end(false) }
                "call-cancel" -> if (phase == Phase.IN) missed()
                "call-end" -> end(false)
            }
        }
    }

    fun accept(r: Ring) {
        if (phase == Phase.LINKING || phase == Phase.ON || voice != null) return
        phase = Phase.LINKING
        other = r.from
        dmId = r.dm
        ring = r
        Notifs.cancelCall()
        audioOn(false)
        CallService.sync()
        timeout?.cancel()
        timeout = appScope.launch {
            delay(25_000)
            if (phase == Phase.LINKING) {
                Lapid.say("L'appel n'a pas pu être établi")
                end(true)
            }
        }
        appScope.launch {
            try {
                launch { try { Lapid.loadProfiles(listOf(r.from)) } catch (e: Exception) { Log.w(TAG, "profil", e) } }
                ensurePeer()
                if (phase == Phase.LINKING) dialPeer(r.peer, r.from, "dm", obj("kind" to "dm", "uid" to Api.uid))
            } catch (e: Exception) {
                Log.w(TAG, "accepter", e)
                Lapid.say("Appel impossible : " + (e.message ?: "erreur réseau"))
                end(true)
            }
        }
    }

    fun decline(r: Ring) {
        Notifs.cancelCall()
        if (phase == Phase.IN) end(false)
        appScope.launch {
            if (r.invite != null && r.secret != null) {
                try {
                    Api.rpc("lapid_call_decline", "p_id" to r.invite, "p_secret" to r.secret)
                    return@launch
                } catch (e: Exception) {
                    Log.w(TAG, "refus", e)
                }
            }
            inboxTo(r.from, "call-decline")
        }
    }

    private fun connected() {
        timeout?.cancel()
        phase = Phase.ON
        since = System.currentTimeMillis()
        startStats()
        CallService.sync()
        Lapid.trackPresence()
    }

    fun hang() {
        if (voice != null) leave() else if (phase == Phase.IN) ring?.let { decline(it) } else if (phase != Phase.NONE) end(true)
    }

    private fun end(tell: Boolean) {
        val was = phase
        val uid = other
        if (was == Phase.NONE) return
        timeout?.cancel()
        phase = Phase.NONE
        other = null
        ring = null
        dmId = null
        Notifs.cancelCall()
        if (was == Phase.OUT) ringEnd("cancelled")
        if (tell && uid != null) appScope.launch { inboxTo(uid, if (was == Phase.OUT) "call-cancel" else "call-end") }
        cleanup()
    }

    private fun cleanup() {
        listOf("cam", "screen").forEach { stopVideo(it, false) }
        conns.values.toList().forEach { close(it) }
        lost.clear()
        videos.clear()
        speaking.clear()
        stats?.cancel()
        since = 0
        muted = false
        deaf = false
        val m = mic
        val s = audioSource
        mic = null
        audioSource = null
        appScope.launch {
            delay(300)
            m?.dispose()
            s?.dispose()
        }
        shut()
        audioOff()
        CallService.sync()
        Lapid.trackPresence()
    }

    // ---------- salons vocaux ----------

    /** Suit les participants des salons vocaux du serveur affiché. */
    fun watch(server: String?) {
        val want = (server?.let { Lapid.channels[it] } ?: emptyList()).filter { it.type == "voice" }.map { it.id }.toMutableSet()
        voice?.let { want.add(it.id) }
        (watched.keys - want).toList().forEach { id ->
            watched.remove(id)?.let { RT.remove(it) }
            people.remove(id)
        }
        want.forEach { observe(it) }
    }

    private fun observe(id: String): Chan = watched.getOrPut(id) {
        RT.add(Chan("voice:$id", presenceKey = Api.uid, onPresence = { st ->
            people[id] = st
            appScope.launch { Lapid.loadProfiles(st.keys) }
            if (voice?.id == id) {
                conns.values.map { it.uid }.distinct().filter { it !in st && it != Api.uid }.forEach { closeUser(it) }
                st.forEach { (u, v) -> if (u != Api.uid) listOf("cam", "screen").forEach { s -> if (v.has(s) && !v.optBoolean(s)) videoOff(u, s) } }
            }
        }))
    }

    private fun trackVoice() {
        val c = voice?.let { watched[it.id] } ?: return
        RT.track(c, obj("uid" to Api.uid, "peerId" to myPeer, "muted" to muted, "deaf" to deaf, "at" to joinedAt, "cam" to camOn, "screen" to screenOn))
    }

    fun join(ch: Channel) {
        if (voice?.id == ch.id) return
        if (phase != Phase.NONE) return Lapid.say("Termine d'abord ton appel privé")
        if (voice != null) leave()
        appScope.launch {
            try {
                val p = (Api.rpc("lapid_channel_perms", "p_channel" to ch.id) as? Number)?.toLong() ?: 0L
                if (p and 8388608L == 0L) throw ApiError("Tu n'as pas la permission de rejoindre ce salon")
                val peer = ensurePeer()
                voice = ch
                val c = observe(ch.id)
                if (!c.await()) throw ApiError("Salon vocal injoignable, réessaie")
                joinedAt = System.currentTimeMillis()
                since = joinedAt
                audioOn(true)
                if (p and 16777216L == 0L) muted = true
                val present = c.state()
                trackVoice()
                CallService.sync()
                startStats()
                Lapid.trackPresence()
                present.forEach { (uid, v) ->
                    val to = v.str("peerId")
                    if (uid != Api.uid && uid !in Lapid.blocks && to != null && to != peer) {
                        dialPeer(to, uid, "voice", obj("kind" to "voice", "chan" to ch.id, "uid" to Api.uid))
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "vocal", e)
                Lapid.say(if (e is ApiError) e.message else "Salon vocal injoignable, vérifie ton réseau")
                if (voice?.id == ch.id) leave()
            }
        }
    }

    private fun leave() {
        val v = voice ?: return
        voice = null
        watched[v.id]?.let { RT.track(it, null) }
        cleanup()
    }

    // ---------- commandes ----------

    fun toggleMute() {
        muted = !muted
        if (!muted) deaf = false
        applyAudio()
    }

    fun toggleDeaf() {
        deaf = !deaf
        applyAudio()
    }

    private fun applyAudio() {
        mic?.setEnabled(!muted && !deaf)
        conns.values.forEach { it.audio?.setEnabled(!deaf) }
        trackVoice()
    }

    private fun startStats() {
        stats?.cancel()
        stats = appScope.launch {
            while (true) {
                delay(350)
                conns.values.filter { it.kind != "vid" }.forEach { c ->
                    c.pc?.getStats { r ->
                        var inn = 0.0
                        var out = 0.0
                        r.statsMap.values.forEach { s ->
                            if (s.members["kind"] == "audio") {
                                val l = (s.members["audioLevel"] as? Number)?.toDouble() ?: 0.0
                                if (s.type == "inbound-rtp") inn = l else if (s.type == "media-source") out = l
                            }
                        }
                        appScope.launch {
                            if (active) {
                                speaking[c.uid] = inn > 0.02
                                speaking[Api.uid] = out > 0.02 && !muted && !deaf
                            }
                        }
                    }
                }
            }
        }
    }

    // ---------- vidéo ----------

    private suspend fun sendVideo(src: String, cap: Capture, to: Conn) {
        try {
            dialPeer(to.peer, to.uid, "vid", obj("kind" to "vid", "src" to src, "uid" to Api.uid), cap.track, src)
        } catch (e: Exception) {
            Log.w(TAG, "vidéo", e)
        }
    }

    private fun publish(src: String, cap: Capture) {
        captures[src] = cap
        videos[Api.uid + ":" + src] = cap.track
        trackVoice()
        val to = conns.values.filter { it.kind != "vid" }
        appScope.launch { to.forEach { sendVideo(src, cap, it) } }
    }

    private fun capture(cap: VideoCapturer, screen: Boolean, w: Int, h: Int): Capture {
        val helper = SurfaceTextureHelper.create(if (screen) "screen" else "cam", egl.eglBaseContext)
        val source = factory.createVideoSource(screen)
        cap.initialize(helper, Vault.app, source.capturerObserver)
        cap.startCapture(w, h, if (screen) 15 else 30)
        return Capture(cap, source, factory.createVideoTrack(if (screen) "screen" else "cam", source), helper)
    }

    fun toggleCam() {
        if (camOn) return stopVideo("cam", true)
        if (!live) return
        val e = Camera2Enumerator(Vault.app)
        val name = e.deviceNames.firstOrNull { e.isFrontFacing(it) } ?: e.deviceNames.firstOrNull() ?: return Lapid.say("Aucune caméra détectée")
        frontCam = e.isFrontFacing(name)
        appScope.launch {
            try {
                CallService.prepare(cam = true, screen = screenOn)
                publish("cam", capture(e.createCapturer(name, null), false, 1280, 720))
            } catch (x: Exception) {
                Log.w(TAG, "caméra", x)
                Lapid.say("Caméra indisponible")
            }
        }
    }

    fun flipCam() {
        (captures["cam"]?.capturer as? CameraVideoCapturer)?.switchCamera(null)
        frontCam = !frontCam
    }

    /** Partage d'écran, avec l'autorisation donnée par l'utilisateur dans la boîte de dialogue Android. */
    fun startScreen(permission: Intent) {
        if (!live || screenOn) return
        appScope.launch {
            try {
                CallService.prepare(cam = camOn, screen = true)
                val m = Vault.app.resources.displayMetrics
                val k = minOf(1f, 1280f / maxOf(m.widthPixels, m.heightPixels))
                val cap = ScreenCapturerAndroid(permission, object : MediaProjection.Callback() {
                    override fun onStop() { appScope.launch { stopVideo("screen", true) } }
                })
                publish("screen", capture(cap, true, (m.widthPixels * k).toInt() / 2 * 2, (m.heightPixels * k).toInt() / 2 * 2))
            } catch (x: Exception) {
                Log.w(TAG, "écran", x)
                Lapid.say("Partage d'écran impossible")
                CallService.sync()
            }
        }
    }

    fun stopScreen() = stopVideo("screen", true)

    private fun stopVideo(src: String, tell: Boolean) {
        val cap = captures.remove(src) ?: return
        videos.remove(Api.uid + ":" + src)
        conns.values.filter { it.kind == "vid" && it.src == src && it.out }.forEach { c ->
            if (tell) appScope.launch { try { Api.broadcast("lapid5-" + c.uid, "vid-off", obj("src" to src, "from" to Api.uid)) } catch (e: Exception) { Log.w(TAG, "vid-off", e) } }
            close(c)
        }
        appScope.launch {
            delay(300)
            try {
                cap.capturer.stopCapture()
            } catch (e: Exception) {
                Log.w(TAG, "capture", e)
            }
            cap.capturer.dispose()
            cap.track.dispose()
            cap.source.dispose()
            cap.helper.dispose()
        }
        trackVoice()
        if (tell) CallService.sync()
    }

    fun videoOff(uid: String, src: String) {
        val key = "$uid:$src"
        if (videos.remove(key) == null) return
        conns.values.filter { it.uid == uid && it.kind == "vid" && it.src == src && !it.out }.forEach { close(it) }
    }

    // ---------- son ----------

    private val am get() = Vault.app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var focus: AudioFocusRequest? = null

    private fun audioOn(loud: Boolean) {
        val f = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION).build()).build()
        am.requestAudioFocus(f)
        focus = f
        am.mode = AudioManager.MODE_IN_COMMUNICATION
        chooseSpeaker(loud)
    }

    @Suppress("DEPRECATION")
    fun chooseSpeaker(on: Boolean) {
        speaker = on
        if (Build.VERSION.SDK_INT >= 31) {
            val l = am.availableCommunicationDevices
            val headset = l.firstOrNull { it.type in listOf(AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLE_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_USB_HEADSET) }
            val d = if (on) l.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER } else headset ?: l.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
            if (d != null) am.setCommunicationDevice(d) else am.clearCommunicationDevice()
        } else am.isSpeakerphoneOn = on
    }

    @Suppress("DEPRECATION")
    private fun audioOff() {
        if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice() else am.isSpeakerphoneOn = false
        am.mode = AudioManager.MODE_NORMAL
        focus?.let { am.abandonAudioFocusRequest(it) }
        focus = null
        speaker = false
    }
}
