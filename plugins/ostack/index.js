import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const skillsDir = join(root, "skills");
const agentsDir = join(root, "agents");

function unquote(value) {
  const trimmed = value.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return trimmed;
}

export function parseFrontmatter(text, sourcePath = "<unknown>") {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) throw new Error(`Missing frontmatter: ${sourcePath}`);

  const lines = match[1].split(/\r?\n/);
  const metadata = {};
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim() || line.trim().startsWith("#")) {
      index += 1;
      continue;
    }

    const field = line.match(/^([A-Za-z0-9_.-]+):(?:\s*(.*))?$/);
    if (!field) {
      index += 1;
      continue;
    }

    const [, key, rawValue = ""] = field;
    const value = rawValue.trim();

    if (value === ">" || value === ">-" || value === "|" || value === "|-") {
      const block = [];
      index += 1;
      while (index < lines.length && (/^\s+/.test(lines[index]) || lines[index] === "")) {
        block.push(lines[index].trim());
        index += 1;
      }
      metadata[key] = value.startsWith(">")
        ? block.filter(Boolean).join(" ")
        : block.join("\n").trimEnd();
      continue;
    }

    if (value === "") {
      const items = [];
      let current = null;
      index += 1;
      while (index < lines.length && (/^\s+/.test(lines[index]) || lines[index] === "")) {
        const trimmed = lines[index].trim();
        if (!trimmed || trimmed.startsWith("#")) {
          index += 1;
          continue;
        }
        if (trimmed.startsWith("- ")) {
          const rest = trimmed.slice(2).trim();
          const kv = rest.match(/^([A-Za-z0-9_.-]+):\s*(.+)$/);
          if (kv) {
            current = { [kv[1]]: unquote(kv[2]) };
            items.push(current);
          } else {
            current = null;
            items.push(unquote(rest));
          }
        } else if (current) {
          const kv = trimmed.match(/^([A-Za-z0-9_.-]+):\s*(.+)$/);
          if (kv) current[kv[1]] = unquote(kv[2]);
        }
        index += 1;
      }
      metadata[key] = items;
      continue;
    }

    metadata[key] = unquote(value);
    index += 1;
  }

  return { metadata, body: text.slice(match[0].length) };
}

export function readSkills() {
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(skillsDir, entry.name, "SKILL.md")))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => {
      const path = join(skillsDir, entry.name, "SKILL.md");
      const { metadata, body } = parseFrontmatter(readFileSync(path, "utf8"), path);
      return {
        id: entry.name,
        name: String(metadata.name || entry.name),
        description: metadata.description ? String(metadata.description) : undefined,
        autoinvoke: metadata["disable-model-invocation"] !== true,
        path,
        content: body,
      };
    });
}

export function readAgents() {
  return readdirSync(agentsDir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const path = join(agentsDir, name);
      const { metadata, body } = parseFrontmatter(readFileSync(path, "utf8"), path);
      const id = String(metadata.name || name.slice(0, -3));
      const instructions = body.replaceAll("{{OSTACK_SKILLS_DIR}}", skillsDir).trim();
      return {
        id,
        description: metadata.description ? String(metadata.description) : undefined,
        mode: metadata.mode ? String(metadata.mode) : "subagent",
        color: metadata.color ? String(metadata.color) : undefined,
        instructions,
        permissions: Array.isArray(metadata.permissions) ? metadata.permissions : [],
      };
    });
}

export default {
  id: "ostack",
  async setup(ctx) {
    const skills = readSkills();
    await ctx.skill.transform((editor) => {
      for (const skill of skills) {
        if (editor.get(skill.id)) continue;
        editor.add(skill);
      }
    });

    const agents = readAgents();
    await ctx.agent?.transform((editor) => {
      for (const agent of agents) {
        if (editor.get(agent.id)) continue;
        editor.update(agent.id, (entry) => {
          entry.mode = agent.mode;
          if (agent.description) entry.description = agent.description;
          if (agent.color) entry.color = agent.color;
          entry.instructions = agent.instructions;
          for (const rule of agent.permissions) {
            entry.permissions.push(rule);
          }
        });
      }
    });
  },
};
