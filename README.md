# Revibe
Butuh Node.js 20.12+ (lokal maupun Vercel).

    npm install
    npm start

Buka http://localhost:3000

- lib/scrapers/ : satu file per sumber; salin _template.js untuk menambah, lalu restart. admusify.js = Admusify, soundcloud.js = SoundCloud (creator: Rin imup)
- Notifikasi media: jalan di Chrome lewat localhost atau HTTPS
- public/extra.js : playlist, riwayat, profil, navbar kaca geser, popup notifikasi (data disimpan di perangkat)
- Sedang diputar: notifikasi media bawaan HP (cover, tombol, posisi lagu); public/island.js = Dynamic Island di dalam web
- public/more.js : riwayat pencarian, menu lagu, antrean, timer tidur, geser ganti lagu, pasang sebagai aplikasi
- lib/spotify.js : nama dan foto artis (tidak resmi); lagunya tetap dari lib/scrapers
- server.js : API /api/artists, /api/artist, /api/home/:kategori, /api/search, /api/detail, /api/play

## Deploy ke Vercel (Node.js)

Project ini sudah disiapkan sebagai Express app untuk Vercel. File `server.js` mengekspor aplikasi Express saat dijalankan di Vercel, sedangkan `npm start` tetap menjalankan server lokal. File di `public/` akan disajikan oleh Vercel CDN.

1. Upload isi folder project ini ke repository GitHub (pastikan `package.json`, `server.js`, `vercel.json`, `public/`, dan `lib/` berada di root repository).
2. Di Vercel, pilih **Add New → Project**, lalu import repository tersebut.
3. Biarkan Framework Preset terdeteksi otomatis sebagai **Express**. Jika diminta, Root Directory adalah folder yang berisi `package.json`.
4. Biarkan Build Command dan Output Directory pada pengaturan otomatis/default. Vercel akan menjalankan instalasi dependency dari `package.json`.
5. (Opsional) Tambahkan Environment Variable `AUDD_API_TOKEN` untuk fitur pencarian lagu dari suara. Tanpa token, aplikasi memakai token uji AudD yang kuotanya terbatas.
6. Tekan **Deploy**. Setelah selesai, buka domain Vercel yang diberikan. Endpoint `/healthz` menampilkan status `ok` bila server berjalan.

Catatan: batas unggahan request standar Vercel adalah 4.5 MB, jadi fitur pengenalan lagu membatasi file ke 4 MB agar tidak gagal saat dikirim ke API.

## Sambungan untuk APK (WebView)
Pasang objek JavaScript bernama RevibeNative dengan:
- requestOverlayPermission() : buka izin "Tampilkan di atas aplikasi lain"
- setIsland(boolean) : saklar Dynamic Island di Profil
- update(title, artist, cover, playing, position, duration) : data lagu (detik)
Tombol dari pil asli cukup menjalankan document.getElementById("prev" | "toggle" | "next").click().
Aplikasi yang menampilkan pil saat ditinggalkan dan menyembunyikannya saat dibuka lagi.

## Cari dari suara
Di halaman Cari: rekam 10 detik atau pilih file (maksimal 4 MB). Lagu dikenali lewat API resmi AudD.
Daftar di https://dashboard.audd.io, salin .env.example jadi .env, isi AUDD_API_TOKEN.
Tanpa token dipakai token "test" (10 permintaan per hari). Mikrofon butuh localhost atau HTTPS.
Isi .env otomatis dibaca mulai Node 20.12; versi lebih lama: AUDD_API_TOKEN=xxx npm start

## Popup notifikasi
public/popup.js: popup tiap ganti lagu (cover, Jeda, Berikutnya). Butuh localhost atau HTTPS dan izin notifikasi.
Kalau tidak melayang, aktifkan "notifikasi melayang/pop-up" untuk browsernya di pengaturan HP.

## Bahasa
Profil → Bahasa: Indonesia atau English. Terjemahan ada di public/lang.js.

## Lagu artis dan cuplikan
- Halaman artis menampilkan lagu resmi dari API publik Deezer (lib/catalog.js); foto tetap seperti biasa.
- Cuplikan 30 detik ditolak; server mencari versi penuh di scraper lain (lib/match.js).
