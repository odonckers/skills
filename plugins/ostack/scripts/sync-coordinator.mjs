import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = join(pluginRoot, "coordinator", "instructions.md");

const DESCRIPTION =
  "Primary engineering coordinator running ostack. Plans work, selects playbooks, delegates to scoped sub-agents, reviews diffs, and requires runtime proof.";

function tomlMultilineString(text) {
  const escaped = text.replaceAll("\\", "\\\\").replaceAll('"""', '\\"""');
  return `"""\n${escaped}\n"""`;
}

export function renderCoordinatorTargets(instructions) {
  const body = instructions.trimEnd();
  return {
    "agents/coordinator.md": [
      "---",
      "name: coordinator",
      `description: ${DESCRIPTION}`,
      "mode: primary",
      "mainAgent: true",
      'color: "#f59e0b"',
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "coordinator/claude/coordinator.md": [
      "---",
      "name: coordinator",
      `description: ${DESCRIPTION}`,
      'color: "#f59e0b"',
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "coordinator/codex/coordinator.config.toml": [
      "# Generated from plugins/ostack/coordinator/instructions.md.",
      "# Activate with: codex --profile coordinator",
      `developer_instructions = ${tomlMultilineString(body)}`,
      "",
    ].join("\n"),

    "coordinator/antigravity/coordinator.md": [
      "---",
      "name: coordinator",
      `description: ${DESCRIPTION}`,
      "mainAgent: true",
      "---",
      "",
      body,
      "",
    ].join("\n"),

    "coordinator/opencode/coordinator.md": [
      "---",
      "name: coordinator",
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

export function syncCoordinator({ root = pluginRoot, write = false } = {}) {
  const instructions = readFileSync(join(root, "coordinator", "instructions.md"), "utf8");
  const targets = renderCoordinatorTargets(instructions);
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
      source: "coordinator/claude/coordinator.md",
      dest: join(home, ".claude", "agents", "coordinator.md"),
      activate: "claude --agent coordinator (or claude --agent ostack:coordinator via plugin)",
    },
    codex: {
      source: "coordinator/codex/coordinator.config.toml",
      dest: join(resolvedCodexHome, "coordinator.config.toml"),
      activate: "codex --profile coordinator",
    },
    antigravity: {
      source: "coordinator/antigravity/coordinator.md",
      dest: join(home, ".gemini", "config", "agents", "coordinator.md"),
      activate: "agy --agent coordinator (or /agents -> coordinator)",
    },
    opencode: {
      source: "coordinator/opencode/coordinator.md",
      dest: join(home, ".config", "opencode", "agents", "coordinator.md"),
      activate: 'opencode --agent coordinator (or "default_agent": "coordinator" in opencode.jsonc)',
    },
  };
}

export function installCoordinator({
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
      throw new Error(`Missing generated coordinator file: ${absSource}. Run with --write first.`);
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
        "Usage: node sync-coordinator.mjs [--write] [--install [all|claude,codex,antigravity,opencode]] [--home DIR] [--copy]",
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
      const { targets } = syncCoordinator({ write: true });
      console.log(`Generated ${targets.length} coordinator files from ${sourcePath}`);
    }
    if (opts.install) {
      const results = installCoordinator({
        harnesses: opts.install,
        home: opts.home,
        copy: opts.copy,
      });
      for (const item of results) {
        console.log(`${item.harness}: ${item.dest} -> ${item.activate}`);
      }
    }
    if (!opts.write && !opts.install) {
      const { stale } = syncCoordinator({ write: false });
      if (stale.length) {
        console.error(
          `Coordinator files are out of date: ${stale.join(", ")}. Run: node plugins/ostack/scripts/sync-coordinator.mjs --write`,
        );
        process.exit(1);
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
