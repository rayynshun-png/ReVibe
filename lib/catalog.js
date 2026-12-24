// Daftar lagu resmi artis dari API publik Deezer (tanpa akun/kunci). Audionya tetap dari lib/scrapers.
const axios = require("axios");

const get = async (path, params) => {
  const { data } = await axios.get("https://api.deezer.com" + path, { params, timeout: 15000 });
  if (data.error) throw new Error("Deezer: " + data.error.message);
  return data;
};
const track = (t) => ({
  id: "katalog:" + t.id, source: "katalog", title: t.title, artist: t.artist.name, duration: t.duration,
  album: t.album?.title || "", cover: t.album?.cover_big || "", year: String(t.release_date || "").slice(0, 4),
});
const same = (a, b) => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

module.exports = {
  songsOf: async (name) => {
    const found = (await get("/search/artist", { q: name, limit: 5 })).data.find((a) => same(a.name, name));
    return found ? (await get(`/artist/${found.id}/top`, { limit: 50 })).data.map(track) : [];
  },
  track: async (id) => {
    if (!/^\d{1,15}$/.test(id)) throw new Error("ID tidak valid");
    return track(await get(`/track/${id}`));
  },
};
