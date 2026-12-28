package id.saku.tunai

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import android.content.pm.PackageManager
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class Request {
    var action: String = ""
    var payload: String = ""
}

@TauriPlugin
class SakuPlugin(private val host: Activity) : Plugin(host) {
    @Command
    fun perform(invoke: Invoke) {
        val arg = invoke.parseArgs(Request::class.java)
        val screen = host as MainActivity
        screen.runOnUiThread {
            try {
                if (screen.appLock.locked && arg.action in setOf("pdf","xlsx","scan","export","import","logout","email","google","share","updateInstall","lockChange","notifications","pin","allow")) {
                    invoke.reject("Buka kunci Saku dulu.")
                    return@runOnUiThread
                }
                when (arg.action) {
                    "lockStatus" -> invoke.resolve(screen.appLock.status())
                    "lockChange" -> screen.appLock.change(arg.payload == "true",invoke)
                    "updateStatus","updateCheck","updateAuto","updateDownload","updateInstall","updateCancel","updateToggle","updateLater",
                    "account","email","google","logout","insight","syncOpen","syncPoll","syncWrite","syncStop" -> Cloud.run(screen,arg,invoke)
                    "widget" -> { SakuWidget.sync(screen,arg.payload); invoke.resolve() }
                    "share" -> Share.recap(screen,arg.payload,invoke)
                    "haptic" -> {
                        screen.window.decorView.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY)
                        invoke.resolve()
                    }
                    "scan" -> screen.scan(invoke,arg.payload=="camera")
                    "pdf","xlsx" -> screen.report(invoke,arg.payload,arg.action)
                    "export" -> screen.file(invoke,arg.payload)
                    "import" -> screen.file(invoke,null)
                    "status" -> invoke.resolve(Reminders.status(screen))
                    "shortcut" -> {
                        val result = JSObject()
                        result.put("shortcut",screen.shortcut)
                        screen.shortcut = ""
                        invoke.resolve(result)
                    }
                    "allow" -> {
                        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(screen,android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) screen.ask(invoke)
                        else invoke.resolve(Reminders.status(screen))
                    }
                    "notifications" -> {
                        if (Build.VERSION.SDK_INT >= 26) screen.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,screen.packageName))
                        else screen.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+screen.packageName)))
                        invoke.resolve()
                    }
                    "remind" -> {
                        Reminders.set(screen,arg.payload)
                        invoke.resolve(Reminders.status(screen))
                    }
                    "test" -> { Reminders.notifyNow(screen); invoke.resolve() }
                    "pin" -> {
                        val manager = AppWidgetManager.getInstance(screen)
                        val ok = Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported &&
                            manager.requestPinAppWidget(ComponentName(screen,when(arg.payload){"small"->SmallWidget::class.java;"large"->LargeWidget::class.java;else->SakuWidget::class.java}),null,null)
                        invoke.resolve(JSObject().apply { put("requested",ok) })
                    }
                    else -> invoke.reject("Perintah tidak tersedia.")
                }
            } catch (e:Exception) { invoke.reject(e.message ?: "Periksa pengaturan Android.") }
        }
    }
}
