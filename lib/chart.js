// Lagu barat populer: chart "most played" Apple Music (US), lalu dicarikan audionya di semua scraper.
const axios = require("axios");
const sources = require("./scrapers");

const FEED = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/25/songs.json";
const norm = (s) => String(s || "").toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const match = async ({ name, artistName }) => {
  const title = norm(name);
  const artist = norm(artistName.split(/,|&/)[0]);
  const list = await sources.search(`${name} ${artistName}`).catch(() => []);
  return list.find((s) => norm(s.title).includes(title) && norm(`${s.artist} ${s.title}`).includes(artist) &&
    !/cover|karaoke|remix|sped|slowed|instrumental/i.test(s.title.replace(name, "")));
};

const load = async () => {
  const { data } = await axios.get(FEED, { timeout: 15000 });
  const chart = data.feed.results;
  const found = [];
  for (let i = 0; i < chart.length; i += 5) found.push(...(await Promise.all(chart.slice(i, i + 5).map(match))));
  return found.filter(Boolean);
};

let job, expires = 0;
module.exports = () => {
  if (Date.now() > expires) {
    expires = Date.now() + 6 * 3600e3;
    job = load().then((list) => { if (!list.length) expires = 0; return list; }, (e) => { expires = 0; throw e; });
  }
  return job;
};
