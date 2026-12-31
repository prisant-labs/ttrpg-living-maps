// Build a portable dashboard without fetching files from file:// or publishing a private register.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const stages = ['experimental', 'verified', 'reusable', 'integrated', 'supported']
const options = {
  session: ['queued', 'working', 'blocked', 'review', 'closed', 'archived'],
  engine: ['private', 'candidate', 'main'],
  acceptance: ['open', 'partial', 'accepted'],
  ci: ['unrun', 'pending', 'failed', 'passed'],
  maturity: stages
}
const filled = s => typeof s === 'string' && Boolean(s.trim())
const check = (ok, why) => { if (!ok) throw new Error(why) }
const web = s => filled(s) && /^https:\/\/[^/\s]+\//.test(s) && URL.canParse(s)

export function validate(data, localExists) {
  check(data.version === 1 && Array.isArray(data.items) && data.items.length, 'Expected a v1 register with items')
  const seen = new Set()
  const validLink = href => web(href) || (filled(href) && !/[:\\?#%\x00-\x1f]/.test(href) && !href.startsWith('/') && localExists(href))
  for (const [label, href] of Object.entries(data.nav || {})) check(filled(label) && validLink(href), 'Invalid navigation link ' + href)
  for (const row of data.items) {
    const need = (ok, message) => check(ok, (row.id || 'Unnamed capability') + ' · ' + message)
    need(/^[a-z][a-z0-9-]*$/.test(row.id || '') && !seen.has(row.id), 'invalid or duplicate id')
    seen.add(row.id)
    for (const key of ['name','owner','result','limit','next','updated']) need(filled(row[key]), 'missing ' + key)
    need(/(Z|[+-]\d\d:\d\d)$/.test(row.updated) && Number.isFinite(Date.parse(row.updated)), 'timestamp needs a zone')
    for (const [key, values] of Object.entries(options)) need(values.includes(row[key]), 'invalid ' + key)
    need(row.publication === null || web(row.publication), 'publication needs a public HTTPS URL or null')
    need(Array.isArray(row.examples) && row.examples.every(filled), 'examples must be an array of names')
    need(row.links && !Array.isArray(row.links) && Object.keys(row.links).length, 'link the evidence')
    for (const [label, href] of Object.entries(row.links)) {
      need(filled(label) && filled(href), 'empty link')
      need(validLink(href), 'missing or unsafe link ' + href)
    }
    const proof = label => need(Object.hasOwn(row.links, label), 'link ' + label)
    if (row.engine === 'main' || row.ci !== 'unrun') {
      need(/^[a-f0-9]{40}$/.test(row.revision || ''), 'record the full revision')
      proof('Source')
    }
    if (row.ci !== 'unrun') proof('CI')
    if (row.engine === 'main') proof('Main')
    const level = stages.indexOf(row.maturity)
    if (level >= 1) { proof('Tests'); proof('Review') }
    if (level >= 2) {
      need(new Set(row.examples.map(s => s.trim().toLowerCase())).size >= 2, 'need two different examples')
      proof('Reuse')
    }
    if (level >= 3) need(row.engine === 'main' && row.ci === 'passed', 'integration needs main and passing CI')
    if (row.acceptance !== 'open') proof('Acceptance')
    if (level === 4) {
      need(row.acceptance === 'accepted', 'support needs acceptance')
      for (const key of ['User guide', 'Technical guide', 'Agent guide', 'Compatibility']) proof(key)
    }
    if (['closed','archived'].includes(row.session)) {
      proof('Wrap'); proof('Review')
      need(['promote','experiment','history'].includes(row.disposition), 'state a disposition')
    }
    if (row.session === 'archived') proof('Archive')
  }
}

export function build(path, verifyOnly = false) {
  const dir = dirname(resolve(path))
  const data = JSON.parse(readFileSync(path, 'utf8'))
  const root = dirname(dir) + sep
  validate(data, link => resolve(dir, link).startsWith(root) && existsSync(resolve(dir, link)))
  const template = readFileSync(new URL('progress.html', import.meta.url), 'utf8')
  const html = template.replace('/*REGISTER*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  const output = resolve(dir, 'index.html')
  if (verifyOnly) {
    check(existsSync(output) && readFileSync(output, 'utf8') === html, 'Dashboard is out of date. Render again.')
  } else {
    const temp = output + '.' + process.pid + '.tmp'
    writeFileSync(temp, html)
    renameSync(temp, output)
  }
  return data.items.length
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [path, flag] = process.argv.slice(2)
  check(path && (!flag || flag === '--check'), 'Use node scripts/progress.mjs path/to/state.json [--check]')
  console.log(build(path, flag === '--check'), 'capabilities ·', flag ? 'checked' : 'rendered')
}
