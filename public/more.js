// v8: riwayat pencarian, menu lagu, antrean, timer tidur, geser ganti lagu, lanjutkan lagu, pasang aplikasi
Object.assign(PATHS, {
  more: "M12 5h.01M12 12h.01M12 19h.01",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
});

/* ---------- riwayat pencarian ---------- */
function remember(text) {
  const q = String(text).trim();
  if (q.length < 2) return;
  save("searches", [q, ...load("searches", []).filter((w) => w.toLowerCase() !== q.toLowerCase())].slice(0, 15));
}
const searchFor = (word) => {
  view = "search"; $("q").value = word; remember(word);
  render(); find(); scrollTo(0, 0);
};
function searchHome() {
  const out = [], past = load("searches", []);
  if (past.length) {
    const head = el("div", "head");
    head.append(el("h2", "", "Riwayat pencarian"), button("Hapus semua", "", () => { save("searches", []); showSearch(); }));
    const list = el("div", "searches");
    list.append(...past.map((word) => {
      const row = el("div", "track"), main = button("", "word", () => searchFor(word)), del = iconButton("x", `Hapus ${word} dari riwayat`);
      main.append(iconButton("clock", "").firstChild, el("span", "", word));
      del.onclick = () => { save("searches", load("searches", []).filter((w) => w !== word)); showSearch(); };
      row.append(main, del);
      return row;
    }));
    out.push(head, list);
  }
  const genres = el("div", "genres");
  genres.append(...Object.entries(CATS).filter(([k]) => k !== "all").map(([key, label]) =>
    button(label, `genre g-${key}`, () => { cat = key; go("home"); scrollTo(0, 0); })));
  out.push(el("h2", "", "Jelajahi genre"), genres);
  return out;
}

/* ---------- menu lagu dan antrean ---------- */
const refresh = () => { if (view === "library" || view === "profile") render(); };
function enqueue(t, soon) {
  if (index < 0 || pending !== null && !queue.length) { queue = [t]; return play(0); }
  if (queue[index].id === t.id) return toast("Lagu ini sedang diputar.");
  const now = queue[index];
  queue = queue.filter((s) => s.id !== t.id);
  index = queue.findIndex((s) => s.id === now.id);
  queue.splice(soon ? index + 1 : queue.length, 0, t);
  toast(soon ? "Diputar setelah lagu ini" : "Masuk antrean");
  keepSession();
}
function toggleLike(t) {
  const has = favs.some((f) => f.id === t.id);
  favs = has ? favs.filter((f) => f.id !== t.id) : [...favs, t];
  keep("favs", favs); heart(); refresh();
  toast(has ? "Dihapus dari lagu disukai" : "Disimpan ke lagu disukai");
}
async function share(t) {
  if (!t) return;
  const text = `${t.title} - ${t.artist}`;
  // alamat localhost tidak berguna buat orang lain, jadi kirim teksnya saja
  const url = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) ? undefined : `${location.origin}${location.pathname}?q=${encodeURIComponent(t.title)}`;
  try {
    if (navigator.share) return await navigator.share({ title: "Revibe", text, url });
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    toast("Disalin ke papan klip");
  } catch (e) {
    if (e.name !== "AbortError") toast("Tidak bisa membagikan lagu di browser ini.");
  }
}
function songMenu(t) {
  const liked = favs.some((f) => f.id === t.id), list = el("div", "choices");
  const option = (label, fn) => button(label, "choice", () => { sheet.close(); fn(); });
  list.append(
    option("Putar berikutnya", () => enqueue(t, true)),
    option("Tambah ke antrean", () => enqueue(t, false)),
    button("Tambah ke playlist", "choice", () => pickList(t)),
    option(liked ? "Hapus dari disukai" : "Sukai", () => toggleLike(t)),
    option("Lihat artis", () => {
      const open = () => openArtist({ id: "", name: t.artist.split(/,|&/)[0].trim(), image: "" });
      if ($("full").hidden) return open();
      addEventListener("popstate", open, { once: true });
      history.back();
    }),
    option("Bagikan", () => share(t)),
  );
  openSheet(t.title, el("p", "sub", t.artist), list);
}
function showQueue() {
  if (index < 0) return;
  const rows = queue.slice(index, index + 50).map((t, n) => {
    const i = index + n, row = el("div", "track"), main = button("", "choice" + (n ? "" : " has"), () => { play(i); showQueue(); });
    main.append(el("b", "", t.title), el("small", "", n ? t.artist : `Sedang diputar · ${t.artist}`));
    row.append(main);
    if (n) {
      const del = iconButton("x", "Keluarkan dari antrean");
      del.onclick = () => { queue.splice(i, 1); keepSession(); showQueue(); };
      row.append(del);
    }
    return row;
  });
  const list = el("div", "choices");
  list.append(...rows);
  openSheet("Antrean", ...(shuffle ? [el("p", "sub", "Mode acak aktif, urutan putar tidak mengikuti daftar ini.")] : []), list);
}
$("qbtn").onclick = showQueue;
$("share").onclick = () => share(queue[index]);

