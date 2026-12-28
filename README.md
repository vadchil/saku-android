<p align="center">
  <img src="www/icon-192.png" width="88" alt="Ikon Saku">
</p>
<h1 align="center">Saku</h1>
<p align="center"><strong>Anggaran tunai, bank, dan e-wallet untuk Android</strong><br>
Bagi uang ke beberapa pos, catat setiap belanja, lalu cocokkan dengan isi dompet.</p>
<p align="center"><strong>Android 7+</strong> &nbsp; · &nbsp; Rust &amp; Tauri 2 &nbsp; · &nbsp; Kotlin &nbsp; · &nbsp; <a href="LICENSE">MIT</a></p>
<p align="center">
  <a href="https://vadchil.github.io/saku-android/">Situs Saku</a> · <a href="https://github.com/vadchil/saku-android/releases/latest">Unduh APK</a> · <a href="https://github.com/vadchil/saku-android/releases">Catatan rilis</a> ·
  <a href="https://github.com/vadchil/saku-android/tags">Tag versi</a> ·
  <a href="#tampilan">Tampilan</a> ·
  <a href="#mulai-mencatat">Cara pakai</a> ·
  <a href="#build-android">Build Android</a> ·
  <a href="FIREBASE.md">Firebase</a> ·
  <a href="CONTRIBUTING.md">Kontribusi</a>
</p>

Saku bisa dipakai **tanpa akun dan tanpa internet**. Misalnya, kamu punya Rp350.000. Bagi Rp200.000 untuk kebutuhan utama dan Rp150.000 untuk jajan. Setelah membeli camilan Rp10.000 dan menyisihkan Rp50.000 dari pos Jajan ke tabungan Sepatu, sisa Jajan menjadi Rp90.000. Uang tunai yang masih kamu pegang tetap Rp340.000 karena tabungan masih ada di dompet.

## Tampilan

| Beranda | Catat pengeluaran | Kalender |
| :---: | :---: | :---: |
| ![Saldo tunai dan sisa anggaran tiap pos](docs/screenshots/ringkasan.png) | ![Formulir nominal dan pilihan pos](docs/screenshots/catat.png) | ![Warna kalender mengikuti besar belanja harian](docs/screenshots/kalender.png) |

| Riwayat | Laporan bulanan | Rekap untuk dibagikan |
| :---: | :---: | :---: |
| ![Riwayat belanja dan perpindahan saldo](docs/screenshots/riwayat.png) | ![Pola pengeluaran dan persentase tiap pos](docs/screenshots/laporan.png) | ![Pratinjau kartu rekap tanpa nominal](docs/screenshots/rekap.png) |

Enam tampilan Saku 2.1 di Chrome pada ukuran layar ponsel, menggunakan data contoh dan simulasi layanan Android. Tombol **Insight AI** di layar laporan hanya tersedia pada build dengan Firebase.

## Saku 2.3

- **Riwayat dan kalender** memakai indeks tanggal. Hari dengan lebih dari 50 transaksi menampilkan 50 baris pertama dan tautan ke riwayat yang sudah difilter.
- **Anggaran, laporan dan Piko** menggunakan kembali hasil perhitungan selama buku dan tanggal acuannya sama.
- **Penyimpanan offline** tetap memakai berkas yang kompatibel dengan versi lama. Perubahan yang menunggu koneksi dapat memakai satu tugas sinkronisasi per akun. Buku tamu tetap terpisah.

## Saku 2.2

- **Dua versi, saldo sama?** Buka **Akun → Tinjau dua versi**. Bandingkan tanggal, nominal, catatan, pos dan dompet. Simpan masing-masing JSON sebelum memilih satu buku untuk semua perangkat.
- **Pulihkan dari file** menampilkan perbedaan sebelum mengganti buku. Tombol **Urungkan** tersedia selama 10 detik jika buku belum berubah. Cadangan lama tanpa ID transaksi lengkap dibandingkan menurut urutan.
- **Ekspor ringkasan** membuat PDF atau Excel tanpa baris transaksi. Centang opsi rincian untuk menyertakan tanggal dan catatan.
- **Keluar dari akun** tetap menyimpan buku di HP secara default. Setelah sinkronisasi selesai, kamu bisa meminta Saku menghapus salinan buku akun di HP ini. Buku tamu dan buku di Firebase tetap ada.

