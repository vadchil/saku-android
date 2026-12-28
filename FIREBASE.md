# Firebase opsional untuk Saku

Build lokal dapat dibuat tanpa Firebase. Setiap pengelola fork menyiapkan proyek sendiri jika ingin menawarkan akun atau AI. Tidak perlu layanan backend yang dihosting sendiri.

## Memakai fitur online

- Buka Pengaturan → Akun. Masuk dengan Google atau pilih Masuk atau daftar dengan email. Saat membuat akun baru, gunakan alamat yang dapat menerima tautan verifikasi.
- Untuk mencoba AI, catat pengeluaran lalu buka Laporan → Insight AI. Periksa tiga statistik yang akan dikirim. Tombol Kirim dan buat insight menjalankan satu permintaan. Tutup dialog untuk membatalkan sebelum pengiriman.
- Untuk kembali ke mode tamu, buka Pengaturan → Akun → Keluar dari akun. Buku tamu kembali terbuka. Data akun yang belum terkirim tetap di perangkat dan dilanjutkan ketika masuk ke akun yang sama.
- Pemasangan baru juga bisa langsung berlanjut sebagai tamu. Login membutuhkan koneksi. Cadangan dan pemulihan buku kas tersedia di Pengaturan → Cadangkan atau pulihkan.

## Verifikasi aplikasi untuk Insight AI

APK yang memakai Firebase menggunakan App Check dengan Play Integrity. Untuk distribusi langsung di luar Play Store, daftarkan sertifikat SHA-256 aplikasi rilis dan aktifkan Google Play Integrity API di proyek Cloud yang sama. Di Firebase, buka App Check → Aplikasi → Play Integrity. Untuk APK yang hanya dibagikan langsung, gunakan tingkat integritas perangkat Device integrity. PLAY_RECOGNIZED dan LICENSED tidak diwajibkan untuk jalur ini. Tinjau kembali pengaturan saat menerbitkan melalui Play Store. Pertahankan pemeriksaan untuk Firebase AI Logic.

Uji rilis dengan memasang Saku.apk di HP Android bersertifikasi Play Protect yang memiliki Google Play Services terbaru. Masuk lewat Pengaturan → Akun. Buka Laporan dan coba satu permintaan Insight AI dengan data contoh. Jika verifikasi perangkat gagal, Saku tidak mengirim statistik ke Gemini. Ringkasan lokal tetap tersedia.

