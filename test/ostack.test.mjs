import assert from "node:assert/strict";
import { chmodSync, cpSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";
import plugin, { parseFrontmatter, readAgents, readSkills } from "../plugins/ostack/index.js";
import {
  assertHarnessCli,
  buildLaunchSpec,
  HARNESS_BINARIES,
  resolveRoleConfig,
  ROLES,
  runRole,
  VALID_HARNESSES,
} from "../plugins/ostack/scripts/run-role.mjs";
import { installOrchestrator, syncOrchestrator } from "../plugins/ostack/scripts/sync-orchestrator.mjs";

const root = new URL("../plugins/ostack/", import.meta.url);
const rootDir = new URL(".", root).pathname;

function createAgentEditor(agents) {
  return {
    get: (id) => agents.get(id),
    update: (id, change) => {
      const entry = agents.get(id) ?? {
        id,
        name: id,
        mode: "primary",
        hidden: false,
        permissions: [{ action: "*", resource: "*", effect: "allow" }],
      };
      change(entry);
      agents.set(id, entry);
    },
  };
}

async function runSetup(skills = new Map(), agents = new Map()) {
  await plugin.setup({
    skill: {
      transform: async (apply) =>
        apply({
          get: (id) => skills.get(id),
          add: (skill) => skills.set(skill.id, skill),
        }),
    },
    agent: {
      transform: async (apply) => apply(createAgentEditor(agents)),
    },
  });
  return { skills, agents };
}

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

test("registers all 60 ostack skills with exact directory IDs and autoinvoke flags", async () => {
  const { skills } = await runSetup();
  const skillDirs = readdirSync(new URL("skills/", root), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(new URL(`skills/${entry.name}/SKILL.md`, root)))
    .map((entry) => entry.name)
    .sort();

  assert.equal(skillDirs.length, 60);
  assert.deepEqual([...skills.keys()].sort(), skillDirs);

  for (const skill of skills.values()) {
    assert.ok(skill.name, `${skill.id} missing name`);
    assert.ok(skill.description, `${skill.id} missing description`);
    assert.ok(skill.content.trim().length > 0, `${skill.id} empty content`);
    assert.ok(!skill.content.startsWith("---"), `${skill.id} frontmatter not stripped`);
  }

  // Core entrypoints advertise automatically; principle leaf skills stay load-on-demand.
  assert.equal(skills.get("ostack-mode").autoinvoke, true);
  assert.equal(skills.get("architect").autoinvoke, true);
  assert.equal(skills.get("interrogate").autoinvoke, true);
  assert.equal(skills.get("principle-prove-it-works").autoinvoke, false);
  assert.equal(skills.get("ostack-help").autoinvoke, false);
});

test("registers orchestrator and role subagents without overriding existing registrations", async () => {
  const { agents } = await runSetup();
  assert.deepEqual(
    [...agents.keys()].sort(),
    ["adversarial-review", "comment-sicko", "orchestrator", "specialist", "ui", "worker"],
  );

  const orchestrator = agents.get("orchestrator");
  assert.equal(orchestrator.mode, "primary");
  assert.ok(!orchestrator.instructions.includes("{{OSTACK_SKILLS_DIR}}"));
  assert.ok(orchestrator.instructions.includes("skills/ostack-mode/worker.md"));
  assert.ok(orchestrator.instructions.includes("skills/ostack-mode/references/harnesses.md"));

  const reviewer = agents.get("adversarial-review");
  assert.equal(reviewer.mode, "subagent");
  assert.ok(reviewer.permissions.some((r) => r.action === "edit" && r.effect === "deny"));
  assert.ok(reviewer.permissions.some((r) => r.action === "question" && r.effect === "deny"));

  assert.equal(agents.get("ui").mode, "all");
  assert.equal(agents.get("worker").mode, "subagent");
  assert.equal(agents.get("specialist").mode, "subagent");
  assert.equal(agents.get("comment-sicko").mode, "subagent");

  // User/earlier plugin overrides stay untouched.
  const custom = { id: "worker", mode: "subagent", instructions: "custom" };
  const overridden = await runSetup(
    new Map([["architect", { id: "architect", content: "custom" }]]),
    new Map([["worker", custom]]),
  );
  assert.equal(overridden.skills.get("architect").content, "custom");
  assert.deepEqual(overridden.agents.get("worker"), custom);
});

test("parseFrontmatter handles quoted values, folded descriptions, and permission lists", () => {
  const parsed = parseFrontmatter(
    `---\nname: sample\ndescription: >-\n  First line\n  second line\ndisable-model-invocation: true\npermissions:\n  - action: edit\n    resource: "*"\n    effect: deny\n---\nBody text\n`,
  );
  assert.equal(parsed.metadata.name, "sample");
  assert.equal(parsed.metadata.description, "First line second line");
  assert.equal(parsed.metadata["disable-model-invocation"], true);
  assert.deepEqual(parsed.metadata.permissions, [{ action: "edit", resource: "*", effect: "deny" }]);
  assert.equal(parsed.body, "Body text\n");
});

test("ostack package exports OpenCode server entrypoint and reads skills/agents cleanly", () => {
  const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  assert.equal(pkg.exports["."], "./index.js");
  assert.equal(pkg.exports["./server"], "./index.js");
  assert.equal(readSkills().length, 60);
  assert.equal(readAgents().length, 6);
  assert.ok(existsSync(join(rootDir, "LICENSE")));
  assert.ok(existsSync(join(rootDir, "NOTICE.md")));
  assert.ok(existsSync(join(rootDir, "README.md")));
});

test("orchestrator files stay in sync with single source of truth and install per harness", (t) => {
  const check = syncOrchestrator({ root: rootDir, write: false });
  assert.deepEqual(check.stale, [], `Stale orchestrator files: ${check.stale.join(", ")}`);
  assert.equal(check.targets.length, 11);

  const validAgyTools = new Set([
    "read_file",
    "edit_file",
    "write_file",
    "run_command",
    "manage_task",
    "search_web",
    "invoke_subagent",
    "define_subagent",
    "manage_subagents",
    "send_message",
    "update_steps",
    "ask_question",
    "run_workflow",
    "schedule",
  ]);

  const checkAgyTools = (label, content) => {
    const match = content.match(/^tools: \[([^\]]+)\]$/m);
    assert.ok(match, `${label} must declare tools for Antigravity`);
    const tools = match[1].split(",").map((t) => t.trim());
    assert.ok(tools.includes("run_command"), `${label} must include run_command`);
    for (const tool of tools) {
      assert.ok(validAgyTools.has(tool), `${label} lists invalid Antigravity registry tool "${tool}"`);
    }
  };

  const agyOrchestrator = readFileSync(join(rootDir, "orchestrator/antigravity/orchestrator.md"), "utf8");
  checkAgyTools("orchestrator/antigravity/orchestrator.md", agyOrchestrator);
  assert.match(agyOrchestrator, /^tools: \[.*invoke_subagent.*\]$/m);

  for (const agentFile of readdirSync(join(rootDir, "agents")).filter((f) => f.endsWith(".md"))) {
    const content = readFileSync(join(rootDir, "agents", agentFile), "utf8");
    checkAgyTools(`agents/${agentFile}`, content);
    const claudeContent = readFileSync(join(rootDir, ".claude-plugin/agents", agentFile), "utf8");
    assert.doesNotMatch(claudeContent, /^tools:/m, `.claude-plugin/agents/${agentFile} must omit tools for Claude Code`);
  }

  const tmp = mkdtempSync(join(tmpdir(), "ostack-orch-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));

  const pluginCopy = join(tmp, "ostack");
  cpSync(join(rootDir, "orchestrator"), join(pluginCopy, "orchestrator"), { recursive: true });
  cpSync(join(rootDir, "agents"), join(pluginCopy, "agents"), { recursive: true });
  cpSync(join(rootDir, ".claude-plugin"), join(pluginCopy, ".claude-plugin"), { recursive: true });

  // Drift is detected immediately.
  writeFileSync(join(pluginCopy, "orchestrator/claude/orchestrator.md"), "drifted\n", "utf8");
  const drifted = syncOrchestrator({ root: pluginCopy, write: false });
  assert.deepEqual(drifted.stale, ["orchestrator/claude/orchestrator.md"]);

  // --write restores parity.
  syncOrchestrator({ root: pluginCopy, write: true });
  assert.deepEqual(syncOrchestrator({ root: pluginCopy, write: false }).stale, []);

  // Install links all four harnesses cleanly into target home.
  const home = join(tmp, "home");
  const installed = installOrchestrator({ root: pluginCopy, home, codexHome: join(home, ".codex") });
  assert.deepEqual(
    installed.map((i) => i.harness),
    ["claude", "codex", "antigravity", "opencode"],
  );
  for (const item of installed) {
    assert.ok(lstatSync(item.dest).isSymbolicLink(), `${item.harness} should install a symlink`);
    assert.ok(readFileSync(item.dest, "utf8").includes("# Orchestrator (ostack)"));
  }
  assert.throws(
    () => installOrchestrator({ root: pluginCopy, home, harnesses: ["unknown"] }),
    /Unknown harness/,
  );
});

test("run-role resolves all 7 roles, env var overrides, and fails fast on misconfiguration", () => {
  assert.deepEqual(
    Object.keys(ROLES).sort(),
    ["adversarial-review", "comment-sicko", "explore", "general", "specialist", "ui", "worker"],
  );
  assert.deepEqual(VALID_HARNESSES, ["claude", "codex", "antigravity", "opencode"]);

  // Defaults resolve cleanly for every role with expected native harnesses and models.
  assert.deepEqual(
    Object.fromEntries(
      Object.keys(ROLES).map((role) => {
        const cfg = resolveRoleConfig(role, {});
        assert.equal(cfg.role, role);
        assert.ok(VALID_HARNESSES.includes(cfg.harness));
        assert.equal(cfg.binary, HARNESS_BINARIES[cfg.harness]);
        assert.ok(cfg.model);
        return [role, { harness: cfg.harness, model: cfg.model, effort: cfg.effort }];
      }),
    ),
    {
      explore: { harness: "antigravity", model: "gemini-helium", effort: "low" },
      worker: { harness: "antigravity", model: "gemini-helium", effort: "medium" },
      specialist: { harness: "antigravity", model: "gemini-4-carbon", effort: "high" },
      general: { harness: "codex", model: "gpt-6.2-sol", effort: null },
      "adversarial-review": { harness: "codex", model: "gpt-6.3-astra", effort: "high" },
      ui: { harness: "codex", model: "gpt-6.3-astra", effort: "medium" },
      "comment-sicko": { harness: "antigravity", model: "gemini-helium", effort: "medium" },
    },
  );

  // Explicit harness + model override.
  const overridden = resolveRoleConfig("worker", {
    OSTACK_WORKER_HARNESS: "codex",
    OSTACK_WORKER_MODEL: "gpt-6.2-sol",
  });
  assert.equal(overridden.harness, "codex");
  assert.equal(overridden.model, "gpt-6.2-sol");
  assert.equal(overridden.effort, null);

  // Harness override without model clears the previous harness's default model and effort.
  const harnessOnly = resolveRoleConfig("worker", {
    OSTACK_WORKER_HARNESS: "codex",
  });
  assert.equal(harnessOnly.harness, "codex");
  assert.equal(harnessOnly.model, null);
  assert.equal(harnessOnly.effort, null);

  // Hyphenated roles map to uppercase underscore env vars and parse inline #effort.
  const reviewer = resolveRoleConfig("adversarial-review", {
    OSTACK_ADVERSARIAL_REVIEW_HARNESS: "antigravity",
    OSTACK_ADVERSARIAL_REVIEW_MODEL: "gemini-4-neon#high",
  });
  assert.equal(reviewer.harness, "antigravity");
  assert.equal(reviewer.binary, "agy");
  assert.equal(reviewer.model, "gemini-4-neon");
  assert.equal(reviewer.effort, "high");
  assert.equal(reviewer.readOnly, true);

  // Unknown harness fails fast loudly.
  assert.throws(
    () => resolveRoleConfig("worker", { OSTACK_WORKER_HARNESS: "bogus" }),
    /Invalid harness "bogus" in OSTACK_WORKER_HARNESS/,
  );

  // Unknown role fails fast loudly.
  assert.throws(() => resolveRoleConfig("unknown-role", {}), /Unknown ostack role/);

  // Missing CLI binary fails fast loudly.
  assert.throws(
    () => assertHarnessCli(resolveRoleConfig("worker", { OSTACK_WORKER_HARNESS: "codex" }), "/nonexistent"),
    /requires CLI "codex" on PATH/,
  );
});

test("buildLaunchSpec formats flags for all four harnesses and read-only vs write roles", () => {
  const claudeWrite = buildLaunchSpec(
    resolveRoleConfig("worker", { OSTACK_WORKER_HARNESS: "claude", OSTACK_WORKER_MODEL: "sonnet" }),
    { prompt: "do work", resultFile: "/tmp/out.md", workdir: "/repo" },
  );
  assert.equal(claudeWrite.command, "claude");
  assert.deepEqual(claudeWrite.args, [
    "-p", "--permission-mode", "bypassPermissions", "--no-session-persistence", "--model", "sonnet",
  ]);
  assert.equal(claudeWrite.stdin, "do work");

  const claudeRead = buildLaunchSpec(
    resolveRoleConfig("explore", { OSTACK_EXPLORE_HARNESS: "claude", OSTACK_EXPLORE_MODEL: "haiku" }),
    { prompt: "inspect", resultFile: "/tmp/out.md", workdir: "/repo" },
  );
  assert.ok(claudeRead.args.includes("--disallowedTools"));
  assert.ok(claudeRead.args.includes("Edit,Write,NotebookEdit"));

  const codexRead = buildLaunchSpec(
    resolveRoleConfig("adversarial-review", {}),
    { prompt: "review", resultFile: "/tmp/rev.md", workdir: "/repo" },
  );
  assert.equal(codexRead.command, "codex");
  assert.deepEqual(codexRead.args, [
    "exec", "--ephemeral", "-m", "gpt-6.3-astra", "--effort", "high", "-s", "read-only", "-C", "/repo", "-o", "/tmp/rev.md", "-",
  ]);
  assert.equal(codexRead.stdin, "review");

  const codexWrite = buildLaunchSpec(
    resolveRoleConfig("general", {}),
    { prompt: "build", resultFile: "/tmp/gen.md", workdir: "/repo" },
  );
  assert.ok(codexWrite.args.includes("--approve-for-me"));
  assert.ok(!codexWrite.args.includes("read-only"));
  assert.ok(!codexWrite.args.includes("--effort"));

  // Antigravity requires --model and --effort before -p <prompt>.
  const agyRead = buildLaunchSpec(
    resolveRoleConfig("explore", {}),
    { prompt: "scan", resultFile: "/tmp/agy.md", workdir: "/repo" },
  );
  assert.equal(agyRead.command, "agy");
  assert.deepEqual(agyRead.args, [
    "--model", "gemini-helium", "--effort", "low", "--mode", "plan", "--dangerously-skip-permissions", "-p", "scan",
  ]);

  const ocWrite = buildLaunchSpec(
    resolveRoleConfig("worker", { OSTACK_WORKER_HARNESS: "opencode", OSTACK_WORKER_MODEL: "openai/gpt-6.2-sol" }),
    { prompt: "fix", resultFile: "/tmp/oc.md", workdir: "/repo" },
  );
  assert.equal(ocWrite.command, "opencode");
  assert.deepEqual(ocWrite.args, [
    "run", "--agent", "worker", "--auto", "--archived", "--model", "openai/gpt-6.2-sol", "fix",
  ]);
});

test("runRole executes a harness CLI and captures result handoff file", async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "ostack-run-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));

  const binDir = join(tmp, "bin");
  cpSync(join(rootDir, "orchestrator"), join(tmp, "dummy"), { recursive: true });
  writeFileSync(join(tmp, "prompt.md"), "Return status PASS\n", "utf8");
  const resultFile = join(tmp, "results", "worker.result.md");

  // Fake `agy` binary that prints its received args and exits 0.
  const fakeAgy = join(tmp, "agy");
  writeFileSync(
    fakeAgy,
    `#!${process.execPath}\nconsole.log("PASS: " + process.argv.slice(2).join(" "));\n`,
    "utf8",
  );
  chmodSync(fakeAgy, 0o755);

  const outcome = await runRole({
    role: "worker",
    promptFile: join(tmp, "prompt.md"),
    resultFile,
    workdir: tmp,
    env: {
      PATH: `${tmp}:${binDir}`,
    },
  });

  assert.equal(outcome.status, 0);
  const report = readFileSync(resultFile, "utf8");
  assert.match(report, /PASS: --model gemini-helium --effort medium --dangerously-skip-permissions -p Return status PASS/);
});

test("no ostack skill mentions OpenCode outside the OpenCode harness entries", () => {
  const skillsRoot = join(rootDir, "skills");
  const allowed = "ostack-mode/references/harnesses.md";
  const offenders = [];

  for (const file of walkFiles(skillsRoot)) {
    const rel = relative(skillsRoot, file).replaceAll("\\", "/");
    if (rel === allowed) continue;
    const text = readFileSync(file, "utf8");
    if (/opencode/i.test(text)) {
      offenders.push(rel);
    }
  }

  assert.deepEqual(offenders, [], `Unexpected OpenCode mentions in skills: ${offenders.join(", ")}`);
});
