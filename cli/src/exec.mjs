import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

export function commandExists(command, pathEnv = process.env.PATH || "") {
  for (const dir of pathEnv.split(delimiter).filter(Boolean)) {
    const candidate = join(dir, command);
    if (existsSync(candidate)) return true;
  }
  return false;
}

export function runCommand(command, args, { cwd, env, json = false, dryRun = false } = {}) {
  if (dryRun) {
    return { status: 0, stdout: "", stderr: "", dryRun: true, command, args };
  }
  const result = spawnSync(command, args, {
    cwd,
    env: env || process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    const suffix = detail ? `: ${detail}` : "";
    throw new Error(`${command} ${args.join(" ")} failed (exit ${result.status})${suffix}`);
  }
  if (json) {
    return JSON.parse(result.stdout || "null");
  }
  return result;
}
