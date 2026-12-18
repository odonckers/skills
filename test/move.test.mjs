import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { move } from "../plugins/docs/skills/information-architecture/scripts/move.mjs";

const fixture = fileURLToPath(new URL("./fixtures/docs", import.meta.url));

async function repo() {
  const dir = await mkdtemp(join(tmpdir(), "ia-move-"));
  await cp(fixture, join(dir, "docs"), { recursive: true });
  await writeFile(join(dir, "README.md"), "Read docs/spec/wire.md and docs/guides/first-run.md.\n");
  return dir;
}

const read = (dir, path) => readFile(join(dir, path), "utf8");
const exists = (dir, path) => access(join(dir, path)).then(() => true, () => false);

test("moves a page and rewrites links to it and from it", async () => {
  const dir = await repo();
  const { redirects } = await move(join(dir, "docs"), [["guides/first-run.md", "start/first-widget.md"]]);
  assert.ok(!(await exists(dir, "docs/guides/first-run.md")));
  assert.match(await read(dir, "docs/index.md"), /\(\.\/start\/first-widget\.md\)/);
  const moved = await read(dir, "docs/start/first-widget.md");
  assert.match(moved, /\[home\]\(\.\.\/index\.md\)/);
  assert.match(moved, /\[missing\]\(\.\.\/guides\/gone\.md\)/);
  assert.deepEqual(redirects, [{ from: "/guides/first-run", to: "/start/first-widget" }]);
});

test("moves a folder, keeps anchors and leaves code alone", async () => {
  const dir = await repo();
  await writeFile(
    join(dir, "docs/guides/overview.md"),
    "---\ntitle: Overview\n---\n\nSee [hello](../spec/wire.md#hello) and `[x](../spec/wire.md)`.\n\n```md\n[y](../spec/wire.md)\n```\n",
  );
  const { redirects } = await move(join(dir, "docs"), [["spec/", "specs/wire/"]]);
  const text = await read(dir, "docs/guides/overview.md");
  assert.match(text, /\[hello\]\(\.\.\/specs\/wire\/wire\.md#hello\)/);
  assert.match(text, /`\[x\]\(\.\.\/spec\/wire\.md\)`/);
  assert.match(text, /\[y\]\(\.\.\/spec\/wire\.md\)/);
  assert.match(await read(dir, "docs/index.md"), /\(specs\/wire\/wire\.md\)/);
  assert.ok(redirects.some((r) => r.from === "/spec/wire" && r.to === "/specs/wire/wire"));
});

test("rewrites docs/ mentions in the rest of the repository", async () => {
  const dir = await repo();
  const { mentions } = await move(join(dir, "docs"), [["spec/wire.md", "specs/wire.md"]], { repo: dir });
  assert.deepEqual(mentions, ["README.md"]);
  assert.equal(await read(dir, "README.md"), "Read docs/specs/wire.md and docs/guides/first-run.md.\n");
});

test("a dry run reports and changes nothing", async () => {
  const dir = await repo();
  const before = await read(dir, "docs/index.md");
  const { changed } = await move(join(dir, "docs"), [["spec/wire.md", "specs/wire.md"]], { dryRun: true });
  assert.ok(changed.includes("index.md"));
  assert.equal(await read(dir, "docs/index.md"), before);
  assert.ok(await exists(dir, "docs/spec/wire.md"));
});

test("leaves dot folders in the repository alone", async () => {
  const dir = await repo();
  const { mkdir } = await import("node:fs/promises");
  await mkdir(join(dir, ".cache"));
  await writeFile(join(dir, ".cache/manifest.json"), '"docs/spec/wire.md"');
  const { mentions } = await move(join(dir, "docs"), [["spec/wire.md", "specs/wire.md"]], { repo: dir });
  assert.deepEqual(mentions, ["README.md"]);
  assert.equal(await read(dir, ".cache/manifest.json"), '"docs/spec/wire.md"');
});
