const express = require("express");
const axios = require("axios");
const path = require("path");
const sources = require("./lib/scrapers");
const hls = require("./lib/hls");
const western = require("./lib/chart");
const spotify = require("./lib/spotify");
const recognize = require("./lib/recognize");
const catalog = require("./lib/catalog");
const match = require("./lib/match");
try { process.loadEnvFile(path.join(__dirname, ".env")); } catch {} // Node 20.12+

const app = express();
app.use(express.static(path.join(__dirname, "public")));

// Health check untuk memudahkan pengecekan deployment.
app.get("/healthz", (req, res) => res.json({ status: "ok" }));

const CATEGORIES = { barat: "Barat Populer", trending: "Trending", pop: "Pop Indo", galau: "Galau", dangdut: "Dangdut", akustik: "Akustik" };

const cache = new Map();
async function cached(key, ttlMs, load) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = await load();
  if (value.length) {
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    cache.set(key, { value, exp: Date.now() + ttlMs });
  }
  return value;
}

// Lagu yang pernah tampil disimpan, supaya detail dan play memakai lagu yang sama persis.
const songs = new Map();
const tidy = (v) => String(v || "").replace(/[([{]?\s*(?:sound\s?cloud|admusify|admusik)\s*[)\]}]?/gi, " ").replace(/\s*[|\-–]\s*$/, "").replace(/\s+/g, " ").trim() || "Tanpa judul";
const clean = (t) => {
  songs.set(t.id, t);
  if (songs.size > 2000) songs.delete(songs.keys().next().value);
  return { id: t.id, title: tidy(t.title), artist: t.artist, album: t.album, duration: t.duration, source: t.source, thumbnail: t.cover };
};
const text = (v) => (typeof v === "string" ? v.trim().slice(0, 200) : "");
const findSong = async ({ id, title, artist }) => {
  id = text(id);
  if (songs.has(id)) return songs.get(id);
  if (id.startsWith("katalog:")) {
    const t = await catalog.track(id.slice(8));
    songs.set(t.id, t);
    return t;
  }
  const list = await sources.search(`${text(title)} ${text(artist)}`.trim());
  // favorit lama tersimpan tanpa awalan sumber
  return list.find((s) => s.id === id || s.rawId === id);
};

app.get("/api/home/:category", async (req, res) => {
  const key = req.params.category;
  if (!Object.hasOwn(CATEGORIES, key)) return res.status(404).json({ error: "Kategori tidak ada" });
  const items = key === "barat" ? await western() : await cached(`home:${key}`, 10 * 60e3, async () => {
    return sources.section(key, 20);
  });
  if (!items.length) return res.status(502).json({ error: "Sumber musik tidak memberi data" });
  res.json({ title: CATEGORIES[key], items: items.map(clean) });
});

app.get("/api/search", async (req, res) => {
  const q = text(req.query.q);
  if (!q) return res.status(400).json({ error: "Kata kunci kosong" });
  const key = q.toLowerCase();
  // lagu yang sudah dikenal server ikut dipakai kalau judulnya berawalan sama
  const known = [...songs.values()].filter((s) => String(s.title).toLowerCase().startsWith(key));
  const found = await cached(`search:${key}`, 5 * 60e3, () => sources.search(q, 50)).catch((e) => {
    if (known.length) return [];
    throw e;
  });
  const unique = new Map([...known, ...found].map((s) => [s.id, s]));
  res.json({ items: [...unique.values()].map(clean) });
});

app.post("/api/recognize", express.raw({ type: "application/octet-stream", limit: "8mb" }), async (req, res) => {
  if (!req.body?.length) return res.status(400).json({ error: "Audio kosong" });
  res.json({ result: await recognize(req.body) });
});

app.get("/api/detail", async (req, res) => {
  const song = await findSong(req.query);
  if (!song) return res.status(404).json({ error: "Detail lagu tidak ditemukan" });
  res.json({ ...clean(song), releaseDate: song.year });
});

const POPULAR = ["Tulus", "Mahalini", "Bernadya", "Juicy Luicy", "Sheila On 7", "Nadin Amizah", "Denny Caknan", "Hindia", "Taylor Swift", "Bruno Mars", "The Weeknd", "Billie Eilish"];
const norm = (v) => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const DAY = 24 * 3600e3;

// daftar artis: foto dari Spotify, kalau gagal tetap tampil dengan nama saja
let popular, popularExpires = 0;
const popularArtists = () => {
  if (Date.now() > popularExpires) {
    popularExpires = Date.now() + DAY;
    popular = Promise.all(POPULAR.map(async (name) => {
      const found = await spotify.searchArtists(name, 3).catch(() => []);
      return found.find((a) => norm(a.name) === norm(name)) || { id: "", name, image: "" };
    })).then((list) => {
      if (!list.some((a) => a.image)) popularExpires = Date.now() + 5 * 60e3;
      return list;
    });
  }
  return popular;
};

