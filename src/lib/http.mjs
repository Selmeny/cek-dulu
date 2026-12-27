import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { accountSource } from "../data/account-source.mjs";
import { checkHash, checkLink, lookupAccount } from "./checks.mjs";
import { nextSituation, readCounts, recordCount, writeCounts } from "./counts.mjs";
import { askHashList, askUrlLists } from "./lists.mjs";
import { loadTopics, topicById } from "./topics.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const countsFile = join(root, "data/runtime-counts.json");
const windowMs = 10 * 60 * 1000;
const maxHits = 30;
const seen = new Map();

export function siteBase() {
  const value = process.env.BASE || "/cek-dulu/";
  return value.endsWith("/") ? value : `${value}/`;
}

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function allow(key, now = Date.now()) {
  for (const [name, times] of seen) {
    const fresh = times.filter((time) => now - time < windowMs);
    if (fresh.length === 0) seen.delete(name);
    else seen.set(name, fresh);
  }
  const times = seen.get(key) ?? [];
  if (times.length >= maxHits) return false;
  times.push(now);
  seen.set(key, times);
  return true;
}

function clientKey(request, route) {
  const peer = request.headers.get("x-cek-dulu-peer") ?? "";
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const trustProxy = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY ?? "");
  let ip = peer;
  if (trustProxy && forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    ip = parts.at(-1) ?? peer;
  }
  return digest(`${route}|${ip || "local"}`);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function routeOf(pathname) {
  const path = pathname.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  if (path.endsWith("/api/tautan")) return "tautan";
  if (path.endsWith("/api/berkas")) return "berkas";
  if (path.endsWith("/api/rekening")) return "rekening";
  if (path.endsWith("/api/hitung")) return "hitung";
  return "";
}

function pageFor(id) {
  return `${siteBase()}situasi/${id}/`;
}

function payload(result) {
  const topic = topicById(result.situation);
  return {
    class: result.class,
    sentence: result.sentence,
    situation: result.situation,
    title: topic?.title ?? "",
    action: topic?.action ?? [],
    report: (topic?.report ?? []).map((entry) => ({
      label: entry.label,
      href: entry.href ?? "",
      note: entry.note,
    })),
    page: pageFor(result.situation),
  };
}

function knownPaths() {
  const base = siteBase();
  const fixed = ["", "tentang/", "sumber/", "dukung/", "cek-tautan/", "cek-berkas/", "cek-rekening/", "sesi/"];
  const paths = new Set(fixed.map((path) => `${base}${path}`));
  for (const topic of loadTopics()) paths.add(`${base}situasi/${topic.id}/`);
  return paths;
}

function remember(path, resultClass) {
  try {
    const counts = readCounts(countsFile);
    recordCount(counts, path, resultClass);
    writeCounts(countsFile, counts);
  } catch {
    /* The page still answers when the count file cannot be written. */
  }
}

export async function handleApi(request) {
  const url = new URL(request.url);
  const route = routeOf(url.pathname);
  if (!route) return null;
  if (route === "hitung" && request.method === "GET") {
    if (!allow(clientKey(request, route))) return json({ class: "error" }, 429);
    const counts = readCounts(countsFile);
    const events = loadTopics().filter((topic) => topic.checklist === false);
    return json({ next: nextSituation(counts, events, siteBase()) });
  }
  if (request.method !== "POST") return json({ class: "error" }, 405);
  if (!allow(clientKey(request, route))) return json({ class: "error" }, 429);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 4096) return json({ class: "error" }, 413);
  let body = {};
  try {
    body = await request.json();
  } catch {
    return json({ class: "error" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ class: "error" }, 400);

  if (route === "hitung") {
    const path = typeof body.path === "string" ? body.path : "";
    if (!knownPaths().has(path)) return json({ ok: false }, 400);
    const resultClass = ["listed", "unlisted", "error", "guide"].includes(body.class) ? body.class : "";
    remember(path, resultClass);
    return json({ ok: true });
  }
  if (route === "tautan") {
    const result = await checkLink(body.url, { ask: (address) => askUrlLists(address) });
    return json(payload(result));
  }
  if (route === "berkas") {
    const result = await checkHash(body.hash, { ask: (hash) => askHashList(hash) });
    return json(payload(result));
  }
  const result = lookupAccount(body.number, accountSource);
  const response = {
    class: result.class,
    lookup: result.lookup,
    sentence: result.sentence,
    situation: result.situation,
    page: pageFor(result.situation),
  };
  if (result.lookup && result.found) {
    response.count = result.count;
    response.date = result.date;
    response.sourceId = result.sourceId;
  }
  return json(response);
}
