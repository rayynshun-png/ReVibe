// "Cari dari suara" di halaman Cari: rekam 10 detik atau pilih file, lalu lagunya dicari di Revibe.
Object.assign(PATHS, {
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  upload: "M12 16V4M7 9l5-5 5 5M4 17v3h16v-3",
});
const MAX = 4 * 1024 * 1024;
const fMic = button("", "findbtn", () => listen()), fUp = button("", "findbtn", () => fFile.click()), fFile = el("input");
const fBar = el("div", "findbar");
fMic.append(iconButton("mic", "").firstChild, el("span", "", "Cari dari suara"));
fUp.append(iconButton("upload", "").firstChild, el("span", "", "Dari file"));
fFile.type = "file"; fFile.accept = "audio/*,video/*"; fFile.hidden = true;
fBar.append(fMic, fUp, fFile);
$("search").after(fBar);

let recorder, job = 0;
const findSync = () => (fBar.hidden = $("search").hidden);
new MutationObserver(findSync).observe($("search"), { attributes: true, attributeFilter: ["hidden"] });
findSync();

// kartu hasil: cover, data lagu, dan tombol cari
function showFound(r) {
  const nodes = [];
  if (r.cover) { const img = el("img", "foundcover"); img.src = r.cover; img.alt = ""; nodes.push(img); }
  const info = el("dl", "foundinfo");
  for (const [label, value] of [["Penyanyi", r.artist], ["Album", r.album], ["Rilis", r.released], ["Genre", r.genre], ["Label", r.label], ["Terdengar di menit", r.timecode]]) {
    if (value) info.append(el("dt", "", label), el("dd", "", value));
  }
  nodes.push(info, button("Cari musiknya", "primary wide", () => { sheet.close(); searchFor(`${r.title} ${r.artist}`); }));
  openSheet(r.title, ...nodes);
}

async function identify(blob) {
  const mine = ++job;
  if (blob.size > MAX) return toast("File terlalu besar, maksimal 4 MB.");
  openSheet("Cari lagu", el("p", "sub", "Sedang mengenali..."), loader());
  try {
    const { result } = await api("/api/recognize", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: blob });
    if (mine !== job || !sheet.open) return;
    if (!result) return openSheet("Tidak ketemu", el("p", "sub", "Coba rekam lebih dekat ke sumber suara, atau pakai file lain."));
    showFound(result);
  } catch (e) {
    if (mine === job && sheet.open) openSheet("Gagal", el("p", "sub", e.message));
  }
}

async function listen() {
  if (recorder) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("Mikrofon butuh localhost atau HTTPS.");
  recorder = true; // cegah ketukan ganda saat menunggu izin
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }); }
  catch { recorder = null; return toast("Izin mikrofon ditolak."); }
  audio.pause(); // supaya yang terekam bukan lagu dari Revibe sendiri
  const chunks = [];
  let cancelled = false, stop;
  try {
    recorder = new MediaRecorder(stream);
  } catch {
    recorder = null; stream.getTracks().forEach((t) => t.stop());
    return toast("Perekaman tidak didukung di browser ini.");
  }
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => {
    clearTimeout(stop);
    sheet.removeEventListener("close", cancel);
    stream.getTracks().forEach((t) => t.stop());
    const type = recorder.mimeType;
    recorder = null;
    if (!cancelled) identify(new Blob(chunks, { type }));
  };
  const cancel = () => { cancelled = true; if (recorder?.state === "recording") recorder.stop(); };
  openSheet("Mendengarkan...", el("p", "sub", "Dekatkan HP ke sumber suara, sekitar 10 detik."), loader(), button("Batal", "chip", () => sheet.close()));
  sheet.addEventListener("close", cancel);
  recorder.start();
  stop = setTimeout(() => recorder?.state === "recording" && recorder.stop(), 10000);
}
fFile.onchange = () => { if (fFile.files[0]) identify(fFile.files[0]); fFile.value = ""; };
