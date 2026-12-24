// v7: playlist, riwayat putar, profil, navbar liquid glass
const PATHS = {
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
};
function iconButton(name, label, cls = "iconbtn") {
  const b = el("button", cls), ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
  svg.setAttribute("class", "ic"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", PATHS[name]);
  svg.append(path); b.append(svg); b.type = "button"; b.setAttribute("aria-label", label);
  return b;
}
const button = (text, cls, onclick) => {
  const b = el("button", cls, text);
  b.type = "button"; b.onclick = onclick;
  return b;
};
// seperti save(), tapi memberi tahu kalau penyimpanan perangkat penuh
const keep = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch { toast("Gagal menyimpan, penyimpanan perangkat penuh."); return false; }
};
let toastTimer;
function toast(text) {
  const t = $("toast");
  t.textContent = text; t.hidden = false;
  // dialog dan layar penuh: toast tetap di atas lewat popover
  if (t.showPopover) { t.popover = "manual"; if (t.matches(":popover-open")) t.hidePopover(); t.showPopover(); }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (t.matches("[popover]:popover-open")) t.hidePopover(); t.hidden = true; }, 3200);
}

/* ---------- lembar bawah (dialog) ---------- */
const sheet = $("sheet");
function openSheet(title, ...nodes) {
  const head = el("div", "bar"), h = el("h2", "", title), close = iconButton("x", "Tutup");
  h.id = "sheettitle"; close.onclick = () => sheet.close();
  head.append(h, close);
  sheet.replaceChildren(head, ...nodes);
  if (!sheet.open) sheet.showModal();
}
sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
function nameForm(placeholder, value, label, done) {
  const f = el("form", "nameform"), i = el("input");
  i.placeholder = placeholder; i.value = value; i.maxLength = 40; i.required = true; i.setAttribute("aria-label", placeholder);
  f.append(i, el("button", "primary", label));
  f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (v) done(v); };
  return f;
}

/* ---------- playlist ---------- */
let playlists = load("playlists", []), libTab = "liked", openList = null;
const savePlaylists = () => keep("playlists", playlists);
const newList = (name, songs = []) => {
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, songs };
  playlists = [p, ...playlists];
  savePlaylists();
  return p;
};
function pickList(t) {
  if (!t) return;
  const list = el("div", "choices");
  list.append(...playlists.map((p) => {
    const has = p.songs.some((s) => s.id === t.id);
    const b = button("", "choice" + (has ? " has" : ""), () => {
      p.songs = has ? p.songs.filter((s) => s.id !== t.id) : [...p.songs, t];
      savePlaylists();
      toast(has ? `Dihapus dari ${p.name}` : `Ditambahkan ke ${p.name}`);
      sheet.close(); if (view === "library" || view === "profile") render();
    });
    b.append(el("b", "", p.name), el("small", "", has ? "Sudah ada, ketuk untuk hapus" : `${p.songs.length} lagu`));
    return b;
  }));
  openSheet("Tambah ke playlist", el("p", "sub", t.title), nameForm("Nama playlist baru", "", "Buat", (name) => {
    newList(name, [t]);
    toast(`Ditambahkan ke ${name}`);
    sheet.close(); if (view === "library" || view === "profile") render();
  }), list);
}
$("addpl").onclick = $("faddpl").onclick = () => pickList(queue[index]);

