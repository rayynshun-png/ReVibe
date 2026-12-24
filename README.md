# Revibe
Butuh Node.js 18+.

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

## Sambungan untuk APK (WebView)
Pasang objek JavaScript bernama RevibeNative dengan:
- requestOverlayPermission() : buka izin "Tampilkan di atas aplikasi lain"
- setIsland(boolean) : saklar Dynamic Island di Profil
- update(title, artist, cover, playing, position, duration) : data lagu (detik)
Tombol dari pil asli cukup menjalankan document.getElementById("prev" | "toggle" | "next").click().
Aplikasi yang menampilkan pil saat ditinggalkan dan menyembunyikannya saat dibuka lagi.

## Cari dari suara
Di halaman Cari: rekam 10 detik atau pilih file (maksimal 8 MB). Lagu dikenali lewat API resmi AudD.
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
