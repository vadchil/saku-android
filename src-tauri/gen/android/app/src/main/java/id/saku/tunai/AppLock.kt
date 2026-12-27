package id.saku.tunai

import android.app.Dialog
import android.app.KeyguardManager
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.content.Intent
import android.view.Gravity
import android.view.WindowManager.LayoutParams.FLAG_SECURE
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.biometric.BiometricManager.Authenticators
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject

/** Local screen lock. Android owns authentication and enrollment, never the WebView. */
class AppLock(private val screen: MainActivity) {
    private val prefs = screen.getSharedPreferences("saku-lock", Context.MODE_PRIVATE)
    private val enabled get() = prefs.getBoolean("enabled",false)
    private val secure get() = screen.getSystemService(KeyguardManager::class.java).isDeviceSecure
    private var coverDialog: Dialog? = null
    private var lockHint: TextView? = null
    private var pending: Invoke? = null
    private var desired = false
    private var prompting = false
    private var resumed = false
    private var pendingUnlock = false
    private lateinit var prompt: BiometricPrompt
    var locked = false
        private set

    fun status() = JSObject().apply {
        put("enabled",enabled)
        put("secure",secure)
    }

    fun initialize() {
        prompt = BiometricPrompt(screen, ContextCompat.getMainExecutor(screen),
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    if (!prompting || screen.isDestroyed) return
                    prompting = false
                    val request = pending
                    pending = null
                    if (request != null) {
                        if (!prefs.edit().putBoolean("enabled",desired).commit()) {
                            request.reject("Pengaturan kunci belum tersimpan.")
                            return
                        }
                        if (desired) screen.window.addFlags(FLAG_SECURE)
                        else screen.window.clearFlags(FLAG_SECURE)
                        request.resolve(status())
                    }
                    if (resumed) reveal() else pendingUnlock = true
                }
                override fun onAuthenticationError(code: Int, message: CharSequence) {
                    if (prompting) fail("Verifikasi dibatalkan atau tidak tersedia. Coba lagi.")
                }
            })
        if (enabled) {
            screen.window.addFlags(FLAG_SECURE)
            cover()
        }
    }

    private fun fail(message: String) {
        prompting = false
        lockHint?.text = message
        pending?.reject(message)
        pending = null
    }

    fun change(value: Boolean, invoke: Invoke) {
        if (!resumed || prompting || locked) return invoke.reject("Buka Saku dan selesaikan verifikasi dulu.")
        if (value == enabled) return invoke.resolve(status())
        if (!secure) return invoke.reject("Atur PIN, pola, atau sandi layar di pengaturan Android dulu.")
        pending = invoke
        desired = value
        authenticate(if (value) "Aktifkan kunci Saku" else "Nonaktifkan kunci Saku")
    }

    private fun authenticate(title: String) {
        if (prompting) return
        prompting = true
        try {
            val biometrics = if (Build.VERSION.SDK_INT >= 30) Authenticators.BIOMETRIC_STRONG
                else Authenticators.BIOMETRIC_WEAK
            val info = BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setAllowedAuthenticators(biometrics or Authenticators.DEVICE_CREDENTIAL)
                .build()
            prompt.authenticate(info)
        } catch (_: Exception) {
            fail("Verifikasi Android tidak tersedia. Periksa pengaturan kunci layar.")
        }
    }

    fun resume() {
        resumed = true
        if (pendingUnlock) reveal()
    }

    private fun reveal() {
        pendingUnlock = false
        locked = false
        coverDialog?.dismiss()
        coverDialog = null
        lockHint = null
    }

    fun cover() {
        resumed = false
        if (!enabled || locked || screen.isFinishing || screen.isDestroyed) return
        locked = true
        val dialog = Dialog(screen,android.R.style.Theme_Material_Light_NoActionBar_Fullscreen)
        dialog.setCancelable(false)
        dialog.window?.addFlags(FLAG_SECURE)
        val ink = Color.rgb(16,78,62)
        fun dp(n: Int) = (n * screen.resources.displayMetrics.density).toInt()
        val box = LinearLayout(screen).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(30),dp(16),dp(30),dp(16))
            setBackgroundColor(Color.rgb(247,249,247))
        }
        fun label(value: String, size: Float) = TextView(screen).apply {
            text = value
            textSize = size
            gravity = Gravity.CENTER
            setTextColor(ink)
        }
        box.addView(ImageView(screen).apply { setImageResource(R.mipmap.ic_launcher) },dp(76),dp(76))
        box.addView(label("Saku terkunci",24f).apply {
            setTypeface(typeface,Typeface.BOLD)
            setPadding(0,dp(18),0,0)
        })
        lockHint = label("Verifikasi dengan kunci layar Android untuk membuka catatanmu.",16f).apply {
            setPadding(0,dp(10),0,dp(24))
        }
        box.addView(lockHint)
        box.addView(Button(screen).apply {
            text = "Buka Saku"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setPadding(dp(36),dp(8),dp(36),dp(8))
            background = GradientDrawable().apply { cornerRadius=dp(15).toFloat(); setColor(ink) }
            setOnClickListener {
                if (secure) authenticate("Buka Saku")
                else {
                    lockHint?.text = "Aktifkan kembali kunci layar Android, lalu buka Saku."
                    runCatching { screen.startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
                }
            }
        },-2,dp(52))
        box.addView(Button(screen).apply {
            text = "Kembali ke layar utama"
            isAllCaps = false
            setBackgroundColor(Color.TRANSPARENT)
            setTextColor(ink)
            setOnClickListener { screen.moveTaskToBack(true) }
        })
        dialog.setContentView(box)
        coverDialog = dialog
        dialog.show()
    }

    fun dispose() {
        prompting = false
        coverDialog?.dismiss()
        pending = null
    }
}
