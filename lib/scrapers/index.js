// Memuat semua scraper di folder ini secara otomatis.
const fs = require("fs");
const path = require("path");

const all = fs.readdirSync(__dirname)
  .filter((f) => f.endsWith(".js") && f !== "index.js" && !f.startsWith("_"))
  .sort()
  .map((f) => require(path.join(__dirname, f)));

const tag = (s, list) => list.map((t) => ({ ...t, id: `${s.name}:${t.id}`, rawId: t.id, source: s.name, cover: t.cover && s.image ? s.image(t.cover) : t.cover }));

const collect = async (method, ...args) => {
  const done = await Promise.allSettled(all.map(async (s) => tag(s, await s[method](...args))));
  done.forEach((r, i) => r.status === "rejected" && console.error(all[i].name, r.reason.message));
  if (done.every((r) => r.status === "rejected")) throw new Error("Semua sumber musik gagal");
  // selang-seling supaya semua sumber kelihatan
  const lists = done.map((r) => r.value || []);
  const longest = Math.max(0, ...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean);
};

module.exports = {
  search: (q, limit) => collect("search", q, limit),
  section: (key, limit) => collect("section", key, limit),
  of: (song) => all.find((s) => s.name === song.source),
};
