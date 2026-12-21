import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const root = resolve('plugins/rex-workflow')
const block = 'block:own'
const session = {
  label: 'orchestrators',
  session_id: 'session:hub',
  active_window_id: 'window:other',
  windows: [
    { window_id: 'window:other', layers: [{ layout: { block_id: 'block:other' } }] },
    { window_id: 'window:own', layers: [{ layout: { split: { before: { block_id: block } } } }] },
  ],
}

for (const runtime of ['claude', 'codex']) {
  test(`${runtime} routes only a verified orchestrator pane`, t => {
    const dir = mkdtempSync(join(tmpdir(), 'rex test '))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    writeFileSync(join(dir, 'rex'), `#!/bin/sh
case "$*" in
  "--autostart=false --timeout=1s __internal session-start --agent ${runtime} --feature-session-naming=false")
    printf '%s\\n' "$LOCATION" ;;
  "--autostart=false --timeout=1s session inspect block:own --json")
    printf '%s\\n' "$SESSION" ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 })

    const file = runtime === 'claude' ? 'hooks.json' : 'codex-hooks.json'
    const { hooks } = JSON.parse(readFileSync(join(root, 'hooks', file)))
    const { command } = hooks.SessionStart[0].hooks[0]
    function run(data, env = {}, payload = {}) {
      return execFileSync('/bin/sh', ['-c', command], {
        input: JSON.stringify({ hook_event_name: 'SessionStart', ...payload }),
        encoding: 'utf8',
        env: {
          PATH: dir + ':' + process.env.PATH,
          CLAUDE_PLUGIN_ROOT: root,
          REX_BLOCK: block,
          LOCATION: 'REX_BLOCK=' + block,
          SESSION: JSON.stringify(data),
          ...env,
        },
      })
    }
    const context = run(session)
    for (const word of ['rex-orchestrator', 'session:hub', 'window:own', block, 'pstack', 'Active', 'Blocked', 'Done']) {
      assert.ok(context.includes(word), context)
    }
    assert.equal(run(session, {}, { padding: 'x'.repeat(1024 * 1024) }), context)
    assert.doesNotMatch(context, /window:other/)
    for (const label of ['skills', 'Orchestrators', 'orchestrators-2']) {
      assert.equal(run({ ...session, label }), '')
    }
    assert.equal(run(session, { REX_BLOCK: '' }), '')
    assert.equal(run(session, { LOCATION: "Rex can't tell which terminal pane you're in." }), '')
    assert.equal(run(session, { LOCATION: 'REX_BLOCK=block:other' }), '')
    assert.equal(run(session, { SESSION: 'invalid' }), '')
    assert.equal(run({ ...session, windows: session.windows.slice(0, 1) }), '')
    assert.equal(run({ ...session, windows: session.windows.concat(session.windows) }), '')
  })
}
