const $ = (id) => document.getElementById(id);
const audio = $("audio");
const CATS = { all: "Semua", barat: "Barat", pop: "Pop Indo", galau: "Galau", dangdut: "Dangdut", akustik: "Akustik", trending: "Trending" };
const HEAD = { barat: "Barat lagi populer", trending: "Trending di Indonesia", pop: "Pop Indo Hits", galau: "Lagu Galau Indonesia", dangdut: "Dangdut & Koplo Viral", akustik: "Akustik Santai" };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let view = "home", cat = "all", queue = [], index = -1, ticket = 0, results = [];
let favs = load("favs", []), recent = load("recent", []);

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const api = async (url, opt) => {
  const r = await fetch(url, opt), d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
};

function item(t, list, i, type) {
  known.set(t.id, t);
  const b = el("button", "item " + type);
  b.dataset.id = t.id;
  if (queue[index]?.id === t.id) b.classList.add("playing");
  if (type === "rank") b.append(el("span", "num", "#" + (i + 1)));
  const img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; if (t.thumbnail) img.src = t.thumbnail;
  const meta = el("span", "meta");
  meta.append(el("b", "", t.title), el("small", "", t.artist));
  b.append(img, meta);
  b.onclick = () => { queue = list.slice(); play(i); };
  b.oncontextmenu = (e) => { e.preventDefault(); songMenu(t); }; // tekan lama di HP
  if (type !== "" && type !== "rank") return b;
  const row = el("div", "track"), more = iconButton("more", "Menu lagu");
  more.onclick = () => songMenu(t);
  row.append(b, more);
  return row;
}
function block(title, list, box, type) {
  const s = el("section"), wrap = el("div", box);
  wrap.append(...list.map((t, i) => item(t, list, i, type)));
  const head = el("div", "head"), all = el("button", "", "Putar semua");
  all.onclick = () => { queue = list.slice(); play(0); };
  head.append(el("h2", "", title), all);
  s.append(head, wrap);
  return s;
}
const note = (text) => el("p", "", text);

const loader = () => {
  const w = el("div", "loading");
  w.setAttribute("role", "status");
  w.setAttribute("aria-label", "Memuat");
  w.append(el("i", "spin"));
  return w;
};
const booted = () => $("boot").classList.add("done");

const homeCache = new Map();
async function homeItems(key) {
  const hit = homeCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.items;
  const items = await api("/api/home/" + key).then((d) => d.items).catch(() => []);
  if (items.length) homeCache.set(key, { items, at: Date.now() });
  return items;
}
// animasi halus hanya saat halamannya benar-benar berganti
let shown = "";
function enter() {
  const key = [view, cat, libTab, openList, artist?.name].join();
  if (key === shown) return;
  shown = key;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("content").animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 260, easing: "cubic-bezier(.2,.7,.3,1)" });
}

async function render() {
  const mine = ++ticket, c = $("content");
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("on", b.dataset.view === (view === "artist" ? cameFrom : view)));
  [...$("chips").children].forEach((b) => b.classList.toggle("on", view === "home" && b.dataset.cat === cat));
  if (view !== "home" || $("content").childElementCount) booted();
  $("search").hidden = view !== "search";
  $("chips").hidden = view !== "home";
  moveLens();
  if (view === "library") return showLibrary(), enter();
  if (view === "search") return showSearch(), enter();
  if (view === "profile") return showProfile(), enter();
  if (view === "artist") return showArtist(), enter();

  const keys = cat === "all" ? ["trending", "barat", "pop", "galau", "dangdut", "akustik"] : [cat];
  if (!keys.every((k) => homeCache.has(k))) c.replaceChildren(loader());
  const got = await Promise.all(keys.map(homeItems));
  booted();
  if (mine !== ticket) return;
  const out = [];
  if (cat === "all") {
    const star = got[0][0];
    if (star) { const hero = item(star, got[0], 0, "hero"); hero.append(bubbles()); out.push(hero); }
    const quick = (recent.length ? recent : got[0]).slice(0, 6);
    if (quick.length) { const q = el("section", "quick"); q.append(...quick.map((t, i) => item(t, quick, i, "pill"))); out.push(q); }
    if (recent.length) out.push(block("Lanjutkan", recent, "row", "tile"));
    const often = topPlayed();
    if (often.length >= 3) out.push(block("Sering kamu putar", often, "row", "tile"));
  }
  keys.forEach((k, i) => {
    if (!got[i].length) return;
    out.push(k === "trending" ? block(HEAD[k], got[i], "cols", "") : block(HEAD[k], got[i], cat === "all" ? "row" : "grid", cat === "all" ? "tile" : ""));
  });
  if (cat === "all" && out.length) out.splice(out.findIndex((n) => n.matches(".quick")) + 1, 0, ...(favArtists.length ? [favStrip()] : []), artistStrip("Artis populer", ""));
  c.replaceChildren(...(out.length ? out : [note("Gagal memuat lagu. Coba lagi nanti.")]));
  enter();
}

