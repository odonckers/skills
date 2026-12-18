#!/usr/bin/env node
// Moves docs pages and folders, rewrites every relative link to and from
// them, and prints the redirects the site needs.
//
//   node move.mjs <docs-dir> <from>=<to> [...] [--repo <dir>] [--dry-run]
//
// Paths are relative to <docs-dir>. A path ending in "/" moves a folder.
// With --repo, mentions such as "docs/old.md" in other files of that
// repository are rewritten too. Commit the result: git sees the renames.

import { mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join, posix, relative, resolve, sep } from "node:path";

const PAGE = /\.mdx?$/;
const SKIP = new Set([".git", "node_modules", "dist", "target", ".astro"]);
// Inline code is matched first so links inside it are left alone.
const LINK_OR_CODE = /(`[^`\n]*`)|(\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g;
const FENCE = /^(```|~~~)[\s\S]*?^\1[^\n]*$/gm;

const toPosix = (path) => path.split(sep).join("/");

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path)));
    else out.push(path);
  }
  return out;
}

async function expand(root, moves) {
  const map = new Map();
  for (const [from, to] of moves) {
    const source = resolve(root, from);
    const info = await stat(source).catch(() => null);
    if (!info) throw new Error(`no such page or folder: ${from}`);
    if (info.isDirectory()) {
      for (const file of await walk(source)) map.set(file, join(resolve(root, to), relative(source, file)));
    } else {
      map.set(source, resolve(root, to));
    }
  }
  return map;
}

function relink(target, oldDir, newDir, root, moved) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) return target;
  const hash = target.indexOf("#");
  const path = hash === -1 ? target : target.slice(0, hash);
  const anchor = hash === -1 ? "" : target.slice(hash);
  if (!path) return target;
  if (path.startsWith("/")) {
    const next = moved.get(join(root, path));
    return next ? `/${toPosix(relative(root, next))}${anchor}` : target;
  }
  const absolute = resolve(oldDir, path);
  const next = moved.get(absolute) ?? absolute;
  if (next === absolute && oldDir === newDir) return target;
  let rel = toPosix(relative(newDir, next)) || posix.basename(next);
  if (!rel.startsWith("../") && path.startsWith("./")) rel = `./${rel}`;
  return `${rel}${anchor}`;
}

export function rewriteLinks(text, oldFile, newFile, root, moved) {
  const oldDir = dirname(oldFile);
  const newDir = dirname(newFile);
  const prose = (chunk) =>
    chunk.replace(LINK_OR_CODE, (all, code, open, target, close) =>
      code ? all : `${open}${relink(target, oldDir, newDir, root, moved)}${close}`,
    );
  let out = "";
  let last = 0;
  for (const fence of text.matchAll(FENCE)) {
    out += prose(text.slice(last, fence.index)) + fence[0];
    last = fence.index + fence[0].length;
  }
  return out + prose(text.slice(last));
}

export function route(root, file) {
  const path = toPosix(relative(root, file)).replace(PAGE, "");
  const trimmed = path === "index" ? "" : path.replace(/\/index$/, "");
  return `/${trimmed}`;
}

export async function move(docsDir, moves, { repo, dryRun = false } = {}) {
  const root = resolve(docsDir);
  const moved = await expand(root, moves);
  const writes = new Map();
  for (const file of (await walk(root)).filter((f) => PAGE.test(f))) {
    const destination = moved.get(file) ?? file;
    const text = await readFile(file, "utf8");
    const next = rewriteLinks(text, file, destination, root, moved);
    if (next !== text || destination !== file) writes.set(file, { destination, text: next });
  }
  const mentions = [];
  if (repo) {
    const repoRoot = resolve(repo);
    const pairs = [...moved].map(([from, to]) => [toPosix(relative(repoRoot, from)), toPosix(relative(repoRoot, to))]);
    pairs.sort((a, b) => b[0].length - a[0].length);
    for (const file of await walk(repoRoot)) {
      if (file.startsWith(root + sep)) continue;
      if (relative(repoRoot, file).split(sep).some((part) => part.startsWith("."))) continue;
      const buffer = await readFile(file);
      if (buffer.length > 1_000_000 || buffer.includes(0)) continue;
      const text = buffer.toString("utf8");
      let next = text;
      for (const [from, to] of pairs) next = next.split(from).join(to);
      if (next !== text) {
        mentions.push(toPosix(relative(repoRoot, file)));
        writes.set(file, { destination: file, text: next });
      }
    }
  }
  const redirects = [...moved]
    .filter(([from]) => PAGE.test(from))
    .map(([from, to]) => ({ from: route(root, from), to: route(root, to) }));
  if (!dryRun) {
    for (const [from, to] of moved) {
      await mkdir(dirname(to), { recursive: true });
      await rename(from, to);
    }
    for (const { destination, text } of writes.values()) await writeFile(destination, text);
  }
  const changed = [...writes.values()].map((w) => toPosix(relative(root, w.destination)));
  return { redirects, changed, mentions };
}

async function main(argv) {
  const value = (flag) => {
    const at = argv.indexOf(flag);
    return at === -1 ? undefined : argv.splice(at, 2)[1];
  };
  const repo = value("--repo");
  const dryRun = argv.includes("--dry-run");
  const [dir, ...pairs] = argv.filter((arg) => arg !== "--dry-run");
  const moves = pairs.map((pair) => pair.split("="));
  if (!dir || !moves.length || moves.some((m) => m.length !== 2 || !m[0] || !m[1])) {
    console.error("usage: move.mjs <docs-dir> <from>=<to> [...] [--repo <dir>] [--dry-run]");
    return 2;
  }
  const result = await move(dir, moves, { repo, dryRun });
  console.log(JSON.stringify(result, null, 2));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