## Saku 2.1

- **Catat** tersedia di tengah navigasi bawah. Catat belanja dari kalender, riwayat, atau laporan tanpa menutup halaman yang sedang kamu lihat.
- **Riwayat** menampilkan 50 baris pertama. Pencarian dan filter tetap mencakup seluruh buku. Gunakan **Muat lagi** untuk transaksi sebelumnya, **Terlama** untuk langsung ke awal buku, dan **Lebih baru** untuk kembali. Saku menampilkan maksimal 150 baris sekaligus.
- **Laporan** menunjukkan pengeluaran, pemasukan, dan pos terbesar. Ketuk pos untuk melihat transaksi yang membentuk jumlahnya. Pilih hari dengan pengeluaran tertinggi untuk membuka kalender.
- Di **Kalender**, pilih **Daftar** jika tombol tanggal terlalu kecil.

## Perbaikan 2.0.1

- Tanya Piko membedakan harga total dan harga satuan. Periksa perkalian sebelum melihat simulasi. Minggu lalu berarti Senin sampai Minggu yang sudah selesai.
- Pada pos dengan batas belanja, **Sisa jatah** menunjukkan dana yang masih bisa dipakai setelah memperhitungkan batas dan tagihan. **Saldo pos** menunjukkan uang yang masih ada.
- **Cek dompet** menampilkan rincian koreksi per pos. Pilih sendiri sumber kekurangannya dan beri persetujuan jika perlu memakai tabungan. Ketuk **Urungkan** dalam 10 detik untuk membatalkan seluruh koreksi sekaligus.
- Koreksi baru tetap ada di Riwayat dan ekspor, di luar perhitungan pemasukan dan belanja. Saku mempertahankan transaksi lama apa adanya. Perbarui semua perangkat yang memakai buku yang sama agar laporan konsisten.
- Saat mengisi pengeluaran, kamu bisa membatalkan scan atau kembali ke isian manual. Pilih sendiri hasil scan yang akan menggantikan isian berbeda. Draf hanya ada di memori selama sesi dan akun yang sama.

## Saku 2.0

| Tanya Piko | Koreksi hasil scan | Tema gelap |
| :---: | :---: | :---: |
| ![Simulasi membeli sepatu](docs/screenshots/tanya.png) | ![Formulir hasil scan sebelum disimpan](docs/screenshots/scan.png) | ![Ringkasan dalam tema gelap](docs/screenshots/gelap.png) |

Pratinjau antarmuka di Chrome menggunakan buku contoh dan hasil scan simulasi.

