// Spotify, hanya untuk data artis (nama dan foto). Lagu tetap dari lib/scrapers. Creator: Rin imup
// Sumber: https://whatsapp.com/channel/0029Vb8SClgHQbRwhvyMDo0m
// Tidak resmi: kalau Spotify mengubah halamannya, bagian ini gagal dan server memakai data cadangan.
const axios = require("axios");

const HEAD = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  "accept-language": "id-ID,id;q=0.9",
};
const request = (config) => axios({ timeout: 8000, headers: HEAD, ...config });

// data halaman embed ada di dalam <script id="__NEXT_DATA__">
const embed = async (type, id) => {
  const { data } = await request({ url: `https://open.spotify.com/embed/${type}/${id}` });
  const raw = String(data).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!raw) throw new Error("Data Spotify kosong");
  return JSON.parse(raw).props.pageProps.state;
};

let saved, expires = 0;
const token = () => {
  if (Date.now() > expires) {
    expires = Date.now() + 20 * 60e3;
    saved = embed("track", "11dFghVXANMlKmJXsNCbNl").then((s) => s.settings.session.accessToken)
      .catch((e) => { expires = 0; throw e; });
  }
  return saved;
};

const searchArtists = async (keyword, limit = 10) => {
  const { data } = await request({
    method: "post",
    url: "https://api-partner.spotify.com/pathfinder/v2/query",
    headers: { ...HEAD, authorization: "Bearer " + (await token()), "app-platform": "WebPlayer" },
    data: {
      variables: { searchTerm: keyword, offset: 0, limit, numberOfTopResults: 5, includeAudiobooks: false, includeArtistHasConcertsField: false, includePreReleases: false },
      operationName: "searchDesktop",
      extensions: { persistedQuery: { version: 1, sha256Hash: "eef7cc54888d91bdd6802623477873caa3948ae173a0c34fd86827b267e94c03" } },
    },
  });
  if (!data.data) throw new Error("Pencarian Spotify gagal");
  return (data.data.searchV2.artists?.items || []).map((i) => i.data).filter((a) => a?.profile?.name).map((a) => ({
    id: String(a.uri || "").split(":").pop(),
    name: a.profile.name,
    image: a.visuals?.avatarImage?.sources?.[0]?.url || "",
  }));
};

const artist = async (id) => {
  const { data } = await embed("artist", id);
  const e = data.entity;
  return { name: e.title || e.name, image: e.visualIdentity?.image?.at(-1)?.url || "" };
};

module.exports = { searchArtists, artist };
