import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

function checkout(t) {
  const dir = mkdtempSync(join(tmpdir(), "owen skills "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, "checkout");
  mkdirSync(cwd);
  for (const path of ["catalog.json", "plugins", "scripts"]) {
    cpSync(path, join(cwd, path), { recursive: true });
  }
  const env = { ...process.env, HOME: dir, CODEX_HOME: join(dir, "codex"), CLAUDE_CONFIG_DIR: join(dir, "claude") };
  for (const path of [env.CODEX_HOME, env.CLAUDE_CONFIG_DIR]) mkdirSync(path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd, env, stdio: "pipe", timeout: 90000 });
  return { cwd, env, run };
}

test("regenerates both marketplaces and rejects version drift", t => {
  const { cwd, run } = checkout(t);
  run("scripts/catalog.mjs", "--write", "v3.2.1");
  run("scripts/catalog.mjs");
  for (const client of ["claude", "codex"]) {
    const file = join(cwd, "plugins/docs/." + client + "-plugin/plugin.json");
    const manifest = JSON.parse(readFileSync(file));
    assert.equal(manifest.version, "3.2.1");
    writeFileSync(file, "{}");
    assert.throws(() => run("scripts/catalog.mjs"), /stale/);
    run("scripts/catalog.mjs", "--write");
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
