import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 180;

export function emptyCounts() {
  return { days: {} };
}

export function readCounts(file) {
  try {
    const value = JSON.parse(readFileSync(file, "utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value) || !value.days) return emptyCounts();
    return value;
  } catch {
    return emptyCounts();
  }
}

function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

function prune(counts, now) {
  const cutoff = dayKey(new Date(now.getTime() - KEEP_DAYS * DAY_MS));
  for (const day of Object.keys(counts.days)) {
    if (day < cutoff) delete counts.days[day];
  }
}

export function recordCount(counts, path, resultClass, now = new Date()) {
  prune(counts, now);
  const day = dayKey(now);
  const row = counts.days[day] ?? {};
  const current = row[path] ?? { view: 0, listed: 0, unlisted: 0, error: 0, guide: 0 };
  if (resultClass && Object.hasOwn(current, resultClass)) current[resultClass] += 1;
  else current.view += 1;
  row[path] = current;
  counts.days[day] = row;
  return counts;
}

export function writeCounts(file, counts) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(counts));
}

export function nextSituation(counts, events, base = "/cek-dulu/") {
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const totals = new Map(events.map((event) => [event.id, 0]));
  for (const day of Object.values(counts.days ?? {})) {
    for (const event of events) {
      const path = `${prefix}situasi/${event.id}/`;
      const row = day[path];
      if (row) totals.set(event.id, totals.get(event.id) + (row.view ?? 0));
    }
  }
  let best = null;
  let views = 0;
  for (const [id, count] of totals) {
    if (count > views) {
      best = id;
      views = count;
    }
  }
  if (!best) return null;
  const event = events.find((item) => item.id === best);
  return { id: best, title: event?.title ?? best, views };
}
