package id.saku.tunai

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import java.util.Date
import java.util.Locale
import java.text.SimpleDateFormat
import org.json.JSONObject

class SakuWidget : AppWidgetProvider() {
    companion object {
        fun sync(c: Context, data: String) {
            val obj = JSONObject(data)
            val date=obj.getString("day")
            require(date.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}")))
            val count=obj.getInt("count")
            require(count>=0)
            c.getSharedPreferences("widget",Context.MODE_PRIVATE).edit()
                .putString("day",date).putInt("count",count).apply()
            val manager=AppWidgetManager.getInstance(c)
            SakuWidget().onUpdate(c,manager,manager.getAppWidgetIds(ComponentName(c,SakuWidget::class.java)))
        }
    }
    override fun onUpdate(context:Context, manager:AppWidgetManager, ids:IntArray) {
        val prefs=context.getSharedPreferences("widget",Context.MODE_PRIVATE)
        val today=SimpleDateFormat("yyyy-MM-dd",Locale.US).format(Date())
        val n=if (prefs.getString("day","")==today) prefs.getInt("count",0) else 0
        for (id in ids) {
            val views=RemoteViews(context.packageName,R.layout.saku_widget)
            views.setTextViewText(R.id.hint, if(n==0) "Belum ada catatan" else "$n pengeluaran tercatat")
            views.setOnClickPendingIntent(R.id.expense,shortcut(context,1,"out"))
            views.setOnClickPendingIntent(R.id.wallet,shortcut(context,2,"check"))
            views.setOnClickPendingIntent(R.id.summary,shortcut(context,5,"calendar"))
            manager.updateAppWidget(id,views)
        }
    }
}