import { execFileSync } from 'node:child_process'
import { finished } from 'node:stream/promises'

const block = process.env.REX_BLOCK
const runtime = process.argv[2]

function rex(...args) {
  return execFileSync('rex', ['--autostart=false', '--timeout=1s', ...args], {
    encoding: 'utf8',
    timeout: 1800,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

function containsBlock(node) {
  if (!node || typeof node !== 'object') return false
  return node.block_id === block || Object.values(node).some(containsBlock)
}

async function start() {
  if (!/^block:[\w-]+$/.test(block) || !['codex', 'claude'].includes(runtime)) return
  // Rex can exit without reading stdin. Drain the host's event here.
  await finished(process.stdin.resume(), { writable: false })
  const location = rex('__internal', 'session-start', '--agent', runtime, '--feature-session-naming=false')
  if (!location.split('\n').includes(`REX_BLOCK=${block}`)) return

  const session = JSON.parse(rex('session', 'inspect', block, '--json'))
  if (session.label !== 'orchestrators' || !/^session:[\w-]+$/.test(session.session_id)) return
  const windows = session.windows.filter(containsBlock)
  if (windows.length !== 1 || !/^window:[\w-]+$/.test(windows[0].window_id)) return

  console.log(`You are the Rex orchestrator for this thread. Use the rex skill and load rex-workflow:rex-orchestrator before handling requests. Keep pstack's routing and checks.
Your Rex session is ${session.session_id} (orchestrators), window ${windows[0].window_id}, block ${block}.
Resolve the project, name this window after it, and find or start the relevant Codex worker in its project session. Keep managed project tabs in plan order within Active, Blocked and Done groups. Update them as work changes. Control workers through Rex and verify their work.`)
}

try {
  await start()
} catch {
}
