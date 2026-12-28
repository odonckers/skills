import { spawn } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const VALID_HARNESSES = ["claude", "codex", "antigravity", "opencode"];

export const HARNESS_BINARIES = {
  claude: "claude",
  codex: "codex",
  antigravity: "agy",
  opencode: "opencode",
};

export const ROLES = {
  explore: {
    envPrefix: "OSTACK_EXPLORE",
    defaultHarness: "antigravity",
    defaultModel: "gemini-helium",
    defaultEffort: "low",
    readOnly: true,
  },
  worker: {
    envPrefix: "OSTACK_WORKER",
    defaultHarness: "antigravity",
    defaultModel: "gemini-helium",
    defaultEffort: "medium",
    readOnly: false,
  },
  specialist: {
    envPrefix: "OSTACK_SPECIALIST",
    defaultHarness: "antigravity",
    defaultModel: "gemini-4-carbon",
    defaultEffort: "high",
    readOnly: false,
  },
  general: {
    envPrefix: "OSTACK_GENERAL",
    defaultHarness: "codex",
    defaultModel: "gpt-6.2-sol",
    defaultEffort: null,
    readOnly: false,
  },
  "adversarial-review": {
    envPrefix: "OSTACK_ADVERSARIAL_REVIEW",
    defaultHarness: "codex",
    defaultModel: "gpt-6.3-astra",
    defaultEffort: "high",
    readOnly: true,
  },
  ui: {
    envPrefix: "OSTACK_UI",
    defaultHarness: "codex",
    defaultModel: "gpt-6.3-astra",
    defaultEffort: "medium",
    readOnly: false,
  },
  "comment-sicko": {
    envPrefix: "OSTACK_COMMENT_SICKO",
    defaultHarness: "antigravity",
    defaultModel: "gemini-helium",
    defaultEffort: "medium",
    readOnly: false,
  },
};

export function findOnPath(binary, pathEnv = process.env.PATH || "") {
  for (const dir of pathEnv.split(delimiter).filter(Boolean)) {
    const candidate = join(dir, binary);
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // Keep scanning PATH entries.
    }
  }
  return null;
}

export function resolveRoleConfig(role, env = process.env) {
  const spec = ROLES[role];
  if (!spec) {
    throw new Error(
      `Unknown ostack role "${role}". Valid roles: ${Object.keys(ROLES).join(", ")}.`,
    );
  }

  const harnessVar = `${spec.envPrefix}_HARNESS`;
  const modelVar = `${spec.envPrefix}_MODEL`;
  const effortVar = `${spec.envPrefix}_EFFORT`;
  const rawHarness = env[harnessVar]?.trim();
  const rawModel = env[modelVar]?.trim();
  const rawEffort = env[effortVar]?.trim();

  const harness = rawHarness ? rawHarness.toLowerCase() : spec.defaultHarness;
  if (!VALID_HARNESSES.includes(harness)) {
    throw new Error(
      `Invalid harness "${rawHarness}" in ${harnessVar}. Valid harnesses: ${VALID_HARNESSES.join(", ")}.`,
    );
  }

  // If the user switched harnesses without setting an explicit model override,
  // omit --model so the target harness uses its own default rather than a model
  // slug from another provider.
  let model = rawModel || (harness === spec.defaultHarness ? spec.defaultModel : null);
  let effort = rawEffort || (!rawModel && harness === spec.defaultHarness ? spec.defaultEffort : null);

  if (model && (harness === "antigravity" || harness === "codex") && model.includes("#")) {
    const [baseModel, inlineEffort] = model.split("#", 2);
    model = baseModel;
    if (!rawEffort && inlineEffort) effort = inlineEffort;
  }

  return {
    role,
    harness,
    binary: HARNESS_BINARIES[harness],
    model,
    effort,
    readOnly: spec.readOnly,
    harnessVar,
    modelVar,
    effortVar,
  };
}

export function assertHarnessCli(config, pathEnv = process.env.PATH || "") {
  const resolved = findOnPath(config.binary, pathEnv);
  if (!resolved) {
    throw new Error(
      `Harness "${config.harness}" (role "${config.role}") requires CLI "${config.binary}" on PATH, but it was not found. Install "${config.binary}" or change ${config.harnessVar}.`,
    );
  }
  return resolved;
}