function cover(p) {
  const box = el("span", "plcover"), pics = p.songs.map((s) => s.thumbnail).filter(Boolean).slice(0, 4);
  box.append(...(pics.length >= 4 ? pics : pics.slice(0, 1)).map((src) => { const i = el("img"); i.src = src; i.alt = ""; return i; }));
  if (!pics.length) box.textContent = "♪";
  return box;
}
function playlistsPanel() {
  const out = [button("+ Buat playlist", "primary wide", () => openSheet("Playlist baru", nameForm("Nama playlist", "", "Buat", (name) => {
    const p = newList(name);
    sheet.close(); openList = p.id; render();
  })))];
  if (!playlists.length) return [...out, note("Belum ada playlist. Buat dulu, lalu tekan + di lagu mana pun.")];
  const grid = el("div", "plgrid");
  grid.append(...playlists.map((p) => {
    const b = button("", "plcard", () => { openList = p.id; render(); });
    b.append(cover(p), el("b", "", p.name), el("small", "", `${p.songs.length} lagu`));
    return b;
  }));
  return [...out, grid];
}
function playlistDetail(p) {
  const back = iconButton("back", "Kembali ke daftar playlist");
  back.onclick = () => { openList = null; render(); };
  const head = el("div", "plhead"), meta = el("div", "meta");
  meta.append(el("h2", "", p.name), el("small", "", `${p.songs.length} lagu`));
  head.append(back, cover(p), meta);
  const actions = el("div", "actions");
  const start = (i) => { queue = p.songs.slice(); play(i); };
  if (p.songs.length) actions.append(button("Putar semua", "primary", () => start(0)));
  actions.append(
    button("Ganti nama", "chip", () => openSheet("Ganti nama", nameForm("Nama playlist", p.name, "Simpan", (name) => { p.name = name; savePlaylists(); sheet.close(); render(); }))),
    button("Hapus playlist", "chip", () => openSheet("Hapus playlist?", el("p", "sub", `“${p.name}” akan dihapus permanen.`), button("Ya, hapus", "primary wide", () => {
      playlists = playlists.filter((x) => x !== p); savePlaylists(); openList = null; sheet.close(); render();
    }))),
  );
  const rows = p.songs.map((t, i) => {
    known.set(t.id, t);
    const row = el("div", "track"), main = item(t, p.songs, i, "tile"), del = iconButton("x", "Hapus dari playlist");
    main.className = "item" + (queue[index]?.id === t.id ? " playing" : "");
    del.onclick = () => { p.songs = p.songs.filter((s) => s.id !== t.id); savePlaylists(); render(); };
    row.append(main, del);
    return row;
  });
  const grid = el("div", "grid");
  grid.append(...rows);
  return [head, actions, p.songs.length ? grid : note("Playlist masih kosong. Cari lagu, lalu tekan + untuk menambahkan.")];
}

/* ---------- riwayat putar ---------- */
let plays = load("history", recent.map((t) => ({ t, at: Date.now() })));
function logPlay(t) {
  if (plays[0]?.t.id === t.id && Date.now() - plays[0].at < 60e3) return;
  plays = [{ t, at: Date.now() }, ...plays].slice(0, 200);
  keep("history", plays);
  save("playcount", load("playcount", 0) + 1);
  if ((view === "library" && libTab === "history") || view === "profile") queueMicrotask(refreshQuietly);
}
// jangan render ulang saat profil sedang diketik
const refreshQuietly = () => { if (!$("content").contains(document.activeElement) || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) render(); };
const dayName = (at) => {
  const d = new Date(at), now = new Date(), yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Hari ini";
  if (d.toDateString() === yesterday.toDateString()) return "Kemarin";
  return d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
};
function historyRows(entries) {
  const songs = entries.map((h) => h.t), grid = el("div", "grid");
  grid.append(...entries.map((h, i) => {
    const row = item(h.t, songs, i, "");
    const del = iconButton("x", `Hapus ${h.t.title} dari riwayat`);
    del.onclick = () => removePlay(h);
    row.append(del);
    row.querySelector("small").textContent = `${h.t.artist} · ${new Date(h.at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}`;
    return row;
  }));
  return grid;
}
function removePlay(entry) {
  plays = plays.filter((h) => h !== entry);
  keep("history", plays);
  // kalau sudah tidak ada di riwayat, hilangkan juga dari "Lanjutkan"
  if (!plays.some((h) => h.t.id === entry.t.id)) { recent = recent.filter((t) => t.id !== entry.t.id); save("recent", recent); }
  const y = scrollY;
  render();
  scrollTo({ top: y, behavior: "instant" });
  toast("Dihapus dari riwayat");
}
function historyPanel() {
  if (!plays.length) return [note("Belum ada riwayat. Putar lagu dulu.")];
  const days = new Map();
  for (const h of plays) days.set(dayName(h.at), [...(days.get(dayName(h.at)) || []), h]);
  const out = [button("Hapus riwayat", "chip clear", () => openSheet("Hapus riwayat?", el("p", "sub", "Semua riwayat putar akan dihapus."), button("Ya, hapus", "primary wide", () => {
    plays = []; recent = []; keep("history", plays); save("recent", recent); sheet.close(); render();
  })))];
  for (const [day, entries] of days) out.push(el("h2", "", day), historyRows(entries));
  return out;
}

