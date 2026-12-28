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
const homepage = catalog.homepage || 'https://github.com/odonckers/skills'
assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
assert.deepEqual(
  Object.keys(plugins).sort(),
  readdirSync('plugins', { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort(),
)

const claude = { name, description: displayName, owner, plugins: [] }
const codex = { name, interface: { displayName }, plugins: [] }
const cursor = { name, owner, metadata: { description: displayName }, plugins: [] }
const copilot = { name, owner, metadata: { description: displayName }, plugins: [] }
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

  const manifest = { name: plugin, description, version, author: owner, homepage }
  const claudePlugin = { ...manifest }
  if (existsSync(path + '/.claude-plugin/agents')) {
    const claudeAgents = readdirSync(path + '/.claude-plugin/agents')
      .filter(file => file.endsWith('.md'))
      .sort()
      .map(file => './.claude-plugin/agents/' + file)
    if (claudeAgents.length) claudePlugin.agents = claudeAgents
  }
  const codexPlugin = { ...manifest, skills: './skills/' }
  const cursorPlugin = { ...manifest, skills: './skills/' }
  const antigravityPlugin = {
    name: plugin,
    version,
    description,
    author: owner,
    homepage,
    repository: { type: 'git', url: homepage },
  }
  const geminiExtension = {
    name: plugin,
    version,
    description,
  }

  if (existsSync(path + '/hooks')) {
    for (const file of ['hooks.json', 'codex-hooks.json']) {
      const config = JSON.parse(readFileSync(path + '/hooks/' + file, 'utf8'))
      assert(config.hooks.SessionStart.length, file)
    }
    codexPlugin.hooks = './hooks/codex-hooks.json'
  }

  files.set(path + '/.claude-plugin/plugin.json', claudePlugin)
  files.set(path + '/.codex-plugin/plugin.json', codexPlugin)
  files.set(path + '/.cursor-plugin/plugin.json', cursorPlugin)
  files.set(path + '/.github/plugin/plugin.json', manifest)
  files.set(path + '/plugin.json', antigravityPlugin)
  files.set(path + '/gemini-extension.json', geminiExtension)

  if (existsSync(path + '/package.json')) {
    const pkg = JSON.parse(readFileSync(path + '/package.json', 'utf8'))
    pkg.name = plugin
    pkg.version = version
    pkg.description = description
    pkg.keywords = ['pi-package', 'opencode-plugin', plugin]
    pkg.pi = { skills: ['./skills'] }
    files.set(path + '/package.json', pkg)
  }

  claude.plugins.push({ name: plugin, source: path, description })
  codex.plugins.push({
    name: plugin,
    source: { source: 'local', path },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL', products: ['CODEX'] },
    category: 'Developer Tools',
  })
  cursor.plugins.push({ name: plugin, source: path, description })
  copilot.plugins.push({ name: plugin, source: path, description, version })
}

files.set('.claude-plugin/marketplace.json', claude)
files.set('.agents/plugins/marketplace.json', codex)
files.set('.cursor-plugin/marketplace.json', cursor)
files.set('.github/plugin/marketplace.json', copilot)
files.set('gemini-extension.json', {
  name,
  version,
  description: plugins[name] || displayName,
})
if (existsSync('cli/package.json')) {
  const cliPkg = JSON.parse(readFileSync('cli/package.json', 'utf8'))
  cliPkg.version = version
  files.set('cli/package.json', cliPkg)
}
if (args[1]) files.set('catalog.json', catalog)

for (const [file, data] of files) {
  if (write) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
  } else {
    assert.deepEqual(
      JSON.parse(readFileSync(file, 'utf8')),
      data,
      file + ' is stale. Run node scripts/catalog.mjs --write',
    )
  }
}
