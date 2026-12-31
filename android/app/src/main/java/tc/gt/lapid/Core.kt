package tc.gt.lapid

import android.app.Application
import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.net.URLEncoder
import java.security.KeyStore
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object Cfg {
    const val URL = "https://mdzgdmgrzfryyfwwgmzc.supabase.co"
    const val KEY = "sb_publishable__vR4v0yKwFQ7JaOKTe4RdA_VzOfAdU5"
    const val IMGBB = "76a7c4fcfaef33a4c5fa4cb4e13ad9de"
    const val WEB = "https://lapid.gt.tc/app"
}

const val TAG = "Lapid"

val appScope = CoroutineScope(
    SupervisorJob() + Dispatchers.Main.immediate +
        CoroutineExceptionHandler { _, e -> Log.w(TAG, "tâche", e) },
)

class ApiError(message: String, val code: Int = 0) : Exception(message)

fun obj(vararg p: Pair<String, Any?>): JSONObject =
    JSONObject().apply { p.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) } }

fun JSONObject.str(k: String): String? = if (isNull(k)) null else optString(k)
fun JSONArray.objs(): List<JSONObject> = (0 until length()).mapNotNull { optJSONObject(it) }
fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")
fun b64(b: ByteArray): String = Base64.encodeToString(b, Base64.NO_WRAP)
fun unb64(s: String): ByteArray = Base64.decode(s, Base64.DEFAULT)

/** Petites données locales. Les secrets passent par put/get, chiffrés avec une clé de l'Android Keystore. */
object Vault {
    lateinit var app: Application
    lateinit var prefs: SharedPreferences

    fun init(a: Application) {
        app = a
        prefs = a.getSharedPreferences("lapid_native", Context.MODE_PRIVATE)
    }

    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey("lapid_vault", null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(
                KeyGenParameterSpec.Builder("lapid_vault", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build(),
            )
        }.generateKey()
    }

    @Synchronized
    fun put(name: String, value: String?) {
        if (value == null) {
            prefs.edit().remove("v:$name").apply()
            return
        }
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val ct = c.doFinal(value.toByteArray())
        prefs.edit().putString("v:$name", b64(c.iv) + "." + b64(ct)).apply()
    }

    @Synchronized
    fun get(name: String): String? = try {
        prefs.getString("v:$name", null)?.split(".")?.let { (iv, ct) ->
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, unb64(iv)))
            String(c.doFinal(unb64(ct)))
        }
    } catch (e: Exception) {
        Log.w(TAG, "coffre", e)
        null
    }
}

data class Session(val access: String, val refresh: String, val exp: Long, val uid: String, val email: String)

object Api {
    val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .pingInterval(25, TimeUnit.SECONDS)
        .build()

    var session by mutableStateOf<Session?>(null)
        private set

    private val lock = Mutex()
    private val JSON = "application/json".toMediaType()

    val uid: String get() = session?.uid ?: ""

    fun restore() {
        val s = Vault.get("session") ?: return
        val o = JSONObject(s)
        session = Session(o.getString("a"), o.getString("r"), o.getLong("e"), o.getString("u"), o.optString("m"))
    }

    private fun save(s: Session?) {
        session = s
        Vault.put("session", s?.let { obj("a" to it.access, "r" to it.refresh, "e" to it.exp, "u" to it.uid, "m" to it.email).toString() })
    }

    fun clear() = save(null)

    /** Enregistre la session renvoyée par Supabase Auth. Renvoie faux s'il n'y en a pas (e-mail à confirmer). */
    private fun adopt(o: JSONObject): Boolean {
        val a = o.str("access_token") ?: return false
        val u = o.optJSONObject("user")
        val old = session
        save(
            Session(
                a, o.getString("refresh_token"), System.currentTimeMillis() + o.optLong("expires_in", 3600) * 1000,
                u?.str("id") ?: old?.uid ?: "", u?.str("email") ?: old?.email ?: "",
            ),
        )
        return true
    }

