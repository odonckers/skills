import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildChildEnv } from "../cli/src/exec.mjs";
import {
  createContext,
  HARNESS_BY_ID,
  HARNESSES,
  parseOmpMarketplaces,
  setupRexSkill,
} from "../cli/src/harnesses.mjs";
import { renderFormula } from "../scripts/formula.mjs";

const cliBundle = new URL("../cli/dist/ostack.mjs", import.meta.url).pathname;

function makeFakeBin(dir, name) {
  const file = join(dir, name);
  writeFileSync(
    file,
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["${name}", ...args]) + "\\n");
if (args.includes("--json")) {
  if ("${name}" === "codex") console.log(JSON.stringify({ marketplaces: [] }));
  else if ("${name}" === "omp") console.log(JSON.stringify({ npm: [], marketplace: [] }));
  else console.log(JSON.stringify([]));
}
`,
    { mode: 0o755 },
  );
}

test("all 10 harnesses are registered with unique IDs", () => {
  assert.deepEqual(
    HARNESSES.map((h) => h.id),
    ["claude", "codex", "antigravity", "opencode", "gemini", "cursor", "copilot", "amp", "pi", "omp"],
  );
  assert.equal(HARNESS_BY_ID.size, 10);
});

test("ostack CLI installs natively into all 10 harnesses from a local checkout", async (t) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "ostack-cli-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const binDir = join(home, "bin");
  mkdirSync(binDir);
  const logFile = join(home, "calls.jsonl");
  writeFileSync(logFile, "");

  for (const bin of ["claude", "codex", "agy", "opencode", "gemini", "cursor", "copilot", "amp", "pi", "omp"]) {
    makeFakeBin(binDir, bin);
  }

  const localRoot = join(home, "repo");
  mkdirSync(join(localRoot, "plugins", "ostack", "skills", "ostack-mode"), { recursive: true });
  writeFileSync(
    join(localRoot, "plugins", "ostack", "skills", "ostack-mode", "SKILL.md"),
    "---\nname: ostack-mode\ndescription: test\n---\nBody\n",
  );

  const env = { HOME: home, PATH: binDir, LOG_FILE: logFile };
  const ctx = createContext({ localRoot, home, env });

  for (const harness of HARNESSES) {
    assert.equal(harness.detect(ctx), true, `${harness.id} should be detected`);
    await harness.install(ctx);
  }

  const calls = readFileSync(logFile, "utf8")
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse)
    .filter((c) => !c.includes("--json") && !(c[0] === "omp" && c[2] === "marketplace" && c[3] === "list"));

  const pluginPath = join(localRoot, "plugins", "ostack");
  assert.deepEqual(calls, [
    ["claude", "plugin", "marketplace", "add", localRoot],
    ["claude", "plugin", "install", "ostack@odonckers-skills", "--scope", "user"],
    ["codex", "plugin", "marketplace", "add", localRoot],
    ["codex", "plugin", "add", "ostack@odonckers-skills"],
    ["agy", "plugin", "install", pluginPath],
    ["opencode", "plugin", "add", pluginPath],
    ["gemini", "extensions", "install", "--path", pluginPath],
    ["copilot", "plugin", "marketplace", "add", localRoot],
    ["copilot", "plugin", "install", "ostack@odonckers-skills"],
    ["amp", "skill", "add", join(pluginPath, "skills"), "--global"],
    ["pi", "install", pluginPath],
    ["omp", "plugin", "marketplace", "add", localRoot],
    ["omp", "plugin", "install", "ostack@odonckers-skills", "--scope", "user"],
  ]);

  assert.ok(existsSync(join(home, ".cursor", "skills", "ostack-mode", "SKILL.md")));
});

test("claude and codex migrate stale marketplace name for odonckers/skills", async (t) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "ostack-migrate-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const binDir = join(home, "bin");
  mkdirSync(binDir);
  const logFile = join(home, "calls.jsonl");
  writeFileSync(logFile, "");

  writeFileSync(
    join(binDir, "claude"),
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["claude", ...args]) + "\\n");
if (args[1] === "marketplace" && args[2] === "list") {
  console.log(JSON.stringify([{ name: "ostack", source: "github", repo: "odonckers/skills", ref: "stable" }]));
} else if (args.includes("--json")) {
  console.log(JSON.stringify([]));
}
`,
    { mode: 0o755 },
  );

  writeFileSync(
    join(binDir, "codex"),
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["codex", ...args]) + "\\n");
if (args[1] === "marketplace" && args[2] === "list") {
  console.log(JSON.stringify({
    marketplaces: [{
      name: "ostack",
      marketplaceSource: { sourceType: "git", source: "https://github.com/odonckers/skills.git" },
    }],
  }));
}
`,
    { mode: 0o755 },
  );

  const ctx = createContext({ home, env: { HOME: home, PATH: binDir, LOG_FILE: logFile } });
  await HARNESS_BY_ID.get("claude").install(ctx);
  await HARNESS_BY_ID.get("codex").install(ctx);

  const calls = readFileSync(logFile, "utf8")
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse)
    .filter((c) => !c.includes("--json") && !(c[0] === "omp" && c[2] === "marketplace" && c[3] === "list"));

  assert.deepEqual(calls, [
    ["claude", "plugin", "marketplace", "remove", "ostack"],
    ["claude", "plugin", "marketplace", "add", "odonckers/skills#stable"],
    ["claude", "plugin", "install", "ostack@odonckers-skills", "--scope", "user"],
    ["codex", "plugin", "marketplace", "remove", "ostack"],
    ["codex", "plugin", "marketplace", "add", "odonckers/skills", "--ref", "stable"],
    ["codex", "plugin", "add", "ostack@odonckers-skills"],
  ]);
});

test("bundled CLI prints version, lists harnesses, and supports dry-run", () => {
  assert.ok(existsSync(cliBundle), "cli/dist/ostack.mjs must be built before running tests");
  const version = spawnSync(process.execPath, [cliBundle, "--version"], { encoding: "utf8" });
  assert.equal(version.status, 0, version.stderr);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);

  const dry = spawnSync(
    process.execPath,
    [cliBundle, "--harness", "claude,codex,antigravity,opencode,gemini,cursor,copilot,amp,pi,omp", "--dry-run"],
    { encoding: "utf8" },
  );
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /claude plugin marketplace add odonckers\/skills#stable/);
  assert.match(dry.stdout, /codex plugin marketplace add odonckers\/skills --ref stable/);
  assert.match(dry.stdout, /agy plugin install https:\/\/github\.com\/odonckers\/skills\/tree\/stable\/plugins\/ostack/);
  assert.match(dry.stdout, /opencode plugin add github:odonckers\/skills#stable::path:plugins\/ostack/);
  assert.match(dry.stdout, /gemini extensions install https:\/\/github\.com\/odonckers\/skills\.git --ref stable/);
  assert.match(dry.stdout, /copilot plugin marketplace add odonckers\/skills/);
  assert.match(dry.stdout, /amp skill add https:\/\/github\.com\/odonckers\/skills\/tree\/stable\/plugins\/ostack\/skills --global/);
  assert.match(dry.stdout, /omp plugin marketplace add odonckers\/skills/);

  const bad = spawnSync(process.execPath, [cliBundle, "--harness", "unknown"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown harness/);
});

test("formula generator renders a valid Homebrew formula for ostack", () => {
  const sha = "a".repeat(64);
  const rb = renderFormula({ version: "1.2.3", sha256: sha });
  assert.match(rb, /class Ostack < Formula/);
  assert.match(rb, /url "https:\/\/github\.com\/odonckers\/skills\/releases\/download\/v1\.2\.3\/ostack-v1\.2\.3\.tar\.gz"/);
  assert.match(rb, new RegExp(`sha256 "${sha}"`));
  assert.match(rb, /depends_on "node"/);
  assert.match(rb, /libexec\.install "ostack\.mjs"/);
  assert.match(rb, /exec "#\{Formula\["node"\]\.opt_bin\}\/node" "#\{libexec\}\/ostack\.mjs" "\$@"/);
  assert.match(rb, /chmod 0755, bin\/"ostack"/);
  assert.doesNotMatch(rb, /write_env_script/);
  assert.throws(() => renderFormula({ version: "bad", sha256: sha }), /Invalid version/);
  assert.throws(() => renderFormula({ version: "1.2.3", sha256: "short" }), /Invalid sha256/);
});

test("buildChildEnv disables git core.fsmonitor without clobbering existing GIT_CONFIG_COUNT", () => {
  const fresh = buildChildEnv({ PATH: "/usr/bin" });
  assert.equal(fresh.GIT_CONFIG_COUNT, "1");
  assert.equal(fresh.GIT_CONFIG_KEY_0, "core.fsmonitor");
  assert.equal(fresh.GIT_CONFIG_VALUE_0, "false");

  const existing = buildChildEnv({ GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "a.b", GIT_CONFIG_VALUE_0: "1" });
  assert.equal(existing.GIT_CONFIG_COUNT, "2");
  assert.equal(existing.GIT_CONFIG_KEY_0, "a.b");
  assert.equal(existing.GIT_CONFIG_KEY_1, "core.fsmonitor");
  assert.equal(existing.GIT_CONFIG_VALUE_1, "false");
});

test("rerunning ostack updates existing marketplaces and plugins for omp, copilot, and gemini", async (t) => {
  assert.deepEqual(
    parseOmpMarketplaces("Configured Marketplaces:\n\n  ostack  odonckers/skills\n  odonckers-skills  odonckers/skills\n"),
    [
      { name: "ostack", source: "odonckers/skills" },
      { name: "odonckers-skills", source: "odonckers/skills" },
    ],
  );

  const home = realpathSync(mkdtempSync(join(tmpdir(), "ostack-rerun-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const binDir = join(home, "bin");
  mkdirSync(binDir);
  const logFile = join(home, "calls.jsonl");
  writeFileSync(logFile, "");

  writeFileSync(
    join(binDir, "omp"),
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["omp", ...args]) + "\\n");
if (args[1] === "marketplace" && args[2] === "list") {
  console.log("Configured Marketplaces:\\n\\n  odonckers-skills  odonckers/skills");
} else if (args[1] === "list" && args.includes("--json")) {
  console.log(JSON.stringify({ npm: [], marketplace: ["ostack@odonckers-skills"] }));
}
`,
    { mode: 0o755 },
  );

  writeFileSync(
    join(binDir, "copilot"),
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["copilot", ...args]) + "\\n");
if (args[1] === "marketplace" && args[2] === "add") {
  console.error('Error: Marketplace "odonckers-skills" already exists');
  process.exit(1);
}
if (args[1] === "install") {
  console.error('Error: Plugin "ostack@odonckers-skills" is already installed');
  process.exit(1);
}
`,
    { mode: 0o755 },
  );

  writeFileSync(
    join(binDir, "gemini"),
    `#!${process.execPath}
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync(process.env.LOG_FILE, JSON.stringify(["gemini", ...args]) + "\\n");
if (args[1] === "install") {
  console.error('Extension "ostack" is already installed');
  process.exit(1);
}
`,
    { mode: 0o755 },
  );

  const ctx = createContext({ home, env: { HOME: home, PATH: binDir, LOG_FILE: logFile } });
  await HARNESS_BY_ID.get("omp").install(ctx);
  await HARNESS_BY_ID.get("copilot").install(ctx);
  await HARNESS_BY_ID.get("gemini").install(ctx);

  const calls = readFileSync(logFile, "utf8")
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse)
    .filter((c) => !c.includes("--json") && !(c[0] === "omp" && c[2] === "marketplace" && c[3] === "list"));

  assert.deepEqual(calls, [
    ["omp", "plugin", "marketplace", "update", "odonckers-skills"],
    ["omp", "plugin", "upgrade", "ostack@odonckers-skills"],
    ["copilot", "plugin", "marketplace", "add", "odonckers/skills"],
    ["copilot", "plugin", "marketplace", "update", "odonckers-skills"],
    ["copilot", "plugin", "install", "ostack@odonckers-skills"],
    ["copilot", "plugin", "update", "ostack@odonckers-skills"],
    ["gemini", "extensions", "install", "https://github.com/odonckers/skills.git", "--ref", "stable"],
    ["gemini", "extensions", "update", "ostack"],
  ]);
});

test("setupRexSkill runs rex skill setup for supported harnesses only when rex is on PATH", async (t) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "ostack-rex-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));

  const emptyBin = join(home, "empty-bin");
  mkdirSync(emptyBin);
  const noRexCtx = createContext({ home, env: { HOME: home, PATH: emptyBin } });
  assert.equal(await setupRexSkill(noRexCtx, ["claude", "antigravity"]), null);
  assert.deepEqual(noRexCtx.actions, []);

  const binDir = join(home, "bin");
  mkdirSync(binDir);
  const logFile = join(home, "calls.jsonl");
  writeFileSync(logFile, "");
  makeFakeBin(binDir, "rex");

  const ctx = createContext({ home, env: { HOME: home, PATH: binDir, LOG_FILE: logFile } });
  // Only unsupported harnesses -> no-op.
  assert.equal(await setupRexSkill(ctx, ["cursor", "omp"]), null);

  const agents = await setupRexSkill(ctx, ["claude", "codex", "antigravity", "opencode", "cursor", "pi", "omp"]);
  assert.deepEqual(agents, ["claude", "codex", "agy", "opencode", "pi"]);

  const calls = readFileSync(logFile, "utf8").split("\n").filter(Boolean).map(JSON.parse);
  assert.deepEqual(calls, [
    ["rex", "skill", "setup", "--agent", "claude", "--agent", "codex", "--agent", "agy", "--agent", "opencode", "--agent", "pi"],
  ]);
});
