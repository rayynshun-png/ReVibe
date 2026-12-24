// Menyatukan potongan HLS jadi satu audio supaya bisa diputar di semua browser dan di-seek.
const axios = require("axios");
const cache = new Map();

async function join(url, ok, expected) {
  const get = async (u) => {
    if (!ok(u)) throw new Error("Host audio ditolak");
    return Buffer.from((await axios.get(u, { responseType: "arraybuffer", timeout: 20000, maxRedirects: 0 })).data);
  };
  const list = String(await get(url));
  if (/#EXT-X-KEY:METHOD=(?!NONE)/.test(list)) throw new Error("Audio terenkripsi");
  const seconds = [...list.matchAll(/#EXTINF:([\d.]+)/g)].reduce((n, m) => n + Number(m[1]), 0);
  if (expected > 60 && seconds && seconds < 45) throw new Error("Hanya cuplikan");
  const init = list.match(/#EXT-X-MAP:URI="([^"]+)"/)?.[1];
  const parts = [init, ...list.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))]
    .filter(Boolean).map((p) => new URL(p, url).href);
  if (parts.length > 600) throw new Error("Lagu terlalu panjang");
  const out = [];
  for (let i = 0; i < parts.length; i += 6) out.push(...(await Promise.all(parts.slice(i, i + 6).map(get))));
  return { data: Buffer.concat(out), type: init ? "audio/mp4" : "audio/mpeg" };
}

module.exports = async (req, res, key, url, ok, expected) => {
  if (!cache.has(key)) {
    const job = join(url, ok, expected);
    cache.set(key, job);
    job.catch(() => cache.delete(key));
    if (cache.size > 5) cache.delete(cache.keys().next().value);
  }
  const { data, type } = await cache.get(key);
  res.setHeader("content-type", type);
  res.setHeader("accept-ranges", "bytes");
  const [r] = req.headers.range ? req.range(data.length) || [] : [];
  if (!r) return res.end(data);
  res.status(206).setHeader("content-range", `bytes ${r.start}-${r.end}/${data.length}`);
  res.end(data.subarray(r.start, r.end + 1));
};
