import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { accountSource } from "../src/data/account-source.mjs";
import { offerReady, supportNotes, supportOffer } from "../src/data/support.mjs";
import {
  STORAGE_KEY,
  parseStore,
  markDone,
  markUndone,
  chooseRole,
  clearRole,
  isComplete,
  roleFromSearch,
} from "../src/lib/checklist.mjs";
import { checkHash, checkLink, classifyHash, classifyLink, lookupAccount } from "../src/lib/checks.mjs";
import { askUrlLists } from "../src/lib/lists.mjs";
import { routeOf } from "../src/lib/http.mjs";
import { nextSituation, recordCount, emptyCounts } from "../src/lib/counts.mjs";
import { sentences } from "../src/lib/sentences.mjs";
import { loadTopics } from "../src/lib/topics.mjs";

const dist = new URL("../dist/", import.meta.url);
const repo = new URL("../", import.meta.url);

function read(relativePath) {
  return readFileSync(new URL(relativePath, dist), "utf8");
}

function walk(relativeDir) {
  const dir = new URL(relativeDir, dist);
  const found = [];
  for (const name of readdirSync(dir)) {
    const child = join(relativeDir, name);
    const info = statSync(new URL(child, dist));
    if (info.isDirectory()) {
      found.push(...walk(`${child}/`));
    } else if (name.endsWith(".html") || name.endsWith(".css") || name.endsWith(".js")) {
      found.push(child);
    }
  }
  return found;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function assertStore(name, condition) {
  if (!condition) fail(`Store: ${name}`);
}

function checkStore() {
  const empty = parseStore(null);
  assertStore("missing is empty", empty.role === null && Object.keys(empty.done).length === 0);
  assertStore("bad json", parseStore("{").role === null);
  assertStore("array", parseStore("[]").role === null);
  const unknown = parseStore(JSON.stringify({ role: "nope", done: { pelajar: ["kata-sandi", "old-topic", 3], nope: ["x"] } }));
  assertStore("unknown role shows the role list", unknown.role === null);
  assertStore("keeps known topic ids", unknown.done.pelajar[0] === "kata-sandi" && unknown.done.pelajar[1] === "old-topic");
  assertStore("drops non-strings", unknown.done.pelajar.length === 2);
  assertStore("drops unknown role key", unknown.done.nope === undefined);
  const badDone = parseStore(JSON.stringify({ role: "pelajar", done: "x" }));
  assertStore("bad done becomes empty", badDone.role === "pelajar" && Object.keys(badDone.done).length === 0);
  const marked = markDone(empty, "pelajar", "kata-sandi");
  assertStore("mark", marked.done.pelajar.includes("kata-sandi"));
  const again = markDone(marked, "pelajar", "kata-sandi");
  assertStore("no duplicate", again.done.pelajar.length === 1);
  const cleared = markUndone(again, "pelajar", "kata-sandi");
  assertStore("unmark", cleared.done.pelajar.length === 0);
  const chosen = chooseRole(marked, "ortu");
  assertStore("choose keeps marks", chosen.role === "ortu" && chosen.done.pelajar.includes("kata-sandi"));
  const back = clearRole(chosen);
  assertStore("clear role keeps marks", back.role === null && back.done.pelajar.includes("kata-sandi"));
  assertStore("complete", isComplete(marked, "pelajar", ["kata-sandi"]) === true);
  assertStore("extra id does not block", isComplete({ role: "pelajar", done: { pelajar: ["kata-sandi", "old"] } }, "pelajar", ["kata-sandi"]) === true);
  assertStore("missing id blocks", isComplete(marked, "pelajar", ["kata-sandi", "jejak-akun"]) === false);
  assertStore("key", STORAGE_KEY === "cek-dulu-checklist-v1");
  assertStore("search empty", roleFromSearch("") === null);
  assertStore("search missing", roleFromSearch(null) === null);
  assertStore("search role", roleFromSearch("?peran=pelajar") === "pelajar");
  assertStore("search bare", roleFromSearch("peran=ortu") === "ortu");
  assertStore("search unknown", roleFromSearch("?peran=nope") === null);
}

checkStore();

const BASELINE = "Ini daftar minimum yang perlu kamu lakukan untuk jaga diri. Ini bukan jaminan aman dari semua serangan.";
const DONE = "Kamu selesai untuk peran ini.";
const SCRIPT_NOTE = "Tanda centang butuh skrip. Kamu tetap bisa baca setiap daftar.";

const topics = loadTopics();
const baselineIds = [
  "kode-whatsapp",
  "nomor-keluarga",
  "tautan-hadiah",
  "transfer-mendesak",
  "belanja-daring",
  "data-orang-lain",
  "kata-sandi",
  "jejak-akun",
];
const eventIds = ["ponsel-hilang", "akun-dompet", "lowongan-palsu", "tagihan-palsu", "pinjol-tagih"];
const roleIds = ["ponsel", "uang", "penjual", "pelajar", "ortu"];
const roleSrc = readFileSync(new URL("src/data/roles.ts", repo), "utf8");
const roleTitles = [...roleSrc.matchAll(/title: "([^"]+)"/g)].map((match) => match[1]);

const home = read("index.html");
const body = home.slice(home.indexOf("<body"));
const baselineCount = body.split(BASELINE).length - 1;
if (baselineCount < 11) fail(`Baseline sentence appears ${baselineCount} times in the body.`);
if (!body.includes(DONE)) fail("Home is missing the done sentence.");
if (!body.includes(SCRIPT_NOTE)) fail("Home is missing the script note.");
if (body.indexOf(SCRIPT_NOTE) > body.indexOf("Kamu yang mana hari ini?")) {
  fail("The script note is not before the role question.");
}
if (!body.includes("Tanda ini hanya untuk peran yang sedang terbuka.")) {
  fail("Home does not say marks belong to the open role.");
}
if (!body.includes('class="report-note"')) fail("Report notes are not separated from their labels.");
if (!body.includes("Dasar langkah ini")) fail("Home is missing the standards heading.");
if (!body.includes("data-progress")) fail("Home is missing the progress line.");
if (!body.includes("data-done-live")) fail("Home is missing the done announcement.");
if (body.includes("buka halaman data orang lain")) fail("Home still points at a missing page.");
if (!body.includes("?peran=")) fail("Role choices do not keep the role in the address.");
if (!body.includes('role="checkbox"') || !body.includes("Saya mengerti")) {
  fail("Home is missing the checklist mark.");
}
if (!body.includes('data-done-flag')) {
  fail("Home is missing the closed-item done flag.");
}
if (body.includes('data-label-done="Belum"') || body.includes(">Sudah</button>")) {
  fail("Home still has the Sudah or Belum button.");
}
if (!body.includes("Ganti peran")) fail("Home is missing Ganti peran.");
for (const title of roleTitles) {
  if (!body.includes(title)) fail(`Home is missing role: ${title}`);
}
for (const topic of topics) {
  if (body.includes(topic.check)) fail(`Home shows a short-check question: ${topic.title}`);
}
for (const path of ["/cek-dulu/sedang-terjadi/", "/cek-dulu/lakukan-sekali/", "/cek-dulu/cek/", "/cek-dulu/peran/"]) {
  if (body.includes(path)) fail(`Home still links to ${path}`);
}
if (body.includes('id="wa-share"')) fail("Home still has the old share id.");
if (!body.includes("data-share")) fail("Home is missing the WhatsApp share control.");
if (!body.includes("Kirim lewat WhatsApp")) fail("Home is missing the share label.");
if (!body.includes("Kalau ini terjadi")) fail("Home is missing the event heading.");

function roleHtml(id) {
  const start = body.indexOf(`data-role-list="${id}"`);
  if (start < 0) {
    fail(`Missing role list ${id}`);
    return "";
  }
  const next = body.indexOf("data-role-list=", start + 20);
  return body.slice(start, next === -1 ? body.length : next);
}

for (const id of roleIds) {
  const section = roleHtml(id);
  const mine = topics.filter((topic) => topic.checklist && topic.roles.includes(id));
  let cursor = 0;
  for (let index = 0; index < mine.length; index += 1) {
    const topic = mine[index];
    const at = section.indexOf(topic.title, cursor);
    if (at < 0) {
      fail(`${id} is missing ${topic.title}`);
      continue;
    }
    const nextTitle = mine[index + 1] ? section.indexOf(mine[index + 1].title, at + topic.title.length) : section.length;
    const chunk = section.slice(at, nextTitle === -1 ? section.length : nextTitle);
    cursor = at + topic.title.length;
    if (!chunk.includes(topic.lead)) fail(`${id} ${topic.id} is missing its lead`);
    if (!chunk.includes("Lakukan ini sekarang")) fail(`${id} ${topic.id} is missing the action heading`);
    for (const step of topic.action) {
      if (!chunk.includes(step)) fail(`${id} ${topic.id} is missing an action step`);
    }
    if (!chunk.includes(topic.why)) fail(`${id} ${topic.id} is missing why`);
    if (!chunk.includes(topic.law)) fail(`${id} ${topic.id} is missing law`);
    if (!chunk.includes("Kalau sudah terlanjur")) fail(`${id} ${topic.id} is missing the report heading`);
    if (chunk.indexOf("Kalau sudah terlanjur") > chunk.indexOf(topic.law)) {
      fail(`${id} ${topic.id} puts the standards note before the recovery steps`);
    }
    for (const step of topic.already) {
      if (!chunk.includes(step)) fail(`${id} ${topic.id} is missing an already step`);
    }
    for (const label of topic.labels) {
      if (!chunk.includes(label)) fail(`${id} ${topic.id} is missing report label ${label}`);
    }
  }
  if (!section.includes("Ganti peran")) fail(`${id} is missing Ganti peran`);
  if (!section.includes(DONE)) fail(`${id} is missing the done sentence`);
  if (section.split(BASELINE).length - 1 < 2) fail(`${id} is missing the baseline sentence`);
}

for (const dir of ["sedang-terjadi", "lakukan-sekali", "cek", "peran"]) {
  if (existsSync(new URL(dir, dist))) fail(`${dir} is still built`);
}
if (!existsSync(new URL("situasi/kode-whatsapp/index.html", dist))) fail("Situation pages are missing.");

const missing = read("404.html");
if (!missing.includes("Halaman ini tidak ketemu")) fail("Missing page text is gone.");
if (!missing.includes("/cek-dulu/")) fail("Missing page does not link home.");

const sources = read("sumber/index.html");
for (const host of [
  "pages.nist.gov",
  "www.nist.gov/cyberframework",
  "www.iso.org/standard/75652.html",
  "peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022",
  "iasc.ojk.go.id",
  "sipasti.ojk.go.id",
]) {
  if (!sources.includes(host)) fail(`Source page is missing ${host}`);
}

const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedLocs = [
  "https://selmeny.github.io/cek-dulu/",
  "https://selmeny.github.io/cek-dulu/tentang/",
  "https://selmeny.github.io/cek-dulu/sumber/",
  "https://selmeny.github.io/cek-dulu/dukung/",
  "https://selmeny.github.io/cek-dulu/sesi/",
  "https://selmeny.github.io/cek-dulu/cek-tautan/",
  "https://selmeny.github.io/cek-dulu/cek-berkas/",
  "https://selmeny.github.io/cek-dulu/cek-rekening/",
  ...topics.map((topic) => `https://selmeny.github.io/cek-dulu/situasi/${topic.id}/`),
];
if (locs.length !== expectedLocs.length || expectedLocs.some((url) => !locs.includes(url))) {
  fail(`Sitemap URLs are ${locs.join(", ")}`);
}

const voice = "Kalau suara atau videonya mirip keluarga, tetap telepon nomor lama.";
for (const id of ["ponsel", "ortu"]) {
  if (!roleHtml(id).includes(voice)) fail(`${id} is missing the familiar-voice step`);
}
for (const id of baselineIds) {
  const topic = topics.find((item) => item.id === id);
  if (!topic?.checklist) fail(`${id} left the checklist`);
  if (!roleHtml(topic.roles[0]).includes(`data-topic="${id}"`)) fail(`${id} is missing from its checklist`);
}
for (const id of eventIds) {
  const topic = topics.find((item) => item.id === id);
  if (!topic) fail(`Missing event ${id}`);
  else if (topic.checklist || topic.group !== "sedang") fail(`${id} joined the checklist`);
  if (body.includes(`data-topic="${id}"`)) fail(`${id} is inside the checklist`);
  const role = topic?.roles[0];
  if (role && !roleHtml(role).includes(`data-event="${id}"`)) fail(`${id} is missing its event link`);
}
for (const topic of topics) {
  if (topic.checklist && topic.group === "sedang" && !baselineIds.includes(topic.id)) {
    fail(`${topic.id} is an event on the checklist`);
  }
  const page = read(`situasi/${topic.id}/index.html`);
  const titled = `${topic.searchTitle} — Cek Dulu`;
  if (!page.includes(titled)) fail(`${topic.id} is missing its search title`);
  if (!page.includes(topic.share)) fail(`${topic.id} is missing its forward sentence`);
  if (!page.includes("data-share")) fail(`${topic.id} is missing the share control`);
  if (!page.includes("Kirim lewat WhatsApp")) fail(`${topic.id} is missing the share label`);
  for (const step of topic.action) {
    if (!page.includes(step)) fail(`${topic.id} page is missing an action step`);
  }
}

const dukung = read("dukung/index.html");
if (!dukung.includes(sentences.giftWait)) fail("Dukung is missing the gift path sentence.");
if (!dukung.includes(sentences.giftAmount)) fail("Dukung is missing the open amount sentence.");
if (!dukung.includes(supportNotes[0].cost) || !dukung.includes(supportNotes[0].covered)) {
  fail("Dukung is missing the host cost note.");
}
if (!dukung.includes(sentences.nextWait)) fail("Dukung is missing the next-situation sentence.");
if (offerReady(supportOffer)) fail("Dukung publishes a gift path that was not supplied.");
if (/\d{8,}/.test(supportOffer.accountNumber)) fail("Dukung has an account number before one is supplied.");

const sesi = read("sesi/index.html");
if (!sesi.includes("Sesi sekolah") || !sesi.includes("Sesi kelompok penjual")) fail("Session guide is missing a group.");
if (!sesi.includes(BASELINE)) fail("Session guide is missing the baseline sentence.");

for (const [file, line] of [
  ["cek-tautan/index.html", sentences.linkListed],
  ["cek-tautan/index.html", sentences.linkUnlisted],
  ["cek-tautan/index.html", sentences.linkError],
  ["cek-tautan/index.html", sentences.linkInstaller],
  ["cek-berkas/index.html", sentences.hashListed],
  ["cek-berkas/index.html", sentences.hashUnlisted],
  ["cek-berkas/index.html", sentences.hashError],
  ["cek-rekening/index.html", sentences.accountGuide],
  ["cek-rekening/index.html", sentences.accountWait],
]) {
  if (!read(file).includes(line)) fail(`${file} is missing ${line}`);
}
const linkPage = read("cek-tautan/index.html");
const filePage = read("cek-berkas/index.html");
const accountPage = read("cek-rekening/index.html");
if (!linkPage.includes("Lakukan ini sekarang") || !filePage.includes("Lakukan ini sekarang")) {
  fail("A tool page is missing the action heading.");
}
if (linkPage.includes("Jalur hadiah") || filePage.includes("Jalur hadiah") || accountPage.includes("Jalur hadiah")) {
  fail("A tool result page asks for a gift.");
}
if (!accountPage.includes("tidak menyimpan nomor rekening")) fail("Account page does not say it keeps no number.");
if (!linkPage.includes("data-situations")) fail("Link page is missing the local situation data.");
const situationsMatch = linkPage.match(/<script[^>]*data-situations[^>]*>([\s\S]*?)<\/script>/);
if (!situationsMatch) {
  fail("Link page is missing the embedded situation JSON.");
} else {
  let localSituations = [];
  try {
    localSituations = JSON.parse(situationsMatch[1]);
  } catch {
    fail("Link page embedded situation data is not JSON.");
  }
  for (const id of ["tautan-hadiah", "lowongan-palsu", "tagihan-palsu"]) {
    if (!localSituations.some((item) => item.id === id)) {
      fail(`Link page embedded situation data is missing ${id}.`);
    }
  }
}

const listed = await checkLink("https://evil.example/phish", { ask: async () => ({ checked: true, hit: true }) });
const unknown = await checkLink("https://example.com/berita", { ask: async () => ({ checked: true, hit: false }) });
const down = await checkLink("https://example.com/berita", {
  ask: async () => {
    throw new Error("down");
  },
});
const installer = await checkLink("https://evil.example/app.apk", { ask: async () => ({ checked: true, hit: false }) });
const disguise = await checkLink("https://bank.example@evil.example/masuk", {
  ask: async () => ({ checked: true, hit: false }),
});
if (listed.class !== "listed" || listed.sentence !== sentences.linkListed) fail("Listed link sentence is wrong.");
if (unknown.class !== "unlisted" || unknown.sentence !== sentences.linkUnlisted) fail("Unknown link sentence is wrong.");
if (down.class !== "error" || down.sentence !== sentences.linkError) fail("Unread list sentence is wrong.");
if (installer.class !== "listed" || installer.sentence !== sentences.linkInstaller) fail("Installer sentence is wrong.");
if (disguise.class !== "listed" || disguise.reason !== "userinfo") fail("Disguised link was sent onward.");
const hash = "a".repeat(64);
const other = "b".repeat(64);
const listedHash = await checkHash(hash, { ask: async () => ({ checked: true, hit: true }) });
const unknownHash = await checkHash(other, { ask: async () => ({ checked: true, hit: false }) });
const downHash = await checkHash(other, {
  ask: async () => {
    throw new Error("down");
  },
});
if (listedHash.class !== "listed" || listedHash.sentence !== sentences.hashListed) fail("Listed hash sentence is wrong.");
if (unknownHash.class !== "unlisted" || unknownHash.sentence !== sentences.hashUnlisted) fail("Unknown hash sentence is wrong.");
if (downHash.class !== "error") fail("Unread hash list sentence is wrong.");
if (classifyLink("https://evil.example/app.apk").reason !== "installer") fail("Pattern match missed an installer.");
const localInstaller = classifyLink("https://evil.example/app.apk", new Set(), { listChecked: false });
if (localInstaller.class !== "listed" || localInstaller.reason !== "installer") {
  fail("Local installer rule is wrong.");
}
const localPattern = classifyLink("https://promo.example/hadiah-gratis", new Set(), { listChecked: false });
if (localPattern.class !== "listed" || localPattern.reason !== "pattern" || localPattern.situation !== "tautan-hadiah") {
  fail("Local pattern rule is wrong.");
}
const localDown = classifyLink("https://example.com/berita", new Set(), { listChecked: false });
if (localDown.class !== "error" || localDown.reason !== "list-down") {
  fail("Local unlisted link was not marked list-down.");
}
if (classifyHash(hash, new Set([hash])).class !== "listed") fail("Hash set miss.");
const listsEnv = { URLHAUS_AUTH_KEY: "k", SAFE_BROWSING_KEY: "k" };
const emptyList = () => Promise.resolve(new Response("{}", { status: 200 }));
const downUrlhaus = (url) => (String(url).includes("urlhaus") ? Promise.reject(new Error("down")) : emptyList());
const partialAsk = await askUrlLists("https://example.com/", listsEnv, downUrlhaus);
if (partialAsk.checked || partialAsk.hit) fail("A failed list returned a clean miss.");
const hitList = (url) =>
  String(url).includes("urlhaus")
    ? Promise.reject(new Error("down"))
    : Promise.resolve(new Response(JSON.stringify({ matches: [{}] }), { status: 200 }));
const hitAsk = await askUrlLists("https://example.com/", listsEnv, hitList);
if (!hitAsk.checked || !hitAsk.hit) fail("A list hit was lost when another list failed.");
const cleanList = (url) =>
  Promise.resolve(
    new Response(
      JSON.stringify(String(url).includes("urlhaus") ? { query_status: "no_results" } : { matches: [] }),
      { status: 200 },
    ),
  );
const cleanAsk = await askUrlLists("https://example.com/", listsEnv, cleanList);
if (!cleanAsk.checked || cleanAsk.hit) fail("A clean miss from all lists was not a miss.");
const guide = lookupAccount("1234567890", accountSource);
const forced = lookupAccount("1234567890", {
  enabled: false,
  sourceId: "contoh",
  entries: [{ id: "1234567890", count: 9, date: "2026-01-01" }],
});
if (guide.lookup !== false || guide.count !== undefined) fail("Account lookup ran without a source.");
if (forced.lookup !== false || forced.count !== undefined) fail("A disabled source still returned a count.");
if (accountSource.enabled !== false) fail("Account reports are enabled before the legal review.");
const counts = recordCount(emptyCounts(), "/cek-dulu/situasi/lowongan-palsu/", "");
recordCount(counts, "/cek-dulu/situasi/pinjol-tagih/", "");
recordCount(counts, "/cek-dulu/situasi/pinjol-tagih/", "");
const picked = nextSituation(
  counts,
  eventIds.map((id) => ({ id, title: topics.find((topic) => topic.id === id).title })),
);
if (!picked || picked.id !== "pinjol-tagih") fail("Next situation did not follow the page counts.");
if (nextSituation(emptyCounts(), []) !== null) fail("Empty counts picked a situation.");
if (routeOf("/cek-dulu/api/tautan/") !== "tautan") fail("Trailing API path missed.");
if (routeOf("/cek-dulu/api/berkas") !== "berkas") fail("API path missed.");
if (routeOf("/cek-dulu/tentang/") !== "") fail("A page was treated as an API route.");

const files = walk("./");
const bundled = [home, ...files.map((file) => read(file))].join("\n");
const tentang = read("tentang/index.html");
if (!tentang.includes(BASELINE)) fail("Tentang is missing the baseline sentence.");
for (const oldLine of ["Sedang terjadi", "Lakukan sekali", "Cek singkat", "Menurut peran"]) {
  if (tentang.includes(oldLine)) fail(`Tentang still explains ${oldLine}.`);
}
const readme = readFileSync(new URL("README.md", repo), "utf8");
if (!readme.includes("minimum baseline")) fail("README does not call the list a minimum baseline.");
if (readme.includes("short check")) fail("README still describes the short check.");
const agents = readFileSync(new URL("AGENTS.md", repo), "utf8");
if (!agents.includes("minimum baseline")) fail("AGENTS.md does not call the list a minimum baseline.");
if (!agents.includes("Marks stay in the browser.")) fail("AGENTS.md does not keep marks on the phone.");
if (bundled.includes("fonts.googleapis") || bundled.includes("googletagmanager") || bundled.includes("google-analytics")) {
  fail("Third-party tracker or font host is present.");
}

function linkedStyle(html) {
  const names = [...html.matchAll(/href="[^"]*\/([^"/]+\.css)"/g)].map((match) => match[1]);
  return names.map((name) => read(`_astro/${name}`)).join("\n");
}

const css = `${home}\n${linkedStyle(home)}`;
const oneColumn = /grid-template-columns:\s*1fr/.test(css);
const wideColumns = /repeat\(\s*[2-4]\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/.test(css);
const wideGrid = /(?:min-width:\s*72rem|\(width\s*>=\s*72rem\))/.test(css);
const readingMeasure = /max-width:\s*40rem/.test(css);
if (!oneColumn || !wideColumns || !wideGrid || !readingMeasure) {
  fail(
    `Adaptive grid or the 40rem reading measure is missing. one=${oneColumn} wideCols=${wideColumns} wide=${wideGrid} measure=${readingMeasure}`,
  );
}
if (!css.includes("Plus Jakarta Sans") || !css.includes("Fraunces")) fail("Font pairing is missing.");
if (!css.includes(".woff2")) fail("Fonts are not self-hosted.");
if (bundled.includes("IBM Plex")) fail("IBM Plex is not part of this pairing.");
if (!css.includes("html[data-checklist]")) fail("Checklist visibility CSS is missing.");

if (process.exitCode) process.exit(process.exitCode);
console.log("Checked 5 role checklists, situation pages, the tools, and the store.");