/* ---------- timer tidur ---------- */
let sleepAt = 0, sleepEnd = false, sleepTimer;
function setSleep(minutes) {
  clearTimeout(sleepTimer);
  sleepEnd = minutes === "song";
  sleepAt = typeof minutes === "number" && minutes ? Date.now() + minutes * 60e3 : 0;
  if (sleepAt) sleepTimer = setTimeout(checkSleep, minutes * 60e3);
  $("sleeptext").textContent = sleepEnd ? "Tidur: akhir lagu" : sleepAt ? `Tidur: ${minutes} mnt` : "Timer tidur";
  $("sleep").classList.toggle("on", sleepEnd || !!sleepAt);
}
// dicek juga dari timeupdate karena timer di latar belakang bisa terlambat
function checkSleep() {
  if (sleepAt && Date.now() >= sleepAt) { audio.pause(); setSleep(0); }
}
audio.addEventListener("timeupdate", checkSleep);
const ended = audio.onended;
audio.onended = () => (sleepEnd ? setSleep(0) : ended());
$("sleep").onclick = () => {
  const list = el("div", "choices");
  list.append(...[[15, "15 menit"], [30, "30 menit"], [60, "1 jam"], ["song", "Sampai lagu ini selesai"], [0, "Matikan timer"]].map(([value, label]) =>
    button(label, "choice", () => { setSleep(value); sheet.close(); toast(value ? "Timer tidur aktif" : "Timer tidur dimatikan"); })));
  openSheet("Timer tidur", list);
};

/* ---------- geser kiri/kanan untuk ganti lagu ---------- */
function swipe(node, enabled = () => true) {
  let from = null, swiped = false;
  node.addEventListener("pointerdown", (e) => {
    swiped = false;
    from = e.target.closest("button,input") || !enabled() ? null : { x: e.clientX, y: e.clientY };
  });
  node.addEventListener("pointerup", (e) => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    from = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped = true;
    dx < 0 ? next() : play(index - 1);
  });
  node.addEventListener("pointercancel", () => (from = null));
  node.addEventListener("click", (e) => { if (swiped) { e.stopPropagation(); swiped = false; } }, true);
}
swipe($("player"));
swipe(document.querySelector(".stage"), () => $("lyrics").hidden);

/* ---------- sering diputar ---------- */
function topPlayed() {
  const count = new Map();
  for (const { t } of plays) count.set(t.id, { t, n: (count.get(t.id)?.n || 0) + 1 });
  return [...count.values()].filter((c) => c.n > 1).sort((a, b) => b.n - a.n).slice(0, 10).map((c) => c.t);
}

/* ---------- lanjutkan lagu terakhir ---------- */
function keepSession() {
  if (index < 0 || !queue[index]) return;
  const start = Math.max(0, index - 10);
  save("session", { queue: queue.slice(start, start + 50), index: index - start, time: pending ?? audio.currentTime });
}
let savedAt = 0;
audio.addEventListener("timeupdate", () => { if (Date.now() - savedAt > 5000) { savedAt = Date.now(); keepSession(); } });
audio.addEventListener("pause", keepSession);
audio.addEventListener("loadstart", keepSession);
addEventListener("pagehide", keepSession);
function resume() {
  const at = pending, id = queue[index].id;
  play(index);
  audio.addEventListener("loadedmetadata", () => { if (queue[index]?.id === id) audio.currentTime = at; }, { once: true });
}
const session = load("session", null);
if (session?.queue?.[session.index]) {
  queue = session.queue; index = session.index; pending = session.time || 0;
  const t = queue[index];
  paint(t);
  $("now").textContent = time(pending);
  $("dur").textContent = time(t.duration || 0);
  if (t.duration) $("seek").value = $("fseek").value = (pending / t.duration) * 100;
  loadLyrics(t);
}

/* ---------- pasang sebagai aplikasi ---------- */
let installer = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installer = e; if (view === "profile") render(); });
addEventListener("appinstalled", () => { installer = null; toast("Revibe terpasang"); if (view === "profile") render(); });
const installed = () => matchMedia("(display-mode: standalone)").matches;
async function install() {
  if (installer) { await installer.prompt(); installer = null; return; }
  openSheet("Pasang Revibe", el("p", "sub", window.isSecureContext
    ? "Buka menu browser (⋮ di Chrome, atau tombol Bagikan di Safari), lalu pilih “Tambahkan ke layar utama”."
    : "Pemasangan butuh alamat HTTPS atau localhost."));
}
const baseProfile = showProfile;
showProfile = () => {
  baseProfile();
  if (installed()) return;
  const row = button("", "setting", install), meta = el("span", "meta");
  meta.append(el("b", "", "Pasang aplikasi"), el("small", "", "Buka Revibe dari layar utama seperti APK"));
  row.append(meta);
  $("content").querySelector(".settings").append(row);
};
if (window.isSecureContext) navigator.serviceWorker?.register("sw.js").catch(() => {});

