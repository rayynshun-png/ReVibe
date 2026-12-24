// Dynamic Island: pil di atas layar, ketuk untuk membuka kartu gaya Spotify. Bisa dimatikan di Profil.
// Untuk APK nanti: kalau window.RevibeNative ada, pil web disembunyikan dan data lagu dikirim ke aplikasi
// (lihat README) supaya pil asli bisa muncul saat keluar aplikasi.
Object.assign(PATHS, {
  play: "M8 5v14l11-7z",
  pause: "M8 5v14M16 5v14",
  prev: "M19 5l-10 7 10 7zM6 5v14",
  next: "M5 5l10 7-10 7zM18 5v14",
  heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z",
});
const island = el("div"), iTop = el("button", "itop"), iImg = el("img"), iText = el("span", "meta"),
  iTitle = el("b"), iArtist = el("small"), iBars = el("span", "bars"), iLine = el("i", "iline"), iCtrl = el("div", "ictrl");
island.id = "island"; island.hidden = true; iImg.alt = "";
iTop.type = "button"; iTop.setAttribute("aria-label", "Sedang diputar"); iTop.setAttribute("aria-expanded", "false");
iBars.append(el("i"), el("i"), el("i"), el("i"));
iText.append(iTitle, iArtist);
iTop.append(iImg, iText, iBars);
const iPlay = iconButton("play", "Putar atau jeda");
const iPrev = iconButton("prev", "Sebelumnya"), iNext = iconButton("next", "Berikutnya");
const iLike = iconButton("heart", "Simpan"), iOpen = el("div", "itimes"), iNow = el("span"), iDur = el("span");
iPlay.classList.add("iplay");
iOpen.append(iNow, iDur);
const iRow = el("div", "irow");
iLike.onclick = () => $("like").click();
iPrev.onclick = () => $("prev").click();
iPlay.onclick = () => $("toggle").click();
iNext.onclick = () => $("next").click();
iCtrl.append(iPrev, iPlay, iNext);
iRow.append(iTop, iLike);
island.append(iRow, iLine, iOpen, iCtrl);
document.body.append(island);

let closing;
const expand = (open) => {
  clearTimeout(closing);
  island.classList.toggle("open", open);
  iTop.setAttribute("aria-expanded", open);
  if (open) closing = setTimeout(() => expand(false), 6000);
};
// ketuk pertama membesar, ketuk lagi membuka pemutar penuh
iTop.onclick = () => {
  if (!island.classList.contains("open")) return expand(true);
  expand(false); openFull();
};
iCtrl.addEventListener("click", () => expand(true));
iLike.addEventListener("click", () => expand(true));
document.addEventListener("pointerdown", (e) => { if (!island.contains(e.target)) expand(false); });

const native = window.RevibeNative;
let islandOn = load("island", true);
const show = () => {
  island.hidden = !islandOn || !!native || !queue[index];
  document.body.classList.toggle("has-island", !island.hidden);
};
let sentAt = 0;
const send = (now) => {
  const t = queue[index];
  if (!native || !t || (!now && Date.now() - sentAt < 1000)) return;
  sentAt = Date.now();
  const cover = t.thumbnail ? new URL(t.thumbnail, location.href).href : "";
  native.update?.(t.title, t.artist, cover, !audio.paused, audio.currentTime || 0, audio.duration || t.duration || 0);
};

// warna kartu mengikuti cover, seperti Spotify
function tint(src) {
  island.style.removeProperty("--tint");
  if (!src) return;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    if (iImg.getAttribute("src") !== src) return;
    try {
      const c = document.createElement("canvas").getContext("2d");
      c.canvas.width = c.canvas.height = 1;
      c.drawImage(img, 0, 0, 1, 1);
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
      island.style.setProperty("--tint", `rgb(${r * 0.55}, ${g * 0.55}, ${b * 0.55})`);
    } catch {}
  };
  img.src = src;
}
const progress = () => {
  const total = audio.duration || queue[index]?.duration || 0, at = pending ?? audio.currentTime;
  iLine.style.setProperty("--p", (total ? (at / total) * 100 : 0) + "%");
  iNow.textContent = time(at);
  iDur.textContent = time(total);
};

const basePaint = paint;
paint = (t) => {
  basePaint(t);
  iImg.src = t.thumbnail || "icon.svg";
  tint(t.thumbnail);
  iTitle.textContent = t.title;
  iArtist.textContent = t.artist;
  queueMicrotask(() => { show(); progress(); send(true); });
};
// status hati mengikuti tombol di pemutar
const liked = () => iLike.classList.toggle("liked", $("like").classList.contains("liked"));
new MutationObserver(liked).observe($("like"), { attributes: true, attributeFilter: ["class"] });
liked();
const state = () => {
  iPlay.querySelector("path").setAttribute("d", audio.paused ? PATHS.play : PATHS.pause);
  send(true);
};
audio.addEventListener("play", state);
audio.addEventListener("pause", state);
audio.addEventListener("timeupdate", () => { progress(); send(); });

/* ---------- saklar di Profil ---------- */
function toggleIsland() {
  islandOn = !islandOn;
  save("island", islandOn);
  // di APK: minta izin "tampilkan di atas aplikasi lain"
  if (islandOn) native?.requestOverlayPermission?.();
  native?.setIsland?.(islandOn);
  show(); send(true); render();
}
const islandProfile = showProfile;
showProfile = () => {
  islandProfile();
  const row = button("", "setting", toggleIsland), meta = el("span", "meta");
  row.setAttribute("role", "switch");
  row.setAttribute("aria-checked", islandOn);
  meta.append(el("b", "", "Dynamic Island"), el("small", "", native ? "Muncul saat keluar aplikasi" : "Di web tampil di dalam Revibe. Di luar aplikasi butuh versi APK"));
  row.append(meta, el("i", "switch"));
  $("content").querySelector(".settings").append(row);
};
native?.setIsland?.(islandOn);
