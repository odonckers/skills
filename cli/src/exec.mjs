import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

export function commandExists(command, pathEnv = process.env.PATH || "") {
  for (const dir of pathEnv.split(delimiter).filter(Boolean)) {
    const candidate = join(dir, command);
    if (existsSync(candidate)) return true;
  }
  return false;
}

export function buildChildEnv(baseEnv) {
  const env = { ...(baseEnv || process.env) };
  const count = Number.parseInt(env.GIT_CONFIG_COUNT || "0", 10);
  const index = Number.isFinite(count) && count >= 0 ? count : 0;
  env.GIT_CONFIG_COUNT = String(index + 1);
  env[`GIT_CONFIG_KEY_${index}`] = "core.fsmonitor";
  env[`GIT_CONFIG_VALUE_${index}`] = "false";
  return env;
}

export function runCommand(command, args, { cwd, env, json = false, dryRun = false } = {}) {
  if (dryRun) {
    return Promise.resolve({ status: 0, stdout: "", stderr: "", dryRun: true, command, args });
  }
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: buildChildEnv(env),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (status) => {
      if (status !== 0) {
        const detail = (stderr || stdout || "").trim();
        const suffix = detail ? `: ${detail}` : "";
        reject(new Error(`${command} ${args.join(" ")} failed (exit ${status})${suffix}`));
        return;
      }
      if (json) {
        try {
          resolve(JSON.parse(stdout || "null"));
        } catch (error) {
          reject(error);
        }
        return;
      }
      resolve({ status, stdout, stderr });
    });
  });
}
