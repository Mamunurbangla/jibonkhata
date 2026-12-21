package app.jibonkhata.usage

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class SupaException(val code: Int, msg: String) : IOException(msg)

/** Supabase-এর সাথে কথা বলার ছোট্ট ক্লায়েন্ট (লগইন, টোকেন নবায়ন, ডেটা পাঠানো) */
class Supa(ctx: Context) {
    private val prefs = ctx.getSharedPreferences("jk", Context.MODE_PRIVATE)

    val email: String get() = prefs.getString("email", "") ?: ""
    val userId: String get() = prefs.getString("uid", "") ?: ""
    val loggedIn: Boolean get() = prefs.getString("refresh", null) != null

    private fun call(method: String, path: String, body: String?, token: String?, extra: Map<String, String> = emptyMap()): String {
        val c = URL(Config.SUPABASE_URL + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 20000
            c.readTimeout = 30000
            c.setRequestProperty("apikey", Config.SUPABASE_KEY)
            c.setRequestProperty("Authorization", "Bearer " + (token ?: Config.SUPABASE_KEY))
            c.setRequestProperty("Content-Type", "application/json")
            extra.forEach { (k, v) -> c.setRequestProperty(k, v) }
            if (body != null) {
                c.doOutput = true
                c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = c.responseCode
            val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code !in 200..299) {
                val msg = try {
                    val j = JSONObject(text); j.optString("msg", j.optString("message", j.optString("error_description", text)))
                } catch (e: Exception) { text }
                throw SupaException(code, msg)
            }
            return text
        } finally {
            c.disconnect()
        }
    }

    private fun saveSession(j: JSONObject) {
        val user = j.optJSONObject("user")
        prefs.edit()
            .putString("access", j.getString("access_token"))
            .putString("refresh", j.getString("refresh_token"))
            .putLong("exp", System.currentTimeMillis() + j.optLong("expires_in", 3600) * 1000)
            .apply {
                if (user != null) {
                    putString("uid", user.getString("id"))
                    putString("email", user.optString("email"))
                }
            }
            .apply()
    }

    fun login(email: String, password: String) {
        val body = JSONObject().put("email", email).put("password", password).toString()
        saveSession(JSONObject(call("POST", "/auth/v1/token?grant_type=password", body, null)))
    }

    fun logout() {
        prefs.edit().clear().apply()
    }

    @Synchronized
    private fun token(): String {
        val access = prefs.getString("access", null)
        if (access != null && System.currentTimeMillis() < prefs.getLong("exp", 0) - 120_000) return access
        val refresh = prefs.getString("refresh", null) ?: throw SupaException(401, "লগইন নেই")
        val body = JSONObject().put("refresh_token", refresh).toString()
        try {
            saveSession(JSONObject(call("POST", "/auth/v1/token?grant_type=refresh_token", body, null)))
        } catch (e: SupaException) {
            if (e.code == 400 || e.code == 401) logout()
            throw e
        }
        return prefs.getString("access", null)!!
    }

    /** এক দিনের অ্যাপ-ব্যবহার একসাথে পাঠায় (একই দিন-অ্যাপ থাকলে হালনাগাদ করে) */
    fun upsertUsage(rows: JSONArray) {
        if (rows.length() == 0) return
        call(
            "POST", "/rest/v1/jk_usage?on_conflict=user_id,device,day,pkg", rows.toString(), token(),
            mapOf("Prefer" to "resolution=merge-duplicates,return=minimal")
        )
    }
}