    suspend fun bytes(method: String, url: String, body: RequestBody?, headers: Map<String, String> = emptyMap()): Pair<Int, ByteArray> =
        withContext(Dispatchers.IO) {
            val b = Request.Builder().url(url).method(method, body)
            headers.forEach { (k, v) -> b.header(k, v) }
            http.newCall(b.build()).execute().use { it.code to (it.body?.bytes() ?: ByteArray(0)) }
        }

    private fun errorText(code: Int, text: String): String = try {
        val o = JSONObject(text)
        val m = o.str("message") ?: o.str("msg") ?: o.str("error_description") ?: o.str("error") ?: "Erreur $code"
        when {
            m.contains("Invalid login credentials") -> "E-mail ou mot de passe incorrect"
            m.contains("Email not confirmed") -> "Confirme d'abord ton adresse e-mail"
            m.contains("already registered") -> "Un compte existe déjà avec cet e-mail"
            m.contains("Password should be") -> "Mot de passe trop court"
            m.contains("expired or is invalid") -> "Code incorrect ou expiré"
            m.contains("Request rate limit") -> "Doucement sur les essais ! Attends quelques minutes avant de recommencer."
            m.contains("only request this after") || m.contains("rate limit") -> "Trop de demandes, réessaie dans quelques minutes"
            m.contains("Error sending") -> "L'e-mail n'a pas pu partir, réessaie plus tard"
            m.contains("different from the old") -> "Choisis un mot de passe différent de l'ancien"
            m.contains("row-level security") -> "Tu n'as pas la permission de faire ça"
            else -> m
        }
    } catch (e: Exception) {
        "Erreur $code"
    }

    private suspend fun send(method: String, path: String, body: Any?, headers: Map<String, String>): String {
        val rb = body?.toString()?.toRequestBody(JSON) ?: if (method == "GET") null else if (method == "DELETE") null else "".toRequestBody(JSON)
        val (code, raw) = bytes(method, Cfg.URL + path, rb, headers)
        val text = String(raw)
        if (code !in 200..299) throw ApiError(errorText(code, text), code)
        return text
    }

    private suspend fun auth(path: String, body: JSONObject, bearer: String? = null): JSONObject {
        val h = mutableMapOf("apikey" to Cfg.KEY)
        if (bearer != null) h["Authorization"] = "Bearer $bearer"
        val t = send("POST", "/auth/v1/$path", body, h)
        return if (t.isBlank()) JSONObject() else JSONObject(t)
    }

    /** Jeton valide, renouvelé si besoin. */
    suspend fun token(): String {
        val s = session ?: throw ApiError("Non connecté", 401)
        if (s.exp - System.currentTimeMillis() > 60_000) return s.access
        return lock.withLock {
            val cur = session ?: throw ApiError("Non connecté", 401)
            if (cur.exp - System.currentTimeMillis() > 60_000) return@withLock cur.access
            try {
                adopt(auth("token?grant_type=refresh_token", obj("refresh_token" to cur.refresh)))
            } catch (e: ApiError) {
                if (e.code in 400..403) {
                    save(null)
                    throw ApiError("Session expirée, reconnecte-toi", 401)
                }
                throw e
            }
            val t = session!!.access
            withContext(Dispatchers.Main) { RT.tokenChanged(t) }
            t
        }
    }

    /** Identifiant du facteur à vérifier si la double authentification est active, sinon null. */
    suspend fun login(email: String, pass: String): String? {
        val o = auth("token?grant_type=password", obj("email" to email, "password" to pass))
        val f = o.optJSONObject("user")?.optJSONArray("factors")?.objs()
            ?.firstOrNull { it.str("status") == "verified" && it.str("factor_type") == "totp" }
        if (f != null) {
            pendingMfa = o.getString("access_token")
            return f.getString("id")
        }
        adopt(o)
        return null
    }

    private var pendingMfa: String? = null

    suspend fun mfa(factor: String, code: String) {
        val t = pendingMfa
        val ch = auth("factors/$factor/challenge", JSONObject(), t).getString("id")
        adopt(auth("factors/$factor/verify", obj("challenge_id" to ch, "code" to code), t))
        pendingMfa = null
    }

