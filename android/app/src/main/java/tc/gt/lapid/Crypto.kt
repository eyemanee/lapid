package tc.gt.lapid

import android.util.Base64
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.math.BigInteger
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPrivateKeySpec
import java.security.spec.ECPublicKeySpec
import java.util.concurrent.ConcurrentHashMap
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Chiffrement de bout en bout, compatible octet pour octet avec index.html :
 * ECDH P-256, HKDF-SHA256, AES-256-GCM, sauvegarde de la clé privée protégée par PBKDF2.
 * Format : e2e1:d:-:<iv>.<chiffré> (MP) ou e2e1:g:<idClé>:<iv>.<chiffré> (salon).
 */
object E2E {
    private const val ITER = 310000
    private val rnd = SecureRandom()

    class Grp(val kid: String, val raw: ByteArray)

    var ready by mutableStateOf(false)
        private set
    var hasBackup by mutableStateOf(true)
        private set

    private var priv: PrivateKey? = null
    private val grp = ConcurrentHashMap<String, Grp>()
    private val miss = ConcurrentHashMap<String, Long>()
    private val dm = ConcurrentHashMap<String, Pair<String, ByteArray>>()
    private val lock = Mutex()

    private val params by lazy {
        val g = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }
        (g.generateKeyPair().public as ECPublicKey).params
    }

    private fun u64(b: ByteArray) = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    private fun big(s: String) = BigInteger(1, Base64.decode(s, Base64.URL_SAFE or Base64.NO_PADDING))
    private fun fix(n: BigInteger): ByteArray {
        val b = n.toByteArray()
        return if (b.size >= 32) b.copyOfRange(b.size - 32, b.size) else ByteArray(32 - b.size) + b
    }

    private fun aesEnc(key: ByteArray, data: ByteArray, ad: String): String {
        val iv = ByteArray(12).also { rnd.nextBytes(it) }
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
        c.updateAAD(ad.toByteArray())
        return b64(iv) + "." + b64(c.doFinal(data))
    }

    private fun aesDec(key: ByteArray, s: String, ad: String): ByteArray {
        val p = s.split(".")
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, unb64(p[0])))
        c.updateAAD(ad.toByteArray())
        return c.doFinal(unb64(p[1]))
    }

    private fun hmac(key: ByteArray, data: ByteArray) =
        Mac.getInstance("HmacSHA256").apply { init(SecretKeySpec(key, "HmacSHA256")) }.doFinal(data)

    private fun kek(pass: String, salt: ByteArray, iter: Int): ByteArray =
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pass.toCharArray(), salt, iter, 256)).encoded

    private fun pairKey(pub: JSONObject, salt: String): ByteArray {
        val p = KeyFactory.getInstance("EC")
            .generatePublic(ECPublicKeySpec(ECPoint(big(pub.getString("x")), big(pub.getString("y"))), params))
        val z = KeyAgreement.getInstance("ECDH").apply { init(priv); doPhase(p, true) }.generateSecret()
        val prk = hmac(salt.toByteArray(), z)
        return hmac(prk, "lapid-e2e-v1".toByteArray() + 1)
    }

    private suspend fun adopt(jwk: JSONObject) {
        val uid = Api.uid
        priv = withContext(Dispatchers.Default) {
            KeyFactory.getInstance("EC").generatePrivate(ECPrivateKeySpec(big(jwk.getString("d")), params))
        }
        dm.clear()
        Vault.put("jwk:$uid", jwk.toString())
        val pub = obj("kty" to "EC", "crv" to "P-256", "x" to jwk.getString("x"), "y" to jwk.getString("y"))
        val cur = Api.select("profiles", "select=public_key&id=eq.$uid").firstOrNull()?.optJSONObject("public_key")
        if (cur?.str("x") != pub.str("x") || cur?.str("y") != pub.str("y")) {
            Api.update("profiles", "id=eq.$uid", obj("public_key" to pub))
        }
        ready = true
    }

    private suspend fun backup() = Api.select("lapid_key_backups", "select=*&user_id=eq.${Api.uid}").firstOrNull()

    private suspend fun openBackup(b: JSONObject, pass: String): JSONObject? = withContext(Dispatchers.Default) {
        try {
            val k = kek(pass, unb64(b.getString("salt")), b.optInt("iterations", ITER))
            JSONObject(String(aesDec(k, b.getString("wrapped"), "backup:" + Api.uid)))
        } catch (e: Exception) {
            null
        }
    }

    /** Mot de passe tout juste réinitialisé : la sauvegarde des clés est reprotégée avec lui dès qu'elle est ouverte. */
    var newPass: String? = null

    private suspend fun rewrap(jwk: JSONObject) {
        val p = newPass ?: return
        val uid = Api.uid
        val row = withContext(Dispatchers.Default) {
            val salt = ByteArray(16).also { rnd.nextBytes(it) }
            obj("user_id" to uid, "wrapped" to aesEnc(kek(p, salt, ITER), jwk.toString().toByteArray(), "backup:$uid"), "salt" to b64(salt), "iterations" to ITER)
        }
        try {
            Api.upsert("lapid_key_backups", row, "user_id")
            newPass = null
        } catch (e: ApiError) {
            Log.w(TAG, "sauvegarde des clés", e)
        }
    }

    /** Crée de nouvelles clés et remplace les anciennes. */
    suspend fun create(pass: String) {
        val uid = Api.uid
        val (jwk, row) = withContext(Dispatchers.Default) {
            val kp = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
            val w = (kp.public as ECPublicKey).w
            val j = obj(
                "kty" to "EC", "crv" to "P-256", "x" to u64(fix(w.affineX)), "y" to u64(fix(w.affineY)),
                "d" to u64(fix((kp.private as ECPrivateKey).s)),
            )
            val salt = ByteArray(16).also { rnd.nextBytes(it) }
            j to obj(
                "user_id" to uid, "wrapped" to aesEnc(kek(pass, salt, ITER), j.toString().toByteArray(), "backup:$uid"),
                "salt" to b64(salt), "iterations" to ITER,
            )
        }
        Api.upsert("lapid_key_backups", row, "user_id")
        Api.delete("lapid_key_shares", "user_id=eq.$uid")
        grp.clear()
        miss.clear()
        adopt(jwk)
    }

    /** Charge les clés de cet appareil ; avec le mot de passe, ouvre la sauvegarde ou crée les clés. */
    suspend fun init(pass: String?): Boolean {
        if (ready) return true
        val uid = Api.uid
        val pk = Api.select("profiles", "select=public_key&id=eq.$uid").firstOrNull()?.optJSONObject("public_key")
        val local = Vault.get("jwk:$uid")?.let { JSONObject(it) }
        if (local != null && pk != null && local.str("x") == pk.str("x")) {
            adopt(local)
            rewrap(local)
            return true
        }
        val b = backup()
        hasBackup = b != null
        if (pass == null) return false
        if (b == null) {
            create(pass)
            return true
        }
        val j = openBackup(b, pass) ?: return false
        adopt(j)
        rewrap(j)
        return true
    }

    /** Charge la clé déjà présente sur l'appareil sans réseau (réponse depuis une notification). */
    suspend fun initLocal() {
        if (priv != null) return
        val j = Vault.get("jwk:" + Api.uid)?.let { JSONObject(it) } ?: return
        priv = withContext(Dispatchers.Default) {
            KeyFactory.getInstance("EC").generatePrivate(ECPrivateKeySpec(big(j.getString("d")), params))
        }
    }

    fun reset() {
        newPass = null
        priv = null
        ready = false
        grp.clear()
        dm.clear()
        miss.clear()
    }

    private suspend fun pubOf(uid: String) = Api.select("profiles", "select=public_key&id=eq.$uid").firstOrNull()?.optJSONObject("public_key")

    private suspend fun dmKey(conv: String, other: String, fresh: Boolean): ByteArray? {
        if (priv == null) return null
        if (!fresh) dm[conv]?.let { return it.second }
        val p = pubOf(other) ?: return null
        dm[conv]?.let { if (it.first == p.str("x")) return it.second }
        val k = withContext(Dispatchers.Default) { pairKey(p, "dm:$conv") }
        dm[conv] = p.getString("x") to k
        return k
    }

    private suspend fun wrapFor(sid: String, g: Grp, uids: List<String>) {
        if (uids.isEmpty()) return
        val rows = JSONArray()
        for (p in Api.select("profiles", "select=id,public_key&id=in.(${uids.joinToString(",")})")) {
            val pk = p.optJSONObject("public_key") ?: continue
            val id = p.getString("id")
            val w = withContext(Dispatchers.Default) { aesEnc(pairKey(pk, "share:$sid:$id"), g.raw, g.kid) }
            rows.put(obj("scope" to sid, "user_id" to id, "key_id" to g.kid, "wrapped" to w, "from_user" to Api.uid))
        }
        if (rows.length() > 0) Api.upsert("lapid_key_shares", rows, "scope,user_id", ignore = true)
    }

    suspend fun groupKey(sid: String, create: Boolean): Grp? {
        grp[sid]?.let { return it }
        if (priv == null) return null
        if (!create && (miss[sid] ?: 0) > System.currentTimeMillis() - 5000) return null
        return lock.withLock {
            grp[sid]?.let { return@withLock it }
            val kid = Api.select("lapid_group_keys", "select=key_id&scope=eq.$sid").firstOrNull()?.str("key_id")
            val g = if (kid != null) unwrap(sid, kid) else if (create) fresh(sid) else null
            if (g == null) miss[sid] = System.currentTimeMillis() else grp[sid] = g
            g
        }
    }

    private suspend fun fresh(sid: String): Grp? {
        val kid = b64(ByteArray(9).also { rnd.nextBytes(it) }).filter { it.isLetterOrDigit() }
        val g = Grp(kid, ByteArray(32).also { rnd.nextBytes(it) })
        try {
            Api.add("lapid_group_keys", obj("scope" to sid, "key_id" to kid))
        } catch (e: ApiError) {
            return null
        }
        wrapFor(sid, g, listOf(Api.uid))
        return g
    }

    private suspend fun unwrap(sid: String, kid: String): Grp? {
        val me = Api.uid
        val sh = Api.select("lapid_key_shares", "select=*&scope=eq.$sid&user_id=eq.$me").firstOrNull() ?: return null
        if (sh.str("key_id") == kid) {
            val pk = pubOf(sh.getString("from_user")) ?: return null
            try {
                return withContext(Dispatchers.Default) { Grp(kid, aesDec(pairKey(pk, "share:$sid:$me"), sh.getString("wrapped"), kid)) }
            } catch (e: Exception) {
                Log.w(TAG, "clé de serveur illisible", e)
            }
        }
        Api.delete("lapid_key_shares", "scope=eq.$sid&user_id=eq.$me")
        return null
    }

    /** Transmet la clé du serveur aux membres qui ne l'ont pas encore. */
    suspend fun share(sid: String) {
        val g = groupKey(sid, false) ?: return
        val have = Api.select("lapid_key_shares", "select=user_id&scope=eq.$sid").map { it.getString("user_id") }.toSet()
        val want = Api.select("server_members", "select=user_id&server_id=eq.$sid").map { it.getString("user_id") }
        wrapFor(sid, g, want.filter { it !in have })
    }

    fun forget(sid: String) {
        grp.remove(sid)
        miss.remove(sid)
    }

    /** Chiffre un message. sid = serveur pour un salon, other = destinataire pour un MP. */
    suspend fun seal(cid: String, sid: String?, other: String?, text: String?, image: String?): String {
        if (priv == null) throw ApiError("Chiffrement verrouillé : entre ton mot de passe pour le déverrouiller")
        val body = obj("t" to text?.ifEmpty { null }, "i" to image).toString().toByteArray()
        if (sid == null) {
            val k = dmKey(cid, other!!, true) ?: throw ApiError("Cette personne n'a pas encore activé le chiffrement (elle doit se reconnecter une fois)")
            return "e2e1:d:-:" + aesEnc(k, body, "dm:$cid")
        }
        val g = groupKey(sid, true) ?: throw ApiError("Clé du serveur en attente : un membre qui la possède doit se connecter")
        return "e2e1:g:${g.kid}:" + aesEnc(g.raw, body, "ch:$cid")
    }

    class Opened(val text: String?, val image: String?, val locked: Boolean)

    suspend fun open(content: String, cid: String, sid: String?, other: String?): Opened {
        val p = content.split(":", limit = 4)
        if (p.size < 4) return Opened(null, null, true)
        suspend fun read(k: ByteArray, ad: String) = withContext(Dispatchers.Default) {
            val o = JSONObject(String(aesDec(k, p[3], ad)))
            Opened(o.str("t"), o.str("i"), false)
        }
        return try {
            if (p[1] == "d") {
                val o = other ?: return Opened(null, null, true)
                val k = dmKey(cid, o, false) ?: return Opened(null, null, true)
                try {
                    read(k, "dm:$cid")
                } catch (e: Exception) {
                    val k2 = dmKey(cid, o, true)
                    if (k2 == null || k2.contentEquals(k)) throw e
                    read(k2, "dm:$cid")
                }
            } else {
                val g = sid?.let { groupKey(it, false) }
                if (g == null || g.kid != p[2]) Opened(null, null, true) else read(g.raw, "ch:$cid")
            }
        } catch (e: Exception) {
            Opened(null, null, true)
        }
    }

    /** Pièces jointes : iv + AES-GCM avec une clé à usage unique, placée dans le message chiffré. */
    fun sealFile(data: ByteArray): Pair<ByteArray, String> {
        val k = ByteArray(32).also { rnd.nextBytes(it) }
        val iv = ByteArray(12).also { rnd.nextBytes(it) }
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(k, "AES"), GCMParameterSpec(128, iv))
        return (iv + c.doFinal(data)) to b64(k)
    }

    fun openFile(data: ByteArray, key: String): ByteArray {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, SecretKeySpec(unb64(key), "AES"), GCMParameterSpec(128, data, 0, 12))
        return c.doFinal(data, 12, data.size - 12)
    }
}
