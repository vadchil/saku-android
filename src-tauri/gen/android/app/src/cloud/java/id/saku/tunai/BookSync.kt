package id.saku.tunai

import android.content.Context
import android.util.AtomicFile
import android.util.Base64
import androidx.work.*
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.tasks.await
import org.json.JSONObject
import java.io.*
import java.util.UUID
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

// The app-private file is the durable outbox. Firestore is never on the local save path.
object BookSync {
    private const val PIECE = 700000
    private const val MAX = 16777216
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val lock = Any()
    private var listener: ListenerRegistration? = null
    @Volatile private var watching = ""
    @Volatile private var connected = false
    @Volatile private var error = ""
    private var cachedUid = ""
    private var cached: JSONObject? = null

    private fun uuid() = UUID.randomUUID().toString()
    private fun owner(uid:String) = uid.isNotEmpty() && FirebaseAuth.getInstance().currentUser?.uid == uid
    private fun ref(uid:String) = FirebaseFirestore.getInstance().collection("users")
        .document(uid).collection("books").document("main")
    private fun file(ctx:Context, uid:String): AtomicFile {
        val id=Base64.encodeToString(uid.toByteArray(),Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        return AtomicFile(File(ctx.filesDir,"saku-account-"+id+".json"))
    }
    private fun read(ctx:Context,uid:String):JSONObject {
        if (cachedUid==uid) cached?.let { return it }
        val f=file(ctx,uid)
        val data=try { JSONObject(f.readFully().toString(Charsets.UTF_8)) }
            catch (e:FileNotFoundException) { if (f.baseFile.exists()) throw e else JSONObject() }
        cachedUid=uid
        cached=data
        return data
    }
    private fun persist(ctx:Context,uid:String,next:JSONObject) {
        val f=file(ctx,uid)
        next.put("token",uuid())
        val stream=f.startWrite()
        try {
            stream.write(next.toString().toByteArray())
            f.finishWrite(stream)
        } catch (e:Exception) {
            f.failWrite(stream)
            throw e
        }
        cached=next
        cachedUid=uid
    }

    @Synchronized fun stop(){
        watching=""
        listener?.remove()
        listener=null
        connected=false
        error=""
        synchronized(lock){cached=null;cachedUid=""}
    }
    // Values in this envelope are immutable strings, flags and numbers.
    private fun JSONObject.snapshot():JSONObject = JSONObject().also { copy ->
        keys().forEach { key -> copy.put(key,get(key)) }
    }
    private val queue=SyncQueue()
    fun started(uid:String,id:String)=queue.release(uid,id)
    private fun schedule(ctx:Context,uid:String){
        val task=OneTimeWorkRequestBuilder<SyncWorker>()
            .setInitialDelay(750,java.util.concurrent.TimeUnit.MILLISECONDS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInputData(workDataOf("uid" to uid)).build()
        val id=task.id.toString()
        if(!queue.reserve(uid,id))return
        try {
            // Only called on Dispatchers.IO, outside the file lock.
            WorkManager.getInstance(ctx)
                .enqueueUniqueWork("saku-book-"+uid,ExistingWorkPolicy.APPEND_OR_REPLACE,task)
                .result.get()
        } catch(e:Exception) {
            queue.release(uid,id)
            throw e
        }
    }
    @Synchronized private fun watch(ctx:Context,uid:String){
        stop()
        if(!owner(uid))return
        watching=uid
        listener=ref(uid).addSnapshotListener(MetadataChanges.INCLUDE) { snap, problem ->
            if(!owner(uid)||watching!=uid)return@addSnapshotListener
            if(problem!=null){
                error="Gagal menyambung. Coba sinkronkan lagi."
                connected=false
                return@addSnapshotListener
            }
            if(snap==null || snap.metadata.hasPendingWrites())return@addSnapshotListener
            connected=!snap.metadata.isFromCache
            if(!connected)return@addSnapshotListener
            val remote=snap.getString("revision").orEmpty()
            io.launch {
                try {
                    val pull=synchronized(lock){
                        if(!owner(uid)||watching!=uid)return@launch
                        val local=read(ctx,uid)
                        if(!snap.exists() && !local.has("known")){
                            persist(ctx,uid,local.snapshot().put("known",true))
                        }
                        remote!=local.optString("rev") && remote!=local.optString("incomingId")
                    }
                    if(pull && owner(uid))schedule(ctx,uid)
                } catch (_:Exception) { if(watching==uid)error="Penyimpanan lokal bermasalah." }
            }
        }
    }
    fun command(screen:MainActivity, req:Request, call:Invoke){
        val ctx=screen.applicationContext
        val input=JSONObject(req.payload)
        val uid=input.getString("uid")
        if(!owner(uid)){call.reject("Sesi berubah. Buka ulang Saku.");return}
        if(req.action=="syncStop"){stop();call.resolve();return}
        if(req.action=="syncOpen")watch(ctx,uid)
        io.launch {
            try {
                var queue=false
                val response=synchronized(lock){
                    require(owner(uid))
                    var current=read(ctx,uid)
                    if(req.action=="syncWrite"){
                        val data=input.getString("data")
                        val incomingId=input.optString("resolve")
                        require(data.toByteArray().size<=MAX && data.isNotBlank())
                        require(SyncPolicy.matches(current.optString("data"),current.optString("dataVersion"),
                            input.opt("previous") as? String,input.opt("version") as? String))
                        if(input.optBoolean("restore",false))require(!current.has("incoming"))
                        val next=current.snapshot()
                        if(incomingId.isNotBlank()){
                            require(incomingId==current.getString("incomingId"))
                            next.put("rev",incomingId)
                            next.put("base",current.getString("incoming"))
                            next.remove("incoming")
                            next.remove("incomingId")
                        } else if(!current.has("pending")){
                            next.put("base",current.optString("data"))
                        }
                        if(next.optString("base")==data){
                            next.remove("pending")
                            next.remove("base")
                            next.put("at",System.currentTimeMillis())
                        }else{
                            next.put("pending",uuid())
                        }
                        next.put("data",data)
                        next.put("dataVersion",uuid())
                        persist(ctx,uid,next)
                        current=next
                    }
                    // Recheck the head after applying an incoming snapshot. Another update
                    // might have arrived while that snapshot was waiting for the UI.
                    val applied=req.action=="syncWrite" && input.optString("resolve").isNotEmpty()
                    queue=req.action!="syncPoll" && (current.has("pending") || applied) && !current.has("incoming")
                    JSObject().apply {
                        put("uid",uid)
                        put("online",connected)
                        put("error",error)
                        put("pending",current.has("pending"))
                        put("at",current.optLong("at"))
                        put("known",current.optBoolean("known"))
                        // An edit can finish while a remote change is waiting behind a form.
                        // The next poll must still fetch and merge the pending incoming book.
                        val deferred=req.action=="syncWrite" && current.has("incoming")
                        put("token",if(deferred) "" else current.optString("token"))
                        val version=current.optString("dataVersion")
                        put("version",version)
                        val sameBook=version.isNotEmpty() && version==input.optString("version")
                        val changed=input.optString("token")!=current.optString("token")
                        if(SyncPolicy.includeBook(req.action,changed,sameBook,current.has("incoming"))){
                            put("data",current.optString("data"))
                            if(current.has("incoming")){
                                for(k in listOf("base","incoming","incomingId"))put(k,current.optString(k))
                            }
                        }
                    }
                }
                if(queue)runCatching { schedule(ctx,uid) }.onFailure { error="Buka kembali Saku untuk mencoba lagi." }
                if(owner(uid))call.resolve(response) else call.reject("Sesi telah berubah.")
            }catch(_:Exception){call.reject("Buku berubah atau gagal disimpan. Buka kembali Saku.")}
        }
    }

    private fun pack(data:String):ByteArray {
        val out=ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(data.toByteArray()) }
        return out.toByteArray()
    }
    private fun unpack(input:ByteArray):String {
        val out=ByteArrayOutputStream()
        GZIPInputStream(ByteArrayInputStream(input)).use { stream ->
            val buf=ByteArray(8192)
            while(true){
                val n=stream.read(buf)
                if(n<0)break
                require(out.size()+n<=MAX)
                out.write(buf,0,n)
            }
        }
        return out.toString("UTF-8")
    }
    private fun readParts(tx:Transaction,head:DocumentSnapshot,revision:String,count:Int):String {
        require(count in 1..10 && revision.isNotBlank() && head.getLong("format")==1L)
        val out=ByteArrayOutputStream()
        for(i in 0 until count){
            val piece=if(i==0)head else tx.get(head.reference.collection("parts").document(i.toString()))
            require(piece.getString("revision")==revision)
            out.write(requireNotNull(piece.getBlob("chunk")).toBytes())
        }
        return unpack(out.toByteArray())
    }

    // Read the server, never the SDK cache. The network wait must not hold the file lock.
    suspend fun verifyCopy(ctx:Context,uid:String,token:String){
        val pair=synchronized(lock){
            require(owner(uid))
            val local=read(ctx,uid)
            require(clean(local,token))
            local.getString("rev") to local.getString("data")
        }
        val doc=ref(uid)
        FirebaseFirestore.getInstance().runTransaction { tx ->
            require(owner(uid))
            val head=tx.get(doc)
            require(head.getString("revision")==pair.first)
            require(readParts(tx,head,pair.first,head.getLong("count")?.toInt()?:0)==pair.second)
            true
        }.await()
    }
    private fun clean(local:JSONObject,token:String)=token.isNotBlank() &&
        local.optString("token")==token && !local.has("pending") && !local.has("incoming") &&
        local.optString("rev").isNotBlank() && local.optString("data").isNotEmpty()

    // Called on the main thread after verification. No suspension between final check and sign-out.
    fun removeVerifiedCopy(ctx:Context,uid:String,token:String)=synchronized(lock){
        require(owner(uid) && clean(read(ctx,uid),token))
        val f=file(ctx,uid)
        f.delete()
        check(!f.baseFile.exists() && !File(f.baseFile.path+".bak").exists() && !File(f.baseFile.path+".new").exists())
        cached=null
        cachedUid=""
        FirebaseAuth.getInstance().signOut()
    }

    private data class Transfer(val rev:String, val downloaded:String?=null, val sent:Boolean=false)
    // Compare the last acknowledged revision inside a Firestore transaction. A concurrent
    // writer must be merged locally before a newer revision can replace the server book.
    suspend fun reconcile(ctx:Context,uid:String):Boolean {
        if(!owner(uid))return true
        val snap=synchronized(lock){read(ctx,uid)}
        if(snap.has("incoming"))return true
        val pending=snap.optString("pending")
        val bytes=if(pending.isEmpty())null else pack(snap.getString("data"))
        if(bytes!=null && bytes.size>PIECE*10){
            if(watching==uid)error="Buku terlalu besar untuk cloud. Simpan cadangan."
            return true
        }
        val doc=ref(uid)
        val result=FirebaseFirestore.getInstance().runTransaction { tx ->
            require(owner(uid))
            val head=tx.get(doc)
            val revision=head.getString("revision").orEmpty()
            val count=head.getLong("count")?.toInt()?:0
            if(head.exists()) require(head.getLong("format")==1L && count in 1..10 && revision.isNotBlank())
            fun part(n:Int)=doc.collection("parts").document(n.toString())
            when {
                pending.isNotEmpty() && pending==revision -> Transfer(revision,sent=true)
                revision!=snap.optString("rev") -> {
                    require(head.exists())
                    Transfer(revision,readParts(tx,head,revision,count))
                }
                bytes==null -> Transfer(revision)
                else -> {
                    val size=(bytes.size+PIECE-1)/PIECE
                    for(i in 0 until size){
                        val chunk=Blob.fromBytes(bytes.copyOfRange(i*PIECE,minOf(bytes.size,(i+1)*PIECE)))
                        if(i==0)tx.set(doc,mapOf("revision" to pending,"format" to 1,"count" to size,
                            "updatedAt" to FieldValue.serverTimestamp(),"chunk" to chunk))
                        else tx.set(part(i),mapOf("revision" to pending,"chunk" to chunk))
                    }
                    for(i in size until count)tx.delete(part(i))
                    Transfer(pending,sent=true)
                }
            }
        }.await()
        synchronized(lock){
            if(!owner(uid))return true
            val current=read(ctx,uid)
            if(current.optString("rev")!=snap.optString("rev"))return true
            val next=current.snapshot().put("known",true)
            if(result.sent){
                next.put("rev",result.rev)
                next.put("at",System.currentTimeMillis())
                if(!SyncPolicy.needsUpload(current.getString("data"),snap.getString("data"))){
                    next.remove("pending")
                    next.remove("base")
                }else{
                    next.put("base",snap.getString("data"))
                    if(!next.has("pending"))next.put("pending",uuid())
                }
            }else if(result.downloaded!=null){
                next.put("incoming",result.downloaded)
                next.put("incomingId",result.rev)
            }
            if(result.sent||result.downloaded!=null||!current.has("known"))persist(ctx,uid,next)
            if(watching==uid)error=""
        }
        // A local undo can race the acknowledgement and leave no queued work.
        if(result.sent && synchronized(lock){owner(uid) && read(ctx,uid).has("pending")})schedule(ctx,uid)
        return true
    }
    fun failed(uid:String,e:Exception){
        if(watching==uid)error=when((e as? FirebaseFirestoreException)?.code){
            FirebaseFirestoreException.Code.RESOURCE_EXHAUSTED -> "Kuota Firebase habis. Saku akan mencoba lagi."
            FirebaseFirestoreException.Code.PERMISSION_DENIED -> "Akses ditolak. Periksa akun dan aturan Firebase."
            else -> "Belum tersambung. Saku akan mencoba lagi."
        }
    }
}

class SyncWorker(ctx:Context, params:WorkerParameters):CoroutineWorker(ctx,params){
    override suspend fun doWork():Result=withContext(Dispatchers.IO){
        val uid=inputData.getString("uid")?:return@withContext Result.failure()
        try {
            BookSync.started(uid,id.toString())
            BookSync.reconcile(applicationContext,uid)
            Result.success()
        }catch(e:CancellationException){throw e}
        catch(e:Exception){BookSync.failed(uid,e);Result.retry()}
    }
}