    suspend fun signup(email: String, pass: String, name: String): Boolean {
        val o = auth("signup?redirect_to=" + enc(Cfg.WEB), obj("email" to email, "password" to pass, "data" to obj("username" to name)))
        if (o.str("access_token") == null && o.optJSONArray("identities")?.length() == 0) throw ApiError("Un compte existe déjà avec cet e-mail")
        return adopt(o)
    }

    /** Confirme un nouveau compte avec le code reçu par e-mail. */
    suspend fun verifySignup(email: String, code: String) {
        adopt(auth("verify", obj("type" to "signup", "email" to email, "token" to code)))
    }

    suspend fun resend(email: String) {
        auth("resend", obj("type" to "signup", "email" to email))
    }

    /** Session ouverte par un code de récupération, gardée à part tant que le nouveau mot de passe n'est pas choisi. */
    private var held: JSONObject? = null

    /** Renvoie le facteur à vérifier si la double authentification est active, sinon null. */
    suspend fun verifyRecovery(email: String, code: String): String? {
        val o = auth("verify", obj("type" to "recovery", "email" to email, "token" to code))
        held = o
        return o.optJSONObject("user")?.optJSONArray("factors")?.objs()
            ?.firstOrNull { it.str("status") == "verified" && it.str("factor_type") == "totp" }?.getString("id")
    }

    suspend fun recoveryMfa(factor: String, code: String) {
        val t = held?.str("access_token") ?: throw ApiError("Session expirée, reconnecte-toi", 401)
        val ch = auth("factors/$factor/challenge", JSONObject(), t).getString("id")
        held = auth("factors/$factor/verify", obj("challenge_id" to ch, "code" to code), t)
    }

    suspend fun newPassword(pass: String) {
        val o = held ?: throw ApiError("Session expirée, reconnecte-toi", 401)
        send("PUT", "/auth/v1/user", obj("password" to pass), mapOf("apikey" to Cfg.KEY, "Authorization" to "Bearer " + o.getString("access_token")))
        held = null
        adopt(o)
    }

    suspend fun recover(email: String) {
        auth("recover?redirect_to=" + enc(Cfg.WEB), obj("email" to email))
    }

    suspend fun checkPassword(pass: String): Boolean = try {
        auth("token?grant_type=password", obj("email" to session!!.email, "password" to pass))
        true
    } catch (e: ApiError) {
        if (e.code == 400) false else throw e
    }

    suspend fun authHeaders(): Map<String, String> = mapOf("apikey" to Cfg.KEY, "Authorization" to "Bearer " + token())

    private suspend fun rest(method: String, path: String, body: Any?, prefer: String? = null): String {
        val h = authHeaders().toMutableMap()
        if (prefer != null) h["Prefer"] = prefer
        return send(method, "/rest/v1/$path", body, h)
    }

    suspend fun select(table: String, query: String): List<JSONObject> = JSONArray(rest("GET", "$table?$query", null)).objs()

    suspend fun insert(table: String, row: Any): JSONObject? =
        JSONArray(rest("POST", table, row, "return=representation")).objs().firstOrNull()

    suspend fun add(table: String, row: Any) {
        rest("POST", table, row, "return=minimal")
    }

    suspend fun upsert(table: String, rows: Any, conflict: String, ignore: Boolean = false) {
        rest("POST", "$table?on_conflict=$conflict", rows, (if (ignore) "resolution=ignore-duplicates" else "resolution=merge-duplicates") + ",return=minimal")
    }

    suspend fun update(table: String, query: String, body: JSONObject) {
        rest("PATCH", "$table?$query", body, "return=minimal")
    }

    suspend fun delete(table: String, query: String) {
        rest("DELETE", "$table?$query", null, "return=minimal")
    }

    suspend fun rpc(name: String, vararg args: Pair<String, Any?>): Any? {
        val t = rest("POST", "rpc/$name", obj(*args))
        return if (t.isBlank()) null else JSONTokener(t).nextValue()
    }

    /** Message temps réel ponctuel (appels), sans avoir à rejoindre le canal. */
    suspend fun broadcast(topic: String, event: String, payload: JSONObject) {
        val body = obj("messages" to JSONArray().put(obj("topic" to topic, "event" to event, "payload" to payload, "private" to false)))
        send("POST", "/realtime/v1/api/broadcast", body, authHeaders())
    }
}
