import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sha = process.env.GITHUB_SHA;
const repo = process.env.GITHUB_REPOSITORY;
const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { encoding: "utf8", ...options }).trim();
const git = (...args) => run("git", args);
const current = () => git("ls-remote", "origin", "refs/heads/main").split("\t")[0] === sha;

function publish(tag) {
  const listed = run("gh", ["release", "list", "--repo", repo, "--exclude-drafts", "--json", "tagName", "--jq", ".[].tagName"]);
  if (listed.split("\n").includes(tag)) return;
  run("gh", ["release", "create", tag, "--repo", repo, "--verify-tag",
    "--title", "Owen's Skills " + tag, "--notes-file", "-"],
    { input: git("show", "-s", "--format=%b", tag) });
}

function release() {
  assert(repo && sha && git("rev-parse", "HEAD") === sha, "Expected the checked GitHub revision");
  if (!current()) return console.log("A newer main revision superseded this run.");
  const previous = git("branch", "-r", "--list", "origin/stable", "--format=%(objectname)");
  if (previous) {
    const tag = git("describe", "--tags", "--exact-match", "--match", "v[0-9]*", previous);
    publish(tag);
    if (git("rev-parse", previous + "^1") === sha) return;
  }

  const tag = run("git-cliff", ["--unreleased", "--bumped-version", "--topo-order"]);
  assert.match(tag, /^v\d+\.\d+\.\d+$/);
  assert(!git("tag", "--list", tag), "Tag already exists: " + tag);
  const notes = run("git-cliff", ["--unreleased", "--bump", "--topo-order", "--strip", "header"]);
  assert.match(notes, /^- /m);
  assert(notes.startsWith("## " + tag.slice(1) + " "), "Release notes and tag disagree");
  const dir = mkdtempSync(join(tmpdir(), "skills-release-"));
  try {
    git("worktree", "add", "--detach", dir, sha);
    run(process.execPath, ["scripts/catalog.mjs", "--write", tag], { cwd: dir });
    run(process.execPath, ["scripts/catalog.mjs"], { cwd: dir });
    git("-C", dir, "add", "-u");
    const tree = git("-C", dir, "write-tree");
    const parents = previous ? ["-p", previous] : [];
    const commit = git("commit-tree", tree, "-p", sha, ...parents, "-m", "chore: release " + tag, "-m", notes);
    if (!current()) return console.log("A newer main revision superseded this run.");
    git("tag", tag, commit);
    git("push", "--atomic", "origin", commit + ":refs/heads/stable", "refs/tags/" + tag);
    publish(tag);
  } finally {
    git("worktree", "remove", "--force", dir);
  }
}

release();
