// Mencari versi penuh sebuah lagu di semua scraper: judul, artis, dan durasi harus cocok.
const sources = require("./scrapers");

const norm = (s) => String(s || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const bare = (s) => norm(String(s || "")
  .replace(/[([][^)\]]*(official|audio|video|lyric|lirik|feat|ft\.|with|remaster)[^)\]]*[)\]]/gi, "")
  .replace(/\s(-\s.*remaster.*|feat\.? .*|ft\. .*)$/i, ""));
const VARIANT = ["cover", "karaoke", "remix", "sped", "speed", "slowed", "reverb", "instrumental", "live", "acoustic", "akustik", "nightcore", "mashup", "8d", "koplo", "dj"];

function fits(want, got) {
  if (want.duration && Math.abs((got.duration || 0) - want.duration) > 5) return false;
  const artist = norm(String(want.artist).split(/,|&/)[0]);
  const title = bare(want.title);
  const have = bare(got.title);
  if (![have, have.replace(`${artist} `, "")].includes(title)) return false;
  if (!` ${norm(got.artist)} ${norm(got.title)} `.includes(` ${artist} `)) return false;
  const words = norm(got.title).split(" "), wanted = norm(want.title).split(" ");
  return !VARIANT.some((v) => words.includes(v) && !wanted.includes(v));
}

module.exports = async (song) => {
  const list = await sources.search(`${String(song.artist).split(/,|&/)[0]} ${song.title}`, 30).catch(() => []);
  // akun resmi (bercentang) didahulukan
  return list.filter((s) => s.id !== song.id && fits(song, s)).sort((a, b) => (b.verified === true) - (a.verified === true));
};
module.exports.fits = fits;
