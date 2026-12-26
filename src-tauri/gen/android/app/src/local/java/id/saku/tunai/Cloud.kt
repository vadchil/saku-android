package id.saku.tunai

import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject

object Cloud {
    fun run(screen: MainActivity, req: Request, call: Invoke) {
        if (req.action == "account") call.resolve(JSObject().apply { put("enabled",false) })
        else call.reject("Firebase belum dikonfigurasi untuk versi ini.")
    }
}