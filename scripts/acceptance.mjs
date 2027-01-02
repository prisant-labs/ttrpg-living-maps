// CI compares the candidate with its base. Local tests check every record even without history.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { policiesFor } from './eligibility.mjs'

const check = (value, why) => { if (!value) throw new Error(why) }
const recordPath = /^docs\/acceptance\/[a-z0-9-]+\.json$/
const surface = /^(engine|studio|plugins)\/.+\.(?:[cm]?[jt]sx?|css|html|json)$/
const inside = file => typeof file === 'string' && /^[a-zA-Z0-9_./-]+$/.test(file) &&
  !file.startsWith('/') && !file.split('/').some(p => ['..','.','_local','_output'].includes(p))

export function readRecords() {
  const records = {}
  for (const name of readdirSync('docs/acceptance').filter(n => n.endsWith('.json'))) {
    const path = 'docs/acceptance/' + name
    check(recordPath.test(path), 'Invalid record name ' + name)
    records[path] = JSON.parse(readFileSync(path, 'utf8'))
  }
  check(Object.keys(records).length, 'Keep at least one acceptance record')
  return records
}

export function validateRecord(r, fileExists = path => statSync(path, {throwIfNoEntry:false})?.isFile()) {
  for (const key of ['name','owner','claim','counterexample','compatibility','visual','limit','next']) {
    check(typeof r[key] === 'string' && r[key].trim(), 'Missing ' + key)
  }
  for (const key of ['covers','examples','tests']) {
    check(Array.isArray(r[key]) && r[key].length && r[key].every(s => typeof s === 'string' && s.trim()), 'Invalid ' + key)
  }
  for (const scope of r.covers) {
    check(inside(scope) && /^(engine|studio|plugins)\/[a-zA-Z0-9]/.test(scope), 'Use a bounded source prefix ' + scope)
  }
  for (const path of r.tests) {
    check(inside(path) && /^tests\/[^/]+\.test\.mjs$/.test(path) && fileExists(path), 'Missing test ' + path)
  }
  for (const key of ['user','technical','agent']) {
    const path = r[key]
    check(inside(path) && path.endsWith('.md') && fileExists(path), 'Missing ' + key + ' guide')
  }
}

export function requireCoverage(files, changed) {
  for (const path of files.filter(p => surface.test(p))) {
    check(changed.some(r => r.covers.some(prefix => path.startsWith(prefix))),
      'Update a matching docs/acceptance record with the behavior and evidence for ' + path)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = process.argv[2]
  check(/^(?:[0-9a-f]{7,40}|HEAD)$/.test(base || ''), 'Supply a base commit hash or HEAD')
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'})
  const records = readRecords()
  Object.values(records).forEach(r => validateRecord(r))
  const policies = await policiesFor(records)
  console.log('Checked', policies.size, 'upgrade eligibility policies')
  const files = [...new Set([
    ...git('diff','--no-renames','--name-only','-z',base,'--').split('\0'),
    ...git('ls-files','--others','--exclude-standard','-z').split('\0')
  ].filter(Boolean))]
  const previous = new Set(git('ls-tree','-r','--name-only',base,'--','docs/acceptance/').split('\n'))
  const changed = files.filter(p => recordPath.test(p) && records[p] &&
    (!previous.has(p) || !isDeepStrictEqual(records[p], JSON.parse(git('show',base + ':' + p)))))
  requireCoverage(files, changed.map(p => records[p]))
  console.log('Checked',files.filter(p => surface.test(p)).length,'source changes against',changed.length,'updated records')
}
