# Berkontribusi ke Saku

Pilih satu perbaikan per pull request. Jelaskan masalah pengguna, solusi, dan cara mengujinya di Android. Pakai bahasa Indonesia yang ringkas pada antarmuka.

## Lingkungan lokal

Ikuti [panduan build](README.md#build-android). Mulai dari mode tamu tanpa konfigurasi cloud. Untuk perubahan Firebase, ikuti [panduan Firebase](FIREBASE.md) dengan proyek pengujian sendiri. Simpan perubahan pada file Android khusus saat memperbarui Tauri.

## Sebelum commit

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run test:public
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
git diff --cached --stat
git diff --cached --check
npm.cmd run check:public
```

Tambahkan hanya file yang dimaksud ke staging area sebelum tiga pemeriksaan terakhir. Untuk mengaktifkan pemeriksaan lokal otomatis pada clone yang kamu percaya, jalankan `git config --local core.hooksPath .githooks`. Jika sudah menggunakan hook pribadi, jalankan `node scripts/check-public.cjs` dari hook tersebut. Tinjau alamat email commit lewat pengaturan Git dan gunakan email noreply dari GitHub jika ingin menjaga privasi.

## Uji perubahan

- **Buku kas** · Coba uang masuk, pengeluaran, pembatalan, dan transfer. Pastikan transfer tidak mengubah total uang. Tambahkan tes regresi untuk perubahan hitungan.
- **Offline** · Aktifkan mode pesawat dan simpan transaksi. Tutup lalu buka aplikasi. Catatan harus tetap tersedia. Untuk akun, sambungkan internet dan cek perubahan terkirim satu kali.
- **Dua perangkat** · Ubah transaksi yang berbeda saat offline, lalu transaksi yang sama. Periksa hasil gabung dan pilihan menyimpan kedua versi ketika terjadi konflik.
- **Antarmuka** · Lampirkan screenshot dari emulator atau HP uji dengan saldo dan catatan buatan. Pastikan tidak ada alamat email, nama akun, atau notifikasi pribadi. Simpan screenshot dokumentasi dalam `docs/screenshots`.
- **Widget** · Cek tombol Catat, Cek dompet, dan tampilan setelah berganti akun.

Jangan gunakan data finansial asli dalam tes. Untuk laporan sensitif, baca [SECURITY.md](SECURITY.md).
