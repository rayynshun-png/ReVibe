// SoundCloud. Creator: Rin imup
// Sumber: https://whatsapp.com/channel/0029VbFJGhCF6sn1Y9DlT01H
// Disesuaikan ke bentuk scraper Revibe (lihat _template.js).
const axios = require("axios");

const BASE = "https://soundcloud.com";
const API = "https://api-v2.soundcloud.com";
const opt = {
  headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36" },
  timeout: 20000,
  validateStatus: () => true,
};
const get = (url, params) => axios.get(url, { ...opt, params });

let cachedId = "";
const clientId = async () => {
  if (cachedId) return cachedId;
  const home = String((await get(BASE + "/")).data);
  for (const [script] of [...home.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].reverse()) {
    const m = String((await get(script)).data).match(/client_id:"([A-Za-z0-9]+)"/);
    if (m) return (cachedId = m[1]);
  }
  throw new Error("client_id SoundCloud tidak ditemukan");
};

const api = async (url, params, retry = true) => {
  const r = await get(url, { ...params, client_id: await clientId() });
  if (r.status === 401 && retry) { cachedId = ""; return api(url, params, false); }
  if (r.status !== 200) throw new Error("SoundCloud HTTP " + r.status);
  return r.data;
};

const usable = (t) => ((t.media && t.media.transcodings) || []).filter(
  (x) => ["progressive", "hls"].includes(x.format?.protocol) && !/opus|abr/.test(x.preset)
);
const search = async (q, limit = 20) => {
  const d = await api(API + "/search/tracks", { q, limit });
  return (d.collection || [])
    // buang yang cuma cuplikan, diblokir, terenkripsi, atau mix panjang
    .filter((t) => !["SNIP", "BLOCK"].includes(t.policy) && usable(t).length && t.duration < 15 * 60e3)
    .map((t) => ({
      id: String(t.id), title: t.title, artist: t.user?.username || "", album: "",
      cover: (t.artwork_url || t.user?.avatar_url || "").replace("-large", "-t500x500"),
      duration: Math.round(t.duration / 1000), year: (t.release_date || t.created_at || "").slice(0, 4),
    }));
};

const QUERY = { trending: "viral indonesia", pop: "pop indonesia", galau: "lagu galau", dangdut: "dangdut koplo", akustik: "akustik cover indonesia" };

module.exports = {
  name: "soundcloud",
  hosts: [/(^|\.)sndcdn\.com$/, /(^|\.)soundcloud\.cloud$/],
  search,
  section: (key, limit) => search(QUERY[key] || key, limit),
  stream: async ({ id }) => {
    const track = await api(`${API}/tracks/${encodeURIComponent(id)}`);
    const list = usable(track);
    const pick = list.find((x) => x.format.protocol === "progressive") || list.find((x) => x.preset === "aac_160k") || list[0];
    if (!pick) return [];
    const d = await api(pick.url, { track_authorization: track.track_authorization || "" });
    return d.url ? [d.url] : [];
  },
  lyrics: async ({ title, artist }) => {
    const find = async (params) => (await get("https://lrclib.net/api/search", params)).data?.[0];
    const f = (await find({ track_name: title, artist_name: artist })) || (await find({ q: title }));
    if (!f) return { synced: false, lines: [] };
    const synced = [...String(f.syncedLyrics || "").matchAll(/\[(\d+):(\d+(?:\.\d+)?)\](.*)/g)]
      .map((m) => ({ t: m[1] * 60 + Number(m[2]), text: m[3].trim() }));
    return synced.length
      ? { synced: true, lines: synced }
      : { synced: false, lines: String(f.plainLyrics || "").split("\n").map((text) => ({ text })) };
  },
  image: (u) => u,
};