const go = (v) => { view = v; render(); if (v === "search") $("q").focus(); };
const heart = () => {
  const on = favs.some((f) => f.id === queue[index]?.id);
  for (const id of ["like", "flike"]) $(id).classList.toggle("liked", on);
};

function play(i) {
  if (!queue.length) return;
  index = (i + queue.length) % queue.length;
  const t = queue[index];
  pending = null;
  paint(t);
  audio.src = "/api/play?" + new URLSearchParams({ id: t.id, title: t.title, artist: t.artist });
  audio.play().catch(() => {});
  recent = [t, ...recent.filter((r) => r.id !== t.id)].slice(0, 12);
  save("recent", recent);
  notify(t);
  logPlay(t);
  if (view === "search") remember($("q").value);
  loadLyrics(t);
}
function paint(t) {
  $("player").hidden = false;
  $("ptitle").textContent = t.title;
  $("partist").textContent = t.artist;
  $("cover").src = t.thumbnail || "";
  $("seek").value = 0;
  document.querySelectorAll(".item").forEach((b) => b.classList.toggle("playing", b.dataset.id === t.id));
  heart();
  $("ftitle").textContent = t.title;
  $("fartist").textContent = t.artist;
  $("art").src = t.thumbnail || "";
  $("bg").getContext("2d").clearRect(0, 0, 4, 4);
}

$("art").onload = () => $("bg").getContext("2d").drawImage($("art"), 0, 0, 4, 4);

// Cari sambil mengetik: mulai 2 huruf, judul yang berawalan sama tampil paling atas
const norm = (v) => String(v || "").toLowerCase().replace(/^[^\p{L}\p{N}]+/u, "");
const starts = (t, q) => [t.title, String(t.title).split(" - ")[1]].some((v) => norm(v).startsWith(q));
const known = new Map();
let timer, abort;

function showSearch(busy, failed) {
  const q = norm($("q").value.trim()), c = $("content");
  if (q.length < 2) {
    return c.replaceChildren(...searchHome());
  }
  const top = results.filter((t) => starts(t, q)).sort((a, b) => norm(a.title).localeCompare(norm(b.title)));
  const rest = results.filter((t) => !top.includes(t)).sort((a, b) => norm(b.artist).startsWith(q) - norm(a.artist).startsWith(q));
  const out = [];
  if (top.length) out.push(block(`Judul berawalan “${q}”`, top, "grid", ""));
  if (rest.length) out.push(block("Hasil lainnya", rest, "grid", ""));
  if (busy) out.push(loader());
  else if (failed) out.push(note("Gagal mencari. Cek koneksi, lalu tekan Cari lagi."));
  else if (!out.length) out.push(note("Tidak ketemu. Coba judul atau penyanyi lain."));
  if (!busy && !failed) out.unshift(artistStrip("Artis", $("q").value.trim()));
  c.replaceChildren(...out);
}