function showLibrary() {
  const tabs = el("div", "segment");
  for (const [key, label] of [["liked", "Disukai"], ["lists", "Playlist"], ["artists", "Artis"], ["history", "Riwayat"]])
    tabs.append(button(label, key === libTab ? "on" : "", () => { libTab = key; openList = null; render(); }));
  const open = libTab === "lists" && playlists.find((p) => p.id === openList);
  const body = open ? playlistDetail(open)
    : libTab === "lists" ? playlistsPanel()
    : libTab === "history" ? historyPanel()
    : libTab === "artists" ? favArtistsPanel()
    : [favs.length ? block("Lagu disukai", favs, "grid", "") : note("Belum ada lagu tersimpan. Tekan ikon hati di pemutar.")];
  $("content").replaceChildren(tabs, ...body);
}

/* ---------- profil ---------- */
let profile = { name: "Pendengar Revibe", bio: "", photo: "", ...load("profile", {}) };

function headerAvatar() {
  const b = document.querySelector("header [data-view=profile]");
  b.dataset.icon ||= b.innerHTML;
  if (!profile.photo) return (b.innerHTML = b.dataset.icon);
  const i = el("img", "mini"); i.src = profile.photo; i.alt = "";
  b.replaceChildren(i);
}
// foto dipotong persegi dan diperkecil supaya muat di penyimpanan perangkat
async function setPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"), side = Math.min(img.naturalWidth, img.naturalHeight);
    c.width = c.height = 320;
    c.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320);
    const next = { ...profile, photo: c.toDataURL("image/jpeg", 0.85) };
    if (keep("profile", next)) { profile = next; headerAvatar(); toast("Foto profil diganti"); render(); }
  } catch {
    toast("File itu tidak bisa dibaca sebagai gambar.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
function editProfile() {
  const f = el("form", "editform"), name = el("input"), bio = el("textarea"), count = el("small", "");
  name.value = profile.name; name.maxLength = 30; name.required = true;
  bio.value = profile.bio; bio.maxLength = 150; bio.rows = 3; bio.placeholder = "Ceritakan selera musikmu";
  const tally = () => (count.textContent = `${bio.value.length}/150`);
  bio.oninput = tally; tally();
  const l1 = el("label", "", "Nama"), l2 = el("label", "", "Bio");
  l1.append(name); l2.append(bio);
  f.append(l1, l2, count, el("button", "primary wide", "Simpan"));
  f.onsubmit = (e) => {
    e.preventDefault();
    const next = { ...profile, name: name.value.trim() || "Pendengar Revibe", bio: bio.value.trim() };
    if (keep("profile", next)) { profile = next; sheet.close(); render(); }
  };
  openSheet("Edit profil", f);
}
function showProfile() {
  const card = el("section", "profile"), avatar = el("label", "avatar"), file = el("input");
  file.type = "file"; file.accept = "image/*"; file.className = "sr"; file.setAttribute("aria-label", "Ganti foto profil");
  file.onchange = () => file.files[0] && setPhoto(file.files[0]);
  if (profile.photo) { const i = el("img"); i.src = profile.photo; i.alt = "Foto profil"; avatar.append(i); }
  else avatar.append(el("span", "initial", profile.name.trim().charAt(0).toUpperCase()));
  const cam = el("span", "cam");
  cam.append(iconButton("camera", "Ganti foto").firstChild);
  avatar.append(cam, file);

  const actions = el("div", "actions");
  actions.append(button("Edit profil", "primary", editProfile));
  if (profile.photo) actions.append(button("Hapus foto", "chip", () => { profile = { ...profile, photo: "" }; keep("profile", profile); headerAvatar(); render(); }));

  const stats = el("div", "stats");
  for (const [n, label, tab] of [[favs.length, "Disukai", "liked"], [playlists.length, "Playlist", "lists"], [load("playcount", 0), "Diputar", "history"]]) {
    const b = button("", "", () => { libTab = tab; openList = null; go("library"); });
    b.append(el("b", "", String(n)), el("small", "", label));
    stats.append(b);
  }
  card.append(avatar, el("h2", "", profile.name), el("p", "bio", profile.bio || "Belum ada bio."), actions, stats);

  const settings = el("section", "settings");
  const setting = (title, desc, on, toggle) => {
    const b = button("", "setting", toggle), meta = el("span", "meta");
    b.setAttribute("role", "switch"); b.setAttribute("aria-checked", on);
    meta.append(el("b", "", title), el("small", "", desc));
    b.append(meta, el("i", "switch"));
    return b;
  };
  settings.append(el("h2", "", "Pengaturan"),
    setting("Mode terang", "Ganti warna tampilan", document.body.classList.contains("light"), () => $("theme").click()));

  const last = el("section");
  if (plays.length) {
    const head = el("div", "head");
    head.append(el("h2", "", "Terakhir diputar"), button("Lihat semua", "", () => { libTab = "history"; go("library"); }));
    last.append(head, historyRows(plays.slice(0, 5)));
  }
  $("content").replaceChildren(card, settings, last);
}

/* ---------- status notifikasi media ---------- */
if (navigator.mediaSession) {
  for (const e of ["play", "pause"]) audio.addEventListener(e, () => (navigator.mediaSession.playbackState = audio.paused ? "paused" : "playing"));
}

/* ---------- navbar liquid glass yang bisa digeser ---------- */
const nav = document.querySelector("nav"), lens = $("lens"), tabsNav = [...nav.querySelectorAll("button")];
let drag = null, dragged = false;
const slot = () => (nav.clientWidth - 8) / tabsNav.length;
const place = (x) => (lens.style.translate = `${x}px 0`);
function moveLens() {
  if (drag?.active) return;
  lens.style.width = slot() + "px";
  place(Math.max(0, tabsNav.findIndex((b) => b.dataset.view === (view === "artist" ? cameFrom : view))) * slot());
}
nav.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button) return;
  dragged = false;
  drag = { x: e.clientX, last: e.clientX, active: false, at: 0 };
});
nav.addEventListener("pointermove", (e) => {
  if (!drag || !e.isPrimary) return;
  if (!drag.active) {
    if (Math.abs(e.clientX - drag.x) < 8) return;
    drag.active = dragged = true;
    nav.setPointerCapture(e.pointerId);
    nav.classList.add("dragging");
  }
  const w = slot(), x = Math.min(Math.max(e.clientX - nav.getBoundingClientRect().left - 4 - w / 2, 0), w * (tabsNav.length - 1));
  // makin cepat digeser, gelembungnya makin melar
  const stretch = Math.min(Math.abs(e.clientX - drag.last) / 40, 0.3);
  lens.style.scale = `${1.08 + stretch} ${1.18 - stretch / 2}`;
  drag.last = e.clientX; drag.at = Math.round(x / w);
  place(x);
  tabsNav.forEach((b, i) => b.classList.toggle("on", i === drag.at));
});
function endDrag(e) {
  if (!drag || !e.isPrimary) return;
  const d = drag;
  drag = null;
  if (!d.active) return;
  nav.classList.remove("dragging");
  lens.style.scale = "";
  if (e.type === "pointercancel") return render();
  go(tabsNav[d.at].dataset.view);
}
nav.addEventListener("pointerup", endDrag);
nav.addEventListener("pointercancel", endDrag);
nav.addEventListener("click", (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
new ResizeObserver(moveLens).observe(nav);

headerAvatar();
// render() pertama dipanggil di akhir more.js
