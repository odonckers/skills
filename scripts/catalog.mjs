import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { strict as assert } from 'node:assert'

process.chdir(import.meta.dirname + '/..')
const args = process.argv.slice(2)
const write = args[0] === '--write'
assert(!args.length || (write && args.length <= 2), 'Usage: node scripts/catalog.mjs [--write [vX.Y.Z]]')
const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'))
if (args[1]) catalog.version = args[1].replace(/^v/, '')
const { name, displayName, version, owner, plugins } = catalog
assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
assert.deepEqual(Object.keys(plugins).sort(), readdirSync('plugins', { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort())

const claude = { name, description: displayName, owner, plugins: [] }
const codex = { name, interface: { displayName }, plugins: [] }
const files = new Map()
for (const [plugin, description] of Object.entries(plugins)) {
  assert.match(plugin, /^[a-z0-9-]+$/)
  const path = './plugins/' + plugin
  const skills = readdirSync(path + '/skills', { withFileTypes: true }).filter(entry => entry.isDirectory())
  assert(skills.length, 'Missing skills in ' + path)
  for (const skill of skills) {
    const text = readFileSync(path + '/skills/' + skill.name + '/SKILL.md', 'utf8')
    assert.equal(text.match(/^---\r?\nname: (.+)\r?\ndescription: .+/)?.[1], skill.name, path)
  }

  const manifest = { name: plugin, description, version, author: owner, homepage: 'https://github.com/odonckers/skills' }
  const codexPlugin = { ...manifest, skills: './skills/' }
  if (existsSync(path + '/hooks')) {
    for (const file of ['hooks.json', 'codex-hooks.json']) {
      const config = JSON.parse(readFileSync(path + '/hooks/' + file, 'utf8'))
      assert(config.hooks.SessionStart.length, file)
    }
    codexPlugin.hooks = './hooks/codex-hooks.json'
  }
  files.set(path + '/.claude-plugin/plugin.json', manifest)
  files.set(path + '/.codex-plugin/plugin.json', codexPlugin)
  claude.plugins.push({ name: plugin, source: path, description })
  codex.plugins.push({
    name: plugin,
    source: { source: 'local', path },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL', products: ['CODEX'] },
    category: 'Developer Tools',
  })
}
files.set('.claude-plugin/marketplace.json', claude)
files.set('.agents/plugins/marketplace.json', codex)
if (args[1]) files.set('catalog.json', catalog)
for (const [file, data] of files) {
  if (write) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
  } else {
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), data, file + ' is stale. Run node scripts/catalog.mjs --write')
  }
}
