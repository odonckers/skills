#!/usr/bin/env node
// Lists every Markdown page in a docs folder, with the facts an IA audit
// starts from, and flags the problems a script can find on its own.
//
//   node inventory.mjs <docs-dir> [--format md|json] [--status <phrase>]...
//
// A page is a spec when its front matter says `type: spec`, it declares the
// BCP 14 keywords, or it sits in a spec/ or specs/ folder (an index page
// there routes, so it is not a spec). Pass each of the project's own status
// phrases ("Not yet available") with --status.

import { readdir, readFile } from "node:fs/promises";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";

const PAGE = /\.mdx?$/;
const toPosix = (path) => path.split(sep).join("/");
const VAGUE_TITLES = new Set(["overview", "misc", "miscellaneous", "advanced", "more", "other", "general", "notes"]);
const KEYWORD = /\b(MUST NOT|MUST|SHALL NOT|SHALL|SHOULD NOT|SHOULD|RECOMMENDED|MAY|OPTIONAL|REQUIRED)\b/;
const DECLARES_KEYWORDS = /BCP ?14|RFC ?2119|RFC ?8174/;
const LOWERCASE_MUST = /\b(must|must not|shall)\b/;
const STATUS_NOTE = /not (yet )?(built|implemented|shipped)|coming (soon|next|in)|milestone \d|isn't built|is not built|planned for|still being written/i;
const SPEC_DIR = /(^|\/)specs?\//;
const escape = (phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LINK = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path)));
    else if (PAGE.test(entry.name)) out.push(path);
  }
  return out;
}

export function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: text };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (field) data[field[1]] = field[2].replace(/^["']|["']$/g, "").trim();
  }
  return { data, body: text.slice(match[0].length) };
}

const withoutCode = (body) => body.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");

function internalLinks(body, fromFile, root) {
  const links = [];
  for (const [, target] of withoutCode(body).matchAll(LINK)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue;
    const path = target.split("#")[0];
    if (!path) continue;
    const absolute = path.startsWith("/") ? join(root, path) : resolve(dirname(fromFile), path);
    links.push(normalize(absolute));
  }
  return links;
}

export async function inventory(docsDir, { status = [] } = {}) {
  const statusNote = status.length
    ? new RegExp(`${STATUS_NOTE.source}|${status.map(escape).join("|")}`, "i")
    : STATUS_NOTE;
  const root = resolve(docsDir);
  const files = (await walk(root)).sort();
  const known = new Set(files);
  const pages = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    const { data, body } = parseFrontMatter(text);
    const prose = withoutCode(body);
    const title = data.title ?? body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? "";
    const declares = DECLARES_KEYWORDS.test(prose);
    const path = toPosix(relative(root, file));
    const inSpecDir = SPEC_DIR.test(path) && !/(^|\/)index\.mdx?$/.test(path);
    const isSpec = data.type === "spec" || declares || inSpecDir;
    const links = internalLinks(body, file, root);
    const flags = [];
    if (!title) flags.push("no-title");
    if (VAGUE_TITLES.has(title.toLowerCase())) flags.push("vague-title");
    if (!isSpec && KEYWORD.test(prose)) flags.push("uppercase-keywords-outside-spec");
    if (isSpec && !declares) flags.push("spec-without-keyword-declaration");
    if (declares && LOWERCASE_MUST.test(prose)) flags.push("lowercase-must-in-spec");
    if (statusNote.test(prose)) flags.push("status-note");
    for (const link of links) {
      if (PAGE.test(link) && !known.has(link)) flags.push(`broken-link:${relative(root, link)}`);
    }
    pages.push({
      path: relative(root, file),
      title,
      type: data.type ?? "",
      words: prose.split(/\s+/).filter(Boolean).length,
      linksOut: [...new Set(links.filter((l) => known.has(l)).map((l) => relative(root, l)))],
      linksIn: 0,
      flags,
    });
  }
  const byPath = new Map(pages.map((p) => [p.path, p]));
  for (const page of pages) for (const target of page.linksOut) if (target !== page.path) byPath.get(target).linksIn++;
  for (const page of pages) {
    const isRootIndex = page.path === "index.md" || page.path === "index.mdx";
    if (page.linksIn === 0 && !isRootIndex) page.flags.push("orphan");
  }
  const dirs = new Set(pages.map((p) => dirname(p.path)).filter((d) => d !== "."));
  const missingIndex = [...dirs].filter((d) => !byPath.has(join(d, "index.md")) && !byPath.has(join(d, "index.mdx"))).sort();
  return { pages, missingIndex };
}

function toMarkdown({ pages, missingIndex }) {
  const rows = pages.map((p) =>
    `| ${p.path} | ${p.title.replace(/\|/g, "\\|")} | ${p.type} | ${p.words} | ${p.linksOut.length} | ${p.linksIn} | ${p.flags.join(", ")} |`,
  );
  const lines = ["| Path | Title | Type | Words | Links out | Links in | Flags |", "| --- | --- | --- | --- | --- | --- | --- |", ...rows];
  if (missingIndex.length) lines.push("", `Folders with no index page: ${missingIndex.join(", ")}`);
  return lines.join("\n");
}

async function main(argv) {
  const status = [];
  for (let at = argv.indexOf("--status"); at !== -1; at = argv.indexOf("--status")) status.push(argv.splice(at, 2)[1]);
  const at = argv.indexOf("--format");
  const format = at === -1 ? "md" : argv[at + 1];
  const dir = argv.find((arg, i) => !arg.startsWith("--") && (at === -1 || i !== at + 1));
  if (!dir || !["md", "json"].includes(format)) {
    console.error("usage: inventory.mjs <docs-dir> [--format md|json] [--status <phrase>]...");
    return 2;
  }
  const result = await inventory(dir, { status });
  console.log(format === "json" ? JSON.stringify(result, null, 2) : toMarkdown(result));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