export function buildLaunchSpec(config, { prompt, resultFile, workdir }) {
  const { harness, binary, model, effort, readOnly, role } = config;

  if (harness === "claude") {
    const args = ["-p", "--permission-mode", "bypassPermissions", "--no-session-persistence"];
    if (model) args.push("--model", model);
    if (readOnly) args.push("--disallowedTools", "Edit,Write,NotebookEdit");
    return { command: binary, args, stdin: prompt, captureToResultFile: true };
  }

  if (harness === "codex") {
    const args = ["exec", "--ephemeral"];
    if (model) args.push("-m", model);
    if (effort) args.push("--effort", effort);
    if (readOnly) {
      args.push("-s", "read-only");
    } else {
      args.push("--approve-for-me");
    }
    if (workdir) args.push("-C", workdir);
    if (resultFile) args.push("-o", resultFile);
    args.push("-");
    return { command: binary, args, stdin: prompt, captureToResultFile: false };
  }

  if (harness === "antigravity") {
    const args = [];
    if (model) args.push("--model", model);
    if (effort) args.push("--effort", effort);
    if (readOnly) args.push("--mode", "plan");
    args.push("--dangerously-skip-permissions", "-p", prompt);
    return { command: binary, args, stdin: null, captureToResultFile: true };
  }

  if (harness === "opencode") {
    const args = ["run", "--agent", role, "--auto", "--archived"];
    if (model) {
      const ocModel = effort && !model.includes("#") ? `${model}#${effort}` : model;
      args.push("--model", ocModel);
    }
    args.push(prompt);
    return { command: binary, args, stdin: null, captureToResultFile: true };
  }

  throw new Error(`Unsupported harness "${harness}".`);
}

export async function runRole({ role, promptFile, resultFile, workdir, env = process.env }) {
  const config = resolveRoleConfig(role, env);
  assertHarnessCli(config, env.PATH || "");

  const prompt = readFileSync(promptFile, "utf8");
  const spec = buildLaunchSpec(config, { prompt, resultFile, workdir });
  if (resultFile) mkdirSync(dirname(resultFile), { recursive: true });

  const chunks = [];
  const status = await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(spec.command, spec.args, {
      cwd: workdir || process.cwd(),
      env,
      stdio: [spec.stdin !== null ? "pipe" : "ignore", "pipe", "pipe"],
    });

    child.stdout.on("data", (chunk) => {
      chunks.push(chunk);
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
    });
    child.on("error", rejectPromise);
    child.on("close", (code) => resolvePromise(code ?? 1));

    if (spec.stdin !== null) {
      child.stdin.end(spec.stdin);
    }
  });

  if (resultFile && (!existsSync(resultFile) || statSync(resultFile).size === 0)) {
    const captured = Buffer.concat(chunks).toString("utf8").trim();
    if (captured) {
      writeFileSync(resultFile, captured + "\n", "utf8");
    }
  }

  return { config, status };
}

function parseArgs(argv) {
  const opts = { check: false, role: null, promptFile: null, resultFile: null, workdir: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") {
      opts.check = true;
    } else if (arg === "--role") {
      opts.role = argv[++i];
    } else if (arg === "--prompt-file") {
      opts.promptFile = argv[++i];
    } else if (arg === "--result-file") {
      opts.resultFile = argv[++i];
    } else if (arg === "--workdir") {
      opts.workdir = argv[++i];
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        "Usage: node run-role.mjs --role <role> (--check | --prompt-file <file> --result-file <file> [--workdir <dir>])",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (!opts.role) throw new Error("Missing required --role <role>.");

    if (opts.check) {
      const config = resolveRoleConfig(opts.role);
      const binaryPath = assertHarnessCli(config);
      console.log(JSON.stringify({ ...config, binaryPath }));
      process.exit(0);
    }

    if (!opts.promptFile || !opts.resultFile) {
      throw new Error("Both --prompt-file and --result-file are required unless --check is set.");
    }

    const { status } = await runRole(opts);
    process.exit(status);
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