- **Laporan → Tanya Piko** menghitung langsung dari buku lokal. Coba “Kenapa uangku cepat habis bulan ini?”, “Nabung 3 juta dalam 6 bulan”, atau “Kalau beli sepatu Rp300.000?”. Piko mengenali pola pertanyaan tertentu. Simulasi tidak mengubah saldo.
- **Tinjau bantuan AI** bersifat opsional. Setelah kamu menyetujui pengiriman, Gemini menerima topik, porsi pos terbesar, porsi belanja akhir pekan, dan arah tren bulanan. Pertanyaan asli, nama pos, nominal, catatan, dan foto tidak ikut dikirim. Jawaban AI berupa saran umum.
- **Catat cepat → Scan struk** membuka kamera atau pemilih gambar Android. Model teks Latin ML Kit disertakan dalam APK dan bekerja offline. Saku tidak menyertakan gambar dalam buku maupun sinkronisasi. Google dapat menerima metrik performa dan penggunaan SDK. Selalu periksa nominal, tanggal dan pos sebelum menyimpan.
- **Laporan → Bandingkan bulan** menampilkan grafik enam bulan dan perbandingan per pos serta dompet. Untuk bulan berjalan, pembanding berhenti pada tanggal yang sama atau akhir bulan yang lebih pendek. Ringkasan PDF dan Excel memuat nominal serta nama pos dan dompet. Rincian transaksi bersifat opsional. Simpan berkas di tempat pribadi.
- **Riwayat** mendukung pencarian tanggal seperti `3/3/2026` atau `2026-03`. Geser transaksi ke kanan untuk mengedit, ke kiri untuk membuka konfirmasi hapus.
- **Pengaturan → Tampilan dan getaran** menyediakan tema terang, gelap, atau mengikuti perangkat. Ketuk pos di Beranda untuk mengganti ikon dan warna. Buka kembali panduan fitur melalui **Yang baru di Saku**.

## Mulai mencatat

1. Pilih **Lanjut sebagai tamu**. Bagi saldo awal ke Kebutuhan Pokok, Sekunder, dan Tersier. Pos bisa diganti nama, dihapus jika belum digunakan, atau diarsipkan setelah saldonya dipindahkan.
2. Ketuk **Catat cepat**. Periksa pos, lalu ketuk nominal untuk langsung menyimpan. Pilih **Isi manual** untuk mengisi detail. Jika lupa mencatat kemarin, pilih tanggalnya lewat **Kalender**.
3. Buat **Target tabungan** dengan saldo awal nol. Gunakan **Sisihkan uang** untuk memindahkan saldo antarpos. Pemindahan ini tidak dihitung sebagai belanja.
4. Saat menghitung uang fisik, pilih **Cek dompet** dan periksa rincian selisih sebelum menyimpan koreksi. Sertakan uang yang kamu sisihkan jika masih ada di dompet.
5. Buka **Laporan** untuk melihat pola belanja dan memilih kartu rekap. Periksa pratinjau sebelum berbagi. Nominal, nama pos, dan catatan transaksi tidak ditampilkan pada kartu.

**Supaya tidak lupa** · Aktifkan pengingat harian dari ikon lonceng. Pilih **Pasang widget** di Pengaturan. Ukuran 2 × 2 membuka Catat cepat dan Kalender, 4 × 2 menambahkan Cek dompet, dan 4 × 4 menyediakan pintasan Scan struk, Tanya Piko, Smart Budget dan Laporan. Ukuran akhir mengikuti launcher. Widget tidak menampilkan nominal.

## Dompet

Dompet menunjukkan **di mana uang disimpan**, sedangkan pos menunjukkan **untuk apa uang itu digunakan**. Misalnya, saldo Rp350.000 terdiri dari Rp200.000 di Tunai dan Rp150.000 di bank. Kalau kamu menarik Rp50.000 dari bank, catat transfer dari bank ke Tunai. Total tetap Rp350.000 dan jatah tiap pos tetap sama.

| Semua dompet | Catat transfer | Riwayat satu rekening |
| :---: | :---: | :---: |
| ![Dompet tunai, bank, dan e-wallet](docs/screenshots/dompet.png) | ![Pratinjau saldo setelah transfer](docs/screenshots/transfer.png) | ![Riwayat dengan filter dompet](docs/screenshots/riwayat-dompet.png) |

Tampilan Multi Wallet yang diuji di Chrome dengan data contoh.

