package tc.gt.lapid

import android.content.Context

object Prefs {
    private fun p(c: Context) = c.getSharedPreferences("lapid", Context.MODE_PRIVATE)

    fun token(c: Context): String? = p(c).getString("fcm", null)
    fun setToken(c: Context, t: String) = p(c).edit().putString("fcm", t).apply()

    fun bump(c: Context, key: String): Int {
        val n = p(c).getInt(key, 0) + 1
        p(c).edit().putInt(key, n).apply()
        return n
    }

    fun clear(c: Context, key: String) = p(c).edit().remove(key).apply()

    fun clearPrefix(c: Context, prefix: String) {
        val e = p(c).edit()
        p(c).all.keys.filter { it.startsWith(prefix) }.forEach { e.remove(it) }
        e.apply()
    }

    fun once(c: Context, key: String): Boolean {
        if (p(c).getBoolean(key, false)) return false
        p(c).edit().putBoolean(key, true).apply()
        return true
    }
}
