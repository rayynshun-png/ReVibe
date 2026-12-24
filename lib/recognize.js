// Mengenali lagu dari rekaman atau file lewat API resmi AudD (https://audd.io).
// Token diisi lewat AUDD_API_TOKEN. Tanpa token dipakai "test" (maksimal 10 permintaan per hari).
module.exports = async (buffer) => {
  const form = new FormData();
  form.append("api_token", process.env.AUDD_API_TOKEN || "test");
  form.append("return", "apple_music"); // untuk cover dan genre
  form.append("file", new Blob([buffer]), "rekaman");
  const res = await fetch("https://api.audd.io/", { method: "POST", body: form, signal: AbortSignal.timeout(30000) });
  const data = await res.json().catch(() => ({}));
  if (data.status !== "success") {
    throw new Error(data.error?.error_code === 901 ? "Kuota AudD habis. Isi AUDD_API_TOKEN di .env" : "AudD: " + (data.error?.error_message || res.status));
  }
  const r = data.result;
  if (!r) return null;
  const am = r.apple_music || {};
  return {
    title: r.title, artist: r.artist, album: r.album || "", released: r.release_date || "", label: r.label || "",
    genre: am.genreNames?.[0] || "", timecode: r.timecode || "",
    cover: am.artwork?.url?.replace("{w}", "500").replace("{h}", "500") || "",
  };
};
