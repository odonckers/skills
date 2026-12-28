import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = join(pluginRoot, "orchestrator", "instructions.md");

const DESCRIPTION =
  "Primary engineering orchestrator running ostack. Plans work, selects playbooks, delegates to scoped sub-agents, reviews diffs, and requires runtime proof.";

const ANTIGRAVITY_ORCHESTRATOR_TOOLS = [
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
];

function stripAntigravityTools(agentMarkdown) {
  const match = agentMarkdown.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n[\s\S]*)$/);
  if (!match) return agentMarkdown;
  const frontmatter = match[1]
    .split(/\r?\n/)
    .filter((line) => !/^tools:\s*/.test(line))
    .join("\n");
  return `---\n${frontmatter}\n---${match[2]}`;
}

function tomlMultilineString(text) {
  const escaped = text.replaceAll("\\", "\\\\").replaceAll('"""', '\\"""');
  return `"""\n${escaped}\n"""`;
}

export function renderOrchestratorTargets(instructions) {
  const body = instructions.trimEnd();
  return {
    "agents/orchestrator.md": [
      "---",
      "name: orchestrator",
      `description: ${DESCRIPTION}`,
      "mode: primary",
      "mainAgent: true",
      'color: "#f59e0b"',
      `tools: [${ANTIGRAVITY_ORCHESTRATOR_TOOLS.join(", ")}]`,
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "orchestrator/claude/orchestrator.md": [
      "---",
      "name: orchestrator",
      `description: ${DESCRIPTION}`,
      'color: "#f59e0b"',
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "orchestrator/codex/orchestrator.config.toml": [
      "# Generated from plugins/ostack/orchestrator/instructions.md.",
      "# Activate with: codex --profile orchestrator",
      `developer_instructions = ${tomlMultilineString(body)}`,
      "",
    ].join("\n"),

    "orchestrator/antigravity/orchestrator.md": [
      "---",
      "name: orchestrator",
      `description: ${DESCRIPTION}`,
      "mainAgent: true",
      `tools: [${ANTIGRAVITY_ORCHESTRATOR_TOOLS.join(", ")}]`,
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "orchestrator/opencode/orchestrator.md": [
      "---",
      "name: orchestrator",
      `description: ${DESCRIPTION}`,
      "mode: primary",
      'color: "#f59e0b"',
      "---",
      "",
      body,
      "",
    ].join("\n"),
  };
}

export function syncOrchestrator({ root = pluginRoot, write = false } = {}) {
  const instructions = readFileSync(join(root, "orchestrator", "instructions.md"), "utf8");
  const targets = renderOrchestratorTargets(instructions);

  const agentsDir = join(root, "agents");
  if (existsSync(agentsDir)) {
    for (const file of readdirSync(agentsDir).filter((f) => f.endsWith(".md")).sort()) {
      const content =
        file === "orchestrator.md"
          ? targets["agents/orchestrator.md"]
          : readFileSync(join(agentsDir, file), "utf8");
      targets[`.claude-plugin/agents/${file}`] = stripAntigravityTools(content);
    }
  }

  const stale = [];

  for (const [relPath, expected] of Object.entries(targets)) {
    const absPath = join(root, relPath);
    if (write) {
      mkdirSync(dirname(absPath), { recursive: true });
      writeFileSync(absPath, expected, "utf8");
    } else {
      const actual = existsSync(absPath) ? readFileSync(absPath, "utf8") : null;
      if (actual !== expected) stale.push(relPath);
    }
  }

  return { targets: Object.keys(targets), stale };
}

export function installTargets(home = homedir(), codexHome = process.env.CODEX_HOME) {
  const resolvedCodexHome = codexHome || join(home, ".codex");
  return {
    claude: {
      source: "orchestrator/claude/orchestrator.md",
      dest: join(home, ".claude", "agents", "orchestrator.md"),
      activate: "claude --agent orchestrator (or claude --agent ostack:orchestrator via plugin)",
    },
    codex: {
      source: "orchestrator/codex/orchestrator.config.toml",
      dest: join(resolvedCodexHome, "orchestrator.config.toml"),
      activate: "codex --profile orchestrator",
    },
    antigravity: {
      source: "orchestrator/antigravity/orchestrator.md",
      dest: join(home, ".gemini", "config", "agents", "orchestrator.md"),
      activate: "agy --agent orchestrator (or /agents -> orchestrator)",
    },
    opencode: {
      source: "orchestrator/opencode/orchestrator.md",
      dest: join(home, ".config", "opencode", "agents", "orchestrator.md"),
      activate: 'opencode --agent orchestrator (or "default_agent": "orchestrator" in opencode.jsonc)',
    },
  };
}

export function installOrchestrator({
  root = pluginRoot,
  harnesses = ["claude", "codex", "antigravity", "opencode"],
  home = homedir(),
  codexHome = process.env.CODEX_HOME,
  copy = false,
} = {}) {
  const all = installTargets(home, codexHome);
  const installed = [];

  for (const name of harnesses) {
    if (!all[name]) {
      throw new Error(
        `Unknown harness "${name}". Choose from: ${Object.keys(all).join(", ")}, all`,
      );
    }
    const { source, dest, activate } = all[name];
    const absSource = join(root, source);
    if (!existsSync(absSource)) {
      throw new Error(`Missing generated orchestrator file: ${absSource}. Run with --write first.`);
    }
    mkdirSync(dirname(dest), { recursive: true });
    if (existsSync(dest) || isSymlink(dest)) {
      unlinkSync(dest);
    }
    if (copy) {
      writeFileSync(dest, readFileSync(absSource, "utf8"), "utf8");
    } else {
      symlinkSync(absSource, dest);
    }
    installed.push({ harness: name, source: absSource, dest, activate });
  }

  return installed;
}

function isSymlink(filePath) {
  try {
    return lstatSync(filePath).isSymbolicLink();
  } catch {
    return false;
  }
}

function parseArgs(argv) {
  const options = { write: false, install: null, home: undefined, copy: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--write") {
      options.write = true;
    } else if (arg === "--copy") {
      options.copy = true;
    } else if (arg === "--home") {
      options.home = argv[++i];
    } else if (arg === "--install") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        options.install = ["claude", "codex", "antigravity", "opencode"];
      } else {
        i += 1;
        options.install = next === "all" ? ["claude", "codex", "antigravity", "opencode"] : next.split(",");
      }
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        "Usage: node sync-orchestrator.mjs [--write] [--install [all|claude,codex,antigravity,opencode]] [--home DIR] [--copy]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.write) {
      const { targets } = syncOrchestrator({ write: true });
      console.log(`Generated ${targets.length} orchestrator files from ${sourcePath}`);
    }
    if (opts.install) {
      const results = installOrchestrator({
        harnesses: opts.install,
        home: opts.home,
        copy: opts.copy,
      });
      for (const item of results) {
        console.log(`${item.harness}: ${item.dest} -> ${item.activate}`);
      }
    }
    if (!opts.write && !opts.install) {
      const { stale } = syncOrchestrator({ write: false });
      if (stale.length) {
        console.error(
          `Orchestrator files are out of date: ${stale.join(", ")}. Run: node plugins/ostack/scripts/sync-orchestrator.mjs --write`,
        );
        process.exit(1);
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
