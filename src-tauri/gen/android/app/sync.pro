# Room loads its generated implementation by name from WorkManager startup.
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class id.saku.tunai.SyncWorker { *; }
-keep class * extends androidx.work.ListenableWorker { public <init>(...); }