function find() {
  clearTimeout(timer);
  abort?.abort();
  ++ticket;
  const raw = $("q").value.trim(), q = norm(raw);
  // tampilkan dulu yang sudah ada di perangkat sambil menunggu server
  results = [...known.values()].filter((t) => starts(t, q)).slice(0, 12);
  showSearch(q.length >= 2);
  if (q.length < 2) return;
  timer = setTimeout(async () => {
    abort = new AbortController();
    const signal = abort.signal;
    try {
      const d = await api("/api/search?q=" + encodeURIComponent(raw), { signal });
      if (signal.aborted || view !== "search") return;
      results = [...new Map([...d.items, ...results].map((t) => [t.id, t])).values()];
      showSearch();
    } catch {
      if (!signal.aborted && view === "search") showSearch(false, true);
    }
  }, 300);
}
$("q").oninput = find;
$("search").onsubmit = (e) => {
  e.preventDefault();
  const q = $("q").value.trim();
  if (q.length < 2) return;
  remember(q);
  $("q").blur();
  find();
};
for (const [key, label] of Object.entries(CATS)) {
  const b = el("button", "", label);
  b.dataset.cat = key;
  b.onclick = () => { cat = key; go("home"); };
  $("chips").append(b);
}
document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => go(b.dataset.view)));
$("theme").onclick = () => { save("light", document.body.classList.toggle("light")); if (view === "profile") render(); };
document.body.classList.toggle("light", load("light", false));
$("like").onclick = () => {
  const t = queue[index];
  favs = favs.some((f) => f.id === t.id) ? favs.filter((f) => f.id !== t.id) : [...favs, t];
  save("favs", favs); heart();
  if (view === "library") render();
};
let pending = null; // detik terakhir dari sesi sebelumnya
$("toggle").onclick = () => (pending !== null ? resume() : audio.paused ? audio.play().catch(() => {}) : audio.pause());
$("prev").onclick = () => play(index - 1);
$("next").onclick = () => next();
const icons = (d) => ["toggle", "ftoggle"].forEach((id) => $(id).querySelector("path").setAttribute("d", d));
audio.addEventListener("play", () => document.body.classList.add("on-air"));
audio.addEventListener("pause", () => document.body.classList.remove("on-air"));
audio.onplay = () => icons("M8 5v14M16 5v14");
audio.onpause = () => icons("M8 5v14l11-7z");
let shuffle = false, repeat = false, lines = [], synced = false, offset = 0, active = -1;
const next = () => {
  if (shuffle && queue.length > 1) play(index + 1 + Math.floor(Math.random() * (queue.length - 1)));
  else play(index + 1);
};
audio.onended = () => (repeat ? (audio.currentTime = 0, audio.play()) : next());
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function loadLyrics(t) {
  lines = []; active = -1; offset = 0; $("off").textContent = "0 dtk"; $("sync").hidden = true;
  const box = $("lyrics");
  box.replaceChildren(loader());
  const d = await api("/api/lyrics?" + new URLSearchParams({ id: t.id, title: t.title, artist: t.artist })).catch(() => ({ lines: [] }));
  if (queue[index]?.id !== t.id) return;
  lines = d.lines; synced = d.synced;
  box.classList.toggle("plain", !synced);
  box.replaceChildren(...(lines.length ? lines.map((l) => { const p = note(l.text); if (synced) p.onclick = () => (audio.currentTime = Math.max(0, l.t - offset)); return p; }) : [note("Lirik tidak tersedia.")]));
  box.scrollTop = 0;
  $("sync").hidden = !synced || box.hidden;
}
function follow() {
  if (!synced || $("lyrics").hidden) return;
  const i = lines.findLastIndex((l) => Number(l.t) <= audio.currentTime + offset);
  if (i === active) return;
  const all = $("lyrics").children;
  all[active]?.classList.remove("on");
  active = i;
  if (!all[i]) return;
  all[i].classList.add("on");
  $("lyrics").scrollTo({ top: all[i].offsetTop - $("lyrics").clientHeight / 2, behavior: "smooth" });
}
const tab = (lyric) => {
  $("full").classList.toggle("lyric", lyric); $("lyrics").hidden = !lyric; $("art").hidden = lyric; $("sync").hidden = !lyric || !synced || !lines.length;
  $("tlyric").classList.toggle("on", lyric); $("tcover").classList.toggle("on", !lyric);
  active = -1; follow();
};
$("tcover").onclick = () => tab(false);
$("tlyric").onclick = () => tab(true);
for (const [id, step] of [["minus", -0.5], ["plus", 0.5]]) $(id).onclick = () => { offset += step; $("off").textContent = offset + " dtk"; follow(); };
$("player").onclick = (e) => { if (!e.target.closest("button,input")) openFull(); };
$("close").onclick = () => history.back();
$("shuffle").onclick = () => $("shuffle").classList.toggle("on", (shuffle = !shuffle));
$("repeat").onclick = () => $("repeat").classList.toggle("on", (repeat = !repeat));
$("vol").oninput = () => (audio.volume = $("vol").value);
$("fprev").onclick = () => play(index - 1);
$("fnext").onclick = next;
$("ftoggle").onclick = () => $("toggle").click();
$("flike").onclick = () => $("like").click();
$("fseek").oninput = () => { if (audio.duration) audio.currentTime = ($("fseek").value / 100) * audio.duration; };
audio.onerror = () => ($("partist").textContent = "Audio gagal dimuat, coba lagu lain.");
audio.ontimeupdate = () => {
  if (audio.duration) $("seek").value = $("fseek").value = (audio.currentTime / audio.duration) * 100;
  $("now").textContent = time(audio.currentTime);
  $("dur").textContent = time(audio.duration || queue[index]?.duration || 0);
  follow();
};
$("seek").oninput = () => { if (audio.duration) audio.currentTime = ($("seek").value / 100) * audio.duration; };
audio.onwaiting = audio.onloadstart = () => document.body.classList.add("buffering");
audio.oncanplay = audio.onplaying = () => document.body.classList.remove("buffering");
audio.addEventListener("error", () => document.body.classList.remove("buffering"));
// Player layar penuh; tombol kembali HP menutupnya
function openFull() {
  $("full").getAnimations().forEach((a) => a.cancel());
  $("full").hidden = false;
  history.pushState({ full: 1 }, "");
  document.documentElement.requestFullscreen?.().catch(() => {});
}
addEventListener("popstate", () => {
  const full = $("full");
  if (!full.hidden) {
    const out = full.animate([{ translate: "0 0" }, { translate: "0 100%" }], { duration: 240, easing: "cubic-bezier(.4,0,.8,.4)", fill: "forwards" });
    out.onfinish = () => { full.hidden = true; out.cancel(); };
  }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
});

// Notifikasi media di panel notifikasi dan layar kunci
const media = navigator.mediaSession;
function notify(t) {
  if (!media) return;
  media.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album || "Revibe", artwork: (t.thumbnail ? [t.thumbnail] : ["icon-512.png"]).map((src) => ({ src: new URL(src, location.href).href, sizes: "512x512" })) });
}
if (media) {
  const actions = {
    play: () => audio.play(), pause: () => audio.pause(),
    previoustrack: () => play(index - 1), nexttrack: next,
    seekto: (d) => (audio.currentTime = d.seekTime),
  };
  for (const [name, fn] of Object.entries(actions)) try { media.setActionHandler(name, fn); } catch {}
  const position = () => {
    if (Number.isFinite(audio.duration)) try { media.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: audio.playbackRate }); } catch {}
  };
  for (const e of ["loadedmetadata", "seeked", "playing", "pause"]) audio.addEventListener(e, position);
}
$("greet").textContent = "REVIBE";
// render() pertama dipanggil di akhir extra.js
