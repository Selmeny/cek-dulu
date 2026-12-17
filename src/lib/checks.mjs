import { sentences } from "./sentences.mjs";

const INSTALLER = /\.(apk|apks|xapk|exe|scr|bat|cmd|msi)(?:$|[?#])/i;
const OFFICIAL = ["go.id", "ac.id", "mil.id", "whatsapp.com", "wa.me"];

export function publicAddress(raw) {
  const url = new URL(String(raw).trim());
  url.username = "";
  url.password = "";
  url.search = "";
  url.hash = "";
  return url.href;
}

function isIp(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  return hostname.includes(":");
}

function isOfficialHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return OFFICIAL.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

function keywordSituation(url) {
  if (isOfficialHost(url.hostname)) return null;
  const text = `${url.hostname}${url.pathname}`.toLowerCase();
  if (/lowongan|rekrut|gaji-harian|kerja-online/.test(text)) return "lowongan-palsu";
  if (/bea-?cukai|pajak|paket-ditahan|ekspedisi/.test(text)) return "tagihan-palsu";
  if (/hadiah|undian|klaim|giveaway/.test(text)) return "tautan-hadiah";
  return null;
}

function listedHas(listed, url) {
  if (!listed || listed.size === 0) return false;
  const address = publicAddress(url);
  return listed.has(address) || listed.has(url.href);
}

export function classifyLink(raw, listed = new Set(), options = {}) {
  const listChecked = options.listChecked !== false;
  const text = String(raw ?? "").trim();
  if (text.length < 4 || text.length > 2000) {
    return { class: "error", sentence: sentences.linkError, situation: "tautan-hadiah", reason: "parse" };
  }
  let url;
  try {
    url = new URL(text);
  } catch {
    return { class: "error", sentence: sentences.linkError, situation: "tautan-hadiah", reason: "parse" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { class: "listed", sentence: sentences.linkDisguise, situation: "tautan-hadiah", reason: "protocol" };
  }
  if (url.username || url.password) {
    return { class: "listed", sentence: sentences.linkDisguise, situation: "tautan-hadiah", reason: "userinfo" };
  }
  if (isIp(url.hostname)) {
    return { class: "listed", sentence: sentences.linkDisguise, situation: "tautan-hadiah", reason: "ip" };
  }
  if (INSTALLER.test(url.pathname) || INSTALLER.test(url.search)) {
    return { class: "listed", sentence: sentences.linkInstaller, situation: "tautan-hadiah", reason: "installer" };
  }
  const situation = keywordSituation(url);
  if (listedHas(listed, url)) {
    return {
      class: "listed",
      sentence: sentences.linkListed,
      situation: situation ?? "tautan-hadiah",
      reason: "list",
    };
  }
  if (situation) {
    return { class: "listed", sentence: sentences.linkPattern, situation, reason: "pattern" };
  }
  if (!listChecked) {
    return { class: "error", sentence: sentences.linkError, situation: "tautan-hadiah", reason: "list-down" };
  }
  return { class: "unlisted", sentence: sentences.linkUnlisted, situation: "tautan-hadiah", reason: "clear" };
}

export async function checkLink(raw, deps = {}) {
  const first = classifyLink(raw, new Set(), { listChecked: true });
  if (first.class === "error" || first.reason !== "clear") return first;
  let asked = { checked: false, hit: false };
  if (deps.ask) {
    try {
      asked = await deps.ask(publicAddress(raw));
    } catch {
      asked = { checked: false, hit: false };
    }
  }
  const address = publicAddress(raw);
  const listed = asked.hit ? new Set([address]) : new Set();
  return classifyLink(raw, listed, { listChecked: asked.checked });
}

export function classifyHash(raw, listed = new Set(), options = {}) {
  const listChecked = options.listChecked !== false;
  const hash = String(raw ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash)) {
    return { class: "error", sentence: sentences.hashError, situation: "tautan-hadiah", reason: "parse" };
  }
  if (listed.has(hash)) {
    return { class: "listed", sentence: sentences.hashListed, situation: "tautan-hadiah", reason: "list" };
  }
  if (!listChecked) {
    return { class: "error", sentence: sentences.hashError, situation: "tautan-hadiah", reason: "list-down" };
  }
  return { class: "unlisted", sentence: sentences.hashUnlisted, situation: "tautan-hadiah", reason: "clear" };
}

export async function checkHash(raw, deps = {}) {
  const hash = String(raw ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash)) return classifyHash(hash, new Set(), { listChecked: true });
  let asked = { checked: false, hit: false };
  if (deps.ask) {
    try {
      asked = await deps.ask(hash);
    } catch {
      asked = { checked: false, hit: false };
    }
  }
  const listed = asked.hit ? new Set([hash]) : new Set();
  return classifyHash(hash, listed, { listChecked: asked.checked });
}

export function lookupAccount(raw, source) {
  const guide = {
    class: "guide",
    lookup: false,
    sentence: sentences.accountGuide,
    situation: "transfer-mendesak",
  };
  if (!source || source.enabled !== true || !source.sourceId) return guide;
  const digits = String(raw ?? "").replace(/\D/g, "");
  const base = { ...guide, lookup: true, sourceId: source.sourceId, found: false };
  if (digits.length < 6 || digits.length > 24) return base;
  const entry = (source.entries ?? []).find((item) => item.id === digits);
  if (!entry) return base;
  return {
    ...base,
    found: true,
    count: entry.count,
    date: entry.date,
  };
}