1. Ketuk **Dompet** di bawah kartu saldo, lalu **Tambah dompet**. Pilih Tunai, Bank, atau E-wallet. Cukup beri nama yang mudah dikenali. Saku tidak memerlukan nomor rekening atau akses ke layanan bank.
2. Catatan lama otomatis masuk ke **Tunai**. Jika uang di rekeningmu sudah termasuk di sana, buat dompet dengan saldo Rp0 lalu catat **Transfer**. Jika belum tercatat, isi saldo awal dan pilih pos untuk menerimanya.
3. Pilih dompet dan pos untuk belanja, pemasukan, atau transaksi berulang. Pengeluaran memerlukan saldo cukup di keduanya. Periksa jadwal lama jika perlu mengganti sumber dananya dari Tunai.
4. Buka rincian dompet untuk **Cek saldo** atau melihat riwayat. Dompet tambahan bisa diarsipkan setelah saldo kosong dan jadwal dipindahkan. Riwayatnya tetap tersimpan.
5. Gunakan **Pindah saldo** untuk mengubah pembagian antarpos. Gunakan **Transfer** untuk mencatat perpindahan uang antardompet. Keduanya tidak dihitung sebagai pengeluaran. Saku hanya mencatat, tanpa mengirim uang.

Cadangkan buku dan perbarui semua perangkat yang memakai akun yang sama sebelum menggunakan Multi Wallet. Versi sebelumnya belum mengenali transfer antardompet dan saldo awal dompet baru.

## Smart Budget

Ketuk **Jatah hari ini** di bawah saldo pada Beranda untuk membuka Smart Budget. Misalnya, saldo Jajan Rp150.000 dengan tagihan Rp30.000 dan 12 hari tersisa. Sebelum belanja hari ini, sarannya Rp10.000 per hari. Kalau sudah belanja Rp4.000, saran hari ini tinggal Rp6.000.

- **Periode dan batas pos** mengikuti tanggal mulai pilihanmu. Tanggal 31 jatuh pada hari terakhir di bulan yang lebih pendek, lalu kembali ke tanggal 31 jika tersedia. Kalender dan laporan tetap mengikuti bulan kalender.
- **Batas tiap periode** boleh dikosongkan untuk mengikuti saldo. Jika ada riwayat, kamu bisa memakai rata-rata hingga tiga periode sebelumnya. Opsi bawaan menambahkan sisa jatah ke periode baru tanpa menambah uang tunai. Mengubah tanggal mulai atau opsi bawaan mengatur ulang bawaan semua pos. Mengubah batas satu pos mengatur ulang bawaan pos itu saja.
- **Sisa hari ini** memperhitungkan saldo, batas, pengeluaran dan tagihan terjadwal. Tabungan dan pindah saldo dikecualikan. Jadwal pemasukan baru dihitung setelah dicatat. Saran harian dan perkiraan kapan dana habis tidak menghalangi pencatatan.
- **Simulasi belanja** memperlihatkan dampak rencana belanja pada jatah hari ini dan hari berikutnya tanpa mengubah buku.
- **Transaksi berulang** mencatat pemasukan atau pengeluaran setiap hari, minggu, atau bulan. Tentukan tanggal akhir bila perlu. Ketuk jadwal untuk mengedit, menjeda, melewati satu kejadian, atau menghapus jadwal. Transaksi lama tetap ada. Saat dilanjutkan, tanggal selama jeda dilewati.

Jadwal diproses di perangkat saat Saku aktif atau dibuka kembali, termasuk saat offline. Jadwal hanya mencatat transaksi di buku Saku dan tidak melakukan pembayaran. Jika saldo pos kurang, cek jadwal yang tertunda sebelum menambah dana. Saku akan mencoba mencatatnya lagi setelah saldo cukup. Perbarui semua perangkat sebelum menggunakan jadwal pada akun yang sama.

## Bersama Piko

Buka **Laporan → Pencapaian** atau pilih **Bersama Piko** dari Pengaturan. Piko membandingkan tujuh hari terakhir dengan tujuh hari sebelumnya di HP, tanpa akun, koneksi internet, atau panggilan AI. Jika ada beberapa pos dengan pengeluaran di kedua rentang, yang ditampilkan adalah pos dengan selisih rupiah terbesar. Ketuk **Lihat perbandingan** untuk memeriksa tanggal dan nominalnya.

