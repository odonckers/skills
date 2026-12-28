import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function checkout(t) {
  const dir = mkdtempSync(join(tmpdir(), "ostack-catalog-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, "checkout");
  mkdirSync(cwd);
  for (const path of ["catalog.json", "plugins", "scripts", "cli/package.json"]) {
    cpSync(path, join(cwd, path), { recursive: true });
  }
  const env = { ...process.env, HOME: dir, CODEX_HOME: join(dir, "codex"), CLAUDE_CONFIG_DIR: join(dir, "claude") };
  for (const path of [env.CODEX_HOME, env.CLAUDE_CONFIG_DIR]) mkdirSync(path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd, env, stdio: "pipe", timeout: 90000 });
  return { cwd, env, run };
}

test("regenerates all harness manifests and rejects version drift", t => {
  const { cwd, run } = checkout(t);
  run("scripts/catalog.mjs", "--write", "v3.2.1");
  run("scripts/catalog.mjs");

  const versionedFiles = [
    "plugins/ostack/.claude-plugin/plugin.json",
    "plugins/ostack/.codex-plugin/plugin.json",
    "plugins/ostack/.cursor-plugin/plugin.json",
    "plugins/ostack/.github/plugin/plugin.json",
    "plugins/ostack/plugin.json",
    "plugins/ostack/gemini-extension.json",
    "plugins/ostack/package.json",
    "gemini-extension.json",
    "cli/package.json",
  ];

  for (const rel of versionedFiles) {
    const file = join(cwd, rel);
    const manifest = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(manifest.version, "3.2.1", `${rel} should have version 3.2.1`);
    writeFileSync(file, "{}");
    assert.throws(() => run("scripts/catalog.mjs"), /stale/);
    run("scripts/catalog.mjs", "--write");
  }

  for (const market of [
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    ".github/plugin/marketplace.json",
  ]) {
    const data = JSON.parse(readFileSync(join(cwd, market), "utf8"));
    assert.equal(data.name, "odonckers-skills", `${market} should use marketplace name odonckers-skills`);
    assert.equal(data.plugins.length, 1);
    assert.equal(data.plugins[0].name, "ostack");
  }

  assert.throws(() => run("scripts/catalog.mjs", "--write", "latest"));
});

if (process.env.TEST_SKILLS_CLIENTS === "1") {
  test("installs, repeats and upgrades the same checkout on both clients", t => {
    const { cwd, env, run } = checkout(t);
    const { name, plugins } = JSON.parse(readFileSync(join(cwd, "catalog.json")));
    for (const version of ["1.0.0", "1.0.0", "1.1.0"]) {
      run("scripts/catalog.mjs", "--write", version);
      run("scripts/install.mjs");
      for (const home of [env.CODEX_HOME, env.CLAUDE_CONFIG_DIR]) {
        for (const plugin of Object.keys(plugins)) {
          const cache = join(home, "plugins/cache", name, plugin, version);
          const folder = home === env.CODEX_HOME ? ".codex-plugin" : ".claude-plugin";
          const file = join(folder, "plugin.json");
          assert.deepEqual(readFileSync(join(cache, file)), readFileSync(join(cwd, "plugins", plugin, file)));
        }
      }
    }
  });
}
