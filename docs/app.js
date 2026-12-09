"use strict";

const data = window.retrievalData;
const byId = id => document.getElementById(id);
const query = byId("query");
const limit = byId("limit");
const setting = byId("setting");
const badgeNames = {
  related: "Match",
  partially_related: "Partial match",
  not_related: "No match",
  uncertain: "Uncertain",
};

const bundledName = "VideoJev + DP";
let system = new Map([[bundledName, new Map(Object.entries(data.system))]]);
let source = "Report examples use VideoJev 35B at 4 fps, 2-second DP windows and Opus tag selection (cutoff 0.30).";

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

const queryList = byId("query-list");
const queryLinks = new Map();
for (const [id, label] of Object.entries(data.queries)) {
  query.add(new Option(id.toUpperCase() + " · " + label, id));
  const item = element("li");
  const link = element("a");
  link.href = `?q=${id}`;
  link.append(element("strong", id.toUpperCase()), element("span", label));
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(null, "", link.href);
    query.value = id;
    query.dispatchEvent(new Event("change"));
    byId("query-directory").open = false;
    query.focus();
  });
  item.append(link);
  queryList.append(item);
  queryLinks.set(id, link);
}
byId("query-directory-title").textContent = `Browse all ${queryLinks.size} queries`;
const initialQuery = new URLSearchParams(location.search).get("q");
if (Object.hasOwn(data.queries, initialQuery)) query.value = initialQuery;

function card(clip, position, queryId) {
  const label = data.labels[queryId][clip];
  const item = element("article", undefined, "card");
  const header = element("header");
  const badge = element("span", badgeNames[label], "badge " + label);
  header.append(element("small", "#" + position + " · " + clip), badge);
  const video = element("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = position === 1 ? "metadata" : "none";
  video.src = data.clips[clip];
  video.setAttribute("aria-label", clip + ", " + (badgeNames[label] || label));
  video.addEventListener("play", () => {
    for (const other of document.querySelectorAll("video")) {
      if (other !== video && !other.paused) other.pause();
    }
  });
  video.addEventListener("error", () => {
    item.append(element("p", "Video could not load."));
  }, {once: true});
  const inspect = element("button", "Show grounding", "inspect-button");
  inspect.type = "button";
  inspect.setAttribute("aria-label", `Show grounding for ${clip}`);
  inspect.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("inspect-clip", {detail: clip}));
  });
  item.append(header, video, inspect);
  return item;
}

function render() {
  const id = query.value;
  byId("query-text").textContent = data.queries[id];
  queryList.querySelector("[aria-current]")?.removeAttribute("aria-current");
  queryLinks.get(id).setAttribute("aria-current", "true");
  const systemClips = system.get(setting.value)?.get(id);
  const columns = [
    ["Our system", setting.value === bundledName ? "Tag filter + temporal DP rank" : "Imported decisions", systemClips || []],
    ["InternVideo2", "4 frames · similarity rank", data.intern[id]],
    ["RefProg", "Sonnet 5.5 · export order", data.ref[id]],
  ];
  byId("heads").replaceChildren(...columns.map(([name, detail, clips]) => {
    const head = element("div");
    head.append(element("h2", name), element("p", detail),
      element("p", name === "Our system" && !systemClips ? "—" : clips.length + " returned"));
    return head;
  }));
  const rows = [];
  const count = Math.min(Number(limit.value), Math.max(...columns.map(c => c[2].length)));
  for (let index = 0; index < count; index++) {
    const row = element("div", undefined, "result-row");
    for (const [name, , clips] of columns) {
      const clip = clips[index];
      const message = name === "Our system" && !systemClips
        ? (system.size ? "This query has no decisions in the loaded setting." : "Load a final predictions CSV to see system clips.")
        : (clips.length ? "End of returned list" : "No clips returned");
      row.append(clip ? card(clip, index + 1, id) :
        element("p", index === clips.length ? message : "", "empty"));
    }
    rows.push(row);
  }
  byId("results").replaceChildren(...rows);
}

function parseCsv(text) {
  const pattern = /(?:^|,|\r\n|\n|\r)(?:"((?:[^"]|"")*)"|([^",\r\n]*))/gy;
  const rows = [[]];
  text = text.replace(/^\uFEFF/, "");
  let offset = 0;
  while (offset < text.length) {
    const m = pattern.exec(text);
    if (!m || !m[0].length) throw new Error("Invalid CSV near character " + offset + ".");
    if (/^[\r\n]/.test(m[0])) rows.push([]);
    rows.at(-1).push(m[1] === undefined ? m[2] : m[1].replaceAll('""', '"'));
    offset = pattern.lastIndex;
  }
  return rows.filter(row => row.some(value => value.trim()));
}

function parsePredictions(text) {
  const [header, ...rows] = parseCsv(text);
  const fields = (header || []).map(value => value.trim());
  const q = fields.indexOf("query_id"), c = fields.indexOf("clip_id");
  const flag = fields.indexOf("predicted_match"), s = fields.indexOf("setting_id");
  const slot = fields.indexOf("position") >= 0 ? fields.indexOf("position") : fields.indexOf("rank");
  if ([q, c, flag].includes(-1) || !rows.length) {
    throw new Error("CSV needs query_id, clip_id and predicted_match columns with data.");
  }
  const groups = new Map();
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    const [id, clip, verdict] = [row[q], row[c], row[flag]].map(value => value?.trim());
    const name = row[s]?.trim() || "Final results";
    const key = JSON.stringify([name, id, clip]);
    const position = Number(row[slot]);
    if (!Object.hasOwn(data.queries, id) || !Object.hasOwn(data.clips, clip)
        || !["0", "1"].includes(verdict) || seen.has(key)
        || (slot >= 0 && verdict === "1" && (!Number.isInteger(position) || position < 1))) {
      throw new Error("Invalid or duplicate decision at CSV row " + (index + 2) + ".");
    }
    seen.add(key);
    if (!groups.has(name)) groups.set(name, new Map());
    const group = groups.get(name);
    if (!group.has(id)) group.set(id, []);
    if (verdict === "1") group.get(id).push({clip, position: slot >= 0 ? position : index});
  }
  for (const group of groups.values()) {
    for (const [id, picks] of group) {
      group.set(id, picks.sort((a, b) => a.position - b.position).map(p => p.clip));
    }
  }
  return groups;
}

function showSettings() {
  setting.replaceChildren(...Array.from(system.keys(), name => new Option(name, name)));
  byId("setting-label").hidden = system.size < 2;
  byId("status").textContent = source || "Select a query to review its returned clips.";
  render();
}

byId("file").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    system = parsePredictions(await file.text());
    source = file.name + " · uses rank or position when supplied, otherwise CSV order.";
    showSettings();
  } catch (error) {
    byId("status").textContent = file.name + " · " + error.message;
  } finally {
    event.target.value = "";
  }
});
for (const control of [query, limit, setting]) control.addEventListener("change", render);
showSettings();


