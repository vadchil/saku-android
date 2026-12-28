# Keamanan dan privasi Saku

## Melaporkan masalah

Jangan kirim buku kas, token, kunci, alamat email, atau log mentah ke issue dan pull request. Bila menu **Security → Report a vulnerability** tersedia, gunakan laporan privat GitHub. Jika belum tersedia, mintalah jalur kontak privat dari pengelola tanpa menyebut rincian sensitif di halaman publik.

Sertakan versi Saku dan Android, mode tamu atau akun, serta dampak yang terlihat. Buat ulang contoh dengan data buatan. Tutupi identitas dan notifikasi di screenshot.

## Data pengguna

- **Tamu** menyimpan buku di direktori privat aplikasi. Orang yang dapat membuka aplikasi di HP yang sama bisa mengakses buku tamu.
- **Akun** menyimpan salinan lokal dan antrean perubahan per UID. Saku menyinkronkan seluruh buku akun ke Cloud Firestore, termasuk nominal, tanggal, nama pos, dan catatan. Keluar dari akun menghentikan sesi dan membuka buku tamu. Secara default salinan lokal tetap ada. Opsi penghapusan mencocokkan isi dan revisi dengan server, lalu memeriksa ulang UID dan versi berkas. Opsi ini hanya menghapus berkas buku akun aktif di Saku. Cache SDK, ekspor, buku tamu, akun lain, dan data server berada di luar cakupannya.
- **Penyimpanan** memakai aturan akses berdasarkan UID. Kompresi gzip tidak menyediakan enkripsi ujung ke ujung. Jangan mengandalkan login Saku sebagai kunci layar.
- **Insight AI** hanya berjalan setelah pengguna menyetujui permintaan. Saku mengirim persentase pos terbesar, porsi akhir pekan, arah perubahan belanja dan topik pilihan jika ada. Pemrosesan oleh penyedia mengikuti ketentuan layanannya. Laporan lokal bisa dipakai tanpa AI.
- **Cadangan** berbentuk JSON yang bisa dibaca. Simpan di tempat pribadi. Menghapus aplikasi dapat menghilangkan data yang belum dikirim. Menghapus salinan lokal tidak menghapus data di server.

## Kunci aplikasi dan mode privasi

Kunci aplikasi bersifat opsional dan berlaku di perangkat yang mengaktifkannya. Android menangani verifikasi PIN, pola, sandi atau biometrik. Saku menyimpan pilihan aktif atau nonaktif dan tidak menerima PIN atau data sidik jari. Siapa pun yang dapat membuka kunci perangkat juga dapat membuka Saku. Jika kunci layar dihapus, atur kembali melalui Android untuk membuka Saku.

Saku menutup tampilan buku saat aktivitas dijeda dan meminta verifikasi saat dibuka kembali. Ketika kunci aplikasi aktif, jendela menggunakan `FLAG_SECURE`. Ini merupakan perlindungan antarmuka. File cadangan JSON dan data di perangkat tidak mendapatkan lapisan enkripsi tambahan dari fitur ini.

Mode privasi menyamarkan nominal, catatan, nama pos dan nama dompet. Kalender, rincian laporan, pratinjau rekap dan perbandingan buku memerlukan mode privasi dinonaktifkan. Tanggal dan jenis transaksi di riwayat serta jumlah transaksi di widget masih bisa terlihat. Ikon mata dapat menonaktifkannya tanpa autentikasi. Aktifkan kunci aplikasi untuk membatasi akses.

File ekspor tidak dienkripsi. PDF dan Excel secara default berisi ringkasan dengan nominal, nama pos dan dompet. Menyertakan rincian akan menambahkan tanggal serta catatan. Cadangan JSON tetap berisi seluruh buku.

## Pembaruan Android

APK resmi menghubungi API publik GitHub untuk mencari rilis stabil terbaru. GitHub menerima metadata koneksi seperti alamat IP. Pemeriksa tidak mengirim buku kas, akun Firebase atau token. Pengguna bisa mematikan pemeriksaan otomatis di **Pengaturan → Pembaruan**. Unduhan dan pemasangan memerlukan pilihan pengguna.

Saku membatasi sumber unduhan, menyimpan APK dalam cache privat dan memeriksa ukuran, SHA-256 dari metadata rilis, identitas paket, versi yang lebih tinggi serta sertifikat yang sama dengan aplikasi terpasang. Pemeriksaan diulang sebelum membuka pemasang Android. Jika pemasangan gagal, periksa asal APK dan kunci penandatanganan. Jangan menghapus aplikasi untuk memaksa pembaruan.

Rilis resmi memakai tag stabil `vX.Y.Z` dan aset universal `Saku-vX.Y.Z.apk` atau `Saku-vX.Y.Z-universal.apk`. Periksa digest GitHub sebelum publikasi. Jika mendistribusikan fork, gunakan identitas paket dan kunci sendiri. Sesuaikan repositori serta pola nama aset di `ReleasePolicy.kt` beserta pengujiannya, atau gunakan varian lokal tanpa pemeriksa pembaruan.

## Sebelum membuka kode atau merilis APK

1. Gunakan proyek Firebase terpisah untuk setiap fork. Jangan sertakan file konfigurasi asli, kunci admin, token App Check, berkas penandatanganan, data emulator, atau hasil build di Git.
2. Tinjau [aturan akses](firestore.rules) di proyek tujuan. Aturan harus membatasi akses buku ke pengguna yang sesuai. Uji dengan dua akun buatan dan permintaan tanpa login. Jangan mengaktifkan aturan terbuka untuk pengembangan.
3. Konfigurasi klien Firebase dapat dibaca dari APK yang mengaktifkan Firebase. Batasi kunci klien ke API Firebase yang digunakan. Hindari akses langsung ke Generative Language API melalui kunci klien. Kunci Gemini dan kredensial admin tidak boleh ikut aplikasi. Tinjau [panduan API key](https://firebase.google.com/docs/projects/api-keys) dan [daftar periksa Firebase](https://firebase.google.com/support/guides/security-checklist).
4. Periksa App Check untuk layanan yang digunakan. Uji instalasi melalui jalur distribusi yang dipilih sebelum mewajibkan pemeriksaan baru. Pantau kuota dan aktivitas layanan.
5. Jalankan `npm run check:public` sebelum commit. Pemeriksaan ini membaca **indeks Git** dan hanya menampilkan kategori serta nama berkas. Ia tidak mendeteksi setiap jenis data pribadi. Periksa manual gambar, arsip, metadata commit, dan riwayat sebelum publikasi.

## Jika terlanjur membagikan rahasia

Cabut atau rotasi rahasia yang terekspos, periksa akses yang tercatat, kemudian bersihkan artefak dan riwayat terkait. Menghapus file pada commit berikutnya saja masih menyisakan versi lama. Ikuti [panduan penanganan GitHub](https://docs.github.com/en/code-security/secret-scanning/working-with-secret-scanning-and-push-protection/remediating-a-leaked-secret).
