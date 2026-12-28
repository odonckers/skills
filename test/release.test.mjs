import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

if (process.env.TEST_RELEASE === "1") {
  test("deploys checked revisions once and recovers a missing GitHub Release", t => {
    const dir = mkdtempSync(join(tmpdir(), "skills release "));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const cwd = join(dir, "source");
    mkdirSync(cwd);
    const env = {
      HOME: dir, PATH: dir + ":" + process.env.PATH, GIT_CONFIG_NOSYSTEM: "1",
      GITHUB_REPOSITORY: "example/skills", GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.org",
      GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.org",
    };
    const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, env, encoding: "utf8", stdio: "pipe" }).trim();
    const git = (...args) => run("git", ...args);
    const deploy = () => run(process.execPath, "scripts/release.mjs");
    const remote = join(dir, "remote.git");
    git("init", "-q", "-b", "main");
    git("init", "--bare", remote);
    git("remote", "add", "origin", remote);
    for (const path of ["catalog.json", "cliff.toml", "plugins", "scripts", "cli/package.json"]) {
      cpSync(path, join(cwd, path), { recursive: true });
    }
    writeFileSync(join(dir, "gh"), `#!/bin/sh
set -e
case "$1 $2" in
  'release list') touch "$HOME/releases"; cat "$HOME/releases" ;;
  'release create') test -z "$FAIL_PUBLISH"; cat > "$HOME/$3"; echo "$3" >> "$HOME/releases" ;;
  *) exit 2 ;;
esac
`, { mode: 0o755 });
    const commit = message => {
      git("add", ".");
      git("commit", "-qm", message, "--allow-empty");
      git("push", "origin", "main");
      env.GITHUB_SHA = git("rev-parse", "HEAD");
    };
    commit("feat: first plugin");
    env.FAIL_PUBLISH = "1";
    assert.throws(deploy, /release create/);
    delete env.FAIL_PUBLISH;
    deploy();
    deploy();
    assert.equal(readFileSync(join(dir, "releases"), "utf8"), "v1.0.0\n");
    assert.match(readFileSync(join(dir, "v1.0.0"), "utf8"), /first plugin/);
    const first = env.GITHUB_SHA;
    for (const [message, version] of [
      ["fix: hook", "1.0.1"], ["feat: another skill", "1.1.0"], ["feat!: replace api", "2.0.0"],
      ["ci: update runner", "2.0.1"],
    ]) {
      commit(message);
      deploy();
      const tag = "v" + version;
      assert.equal(git("rev-parse", "origin/stable"), git("rev-parse", tag));
      assert.equal(git("rev-parse", tag + "^1"), env.GITHUB_SHA);
      assert.equal(git("rev-parse", "origin/main"), env.GITHUB_SHA);
      for (const client of ["claude", "codex"]) {
        const file = tag + ":plugins/ostack/." + client + "-plugin/plugin.json";
        assert.equal(JSON.parse(git("show", file)).version, version);
      }
      assert.doesNotMatch(readFileSync(join(dir, tag), "utf8"), /first plugin/);
      assert.equal(git("status", "--porcelain"), "");
    }
    git("checkout", "--detach", first);
    env.GITHUB_SHA = first;
    deploy();
    assert.equal(git("rev-parse", "origin/stable"), git("rev-parse", "v2.0.1"));
  });
}