| Pencapaian | Pengingat anggaran | Malam hari |
| :---: | :---: | :---: |
| ![Progres tujuh hari dan lencana Piko](docs/screenshots/piko.png) | ![Pengingat untuk pos Jajan di Smart Budget](docs/screenshots/piko-anggaran.png) | ![Piko tertidur dan tiga lencana terkumpul](docs/screenshots/piko-malam.png) |

Tampilan di Chrome menggunakan data contoh. Ketuk salah satu lencana untuk melihat cara mendapatkannya.

- **7 Hari Rajin Mencatat** diperoleh setelah tujuh hari berturut-turut mencatat pemasukan atau pengeluaran secara manual. Jadwal otomatis, saldo awal, transfer, dan pindah saldo tidak dihitung.
- **Target Pertama** diperoleh saat satu tabungan mencapai target. Uang boleh dipakai setelahnya. Pertahankan pos dan nilai target agar riwayatnya tetap dihitung.
- **Sebulan Sesuai Anggaran** diperoleh setelah satu periode Smart Budget penuh dengan belanja di setidaknya satu pos berbatas dan tanpa melewati batas pos mana pun. Bawaan dari periode sebelumnya ikut dihitung.

Lencana dihitung ulang dari isi buku, target, dan batas yang masih ada. Mengurungkan transaksi, menyunting riwayat, atau mengubah batas bisa mengubah progres. Piko mengingatkan saat setidaknya 80% jatah pos terpakai atau sudah disisihkan untuk tagihan. Jika tidak ada batas tetap, jatah dihitung dari pengeluaran periode ini ditambah saldo pos.

Piko tidur mulai pukul 21.00 sampai sebelum 05.00 sesuai jam perangkat. Matikan **Animasi Piko** jika ingin tampilan statis. Mode privasi menyembunyikan insight personal dan pencapaian. Fitur **Insight AI** tetap opsional dan terpisah.

## Catatan harian dan privasi

- **Catat cepat** memilih pos belanja terakhir yang masih punya saldo. Nominal yang melebihi sisa pos tidak bisa dipilih. Pintasan Catat di widget membuka menu yang sama.
- **Urungkan** tersedia selama 10 detik setelah mencatat, mengedit, atau menghapus transaksi biasa. Jika buku berubah, periksa riwayat sebelum mencatat lagi.
- **Riwayat** bisa dicari dengan kata dalam catatan, nama pos, atau nominal tepat seperti `Rp12.000`. Tekan ikon kalender untuk menyaring tanggal awal dan akhir. Filter jenis dan pos tetap bisa dipakai bersamaan.
- **Mode privasi** bisa diubah lewat ikon mata di Beranda atau **Pengaturan → Privasi dan keamanan**. Saat aktif, Saku menyamarkan nominal, catatan, serta nama pos dan dompet. Kalender, laporan, rekap dan perbandingan buku disembunyikan. Kamu masih bisa mencari tanggal, label seperti **Pos 1**, dan jenis transaksi, sedangkan Catat cepat membuka formulir dengan input tersamarkan.
- **Kunci aplikasi** memakai verifikasi layar Android, termasuk biometrik bila tersedia. Aktifkan dari **Pengaturan → Privasi dan keamanan** setelah mengatur kunci layar HP. Pilihan ini berlaku di perangkat tersebut untuk akun dan buku tamu.

## Memperbarui Saku

