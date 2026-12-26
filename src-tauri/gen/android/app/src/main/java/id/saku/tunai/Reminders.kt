package id.saku.tunai

import android.app.*
import android.content.*
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.tauri.plugin.JSObject
import java.util.Calendar

fun shortcut(context: Context, code: Int, route: String): PendingIntent {
    val intent=Intent(context, MainActivity::class.java)
        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        .putExtra("shortcut",route)
    return PendingIntent.getActivity(context,code,intent,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}

object Reminders {
    const val DUE="id.saku.tunai.DAILY"
    private const val CHANNEL="daily"
    private fun prefs(c: Context)=c.getSharedPreferences("reminders",Context.MODE_PRIVATE)
    private fun time(c: Context)=prefs(c).getString("time","").orEmpty()
    private fun available(c: Context): Boolean {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm=c.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(CHANNEL,"Pengingat harian",NotificationManager.IMPORTANCE_DEFAULT))
            if (nm.getNotificationChannel(CHANNEL)?.importance==NotificationManager.IMPORTANCE_NONE) return false
        }
        return NotificationManagerCompat.from(c).areNotificationsEnabled()
    }
    fun status(c: Context)=JSObject().apply {
        put("time",time(c))
        put("allowed",available(c))
    }
    fun set(c: Context, value: String) {
        require(value.isEmpty() || Regex("([01][0-9]|2[0-3]):[0-5][0-9]").matches(value))
        if (value.isNotEmpty()) require(available(c)) { "Izinkan notifikasi Saku di pengaturan Android." }
        prefs(c).edit().putString("time",value).apply()
        schedule(c)
        if (value.isEmpty()) NotificationManagerCompat.from(c).cancel(70)
    }
    fun schedule(c: Context) {
        val alarm=c.getSystemService(AlarmManager::class.java)
        val intent=Intent(c,ReminderReceiver::class.java).setAction(DUE)
        val receiver=PendingIntent.getBroadcast(c,70,intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val value=time(c)
        if (value.isEmpty()) { alarm.cancel(receiver); return }
        val next=Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY,value.take(2).toInt())
            set(Calendar.MINUTE,value.takeLast(2).toInt())
            set(Calendar.SECOND,0)
            set(Calendar.MILLISECOND,0)
            if (timeInMillis<=System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR,1)
        }
        alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.timeInMillis,receiver)
    }
    @android.annotation.SuppressLint("MissingPermission")
    fun notifyNow(c: Context) {
        if (!available(c)) return
        val note=NotificationCompat.Builder(c,CHANNEL)
            .setSmallIcon(R.drawable.saku_note)
            .setContentTitle("Sudah catat belanja hari ini?")
            .setContentText("Cek isi dompet dan catat pengeluaran yang terlewat.")
            .setContentIntent(shortcut(c,3,"check"))
            .addAction(R.drawable.saku_note,"Catat",shortcut(c,4,"out"))
            .setAutoCancel(true).build()
        NotificationManagerCompat.from(c).notify(70,note)
    }
}
class ReminderReceiver: BroadcastReceiver() {
    override fun onReceive(context:Context, intent:Intent) {
        Reminders.schedule(context)
        if (intent.action==Reminders.DUE && Reminders.status(context).optString("time").isNotEmpty()) Reminders.notifyNow(context)
    }
}
