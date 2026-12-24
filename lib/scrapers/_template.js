// Salin file ini jadi mis. "sumberku.js" lalu isi. File berawalan "_" tidak dimuat.
module.exports = {
  name: "sumberku",                 // harus unik
  hosts: [/^cdn\.contoh\.com$/],     // domain audio yang boleh diputar (https)
  // Lagu: { id, title, artist, album, cover, duration, year }
  search: async (q) => [],
  section: async (kategori, limit) => [], // trending | pop | galau | dangdut | akustik
  stream: async (song) => [],       // daftar URL audio
  lyrics: async (song) => ({ synced: false, lines: [] }), // lines: [{ t: detik, text }]
  image: (url) => url,
};
