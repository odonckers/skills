import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { inventory } from "../plugins/docs/skills/information-architecture/scripts/inventory.mjs";

const docs = fileURLToPath(new URL("./fixtures/docs", import.meta.url));
const { pages, missingIndex } = await inventory(docs);
const page = (path) => pages.find((p) => p.path === path);

test("counts links in both directions", () => {
  assert.deepEqual(page("index.md").linksOut.sort(), ["guides/first-run.md", "spec/wire.md"]);
  assert.equal(page("index.md").linksIn, 1);
  assert.equal(page("spec/wire.md").linksIn, 1);
});

test("flags orphans and vague titles", () => {
  assert.ok(page("guides/overview.md").flags.includes("orphan"));
  assert.ok(page("guides/overview.md").flags.includes("vague-title"));
  assert.ok(!page("index.md").flags.includes("orphan"));
});

test("flags keyword misuse outside and inside specs, ignoring code", () => {
  assert.ok(page("guides/first-run.md").flags.includes("uppercase-keywords-outside-spec"));
  assert.ok(page("spec/wire.md").flags.includes("lowercase-must-in-spec"));
  assert.ok(!page("spec/wire.md").flags.includes("uppercase-keywords-outside-spec"));
});

test("flags status notes and broken links", () => {
  const flags = page("guides/first-run.md").flags;
  assert.ok(flags.includes("status-note"));
  assert.ok(flags.includes("broken-link:guides/gone.md"));
});

test("lists folders with no index page", () => {
  assert.deepEqual(missingIndex, ["guides", "spec"]);
});

test("the command line takes the folder with or without --format", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = fileURLToPath(new URL("../plugins/docs/skills/information-architecture/scripts/inventory.mjs", import.meta.url));
  for (const args of [[docs], [docs, "--format", "json"], ["--format", "json", docs]]) {
    const out = execFileSync(process.execPath, [script, ...args], { encoding: "utf8" });
    assert.match(out, /spec\/wire\.md/);
  }
});

test("a page in a spec folder is a spec, and one with no keyword line is flagged", () => {
  assert.ok(page("spec/framing.md").flags.includes("spec-without-keyword-declaration"));
  assert.ok(!page("guides/sync.md").flags.includes("spec-without-keyword-declaration"));
});

test("finds the project's own status phrases when given", async () => {
  assert.ok(!page("guides/sync.md").flags.includes("status-note"));
  const custom = await inventory(docs, { status: ["Partly available."] });
  assert.ok(custom.pages.find((p) => p.path === "guides/sync.md").flags.includes("status-note"));
});
