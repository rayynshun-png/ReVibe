// Scraper ADMUSIFY. Creator: Rin imup
// Sumber: https://whatsapp.com/channel/0029Vb8SClgHQbRwhvyMDo0m
const axios = require("axios");

const BASE = "https://admusify.freebuff.site";
const HEAD = {
  "user-agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  accept: "application/json",
  referer: BASE + "/",
};

const api = async (path, params) => {
  const res = await axios.get(BASE + path, { params, headers: HEAD, timeout: 25000, validateStatus: () => true });
  if (res.status !== 200) throw new Error("HTTP " + res.status + " dari sumber musik");
  return res.data;
};

const mapSong = (s) => ({
  id: s.id || "", title: s.title || "", artist: s.artist || "", album: s.album || "",
  cover: s.cover || "", duration: Number(s.duration || 0), year: s.year || "",
  preview: s.preview || "", source: s.source || "",
});

const searchSongs = async (q) => ({ songs: ((await api("/api/search", { q })).songs || []).map(mapSong) });
const section = async (key, limit = 10) => ((await api("/api/section", { key, limit })).songs || []).map(mapSong);

// Bentuk scraper: lihat _template.js
module.exports = {
  name: "admusify",
  hosts: [/^admusify\.freebuff\.site$/, /(^|\.)dzcdn\.net$/],
  search: async (q) => (await searchSongs(q)).songs,
  section,
  stream: async ({ id, title, artist, duration, preview }) =>
    ((await api("/api/stream", { id, title, artist, duration, preview })).urls || []).filter(Boolean).map((u) => new URL(u, BASE).href),
  lyrics: async ({ title, artist, album, duration }) => {
    const d = await api("/api/lyrics", { title, artist, album, duration });
    return { synced: d.synced === true, lines: d.found ? d.lines || [] : [] };
  },
  image: (u) => (/^https?:/i.test(u) ? u : `${BASE}/api/image?u=${encodeURIComponent(u)}`),
};
