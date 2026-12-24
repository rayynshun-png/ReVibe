// Mencari audio untuk lagu dari katalog. Lebih baik tidak memutar apa pun daripada memutar versi yang salah.
const sources = require("./scrapers");

const norm = (s) => String(s || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const squash = (s) => norm(s).replace(/ /g, "");
// buang embel-embel yang tidak mengubah rekaman
const bare = (s) => norm(String(s || "")
  .replace(/[([][^)\]]*(official|audio|video|lyric|lirik|feat|ft\.|with|remaster)[^)\]]*[)\]]/gi, "")
  .replace(/\s(-\s.*remaster.*|feat\.? .*|ft\. .*)$/i, ""));
const VARIANT = ["cover", "karaoke", "remix", "sped", "speed", "slowed", "reverb", "instrumental", "live", "acoustic", "akustik", "nightcore", "mashup", "8d", "koplo", "dj", "version", "versi"];

function isOfficial(want, got) {
  const artists = want.artist.split(", ").map(squash).filter(Boolean);
  const main = artists[0];
  if (!main || Math.abs((got.duration || 0) - want.duration) > 4) return false;
  // judul harus sama persis, boleh diawali "Artis - "
  const title = bare(want.title);
  let have = String(got.title || "");
  const dash = have.indexOf(" - ");
  if (dash > 0 && artists.includes(squash(have.slice(0, dash)))) have = have.slice(dash + 3);
  if (bare(have) !== title) return false;
  const words = norm(got.title).split(" "), wanted = norm(want.title).split(" ");
  if (VARIANT.some((v) => words.includes(v) && !wanted.includes(v))) return false;
  const name = squash(got.artist);
  if (got.source === "soundcloud") {
    // uploader harus akun artisnya sendiri: nama cocok dan bercentang
    return got.verified === true && [main, main + "official", main + "music"].includes(name);
  }
  // Admusify memakai katalog lagu, jadi nama artisnya harus cocok
  return squash(String(got.artist).split(/,|&|;| feat\.? /i)[0]) === main;
}

module.exports = async (song) => {
  const list = await sources.search(`${song.artist.split(", ")[0]} ${song.title}`, 30);
  return list.filter((s) => isOfficial(song, s))
    .sort((a, b) => Math.abs(a.duration - song.duration) - Math.abs(b.duration - song.duration));
};
module.exports.isOfficial = isOfficial;
