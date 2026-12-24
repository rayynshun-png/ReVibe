// Lirik cadangan dari Musixmatch (API tidak resmi), diringkas dari scrape musixmatch.mjs.
const BASE = "https://apic-appmobile.musixmatch.com/ws/1.1";
const APP_ID = "android-player-v1.0";
const headers = { "user-agent": "Musixmatch/8.5.0 (Android 13; Pixel 7)", "x-requested-with": "com.musixmatch.android.lyrify" };
let token = "";

const call = async (path, params) => {
  const qs = new URLSearchParams({ app_id: APP_ID, format: "json", ...params });
  const res = await fetch(`${BASE}/${path}?${qs}`, { headers, signal: AbortSignal.timeout(10000) });
  return (await res.json()).message;
};
const getToken = async () => {
  const value = (await call("token.get", {}))?.body?.user_token;
  if (!value || /^0+$/.test(value)) throw new Error("musixmatch: token belum tersedia");
  return value;
};
const request = async (path, params, retry = true) => {
  token ||= await getToken();
  const m = await call(path, { ...params, usertoken: token });
  const code = m?.header?.status_code;
  if (retry && (code === 401 || code === 403)) { token = ""; return request(path, params, false); }
  if (code !== 200) throw new Error("musixmatch: " + code);
  return m.body;
};

const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// "Artis - Judul (Official Video)" -> judul dan artis yang bersih
const tidy = ({ title, artist }) => {
  const t = title.replace(/\(.*?\)|\[.*?\]/g, "").split("|")[0].replace(/official.*$/i, "").trim();
  const i = t.indexOf(" - ");
  return i > 0 ? { q_artist: t.slice(0, i), q_track: t.slice(i + 3) } : { q_artist: artist, q_track: t };
};

module.exports = async (song) => {
  const query = tidy(song);
  const calls = (await request("macro.subtitles.get", { namespace: "lyrics_synched", subtitle_format: "mxm", ...query })).macro_calls || {};
  const found = calls["matcher.track.get"]?.message?.body?.track;
  const a = norm(found?.track_name), b = norm(query.q_track);
  // jangan tampilkan lirik lagu lain
  if (!a || !b || !(a.includes(b) || b.includes(a))) return { synced: false, lines: [] };
  const sub = calls["track.subtitles.get"]?.message?.body?.subtitle_list?.[0]?.subtitle?.subtitle_body;
  if (sub) return { synced: true, lines: JSON.parse(sub).map((x) => ({ t: x.time.total, text: x.text })) };
  const plain = calls["track.lyrics.get"]?.message?.body?.lyrics?.lyrics_body || "";
  return { synced: false, lines: plain.split("\n").map((text) => ({ text })) };
};