Masih memakai **v1.3.0**? Unduh [APK resmi terbaru](https://github.com/vadchil/saku-android/releases/latest) sekali dan pilih **Update** di Android. Pasang di atas aplikasi yang ada. Simpan cadangan JSON terlebih dahulu, terutama jika memakai mode tamu. **Jangan hapus aplikasi atau data Saku** jika Android menolak pemasangan.

Mulai **v1.4.0**, APK resmi memeriksa rilis stabil GitHub saat kamu membuka atau kembali ke Saku, termasuk dalam mode tamu. Setelah pemeriksaan berhasil, Saku menunggu 24 jam sebelum mengecek otomatis lagi. Pencatatan tetap bisa berjalan tanpa internet.

1. Ketuk pemberitahuan versi baru di beranda atau buka **Pengaturan → Pembaruan**. Di sini kamu juga bisa memeriksa secara manual atau mematikan **Cek otomatis**.
2. Pilih **Unduh pembaruan**. Setelah APK lolos pemeriksaan, izinkan pemasangan dari Saku bila diminta Android.
3. Kembali ke Saku, pilih **Pasang pembaruan**, lalu konfirmasi di Android. Kamu bisa mencabut izin pemasangan setelah selesai.

Build lokal tanpa Firebase tidak meminta izin internet atau pemasangan APK. Pengelola fork dapat membaca [panduan distribusi](SECURITY.md#pembaruan-android) sebelum merilis build sendiri.

### Apa yang baru?

Mulai **v1.5.0**, buka **Pengaturan → Pembaruan** untuk membaca ringkasan perubahan sebelum mengunduh APK. Ketuk **Selengkapnya** untuk melihat detail. Kalau Saku sudah terbaru, catatan yang tampil adalah milik versi terpasang.

Saku mengambil catatan dari GitHub bersamaan dengan pemeriksaan versi. Catatan terakhir tetap bisa dibaca tanpa internet setelah berhasil dimuat. Teks ditampilkan tanpa tautan aktif dan dibatasi hingga 16.384 karakter. Riwayat lengkap tersedia di [semua rilis](https://github.com/vadchil/saku-android/releases).

## Di mana data disimpan?

| | Tamu | Masuk dengan email atau Google |
| --- | --- | --- |
| Buku kas | Di perangkat | Salinan lokal per akun dan Cloud Firestore |
| Tanpa internet | Sejak pertama dibuka | Setelah masuk pertama kali dan buku tersedia |
| Ganti perangkat | Ekspor dan pulihkan JSON | Masuk ke akun yang sama |
| Saat perubahan bertabrakan | Tidak berlaku | Perubahan berbeda digabung. Konflik perlu ditinjau |

Saat akun masih kosong, pilih **Salin buku tamu ke akun** atau **Buat buku baru**. Salinan tamu asli tetap di HP dan bisa dibuka kembali setelah keluar. Jika akun sudah punya buku, Saku mengambilnya otomatis. Periksa status lewat **Pengaturan → Akun**. Android bisa menunda pengiriman di latar belakang. Setelah penghentian paksa, buka kembali Saku.

> **Sebelum mencopot aplikasi atau berpindah HP**, simpan cadangan dari **Pengaturan → Cadangkan atau pulihkan**. File JSON tidak terenkripsi. Pemulihan mengganti buku yang aktif dan dapat tersinkron ke perangkat lain. Simpan cadangan secara pribadi.

[Privasi dan keamanan](SECURITY.md) · [Panduan akun, sinkronisasi, dan AI](FIREBASE.md)

## Build Android

Saku menggunakan **Rust + Tauri 2**, antarmuka HTML, CSS, dan JavaScript, serta Kotlin untuk integrasi Android. Kode sumber ini bisa dibangun tanpa proyek Firebase, server, atau kunci milik pengelola.

### Persiapan Windows

- [Prasyarat Tauri untuk Windows dan Android](https://v2.tauri.app/start/prerequisites/) termasuk Microsoft C++ Build Tools, Windows SDK, dan Rust stable melalui rustup.
- Node.js 22 atau 24 dengan npm, JDK 21 dengan `JAVA_HOME`, dan Android SDK Platform 37.
- Android SDK Platform-Tools, Build-Tools 36.0.0 dan NDK 28.2.13676358. Atur `ANDROID_HOME` dan `NDK_HOME` bila lokasinya berbeda dari bawaan Android Studio.
- Android 7.0 (API 24) atau lebih baru dengan Android System WebView yang mutakhir untuk menjalankan aplikasi.

Dari PowerShell di folder hasil clone, pasang target Android dan bangun APK universal. Build pertama memerlukan koneksi untuk mengunduh dependensi.

```powershell
. .\environment.ps1
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
.\build.ps1
```

Skrip memasang dependensi dari lockfile, menjalankan tes, membangun, lalu menandatangani **`Saku.apk`** di folder proyek. Kunci untuk build pertamamu dibuat di luar repositori, di `%LOCALAPPDATA%\Saku-AndroidSigning`. Simpan kunci beserta sarana pemulihannya dengan aman. Pembaruan aplikasi memerlukan sertifikat yang sama.

Untuk memeriksa build tanpa membuat atau memakai kunci penandatanganan, jalankan `.\build.ps1 -Unsigned`. APK tanpa tanda tangan belum bisa dipasang. Kode Android khusus sudah ada di `src-tauri/gen/android`. Jangan membuat ulang folder ini dengan `tauri android init`.

### Firebase opsional

Tanpa `google-services.json`, build lokal tidak meminta izin internet. Untuk mengaktifkan akun, sinkronisasi, dan Insight AI, gunakan **proyek Firebase milikmu sendiri** dan ikuti [FIREBASE.md](FIREBASE.md). Statistik lokal tetap tersedia tanpa AI. Pengiriman statistik ke layanan AI memerlukan persetujuan terpisah.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| [www](www) | Antarmuka, perhitungan anggaran, kalender, rekap, penggabungan perubahan |
| [src-tauri/src](src-tauri/src) | Validasi Rust, penyimpanan buku tamu, komunikasi dengan Android |
| [app/src](src-tauri/gen/android/app/src) | Kotlin untuk widget, pengingat, penyimpanan per akun dan varian lokal atau Firebase |
| [firestore.rules](firestore.rules) | Aturan akses buku per pengguna |
| [tests](tests) | Pengujian anggaran, privasi rekap, sinkronisasi dan pembaruan |

## Pengujian dan kontribusi

```powershell
npm.cmd ci
npm.cmd test
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
npm.cmd run check:public
```

Jalankan `node scripts/benchmark-bridge.cjs` untuk membandingkan ukuran argumen JSON saat menyimpan buku dengan versi sebelumnya dan dengan nomor revisi. Angka ini mengukur argumen aplikasi sebelum pembungkus Tauri.

Jalankan `node scripts/benchmark-recovery.cjs` untuk mengukur penyimpanan dan peninjauan konflik lokal pada 5.000 serta 20.000 transaksi sintetis. Angka adalah median lima pengukuran setelah pemanasan di komputer tersebut. Jumlah bagian unggahan dihitung dari ukuran gzip. Pengujian ini tidak menggunakan Firebase atau mengukur jaringan maupun perangkat Android.

Untuk menguji aturan pembaruan pada build dengan Firebase, jalankan perintah ini dari folder proyek setelah build Android.

```powershell
Push-Location src-tauri/gen/android
.\gradlew.bat :app:testUniversalDebugUnitTest -x :app:rustBuildUniversalDebug
Pop-Location
```

Baca [panduan kontribusi](CONTRIBUTING.md) untuk cara menguji mode pesawat, mengambil screenshot dengan data contoh, dan memeriksa isi commit. Untuk masalah yang menyangkut data pribadi, ikuti [panduan keamanan](SECURITY.md).

## Lisensi dan atribusi

Kode Saku menggunakan [Lisensi MIT](LICENSE). Saat mendistribusikan ulang, sertakan pemberitahuan hak cipta dan teks lisensinya.

Font DM Sans disertakan dengan [SIL Open Font License 1.1](www/OFL.txt). Dependensi pihak ketiga mengikuti lisensinya masing-masing.
