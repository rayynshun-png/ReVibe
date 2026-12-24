// Popup notifikasi tiap ganti lagu: cover besar, tombol jeda dan berikutnya. Saklarnya di Profil.
// Terpisah dari notifikasi media bawaan HP (navigator.mediaSession).
const popAble = "Notification" in window && "serviceWorker" in navigator && window.isSecureContext;
let popOn = load("popup", true), popId = "";
const popReady = () => popAble && popOn && Notification.permission === "granted";

async function showPop() {
  const t = queue[index];
  if (!popReady() || !t) return;
  const reg = await navigator.serviceWorker.ready;
  if (queue[index]?.id !== t.id) return;
  const fresh = popId !== t.id; // lagu baru: popup muncul lagi. Jeda/lanjut: cukup diperbarui diam-diam
  popId = t.id;
  const cover = t.thumbnail ? new URL(t.thumbnail, location.href).href : "icon-512.png";
  reg.showNotification(t.title, {
    body: t.artist, icon: cover, image: cover, badge: "icon-192.png",
    tag: "revibe-now", renotify: fresh, silent: !fresh,
    actions: [{ action: "toggle", title: tr(audio.paused ? "Putar" : "Jeda") }, { action: "next", title: tr("Berikutnya") }],
  }).catch(() => {});
}
const closePop = async () => {
  if (!popAble) return;
  popId = "";
  const reg = await navigator.serviceWorker.getRegistration();
  (await reg?.getNotifications({ tag: "revibe-now" }))?.forEach((n) => n.close());
};
const askPop = async () => {
  if (popAble && popOn && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
};

audio.addEventListener("playing", async () => { await askPop(); showPop(); });
audio.addEventListener("pause", () => { if (popId === queue[index]?.id && !audio.ended) showPop(); });
addEventListener("pagehide", closePop);
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.popup === "toggle") $("toggle").click();
  if (e.data?.popup === "next") $("next").click();
});

async function togglePop() {
  if (!popAble) return toast("Popup butuh localhost atau HTTPS.");
  popOn = !(popOn && Notification.permission === "granted");
  save("popup", popOn);
  if (popOn) {
    await askPop();
    if (Notification.permission !== "granted") toast("Izin notifikasi ditolak. Aktifkan di pengaturan situs.");
    popId = ""; showPop();
  } else closePop();
  if (view === "profile") render();
}
const popProfile = showProfile;
showProfile = () => {
  popProfile();
  const row = button("", "setting", togglePop), meta = el("span", "meta");
  row.setAttribute("role", "switch");
  row.setAttribute("aria-checked", popReady());
  meta.append(el("b", "", "Popup notifikasi lagu"), el("small", "", "Muncul tiap ganti lagu, dengan cover dan tombol"));
  row.append(meta, el("i", "switch"));
  $("content").querySelector(".settings").append(row);
};
