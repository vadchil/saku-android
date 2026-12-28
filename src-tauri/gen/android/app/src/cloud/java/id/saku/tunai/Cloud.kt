package id.saku.tunai

import android.app.AlertDialog
import android.text.InputType
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.credentials.*
import androidx.lifecycle.lifecycleScope
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

object Cloud {
    private const val MODEL = "gemini-3.5-flash-lite"

    private val integrity by lazy {
        FirebaseAppCheck.getInstance().apply {
            installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance())
        }
    }

    private fun status(auth: FirebaseAuth, google: Boolean) = JSObject().apply {
        put("enabled", true)
        put("uid",auth.currentUser?.uid.orEmpty())
        put("google",google)
        put("email",auth.currentUser?.email.orEmpty())
        put("verified",auth.currentUser?.isEmailVerified == true)
    }

    fun run(screen: MainActivity, req: Request, call: Invoke) {
        if (req.action.startsWith("update")) return Updates.run(screen,req,call)
        if (FirebaseApp.getApps(screen).isEmpty()) {
            if (req.action == "account") call.resolve(JSObject().apply { put("enabled",false) })
            else call.reject("Konfigurasi Firebase belum tersedia.")
            return
        }
        // Initialize attestation before either Firebase client starts a request.
        val appCheck = integrity
        val auth=FirebaseAuth.getInstance()
        val webId=screen.resources.getIdentifier("default_web_client_id","string",screen.packageName)
        val google=webId!=0
        when(req.action){
            "syncOpen","syncPoll","syncWrite","syncStop" -> BookSync.command(screen,req,call)
            "account" -> call.resolve(status(auth,google))
            "email" -> emailDialog(screen,auth,google,call)
            "google" -> screen.lifecycleScope.launch {
                try {
                    require(google)
                    val googleOption=GetSignInWithGoogleOption.Builder(screen.getString(webId)).build()
                    val request=GetCredentialRequest.Builder().addCredentialOption(googleOption).build()
                    val credential=CredentialManager.create(screen).getCredential(screen,request).credential
                    require(credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
                    val token=GoogleIdTokenCredential.createFrom(credential.data).idToken
                    auth.signInWithCredential(GoogleAuthProvider.getCredential(token,null)).await()
                    call.resolve(status(auth,true))
                } catch (_:Exception){call.reject("Login Google dibatalkan atau akun belum tersedia. Kamu bisa lanjut sebagai tamu.")}
            }
            "logout" -> screen.lifecycleScope.launch {
                if(req.payload.isNotBlank()){
                    try {
                        val request=JSONObject(req.payload)
                        val uid=request.getString("uid")
                        val token=request.getString("token")
                        require(request.getBoolean("removeCopy") && !screen.appLock.locked)
                        withTimeout(18000L){ BookSync.verifyCopy(screen.applicationContext,uid,token) }
                        require(!screen.appLock.locked && !screen.isFinishing)
                        BookSync.removeVerifiedCopy(screen.applicationContext,uid,token)
                    } catch(_:Exception){
                        call.reject("Belum bisa menghapus salinan. Periksa koneksi dan sinkronkan lagi.")
                        return@launch
                    }
                } else auth.signOut()
                BookSync.stop()
                runCatching { CredentialManager.create(screen).clearCredentialState(ClearCredentialStateRequest()) }
                call.resolve(status(auth,google))
            }
            "insight" -> screen.lifecycleScope.launch {
                try {
                    val data=JSONObject(req.payload)
                    fun pct(key:String)=data.getInt(key).also { require(it in 0..100) }
                    val trend=when(data.optInt("trend",9)){
                        1 -> "naik"; -1 -> "turun"; 0 -> "tetap"; else -> "belum dapat dibandingkan"
                    }
                    val focus=when(data.optString("topic")){
                        "saving" -> "membuat kebiasaan menabung"
                        "purchase" -> "menimbang rencana pembelian"
                        "budget" -> "menjaga batas harian"
                        else -> "memahami pengeluaran"
                    }
                    val prompt="Kamu Piko. Tulis dua kalimat pendek bahasa Indonesia untuk membantu $focus. " +
                        "Porsi pos terbesar ${pct("share")} persen. Porsi belanja akhir pekan ${pct("weekend")} persen. " +
                        "Tren pengeluaran terhadap periode setara bulan lalu: $trend. " +
                        "Pakai hanya data ini. Beri satu pertanyaan reflektif. Jangan tebak nominal, nama pos, kondisi finansial, atau beri nasihat investasi."
                    try {
                        withTimeout(25000L) { appCheck.getAppCheckToken(false).await() }
                    } catch (_: Exception) {
                        call.reject("Verifikasi aplikasi belum berhasil. Periksa internet dan Google Play Services di HP. Kamu tetap bisa membuka ringkasan lokal.")
                        return@launch
                    }
                    val model=Firebase.ai(backend=GenerativeBackend.googleAI()).generativeModel(MODEL)
                    val message=withTimeout(22000L) { model.generateContent(prompt).text }
                    require(!message.isNullOrBlank())
                    call.resolve(JSObject().apply { put("text",message.take(640)) })
                } catch (err: Exception) {
                    val reason=err.message.orEmpty()
                    val description=when {
                        reason.contains("quota",true) || reason.contains("429") -> "Kuota AI habis. Coba lagi nanti."
                        reason.contains("403") || reason.contains("PERMISSION_DENIED") -> "Firebase belum mengizinkan permintaan AI ini."
                        reason.contains("not found",true) -> "Model AI belum tersedia untuk proyek ini."
                        else -> "AI belum merespons. Coba lagi nanti."
                    }
                    call.reject("$description Ringkasan lokal tetap tersedia.")
                }
            }
            else -> call.reject("Perintah akun tidak tersedia.")
        }
    }

    private fun emailDialog(screen:MainActivity,auth:FirebaseAuth,google:Boolean,call:Invoke){
        val dp=screen.resources.displayMetrics.density
        val box=LinearLayout(screen).apply { orientation=LinearLayout.VERTICAL; setPadding((24*dp).toInt(),12,(24*dp).toInt(),0) }
        val address=EditText(screen).apply { hint="Alamat email"; inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS }
        val password=EditText(screen).apply { hint="Kata sandi"; inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD }
        val note=TextView(screen).apply { text="Buku akun akan disinkronkan. Catatan tamu tetap terpisah." }
        box.addView(address);box.addView(password);box.addView(note)
        val dialog=AlertDialog.Builder(screen).setTitle("Masuk dengan email").setView(box)
            .setPositiveButton("Masuk",null).setNegativeButton("Daftar",null).setNeutralButton("Lupa sandi",null)
            .setOnCancelListener { call.resolve(status(auth,google)) }.create()
        dialog.show()
        fun button(id:Int)=dialog.getButton(id)
        val buttons=listOf(-1,-2,-3)
        buttons.forEach { id ->
            button(id).setOnClickListener {
                val user=address.text.toString().trim()
                val pass=password.text.toString()
                if (user.isEmpty() || (id != -3 && pass.length < 6)){
                    note.text="Masukkan email dan kata sandi minimal 6 karakter."
                    return@setOnClickListener
                }
                buttons.forEach { button(it).isEnabled=false }
                dialog.setCancelable(false)
                screen.lifecycleScope.launch {
                    try {
                        if (id == -3) {
                            auth.sendPasswordResetEmail(user).await()
                            note.text="Cek kotak masuk jika alamat ini terdaftar."
                        } else {
                            if (id == -2) {
                                auth.createUserWithEmailAndPassword(user,pass).await()
                                runCatching { auth.currentUser?.sendEmailVerification()?.await() }
                            } else auth.signInWithEmailAndPassword(user,pass).await()
                            dialog.dismiss()
                            call.resolve(status(auth,google))
                        }
                    } catch (_:Exception){ note.text="Belum berhasil. Periksa koneksi, alamat email, dan kata sandi." }
                    finally {dialog.setCancelable(true);buttons.forEach { button(it).isEnabled=true }}
                }
            }
        }
    }
}
