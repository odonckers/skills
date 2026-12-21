import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const catalog = JSON.parse(readFileSync(resolve(root, ".claude-plugin/marketplace.json"), "utf8"));

const clients = [
  {
    command: "codex",
    marketplaces: (list) => list.marketplaces,
    directory: ({ marketplaceSource, root }) =>
      marketplaceSource ? marketplaceSource.sourceType === "local" && marketplaceSource.source : root,
    install: (id) => ["add", id],
  },
  {
    command: "claude",
    marketplaces: (list) => list,
    directory: (market) => market.source === "directory" && market.path,
    installed: ["list", "--json"],
    install: (id, installed) => [
      installed.some((p) => p.id === id && p.scope === "user") ? "update" : "install",
      id, "--scope", "user",
    ],
  },
];

function run(command, args) {
  const json = args.includes("--json");
  const result = spawnSync(command, ["plugin", ...args], {
    cwd: homedir(),
    encoding: "utf8",
    stdio: ["ignore", json ? "pipe" : "inherit", "inherit"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} plugin ${args.join(" ")} failed`);
  if (json) return JSON.parse(result.stdout);
}

function inspect(client) {
  let list;
  try {
    list = run(client.command, ["marketplace", "list", "--json"]);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  const matches = client.marketplaces(list).filter((m) => m.name === catalog.name);
  for (const market of matches) {
    const path = client.directory(market);
    if (!path || !existsSync(path) || realpathSync(path) !== root) {
      throw new Error(`${client.command}: ${catalog.name} already uses a different source. Expected ${root}`);
    }
  }
  return { client, registered: matches.length > 0 };
}

function main(requested) {
  const names = catalog.plugins.map((p) => p.name);
  const selected = new Set(requested.length ? requested : names);
  for (const name of selected) {
    if (!names.includes(name)) throw new Error(`Unknown plugin ${name}. Choose from ${names.join(", ")}`);
  }

  const detected = clients.map(inspect).filter(Boolean);
  if (!detected.length) throw new Error("Neither codex nor claude found on PATH");
  for (const { client, registered } of detected) {
    const { command } = client;
    if (!registered) run(command, ["marketplace", "add", root]);
    const installed = client.installed && run(command, client.installed);
    for (const name of selected) {
      run(command, client.install(`${name}@${catalog.name}`, installed));
    }
  }
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
