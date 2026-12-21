import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const file = name => new URL('../' + name, import.meta.url)
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' })

test('the crossing belongs to both the footpath and the waterway', () => {
  const { features } = JSON.parse(readFileSync(file('examples/ford.json'), 'utf8'))
  const byId = new Map(features.map(feature => [feature.id, feature]))
  assert.equal(byId.size, features.length, 'feature IDs must be unique')
  const crossing = byId.get('willow-bridge')
  for (const [id, kind] of [[crossing.route, 'path'], [crossing.over, 'river']]) {
    const feature = byId.get(id)
    assert.equal(feature?.kind, kind, id)
    assert.ok(feature.points.some(([x, y]) => x === crossing.at[0] && y === crossing.at[1]),
      `crossing missing from ${id}`)
  }
})

test('private work and generated editions stay outside version control', {
  skip: !existsSync(file('.git')) && 'requires a Git checkout'
}, () => {
  const probes = ['_local/private/map.json', '_output/edition.html']
  const ignored = git(['check-ignore', '--no-index', '--', ...probes]).trim().split(/\r?\n/)
  assert.deepEqual(ignored, probes)
  assert.equal(git(['ls-files', '--', '_local/', '_output/']), '')
})
