// Katalog resmi: Beranda dan Cari menampilkan artis, album, dan lagu dari Spotify.
delete CATS.trending;
$("chips").querySelector("[data-cat=trending]")?.remove();
const TITLES = { barat: "Artis Barat", pop: "Pop Indo", galau: "Spesialis Galau", dangdut: "Dangdut & Koplo", akustik: "Santai" };
let page = null, artists = []; // page: { type: "artist" | "album", id }

// wajib: data Spotify ditautkan balik ke Spotify
const spotifyLink = (url) => {
  const a = el("a", "chip", "Buka di Spotify");
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  return a;
};
const card = (image, name, sub, open, cls) => {
  const b = button("", "plcard " + cls, open), box = el("span", "plcover");
  if (image) { const i = el("img"); i.src = image; i.alt = ""; i.loading = "lazy"; box.append(i); }
  else box.textContent = "♪";
  b.append(box, el("b", "", name), el("small", "", sub));
  return b;
};
const openPage = (type, id) => { page = { type, id, from: page }; render(); scrollTo(0, 0); };
const artistGrid = (title, list) => {
  const s = el("section"), g = el("div", "plgrid");
  g.append(...list.map((a) => card(a.image, a.name, "Artis", () => openPage("artist", a.id), "round")));
  s.append(el("h2", "", title), g);
  return s;
};

async function showPage(mine) {
  const c = $("content");
  c.replaceChildren(loader());
  const back = iconButton("back", "Kembali");
  back.onclick = () => { page = page.from; render(); };
  try {
    const d = await api(`/api/${page.type}/${page.id}`);
    if (mine !== ticket) return;
    const info = d.artist && page.type === "artist" ? d.artist : d.album;
    const head = el("div", "plhead"), meta = el("div", "meta"), pic = el("span", "plcover");
    const img = el("img"); img.src = info.image; img.alt = ""; pic.append(img);
    meta.append(el("h2", "", info.name), el("small", "", page.type === "artist" ? "Album dan single resmi" : `${info.artist} · ${info.year}`));
    head.append(back, pic, meta);
    const actions = el("div", "actions");
    actions.append(spotifyLink(info.url));
    let body;
    if (page.type === "artist") {
      body = el("div", "plgrid");
      body.append(...d.albums.map((a) => card(a.image, a.name, `${a.type === "single" ? "Single" : "Album"} · ${a.year}`, () => openPage("album", a.id), "")));
    } else {
      actions.prepend(button("Putar semua", "primary", () => { queue = d.items.slice(); play(0); }));
      body = el("div", "grid");
      body.append(...d.items.map((t, i) => item(t, d.items, i, "")));
    }
    c.replaceChildren(head, actions, body);
  } catch (e) {
    if (mine === ticket) c.replaceChildren(back, note(e.message));
  }
}

async function showHome(mine) {
  const c = $("content");
  c.replaceChildren(loader());
  const keys = cat === "all" ? Object.keys(TITLES) : [cat];
  let error = "";
  const got = await Promise.all(keys.map((k) => api("/api/artists/" + k).then((d) => d.items).catch((e) => ((error = e.message), []))));
  booted();
  if (mine !== ticket) return;
  const out = keys.flatMap((k, i) => (got[i].length ? [artistGrid(TITLES[k], got[i])] : []));
  if (cat === "all" && recent.length) out.unshift(block("Lanjutkan", recent, "row", "tile"));
  if (error || !out.length) out.push(note(error || "Belum ada artis yang bisa ditampilkan."));
  c.replaceChildren(...out);
}

const baseRender = render;
let lastView = view, lastCat = cat;
render = async () => {
  if (view !== lastView || cat !== lastCat) { page = null; lastView = view; lastCat = cat; }
  if (view !== "home" && !(view === "search" && page)) return baseRender();
  const mine = ++ticket;
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("on", b.dataset.view === view));
  [...$("chips").children].forEach((b) => b.classList.toggle("on", view === "home" && b.dataset.cat === cat));
  $("search").hidden = view !== "search";
  $("chips").hidden = view !== "home";
  moveLens();
  if (view !== "home") booted();
  if (page) { booted(); return showPage(mine); }
  return showHome(mine);
};

showSearch = (busy, failed) => {
  const c = $("content");
  if ($("q").value.trim().length < 2) return c.replaceChildren(...searchHome());
  const out = [];
  if (artists.length) out.push(artistGrid("Artis", artists));
  if (results.length) out.push(block("Lagu", results, "grid", ""));
  if (busy) out.push(loader());
  else if (failed) out.push(note(failed));
  else if (!out.length) out.push(note("Tidak ketemu di Spotify."));
  c.replaceChildren(...out);
};
find = () => {
  clearTimeout(timer);
  abort?.abort();
  ++ticket;
  page = null; artists = []; results = [];
  const q = $("q").value.trim();
  showSearch(q.length >= 2);
  if (q.length < 2) return;
  timer = setTimeout(async () => {
    abort = new AbortController();
    const signal = abort.signal;
    try {
      const d = await api("/api/search?q=" + encodeURIComponent(q), { signal });
      if (signal.aborted || view !== "search" || page) return;
      artists = d.artists; results = d.items;
      showSearch();
    } catch (e) {
      if (!signal.aborted && view === "search") showSearch(false, e.message);
    }
  }, 500);
};
$("q").oninput = find;