app.get("/api/artists", async (req, res) => {
  const q = text(req.query.q);
  if (!q) return res.json({ items: await popularArtists() });
  const items = await cached(`artists:${q.toLowerCase()}`, DAY, () => spotify.searchArtists(q, 8)).catch((e) => {
    console.error("Artis:", e.message);
    return POPULAR.filter((n) => norm(n).includes(norm(q))).map((name) => ({ id: "", name, image: "" }));
  });
  res.json({ items });
});

// daftar lagu resmi artis; kalau katalog gagal, pakai hasil pencarian scraper
app.get("/api/artist", async (req, res) => {
  const name = text(req.query.name), id = text(req.query.id);
  if (!name) return res.status(400).json({ error: "Nama artis kosong" });
  const [info, official] = await Promise.all([
    /^[A-Za-z0-9]{22}$/.test(id) ? spotify.artist(id).catch(() => null) : null,
    cached(`resmi:${name.toLowerCase()}`, DAY, () => catalog.songsOf(name)).catch((e) => (console.error(e.message), [])),
  ]);
  let items = official;
  if (!items.length) {
    const want = ` ${norm(name)} `;
    const found = await cached(`artist:${name.toLowerCase()}`, 10 * 60e3, () => sources.search(name, 50));
    items = found.filter((s) => ` ${norm(s.artist)} ${norm(s.title)} `.includes(want) && !(s.duration && s.duration <= 35));
  }
  res.json({ name, image: info?.image || "", items: items.map(clean) });
});

const allowed = (url, hosts) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && hosts.some((h) => h.test(u.hostname));
  } catch { return false; }
};

// cuplikan Deezer 30 detik tidak pernah diputar
const isPreview = (u) => /(^|\.)dzcdn\.net$/.test(new URL(u).hostname) || /preview/i.test(u);

// Mencoba satu versi lagu. Mengembalikan false kalau tidak ada audio penuhnya.
async function send(req, res, song, expected) {
  const src = sources.of(song);
  const urls = await src.stream({ ...song, id: song.rawId, preview: "" });
  const url = urls.find((u) => allowed(u, src.hosts) && !isPreview(u));
  if (!url) return false;
  if (new URL(url).pathname.endsWith(".m3u8")) {
    await hls(req, res, song.id, url, (u) => allowed(u, src.hosts), expected);
    return true;
  }
  const up = await axios.get(url, {
    responseType: "stream",
    timeout: 20000,
    validateStatus: () => true,
    headers: req.headers.range ? { Range: req.headers.range } : {},
    beforeRedirect: (o) => { if (!allowed(o.href, src.hosts) || isPreview(o.href)) throw new Error("Redirect ditolak"); },
  });
  // file yang terlalu kecil untuk durasi lagunya (di bawah 48 kbps) berarti cuplikan
  const total = Number(up.headers["content-range"]?.split("/")[1] || (up.status === 200 && up.headers["content-length"])) || 0;
  if (up.status >= 400 || (total && expected > 60 && total < expected * 6000)) { up.data.destroy(); return false; }
  res.status(up.status);
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    if (up.headers[h]) res.setHeader(h, up.headers[h]);
  }
  up.data.on("error", () => res.destroy());
  res.on("close", () => up.data.destroy());
  up.data.pipe(res);
  return true;
}

// Versi yang berhasil diingat supaya seek tidak mencari ulang.
const chosen = new Map();
app.get("/api/play", async (req, res) => {
  const song = await findSong(req.query);
  if (!song) return res.sendStatus(404);
  const expected = Number(song.duration) || 0;
  const tryOne = async (c) => {
    try {
      if (!(await send(req, res, c, expected))) return false;
      if (chosen.size > 500) chosen.delete(chosen.keys().next().value);
      chosen.set(song.id, c);
      return true;
    } catch (e) {
      console.error(c.source, e.message);
      return res.headersSent;
    }
  };
  const first = chosen.get(song.id) || (song.source === "katalog" ? null : song);
  if (first && (await tryOne(first))) return;
  for (const c of (await match(song)).slice(0, 5)) if (await tryOne(c)) return;
  chosen.delete(song.id);
  res.status(404).json({ error: "Versi penuh tidak tersedia" });
});

app.get("/api/lyrics", async (req, res) => {
  const song = await findSong(req.query);
  if (!song) return res.json({ lines: [] });
  const text = (d) => d.lines.filter((l) => l.text?.trim());
  const attempt = async (load) => {
    try { const d = await load(); return { synced: d.synced, lines: text(d) }; }
    catch (e) { console.error("Lirik:", e.message); return { synced: false, lines: [] }; }
  };
  const d = await attempt(() => sources.of(song.source === "katalog" ? { source: "soundcloud" } : song).lyrics({ ...song, id: song.rawId }));
  res.json(d);
});

app.use((err, req, res, next) => {
  console.error(err.message);
  if (res.headersSent) return next(err);
  res.status(502).json({ error: err.message });
});

// Vercel mengimpor Express app ini sebagai satu Node.js Function.
// Saat dijalankan lokal lewat `npm start`, server tetap membuka port seperti biasa.
if (require.main === module && !process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Revibe jalan di http://localhost:${PORT}`);
    western().catch((e) => console.error("Chart barat:", e.message)); // disiapkan lebih awal
  });
}

module.exports = app;
