package app.jibonkhata.usage

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private lateinit var root: LinearLayout
    private lateinit var supa: Supa
    private val ui = Handler(Looper.getMainLooper())
    private val ink = Color.parseColor("#111110")
    private val muted = Color.parseColor("#6b6b66")
    private val yellow = Color.parseColor("#FFE600")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        supa = Supa(this)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(28))
        }
        setContentView(ScrollView(this).apply { setBackgroundColor(Color.WHITE); addView(root) })
    }

    override fun onResume() {
        super.onResume()
        draw()
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun text(s: String, size: Float = 16f, color: Int = ink, bold: Boolean = false, top: Int = 8) =
        TextView(this).apply {
            text = s; textSize = size; setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(top) }
            root.addView(this)
        }

    private fun button(s: String, primary: Boolean = true, onClick: () -> Unit) =
        Button(this).apply {
            text = s; isAllCaps = false; textSize = 16f
            setTextColor(if (primary) ink else ink)
            setBackgroundColor(if (primary) yellow else Color.parseColor("#EEEEEA"))
            layoutParams = LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(12) }
            setOnClickListener { onClick() }
            root.addView(this)
        }

    private fun input(hint: String, type: Int) = EditText(this).apply {
        this.hint = hint; inputType = type; textSize = 17f
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10) }
        root.addView(this)
    }

    private fun header() {
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        row.addView(View(this).apply { setBackgroundColor(yellow); layoutParams = LinearLayout.LayoutParams(dp(18), dp(18)).apply { rightMargin = dp(10) } })
        row.addView(TextView(this).apply { text = "জীবনখাতা সময়"; textSize = 22f; setTextColor(ink); setTypeface(typeface, Typeface.BOLD) })
        root.addView(row)
        text("মোবাইলে কোন অ্যাপে কতক্ষণ কাটালেন, তা নিজে থেকে জীবনখাতায় চলে যায়।", 14f, muted)
    }

    private fun draw() {
        root.removeAllViews()
        header()
        if (!supa.loggedIn) drawLogin() else drawMain()
    }

    private fun drawLogin() {
        text("লগইন", 20f, bold = true, top = 24)
        text("জীবনখাতা ওয়েব অ্যাপে যে ইমেইল-পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলেছেন, সেটিই দিন।", 14f, muted)
        val email = input("ইমেইল", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        val pass = input("পাসওয়ার্ড", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        val msg = text("", 14f, muted)
        button("লগইন") {
            val e = email.text.toString().trim(); val p = pass.text.toString()
            if (e.isEmpty() || p.isEmpty()) { msg.text = "ইমেইল আর পাসওয়ার্ড দিন"; return@button }
            msg.text = "অপেক্ষা করুন…"
            Thread {
                val err = try { supa.login(e, p); null } catch (x: SupaException) {
                    if (x.message?.contains("invalid", true) == true) "ইমেইল বা পাসওয়ার্ড ভুল"
                    else if (x.message?.contains("confirm", true) == true) "ইমেইল এখনো নিশ্চিত করা হয়নি"
                    else "হয়নি: ${x.message}"
                } catch (x: Exception) { "ইন্টারনেট সংযোগ দেখুন" }
                ui.post {
                    if (err == null) { SyncWorker.schedule(this); draw(); syncNow(null) } else msg.text = err
                }
            }.start()
        }
    }

    private fun drawMain() {
        text("লগইন: ${supa.email}", 14f, muted, top = 16)
        val perm = Usage.hasPermission(this)
        if (!perm) {
            text("১টি ধাপ বাকি", 20f, bold = true, top = 24)
            text("কোন অ্যাপ কতক্ষণ চলল তা পড়ার জন্য ফোনের \"Usage access\" অনুমতি লাগবে। নিচের বোতাম চাপুন, তালিকা থেকে \"জীবনখাতা সময়\" বেছে অনুমতি চালু করুন, তারপর ফিরে আসুন।", 15f)
            button("অনুমতি দিন") { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
        } else {
            SyncWorker.schedule(this)
            val pm = getSystemService(POWER_SERVICE) as PowerManager
            if (!pm.isIgnoringBatteryOptimizations(packageName)) {
                text("পরামর্শ: ব্যাটারি সেভার যেন অ্যাপটি বন্ধ না করে, তাই \"জীবনখাতা সময়\"-কে ব্যাটারি অপ্টিমাইজেশনের বাইরে রাখুন (Don't optimize / No restrictions)।", 13f, muted, top = 16)
                button("ব্যাটারি সেটিং খুলুন", primary = false) {
                    try { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (e: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
                }
            }
            val last = getSharedPreferences("jk", MODE_PRIVATE).getLong("lastSync", 0)
            val status = text(if (last > 0) "শেষ সিঙ্ক: " + SimpleDateFormat("d MMM, h:mm a", Locale("bn")).format(Date(last)) + " · প্রতি ১৫ মিনিটে নিজে থেকে হয়" else "এখনো সিঙ্ক হয়নি", 14f, muted, top = 16)
            button("এখনই সিঙ্ক") { syncNow(status) }

            val list = Usage.forDay(this, 0)
            val total = list.sumOf { it.ms }
            text("আজ মোট: ${fmt(total)}", 20f, bold = true, top = 24)
            if (list.isEmpty()) text("আজ এখনো কিছু গোনা হয়নি।", 14f, muted)
            list.take(20).forEach { u ->
                text("${u.label} — ${fmt(u.ms)}" + if (u.opens > 0) " · ${bn(u.opens.toString())} বার" else "", 15f, top = 6)
            }
        }
        button("জীবনখাতায় রিপোর্ট দেখুন", primary = false) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Config.WEB_APP_URL))) }
        button("লগআউট", primary = false) { SyncWorker.cancel(this); supa.logout(); draw() }
    }

    private fun syncNow(status: TextView?) {
        status?.text = "সিঙ্ক হচ্ছে…"
        Thread {
            val err = try { Usage.sync(this, 7); null } catch (x: SupaException) {
                if (x.code == 404 || x.message?.contains("jk_usage") == true) "Supabase-এ jk_usage টেবিল নেই: supabase/usage.sql চালান"
                else "হয়নি: ${x.message}"
            } catch (x: Exception) { "ইন্টারনেট সংযোগ দেখুন" }
            ui.post { if (err == null) draw() else { status?.text = err; if (status == null) draw() } }
        }.start()
    }

    private fun bn(s: String) = s.map { if (it in '0'..'9') '০' + (it - '0') else it }.joinToString("")

    private fun fmt(ms: Long): String {
        val m = ms / 60000
        val h = m / 60
        return bn((if (h > 0) "$h ঘ " else "") + "${m % 60} মি")
    }
}
