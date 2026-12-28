import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { commandExists, runCommand } from "./exec.mjs";

export const DEFAULT_REPO = "odonckers/skills";
export const DEFAULT_REF = "stable";
export const MARKETPLACE_NAME = "odonckers-skills";
export const PLUGIN_NAME = "ostack";
export const PLUGIN_ID = `${PLUGIN_NAME}@${MARKETPLACE_NAME}`;

function isAlreadyExistsError(error) {
  return /already\s+(exists?|installed|registered)/i.test(error?.message || "");
}

export function parseOmpMarketplaces(stdout) {
  if (!stdout || typeof stdout !== "string") return [];
  const entries = [];
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.endsWith(":") || /^no\s+marketplaces/i.test(trimmed)) continue;
    const match = trimmed.match(/^([^\s:]+)\s+(.+)$/);
    if (match) {
      entries.push({ name: match[1], source: match[2].trim() });
    }
  }
  return entries;
}

function normalizeGitRepo(value) {
  if (!value || typeof value !== "string") return "";
  return value
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^git@github\.com:/i, "")
    .replace(/#.*$/, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

function matchesRemoteRepo(entry, repo) {
  const target = normalizeGitRepo(repo);
  if (!target) return false;
  return (
    normalizeGitRepo(entry.repo) === target ||
    normalizeGitRepo(entry.url) === target ||
    normalizeGitRepo(entry.source) === target
  );
}

function checkLocalConflict(clientName, matches, extractPath, localRoot) {
  for (const market of matches) {
    const path = extractPath(market);
    if (!path || !existsSync(path) || realpathSync(path) !== realpathSync(localRoot)) {
      throw new Error(
        `${clientName}: marketplace "${MARKETPLACE_NAME}" already points to a different source. Expected ${localRoot}`,
      );
    }
  }
}

function syncSkillsDir(sourceSkillsDir, targetSkillsDir, { copy = false, dryRun = false } = {}) {
  if (!existsSync(sourceSkillsDir)) {
    throw new Error(`Skills directory not found: ${sourceSkillsDir}`);
  }
  const skills = readdirSync(sourceSkillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(sourceSkillsDir, entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort();

  if (dryRun) {
    return { skillsCount: skills.length, targetSkillsDir };
  }

  mkdirSync(targetSkillsDir, { recursive: true });
  for (const skill of skills) {
    const src = join(sourceSkillsDir, skill);
    const dest = join(targetSkillsDir, skill);
    if (existsSync(dest) || isSymlink(dest)) {
      rmSync(dest, { recursive: true, force: true });
    }
    if (copy) {
      cpSync(src, dest, { recursive: true });
    } else {
      symlinkSync(src, dest, "dir");
    }
  }
  return { skillsCount: skills.length, targetSkillsDir };
}

function isSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

async function ensureRemoteCache(ctx) {
  const cacheDir = join(ctx.home, ".cache", "ostack", "repo");
  const repoUrl = `https://github.com/${ctx.repo}.git`;
  if (ctx.dryRun) {
    ctx.record(["git", "clone", "--depth", "1", "--branch", ctx.ref, repoUrl, cacheDir]);
    return cacheDir;
  }
  if (existsSync(join(cacheDir, ".git"))) {
    await ctx.exec("git", ["-C", cacheDir, "fetch", "--depth", "1", "origin", ctx.ref]);
    await ctx.exec("git", ["-C", cacheDir, "reset", "--hard", "FETCH_HEAD"]);
  } else {
    mkdirSync(join(ctx.home, ".cache", "ostack"), { recursive: true });
    await ctx.exec("git", ["clone", "--depth", "1", "--branch", ctx.ref, repoUrl, cacheDir]);
  }
  return cacheDir;
}

export const HARNESSES = [
  {
    id: "claude",
    name: "Claude Code",
    hint: "claude plugin marketplace",
    detect: (ctx) => commandExists("claude", ctx.env.PATH),
    install: async (ctx) => {
      const source = ctx.localRoot ? ctx.localRoot : `${ctx.repo}#${ctx.ref}`;
      let registered = false;
      let installedList = [];

      if (!ctx.dryRun) {
        const list = (await ctx.exec("claude", ["plugin", "marketplace", "list", "--json"], { json: true })) || [];
        const matches = list.filter((m) => m.name === MARKETPLACE_NAME);
        if (ctx.localRoot) {
          checkLocalConflict("claude", matches, (m) => m.source === "directory" && m.path, ctx.localRoot);
        }
        registered = matches.length > 0;
        if (!registered && !ctx.localRoot) {
          for (const stale of list.filter((m) => m.name !== MARKETPLACE_NAME && matchesRemoteRepo(m, ctx.repo))) {
            await ctx.exec("claude", ["plugin", "marketplace", "remove", stale.name]);
          }
        }
        installedList = (await ctx.exec("claude", ["plugin", "list", "--json"], { json: true })) || [];
      }

      if (!registered) {
        await ctx.exec("claude", ["plugin", "marketplace", "add", source]);
      } else if (!ctx.localRoot) {
        await ctx.exec("claude", ["plugin", "marketplace", "update", MARKETPLACE_NAME]);
      }
      const alreadyInstalled = installedList.some((p) => p.id === PLUGIN_ID && p.scope === "user");
      await ctx.exec("claude", ["plugin", alreadyInstalled ? "update" : "install", PLUGIN_ID, "--scope", "user"]);
    },
  },
  {
    id: "codex",
    name: "Codex",
    hint: "codex plugin marketplace",
    detect: (ctx) => commandExists("codex", ctx.env.PATH),
    install: async (ctx) => {
      let registered = false;
      if (!ctx.dryRun) {
        const list = (await ctx.exec("codex", ["plugin", "marketplace", "list", "--json"], { json: true })) || {};
        const marketplaces = list.marketplaces || [];
        const matches = marketplaces.filter((m) => m.name === MARKETPLACE_NAME);
        if (ctx.localRoot) {
          checkLocalConflict(
            "codex",
            matches,
            ({ marketplaceSource, root }) =>
              marketplaceSource ? marketplaceSource.sourceType === "local" && marketplaceSource.source : root,
            ctx.localRoot,
          );
        }
        registered = matches.length > 0;
        if (!registered && !ctx.localRoot) {
          for (const stale of marketplaces.filter(
            (m) => m.name !== MARKETPLACE_NAME && matchesRemoteRepo({ source: m.marketplaceSource?.source }, ctx.repo),
          )) {
            await ctx.exec("codex", ["plugin", "marketplace", "remove", stale.name]);
          }
        }
      }

      if (!registered) {
        const addArgs = ctx.localRoot
          ? ["plugin", "marketplace", "add", ctx.localRoot]
          : ["plugin", "marketplace", "add", ctx.repo, "--ref", ctx.ref];
        await ctx.exec("codex", addArgs);
      } else if (!ctx.localRoot) {
        await ctx.exec("codex", ["plugin", "marketplace", "upgrade", MARKETPLACE_NAME]);
      }
      await ctx.exec("codex", ["plugin", "add", PLUGIN_ID]);
    },
  },
  {
    id: "antigravity",
    name: "Antigravity",
    hint: "agy plugin install",
    detect: (ctx) => commandExists("agy", ctx.env.PATH),
    install: async (ctx) => {
      const target = ctx.localRoot
        ? join(ctx.localRoot, "plugins", PLUGIN_NAME)
        : `https://github.com/${ctx.repo}/tree/${ctx.ref}/plugins/${PLUGIN_NAME}`;
      await ctx.exec("agy", ["plugin", "install", target]);
    },
  },
  {
    id: "opencode",
    name: "OpenCode",
    hint: "opencode plugin add",
    detect: (ctx) => commandExists("opencode", ctx.env.PATH),
    install: async (ctx) => {
      const target = ctx.localRoot
        ? join(ctx.localRoot, "plugins", PLUGIN_NAME)
        : `github:${ctx.repo}#${ctx.ref}::path:plugins/${PLUGIN_NAME}`;
      await ctx.exec("opencode", ["plugin", "add", target]);
    },
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    hint: "gemini extensions install",
    detect: (ctx) => commandExists("gemini", ctx.env.PATH),
    install: async (ctx) => {
      try {
        if (ctx.localRoot) {
          await ctx.exec("gemini", ["extensions", "install", "--path", join(ctx.localRoot, "plugins", PLUGIN_NAME)]);
        } else {
          await ctx.exec("gemini", ["extensions", "install", `https://github.com/${ctx.repo}.git`, "--ref", ctx.ref]);
        }
      } catch (error) {
        if (!isAlreadyExistsError(error)) throw error;
        await ctx.exec("gemini", ["extensions", "update", PLUGIN_NAME]);
      }
    },
  },
  {
    id: "cursor",
    name: "Cursor",
    hint: "~/.cursor/skills + .cursor-plugin marketplace",
    detect: (ctx) =>
      commandExists("cursor", ctx.env.PATH) ||
      commandExists("cursor-agent", ctx.env.PATH) ||
      existsSync(join(ctx.home, ".cursor")),
    install: async (ctx) => {
      const repoRoot = ctx.localRoot || (await ensureRemoteCache(ctx));
      const sourceSkills = join(repoRoot, "plugins", PLUGIN_NAME, "skills");
      const targetSkills = join(ctx.home, ".cursor", "skills");
      ctx.record(["sync-skills", sourceSkills, targetSkills]);
      if (!ctx.dryRun) {
        syncSkillsDir(sourceSkills, targetSkills, { copy: !ctx.localRoot });
      }
    },
  },
  {
    id: "copilot",
    name: "GitHub Copilot CLI",
    hint: "copilot plugin marketplace",
    detect: (ctx) => commandExists("copilot", ctx.env.PATH),
    install: async (ctx) => {
      const source = ctx.localRoot ? ctx.localRoot : ctx.repo;
      try {
        await ctx.exec("copilot", ["plugin", "marketplace", "add", source]);
      } catch (error) {
        if (!isAlreadyExistsError(error)) throw error;
        if (!ctx.localRoot) {
          await ctx.exec("copilot", ["plugin", "marketplace", "update", MARKETPLACE_NAME]);
        }
      }
      try {
        await ctx.exec("copilot", ["plugin", "install", PLUGIN_ID]);
      } catch (error) {
        if (!isAlreadyExistsError(error)) throw error;
        await ctx.exec("copilot", ["plugin", "update", PLUGIN_ID]);
      }
    },
  },
  {
    id: "amp",
    name: "Amp",
    hint: "amp skill add --global",
    detect: (ctx) => commandExists("amp", ctx.env.PATH),
    install: async (ctx) => {
      const target = ctx.localRoot
        ? join(ctx.localRoot, "plugins", PLUGIN_NAME, "skills")
        : `https://github.com/${ctx.repo}/tree/${ctx.ref}/plugins/${PLUGIN_NAME}/skills`;
      await ctx.exec("amp", ["skill", "add", target, "--global"]);
    },
  },
  {
    id: "pi",
    name: "Pi",
    hint: "pi install",
    detect: (ctx) => commandExists("pi", ctx.env.PATH),
    install: async (ctx) => {
      const repoRoot = ctx.localRoot || (await ensureRemoteCache(ctx));
      await ctx.exec("pi", ["install", join(repoRoot, "plugins", PLUGIN_NAME)]);
    },
  },
  {
    id: "omp",
    name: "OMP (Oh My Pi)",
    hint: "omp plugin marketplace",
    detect: (ctx) => commandExists("omp", ctx.env.PATH),
    install: async (ctx) => {
      const source = ctx.localRoot ? ctx.localRoot : ctx.repo;
      let registered = false;
      let alreadyInstalled = false;

      if (!ctx.dryRun) {
        const mpRes = await ctx.exec("omp", ["plugin", "marketplace", "list"]);
        const marketplaces = parseOmpMarketplaces(mpRes?.stdout || "");
        const matches = marketplaces.filter((m) => m.name === MARKETPLACE_NAME);
        if (ctx.localRoot) {
          checkLocalConflict("omp", matches, (m) => m.source, ctx.localRoot);
        }
        registered = matches.length > 0;
        if (!registered && !ctx.localRoot) {
          for (const stale of marketplaces.filter(
            (m) => m.name !== MARKETPLACE_NAME && matchesRemoteRepo({ source: m.source }, ctx.repo),
          )) {
            await ctx.exec("omp", ["plugin", "marketplace", "remove", stale.name]);
          }
        }

        const list = (await ctx.exec("omp", ["plugin", "list", "--json"], { json: true })) || {};
        const installed = Array.isArray(list.marketplace) ? list.marketplace : [];
        alreadyInstalled = installed.some(
          (entry) =>
            entry === PLUGIN_ID ||
            entry?.id === PLUGIN_ID ||
            (entry?.name === PLUGIN_NAME && (!entry?.marketplace || entry.marketplace === MARKETPLACE_NAME)),
        );
      }

      if (!registered) {
        await ctx.exec("omp", ["plugin", "marketplace", "add", source]);
      } else if (!ctx.localRoot) {
        await ctx.exec("omp", ["plugin", "marketplace", "update", MARKETPLACE_NAME]);
      }

      if (alreadyInstalled) {
        await ctx.exec("omp", ["plugin", "upgrade", PLUGIN_ID]);
      } else {
        await ctx.exec("omp", ["plugin", "install", PLUGIN_ID, "--scope", "user"]);
      }
    },
  },
];

export const HARNESS_BY_ID = new Map(HARNESSES.map((h) => [h.id, h]));

export const REX_AGENT_BY_HARNESS = {
  claude: "claude",
  codex: "codex",
  antigravity: "agy",
  opencode: "opencode",
  pi: "pi",
};

export function resolveRexAgents(selectedIds) {
  return [...new Set(selectedIds.map((id) => REX_AGENT_BY_HARNESS[id]).filter(Boolean))];
}

export function isRexAvailable(ctx) {
  return commandExists("rex", ctx.env.PATH);
}

export async function setupRexSkill(ctx, selectedIds) {
  if (!isRexAvailable(ctx)) return null;
  const agents = resolveRexAgents(selectedIds);
  if (!agents.length) return null;
  const args = ["skill", "setup"];
  for (const agent of agents) {
    args.push("--agent", agent);
  }
  await ctx.exec("rex", args);
  return agents;
}

export function createContext({
  repo = DEFAULT_REPO,
  ref = DEFAULT_REF,
  localRoot = null,
  dryRun = false,
  home = homedir(),
  env = process.env,
} = {}) {
  const actions = [];
  const resolvedLocal = localRoot ? resolve(localRoot) : null;
  return {
    repo,
    ref,
    localRoot: resolvedLocal,
    dryRun,
    home,
    env,
    actions,
    record(cmd) {
      actions.push(cmd);
    },
    exec(command, args, opts = {}) {
      actions.push([command, ...args]);
      return runCommand(command, args, {
        cwd: home,
        env,
        json: opts.json,
        dryRun,
      });
    },
  };
}