/* ---------- pemutar layar penuh ---------- */
$("faddpl").onclick = () => queue[index] && songMenu(queue[index]);
// bagian bar yang sudah terlewati diberi warna
const fill = () => {
  for (const id of ["fseek", "vol"]) $(id).style.setProperty("--p", ($(id).value / $(id).max) * 100 + "%");
};
audio.addEventListener("timeupdate", fill);
for (const id of ["fseek", "vol"]) $(id).addEventListener("input", fill);
fill();

/* ---------- gelembung latar ---------- */
function bubbles() {
  const box = el("span", "bubbles");
  box.setAttribute("aria-hidden", "true");
  box.append(...Array.from({ length: 7 }, () => el("i")));
  return box;
}
document.body.prepend(bubbles());
$("full").append(bubbles()); // setelah #bg supaya tampil di atasnya

/* ---------- artis ---------- */
var artist = null; // var: dipakai render() di app.js
const artistCache = new Map();
let cameFrom = "home";
const fetchOnce = (url) => {
  if (!artistCache.has(url)) {
    const job = api(url);
    job.catch(() => artistCache.delete(url));
    artistCache.set(url, job);
  }
  return artistCache.get(url);
};
function face(a, cls) {
  const box = el("span", cls, a.name.charAt(0).toUpperCase());
  if (a.image) {
    const img = el("img"); img.alt = ""; img.loading = "lazy"; img.src = a.image;
    img.onerror = () => img.remove();
    box.append(img);
  }
  return box;
}
const artistButton = (a) => {
  const b = button("", "artist", () => openArtist(a));
  b.append(face(a, "face"), el("b", "", a.name));
  return b;
};
let favArtists = load("favArtists", []);
const sameArtist = (a, b) => a.name.toLowerCase() === b.name.toLowerCase();
const isFavArtist = (a) => favArtists.some((f) => sameArtist(f, a));
function toggleArtist(a) {
  const has = isFavArtist(a);
  const next = has ? favArtists.filter((f) => !sameArtist(f, a)) : [{ id: a.id, name: a.name, image: a.image }, ...favArtists];
  if (!keep("favArtists", next)) return;
  favArtists = next;
  toast(has ? `${a.name} dihapus dari favorit` : `${a.name} jadi artis favorit`);
}
function favStrip() {
  const s = el("section", "artists"), row = el("div", "row");
  row.append(...favArtists.map(artistButton));
  s.append(el("h2", "", "Artis favorit kamu"), row);
  return s;
}
function favArtistsPanel() {
  if (!favArtists.length) return [note("Belum ada artis favorit. Buka halaman artis, lalu tekan “Favoritkan”.")];
  const grid = el("div", "artgrid");
  grid.append(...favArtists.map(artistButton));
  return [grid];
}
function artistStrip(title, q) {
  const s = el("section", "artists"), row = el("div", "row");
  s.append(el("h2", "", title), row);
  fetchOnce("/api/artists?q=" + encodeURIComponent(q)).then(({ items }) => {
    if (!items.length) return s.remove();
    row.append(...items.map(artistButton));
  }).catch(() => s.remove());
  return s;
}
function openArtist(a) {
  if (view !== "artist") cameFrom = view;
  artist = a; view = "artist";
  history[history.state?.artist ? "replaceState" : "pushState"]({ artist: a.name }, "");
  render(); scrollTo(0, 0);
}
function showArtist() {
  const a = artist, back = iconButton("back", "Kembali"), head = el("div", "arthead");
  back.onclick = () => history.back();
  const fav = button("", "favartist", () => { toggleArtist(a); paintFav(); });
  const paintFav = () => {
    const on = isFavArtist(a);
    fav.textContent = on ? "♥ Favorit" : "♡ Favoritkan";
    fav.classList.toggle("on", on);
    fav.setAttribute("aria-pressed", on);
  };
  paintFav();
  head.append(bubbles(), back, face(a, "face big"), el("h2", "", a.name), fav);
  const body = el("div");
  body.append(loader());
  $("content").replaceChildren(head, body);
  fetchOnce("/api/artist?" + new URLSearchParams({ id: a.id, name: a.name })).then((d) => {
    if (artist !== a || view !== "artist") return;
    if (d.image) {
      head.querySelector(".face").replaceWith(face({ name: a.name, image: d.image }, "face big"));
      a.image ||= d.image;
      const saved = favArtists.find((f) => sameArtist(f, a));
      if (saved && !saved.image) { saved.image = d.image; keep("favArtists", favArtists); }
    }
    body.replaceChildren(d.items.length ? block("Lagu", d.items, "grid", "") : note("Belum ada lagu artis ini di sumber musik."));
  }).catch(() => artist === a && view === "artist" && body.replaceChildren(note("Gagal memuat lagu artis. Coba lagi nanti.")));
}
// tombol kembali: menutup pemutar mengembalikan state artis, jadi halaman artis tetap terbuka
addEventListener("popstate", (e) => {
  if (view === "artist" && !e.state?.artist) { view = cameFrom; render(); }
});

// tautan yang dibagikan (?q=judul) langsung membuka pencarian
const shared = new URLSearchParams(location.search).get("q");
if (shared) searchFor(shared); else render();
