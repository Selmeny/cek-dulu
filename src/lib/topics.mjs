import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

function unquote(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) return trimmed.slice(1, -1);
  return trimmed;
}

export function parseTopic(name, text) {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) throw new Error(`Missing frontmatter in ${name}`);
  const topic = {
    id: name.replace(/\.md$/, ""),
    roles: [],
    action: [],
    already: [],
    sources: [],
    report: [],
    labels: [],
  };
  let listKey = "";
  let report = null;
  for (const line of match[1].split("\n")) {
    if (line.trim() === "") continue;
    const reportField = line.match(/^    (href|note): "(.*)"$/);
    if (reportField && report) {
      report[reportField[1]] = reportField[2];
      continue;
    }
    const reportStart = line.match(/^  - label: "(.*)"$/);
    if (reportStart && listKey === "report") {
      report = { label: reportStart[1], note: "" };
      topic.report.push(report);
      topic.labels.push(reportStart[1]);
      continue;
    }
    const quotedItem = line.match(/^  - "(.*)"$/);
    if (quotedItem && (listKey === "action" || listKey === "already")) {
      topic[listKey].push(quotedItem[1]);
      continue;
    }
    const bareItem = line.match(/^  - (\w+)$/);
    if (bareItem && (listKey === "roles" || listKey === "sources")) {
      topic[listKey].push(bareItem[1]);
      continue;
    }
    const scalar = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!scalar) continue;
    const key = scalar[1];
    const value = scalar[2];
    if (value === "") {
      listKey = key;
      report = null;
      continue;
    }
    listKey = "";
    report = null;
    if (key === "order") topic.order = Number(value);
    else if (key === "checklist") topic.checklist = value === "true";
    else topic[key] = unquote(value);
  }
  return topic;
}

export function loadTopics() {
  const dir = join(root, "src/content/situations");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => parseTopic(name, readFileSync(join(dir, name), "utf8")))
    .sort((a, b) => a.order - b.order);
}

export function topicById(id, topics = loadTopics()) {
  return topics.find((topic) => topic.id === id);
}
