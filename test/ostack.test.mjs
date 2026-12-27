import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import plugin, { parseFrontmatter, readAgents, readSkills } from "../plugins/ostack/index.js";

const root = new URL("../plugins/ostack/", import.meta.url);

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

test("registers coordinator and role subagents without overriding existing registrations", async () => {
  const { agents } = await runSetup();
  assert.deepEqual(
    [...agents.keys()].sort(),
    ["adversarial-review", "comment-sicko", "coordinator", "specialist", "ui", "worker"],
  );

  const coordinator = agents.get("coordinator");
  assert.equal(coordinator.mode, "primary");
  assert.ok(!coordinator.instructions.includes("{{OSTACK_SKILLS_DIR}}"));
  assert.ok(coordinator.instructions.includes("/plugins/ostack/skills/ostack-mode/worker.md"));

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
  assert.ok(existsSync(join(new URL(".", root).pathname, "LICENSE")));
  assert.ok(existsSync(join(new URL(".", root).pathname, "NOTICE.md")));
});
