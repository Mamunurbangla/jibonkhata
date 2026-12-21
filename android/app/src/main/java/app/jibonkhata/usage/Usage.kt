package app.jibonkhata.usage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

data class AppUse(val pkg: String, val label: String, val ms: Long, val opens: Int)

/** ফোনের নিজস্ব হিসাব (UsageStatsManager) থেকে কোন অ্যাপ কতক্ষণ সামনে ছিল তা বের করে */
object Usage {
    // ইভেন্টের ধরন (পুরোনো ও নতুন নাম একই সংখ্যা)
    private const val RESUMED = 1        // MOVE_TO_FOREGROUND / ACTIVITY_RESUMED
    private const val PAUSED = 2         // MOVE_TO_BACKGROUND / ACTIVITY_PAUSED
    private const val STOPPED = 23       // ACTIVITY_STOPPED
    private const val SCREEN_OFF = 16    // SCREEN_NON_INTERACTIVE
    private const val KEYGUARD = 17      // KEYGUARD_SHOWN
    private const val SHUTDOWN = 26      // DEVICE_SHUTDOWN

    fun hasPermission(ctx: Context): Boolean {
        val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        @Suppress("DEPRECATION")
        val mode = if (Build.VERSION.SDK_INT >= 29)
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        else ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun deviceName(): String {
        val m = Build.MODEL ?: "Android"
        val b = Build.MANUFACTURER ?: ""
        return if (m.startsWith(b, ignoreCase = true)) m else "$b $m".trim()
    }

    fun dayStart(daysAgo: Int): Long = Calendar.getInstance().apply {
        add(Calendar.DAY_OF_YEAR, -daysAgo)
        set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    fun dayKey(start: Long): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(start)

    private fun ignored(ctx: Context): Set<String> {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val launchers = ctx.packageManager.queryIntentActivities(home, 0).map { it.activityInfo.packageName }
        return (launchers + listOf(ctx.packageName, "android", "com.android.systemui")).toSet()
    }

    fun label(ctx: Context, pkg: String): String = try {
        val pm = ctx.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, PackageManager.GET_META_DATA)).toString()
    } catch (e: Exception) { pkg }

    /** [start, end) সময়ের মধ্যে প্রতিটি অ্যাপ কত মিলিসেকেন্ড সামনে ছিল */
    fun forRange(ctx: Context, start: Long, end: Long): List<AppUse> {
        val usm = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val stop = minOf(end, System.currentTimeMillis())
        if (stop <= start) return emptyList()
        val events = usm.queryEvents(start, stop)
        val ms = HashMap<String, Long>()
        val opens = HashMap<String, Int>()
        var cur: String? = null
        var curStart = 0L
        var lastEndPkg: String? = null
        var lastEndAt = 0L
        var seenAny = false
        val e = UsageEvents.Event()

        fun close(at: Long) {
            val p = cur ?: return
            if (at > curStart) ms[p] = (ms[p] ?: 0L) + (at - curStart)
            lastEndPkg = p; lastEndAt = at; cur = null
        }

        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val t = e.timeStamp.coerceIn(start, stop)
            val pkg = e.packageName ?: continue
            when (e.eventType) {
                RESUMED -> {
                    if (cur != pkg) {
                        close(t)
                        cur = pkg; curStart = t
                        // একই অ্যাপের ভেতরে পাতা বদলালে নতুন করে "খোলা" গুনি না
                        if (!(lastEndPkg == pkg && t - lastEndAt < 2000)) opens[pkg] = (opens[pkg] ?: 0) + 1
                    }
                    seenAny = true
                }
                PAUSED, STOPPED -> {
                    if (cur == pkg) close(t)
                    else if (cur == null && !seenAny) {
                        // দিনের শুরু থেকেই অ্যাপটি খোলা ছিল
                        ms[pkg] = (ms[pkg] ?: 0L) + (t - start)
                        lastEndPkg = pkg; lastEndAt = t
                    }
                    seenAny = true
                }
                SCREEN_OFF, KEYGUARD, SHUTDOWN -> { close(t); seenAny = true }
            }
        }
        close(stop)

        val skip = ignored(ctx)
        return ms.filter { it.key !in skip && it.value >= 5000 }
            .map { (p, v) -> AppUse(p, label(ctx, p), v, opens[p] ?: 0) }
            .sortedByDescending { it.ms }
    }

    fun forDay(ctx: Context, daysAgo: Int): List<AppUse> {
        val s = dayStart(daysAgo)
        return forRange(ctx, s, dayStart(daysAgo - 1))
    }

    /** শেষ কয়েক দিনের হিসাব Supabase-এ পাঠায় */
    fun sync(ctx: Context, days: Int) {
        val supa = Supa(ctx)
        if (!supa.loggedIn || !hasPermission(ctx)) return
        val device = deviceName()
        val now = System.currentTimeMillis()
        for (d in days - 1 downTo 0) {
            val start = dayStart(d)
            val rows = JSONArray()
            forDay(ctx, d).forEach { u ->
                rows.put(
                    JSONObject()
                        .put("user_id", supa.userId)
                        .put("device", device)
                        .put("day", dayKey(start))
                        .put("pkg", u.pkg)
                        .put("app", u.label)
                        .put("secs", u.ms / 1000)
                        .put("opens", u.opens)
                        .put("updated_at", java.time.Instant.ofEpochMilli(now).toString())
                )
            }
            supa.upsertUsage(rows)
        }
        ctx.getSharedPreferences("jk", Context.MODE_PRIVATE).edit().putLong("lastSync", now).apply()
    }
}
