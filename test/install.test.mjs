import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function fixture(t, clients = ["codex", "claude"]) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "install-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = join(home, "ostack checkout");
  const script = join(root, "scripts/install.mjs");
  cpSync(new URL("../scripts/install.mjs", import.meta.url), script);
  mkdirSync(join(root, ".claude-plugin"));
  writeFileSync(join(root, ".claude-plugin/marketplace.json"), JSON.stringify({
    name: "odonckers-skills", plugins: [{ name: "ostack" }],
  }));
  symlinkSync(root, join(home, "alias"));
  for (const client of clients) {
    writeFileSync(join(home, client), `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync("calls", JSON.stringify(["${client}", ...args]) + "\\n");
const replies = JSON.parse(process.env.REPLIES);
if (args.includes("--json")) {
  const key = args[1] === "marketplace" ? "${client}" : "installed";
  const reply = replies[key] ?? (key === "codex" ? { marketplaces: [] } : []);
  if (reply === false) process.exit(1);
  console.log(JSON.stringify(reply));
}
`, { mode: 0o755 });
  }

  return (args = [], replies = {}) => {
    writeFileSync(join(home, "calls"), "");
    const result = spawnSync(process.execPath, [script, ...args], {
      cwd: home, encoding: "utf8",
      env: { HOME: home, PATH: home, REPLIES: JSON.stringify(replies).replaceAll("$HOME", home) },
    });
    const calls = readFileSync(join(home, "calls"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
    const changes = calls.filter((call) => !call.includes("--json"));
    return { ...result, changes, root };
  };
}

test("registers this checkout and installs ostack on both clients", (t) => {
  const { status, stderr, changes, root } = fixture(t)();
  assert.equal(status, 0, stderr);
  assert.deepEqual(changes, [
    ["codex", "plugin", "marketplace", "add", root],
    ["codex", "plugin", "add", "ostack@odonckers-skills"],
    ["claude", "plugin", "marketplace", "add", root],
    ["claude", "plugin", "install", "ostack@odonckers-skills", "--scope", "user"],
  ]);
});

test("reuses the checkout through a symlink and updates ostack", (t) => {
  const name = "odonckers-skills";
  const { status, stderr, changes } = fixture(t)(["ostack"], {
    codex: { marketplaces: [{ name, marketplaceSource: { sourceType: "local", source: "$HOME/alias" } }] },
    claude: [{ name, source: "directory", path: "$HOME/alias" }],
    installed: [{ id: "ostack@odonckers-skills", scope: "user", version: "0.1.0" }],
  });
  assert.equal(status, 0, stderr);
  assert.deepEqual(changes, [
    ["codex", "plugin", "add", "ostack@odonckers-skills"],
    ["claude", "plugin", "update", "ostack@odonckers-skills", "--scope", "user"],
  ]);
});

test("rejects conflicting sources on either client before making changes", (t) => {
  const install = fixture(t);
  const name = "odonckers-skills";
  for (const replies of [
    { codex: { marketplaces: [{ name, root: "$HOME" }] } },
    { claude: [{ name, source: "github", repo: "odonckers/skills" }] },
  ]) {
    const result = install([], replies);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /different source/);
    assert.deepEqual(result.changes, []);
  }
});

test("skips absent clients and surfaces failures from detected clients", (t) => {
  const install = fixture(t, ["claude"]);
  assert.equal(install(["ostack"]).status, 0);
  assert.equal(install([], { claude: false }).status, 1);
  assert.match(install(["unknown"]).stderr, /Unknown plugin/);
  assert.match(fixture(t, [])().stderr, /PATH/);
});
