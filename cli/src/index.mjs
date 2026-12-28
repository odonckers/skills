import * as p from "@clack/prompts";
import { resolve } from "node:path";
import pkg from "../package.json" with { type: "json" };
import {
  createContext,
  DEFAULT_REF,
  DEFAULT_REPO,
  HARNESS_BY_ID,
  HARNESSES,
  isRexAvailable,
  resolveRexAgents,
  setupRexSkill,
} from "./harnesses.mjs";

const VERSION = pkg.version;

function parseArgs(argv) {
  const opts = {
    help: false,
    version: false,
    all: false,
    yes: false,
    dryRun: false,
    list: false,
    harnesses: [],
    localRoot: null,
    repo: DEFAULT_REPO,
    ref: DEFAULT_REF,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "-v" || arg === "--version") opts.version = true;
    else if (arg === "--all") opts.all = true;
    else if (arg === "-y" || arg === "--yes") opts.yes = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--list") opts.list = true;
    else if (arg === "--local") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) opts.localRoot = process.cwd();
      else {
        opts.localRoot = resolve(next);
        i += 1;
      }
    } else if (arg.startsWith("--local=")) {
      opts.localRoot = resolve(arg.slice("--local=".length));
    } else if (arg === "--harness" || arg === "-H") {
      const value = argv[++i];
      if (!value) throw new Error("--harness requires a comma-separated list of harness IDs");
      opts.harnesses.push(...value.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (arg.startsWith("--harness=")) {
      opts.harnesses.push(...arg.slice("--harness=".length).split(",").map((s) => s.trim()).filter(Boolean));
    } else if (arg === "--repo") {
      opts.repo = argv[++i];
    } else if (arg.startsWith("--repo=")) {
      opts.repo = arg.slice("--repo=".length);
    } else if (arg === "--ref") {
      opts.ref = argv[++i];
    } else if (arg.startsWith("--ref=")) {
      opts.ref = arg.slice("--ref=".length);
    } else if (arg === "install") {
      // Optional subcommand alias
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function printHelp() {
  const ids = HARNESSES.map((h) => h.id).join(", ");
  console.log(`ostack v${VERSION} — Native multi-harness installer for ostack

Usage:
  ostack [options]

Options:
  -H, --harness <list>  Comma-separated harnesses (${ids})
  --all                 Install into all detected harnesses without prompting
  --local [path]        Install from a local ostack checkout (default: current directory)
  --repo <owner/repo>   GitHub repository (default: ${DEFAULT_REPO})
  --ref <branch|tag>    Git ref for remote installs (default: ${DEFAULT_REF})
  --dry-run             Print the native commands that would run without executing them
  --list                List supported harnesses and whether each is detected
  -y, --yes             Skip confirmation prompt
  -v, --version         Print version
  -h, --help            Show this help
`);
}

function resolveSelectedHarnesses(opts, detectedIds) {
  if (opts.harnesses.length) {
    for (const id of opts.harnesses) {
      if (!HARNESS_BY_ID.has(id)) {
        throw new Error(`Unknown harness "${id}". Valid harnesses: ${HARNESSES.map((h) => h.id).join(", ")}`);
      }
    }
    return [...new Set(opts.harnesses)];
  }
  if (opts.all) {
    return detectedIds;
  }
  return null;
}

async function runInteractive(opts, ctx) {
  p.intro(`ostack v${VERSION}`);

  const detected = HARNESSES.filter((h) => h.detect(ctx));
  const detectedIds = detected.map((h) => h.id);

  let selectedIds = resolveSelectedHarnesses(opts, detectedIds);

  if (!selectedIds) {
    const choice = await p.multiselect({
      message: "Select harnesses to install ostack into (native plugin/marketplace install):",
      options: HARNESSES.map((h) => ({
        value: h.id,
        label: h.name,
        hint: detectedIds.includes(h.id) ? `detected · ${h.hint}` : `not found on PATH · ${h.hint}`,
      })),
      initialValues: detectedIds,
      required: true,
    });

    if (p.isCancel(choice)) {
      p.cancel("Installation cancelled.");
      process.exit(0);
    }
    selectedIds = choice;
  }

  const sourceLabel = ctx.localRoot ? `local (${ctx.localRoot})` : `github:${ctx.repo}#${ctx.ref}`;

  if (!opts.yes && !opts.dryRun && !opts.all && !opts.harnesses.length) {
    const proceed = await p.confirm({
      message: `Install ostack from ${sourceLabel} into ${selectedIds.join(", ")}?`,
      initialValue: true,
    });
    if (p.isCancel(proceed) || !proceed) {
      p.cancel("Installation cancelled.");
      process.exit(0);
    }
  }

  const results = [];
  for (const id of selectedIds) {
    const harness = HARNESS_BY_ID.get(id);
    const spin = p.spinner();
    spin.start(`${opts.dryRun ? "[dry-run] " : ""}Installing ostack for ${harness.name}...`);
    const before = ctx.actions.length;
    try {
      await harness.install(ctx);
      const cmds = ctx.actions.slice(before);
      spin.stop(`${harness.name}: done`);
      results.push({ id, name: harness.name, ok: true, cmds });
    } catch (error) {
      spin.stop(`${harness.name}: failed`);
      results.push({ id, name: harness.name, ok: false, error: error.message });
    }
  }

  if (isRexAvailable(ctx) && resolveRexAgents(selectedIds).length) {
    const spin = p.spinner();
    spin.start(`${opts.dryRun ? "[dry-run] " : ""}Installing Rex skill and hooks...`);
    const before = ctx.actions.length;
    try {
      await setupRexSkill(ctx, selectedIds);
      const cmds = ctx.actions.slice(before);
      spin.stop("Rex skill: done");
      results.push({ id: "rex", name: "Rex skill", ok: true, cmds });
    } catch (error) {
      spin.stop("Rex skill: failed");
      results.push({ id: "rex", name: "Rex skill", ok: false, error: error.message });
    }
  }

  const lines = [];
  for (const r of results) {
    if (r.ok) {
      lines.push(`✔ ${r.name}`);
      if (opts.dryRun) {
        for (const cmd of r.cmds) {
          lines.push(`    $ ${cmd.join(" ")}`);
        }
      }
    } else {
      lines.push(`✖ ${r.name}: ${r.error}`);
    }
  }
  p.note(lines.join("\n"), opts.dryRun ? "Dry-run plan" : "Install summary");

  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    p.outro(`Finished with ${failed.length} error(s).`);
    process.exitCode = 1;
  } else {
    p.outro("Done! Restart your agent harness(es) to pick up ostack.");
  }
}

async function runNonInteractive(opts, ctx) {
  const detectedIds = HARNESSES.filter((h) => h.detect(ctx)).map((h) => h.id);
  const selectedIds = resolveSelectedHarnesses(opts, detectedIds) || detectedIds;

  if (!selectedIds.length) {
    throw new Error("No supported harnesses detected on PATH. Pass --harness <id> or install a supported CLI.");
  }

  let failed = 0;
  for (const id of selectedIds) {
    const harness = HARNESS_BY_ID.get(id);
    const before = ctx.actions.length;
    try {
      await harness.install(ctx);
      const cmds = ctx.actions.slice(before);
      console.log(`✔ ${harness.name}`);
      if (opts.dryRun) {
        for (const cmd of cmds) console.log(`  $ ${cmd.join(" ")}`);
      }
    } catch (error) {
      failed += 1;
      console.error(`✖ ${harness.name}: ${error.message}`);
    }
  }

  if (isRexAvailable(ctx) && resolveRexAgents(selectedIds).length) {
    const before = ctx.actions.length;
    try {
      await setupRexSkill(ctx, selectedIds);
      const cmds = ctx.actions.slice(before);
      console.log("✔ Rex skill");
      if (opts.dryRun) {
        for (const cmd of cmds) console.log(`  $ ${cmd.join(" ")}`);
      }
    } catch (error) {
      failed += 1;
      console.error(`✖ Rex skill: ${error.message}`);
    }
  }

  if (failed > 0) process.exitCode = 1;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (opts.version) {
    console.log(VERSION);
    return;
  }

  const ctx = createContext({
    repo: opts.repo,
    ref: opts.ref,
    localRoot: opts.localRoot,
    dryRun: opts.dryRun,
  });

  if (opts.list) {
    for (const h of HARNESSES) {
      const status = h.detect(ctx) ? "detected" : "not found";
      console.log(`${h.id.padEnd(13)} ${status.padEnd(10)} ${h.name} (${h.hint})`);
    }
    return;
  }

  const interactive = process.stdin.isTTY && process.stdout.isTTY && !opts.all && !opts.harnesses.length;
  if (interactive) {
    await runInteractive(opts, ctx);
  } else {
    await runNonInteractive(opts, ctx);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