Emulator biasa tidak memenuhi persyaratan Play Integrity untuk rilis. Jangan menerbitkan build debug, token pengujian atau konfigurasi akun. Untuk pengujian internal ikuti [dokumentasi Firebase](https://firebase.google.com/docs/app-check/android/debug-provider).

## Langkah konfigurasi Android

1. Buat proyek Firebase dengan paket Spark tanpa mengaitkan akun penagihan. Daftarkan aplikasi Android dengan package `id.saku.tunai`. Gunakan package unik untuk fork yang akan didistribusikan sendiri dan sesuaikan nama paket native, identifier Tauri, serta pendaftaran plugin.
2. Ambil sidik jari sertifikat dari APK yang telah ditandatangani. Dari PowerShell di folder proyek jalankan `. .\environment.ps1` lalu `apksigner.bat verify --print-certs .\Saku.apk`. Masukkan SHA-1 dan SHA-256 untuk sertifikat itu di setelan aplikasi Firebase. Jangan memasukkan data kunci privat.
3. Di Authentication, aktifkan Email/Password serta Google. Pilih alamat dukungan. Unduh ulang google-services.json setelah mengaktifkan Google agar client OAuth web tersedia. Simpan hanya di `src-tauri/gen/android/app/google-services.json`. Ini konfigurasi klien Android. Jangan memakai file service account. Untuk debug, tambahkan sidik jari debug juga.
4. Buka Firebase AI Logic dan jalankan penyiapan Gemini Developer API. Pertahankan Spark, periksa ketersediaan model dan kuota saat itu. Model di Cloud.kt adalah `gemini-3.5-flash-lite`. Jangan menaruh kunci Gemini atau kredensial admin di aplikasi. Periksa pembatasan kunci aplikasi dan siapkan App Check sebelum distribusi publik.
5. Buat database Cloud Firestore Native Standard `(default)` dalam mode produksi. Pilih lokasi sesuai kebutuhan. Saku menggunakan Jakarta (`asia-southeast2`). Jalankan `npx firebase-tools deploy --only firestore:rules --config firebase.example.json --project ID_PROYEK` dari folder ini. Untuk proyek yang sudah memiliki aturan, gabungkan dan periksa aturan terlebih dahulu. Aturan lain yang lebih longgar juga dapat memberikan akses.
6. Jalankan `.\build.ps1`. Build memilih integrasi berdasarkan keberadaan file tadi. Pasang APK yang dihasilkan dengan sertifikat yang sama. Untuk membuat versi lokal lagi, pindahkan file konfigurasi milikmu ke luar proyek lalu build ulang.
7. Uji pendaftaran email, tautan verifikasi, lupa sandi, Google, logout, pembatalan login, pemakaian tamu tanpa koneksi dan satu permintaan AI dengan data buatan. Pastikan pilihan batal tidak memicu permintaan AI. Uji juga saat kuota habis. Kegagalan AI tidak boleh menghalangi laporan lokal.

## Privasi dan biaya

- Login memakai Firebase Auth. Saat masuk, Saku menyimpan buku akun di Cloud Firestore. Buku termasuk nominal, nama pos dan catatan. Akses aplikasi dibatasi menggunakan UID. Kompresi tidak memberikan enkripsi ujung ke ujung. Jangan mengandalkannya sebagai kunci aplikasi di perangkat bersama.
- Insight lokal selalu dihitung dari transaksi di HP. Jika pengguna menyetujui permintaan AI, prompt memuat tiga indikator teragregasi berupa persentase pos terbesar, porsi akhir pekan dan arah perubahan belanja. SDK Google juga dapat memproses metadata teknis layanan. Paket gratis dapat menggunakan masukan dan hasil untuk peningkatan produk. Jangan kirim data pribadi. Periksa syarat dan batas umur layanan sebelum merilis fitur ini.
- Kuota dan dukungan model dapat berubah. Hindari menghubungkan akun penagihan untuk proyek yang harus tetap berada pada paket gratis. Tinjau penggunaan dan batas permintaan di konsol.
- Gambar rekap memuat bulan dan statistik perilaku, tanpa catatan, nominal, nama pos, alamat email, atau tanggal transaksi. Saku membuat salinan sementara di cache aplikasi dan memberi aplikasi tujuan izin baca terbatas. Periksa gambar sebelum membagikan.
- Cadangan JSON berbeda dari gambar rekap. File cadangan berisi seluruh buku kas dan tidak terenkripsi. Jangan menaruhnya di repositori.
- Sebelum publikasi, periksa [panduan keamanan](SECURITY.md). Jalankan `npm run check:public` dan tinjau isi commit. Simpan `.firebaserc`, `firebase.json`, dan konfigurasi klien di luar Git. Gunakan `firebase.example.json` untuk menerapkan aturan ke proyek sendiri.

## Dokumentasi

- [Firebase Auth untuk Android](https://firebase.google.com/docs/auth/android/google-signin)
- [Firebase AI Logic](https://firebase.google.com/docs/ai-logic/get-started?platform=android)
- [Biaya dan kuota](https://firebase.google.com/docs/ai-logic/pricing)
- [Ketentuan Gemini API](https://ai.google.dev/gemini-api/terms)

## Sinkronisasi buku

- Masuk pertama kali memerlukan internet. Jika akun sudah punya buku, buku itu otomatis dibuka. Kalau belum, pilih buku baru atau salin buku tamu. Salinan ini terpisah. Catatan tamu asli tetap di HP dan bisa dibuka oleh siapa pun yang memakai mode tamu.
- Pos, target tabungan, saldo awal, dan transaksi ikut disinkronkan. Pengingat harian serta pengaturan tampilan perangkat tetap lokal. Untuk memeriksa status atau mencoba lagi, buka Pengaturan → Akun.
- Saku menulis ke berkas privat per UID sebelum mengantrekan unggahan lewat WorkManager. Android dapat menunda tugas di latar belakang. Setelah penghentian paksa, buka lagi aplikasinya. Jangan hapus data aplikasi atau copot APK ketika sinkronisasi masih tertunda.
- Nomor revisi lokal buku akun terpisah dari revisi Firestore dan token status. Perubahan status saja tidak mengirim ulang isi buku ke WebView. Salinan versi lama memakai perbandingan isi hingga penyimpanan berikutnya. Saat ada konflik, Saku tetap membaca buku lokal, versi bersama dan buku yang masuk.
- Saat Saku terbuka, perubahan dari perangkat lain diambil lewat listener. Perubahan selama offline dibandingkan dengan versi bersama terakhir. Transaksi berbeda bisa digabung otomatis. Perubahan yang bentrok, saldo yang tidak valid atau pergantian buku memerlukan peninjauan saat aplikasi dibuka. Simpan kedua salinan sebelum memilih versi yang akan dipakai semua perangkat.
- Saat keluar, opsi hapus buku lokal hanya tersedia saat tersambung tanpa konflik atau perubahan tertunda. Saku membaca ulang revisi dan isi buku dalam transaksi Firestore. Ini memakai kuota baca. Perbedaan, kegagalan jaringan atau perubahan berkas lokal membatalkan penghapusan. Cache SDK dan ekspor terpisah dari berkas buku.
- Pemulihan dari JSON mengganti seluruh buku aktif dan bisa memengaruhi semua perangkat akun tersebut. Cadangan JSON tidak terenkripsi. Simpan di lokasi tepercaya.
- Buku disimpan sebagai JSON terkompresi gzip di `users/{uid}/books/main` dan bila perlu subkoleksi `parts`. Batas transfer aplikasi 10 bagian × 700.000 byte, maksimal 16 MiB sebelum kompresi. Setiap unggahan masih mengirim buku lengkap. Beberapa penyimpanan sebelum pekerjaan dimulai memakai satu pekerjaan WorkManager per UID dalam proses yang sama. Penyimpanan selama pengiriman bisa mengantrekan pekerjaan susulan. Pantau kuota baca, tulis, penyimpanan dan lalu lintas Spark. Jika kuota habis, biarkan salinan lokal tetap ada sampai sinkronisasi kembali berhasil.

### Uji dua perangkat dengan data contoh

1. Masuk pada HP pertama, buat buku berisi saldo contoh, lalu tunggu status Tersinkron. Masuk pada HP kedua dengan akun yang sama dan periksa saldo.
2. Putuskan koneksi HP pertama, catat pengeluaran lalu buka ulang. Tambahkan transaksi berbeda di HP kedua. Sambungkan kembali HP pertama dan periksa bahwa kedua transaksi hanya muncul sekali.
3. Ubah catatan transaksi yang sama menjadi “Makan siang” di HP pertama dan “Kopi sore” di HP kedua tanpa mengubah nominal saat offline dan periksa pilihan simpan serta tinjau setelah terhubung. Keluar dari akun lalu periksa bahwa buku tamu tidak berubah.
