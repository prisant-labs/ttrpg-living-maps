import test from 'node:test'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmdirSync, unlinkSync, writeFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { dry } from '../examples/settlements.mjs'
import { route } from '../engine/settlements/model.mjs'
import { digest, planRecovery } from '../engine/settlements/guided-recovery.mjs'
import { recover, openRecovery } from '../engine/settlements/guided-recovery-files.mjs'
import { run as codex } from '../plugins/codex/guided-recovery.mjs'
import { run as claude } from '../plugins/claude-code/guided-recovery.mjs'

const json = JSON.stringify
function record(dir, name) {
  const path = join(dir, name)
  return existsSync(path) && statSync(path).isDirectory() ? join(path, 'record.json') : path
}
const read = (dir, name) => readFileSync(record(dir, name), 'utf8')
const put = (dir, name, text) => writeFileSync(record(dir, name), text)
const snapshot = dir => Object.fromEntries(readdirSync(dir).map(name =>
  [name, [digest(read(dir, name)), statSync(record(dir, name)).mtimeMs]]))
const marker = '{"format":"synthetic-recovery/1"}'
const switched = 'simulated-activation', restored = 'simulated-restore'
const privateText = /fixture-secret|party-unique|source\.json|visit\.json|blackout|\.pending|Hill tower/i

function scratch(t) {
  const parent = resolve('_local')
  mkdirSync(parent, { recursive: true })
  const dir = mkdtempSync(join(parent, 'recovery-test-'))
  t.after(() => {
    for (const name of readdirSync(dir)) {
      const file = record(dir, name)
      if (existsSync(file)) unlinkSync(file)
      if (file !== join(dir, name)) rmdirSync(join(dir, name))
    }
    rmdirSync(dir)
  })
  const world = dry()
  world.name = 'fixture-secret'
  const target = world.targets[0]
  const edition = json(world, null, 2) + '\r\n'
  const visit = json({ format: 'guided-visit/1', party: 'party-unique', edition: digest(edition),
    target, metres: 7.75, closed: [], path: route(world, target).map(n => n.id),
    known: [world.start], blackout: true }) + '\n'
  put(dir, 'recovery.json', marker)
  put(dir, 'source.json', edition)
  put(dir, 'visit.json', visit)
  return { dir, edition, visit }
}

function cli(dir, { action, approval }) {
  const result = spawnSync(process.execPath, ['scripts/guided-recovery.mjs', dir, action,
    ...(approval === undefined ? [] : [approval])], { encoding: 'utf8' })
  assert.doesNotMatch(result.stdout + result.stderr, privateText)
  if (result.status === 1) throw new Error(JSON.parse(result.stderr).hold)
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

const diff = { action: 'diff' }, replay = { action: 'replay' }, status = { action: 'status' }
for(const changed of [false,true])test('Transient lock rechecks staged and original bytes · change '+changed,t=>{
  const {dir,edition}=scratch(t)
  const approval=recover(dir,diff).copyApproval
  const rename=fs.renameSync
  let attempts=0
  fs.renameSync=(src,dst)=>{
    if(++attempts===1){
      if(changed)writeFileSync(join(dir,'source.json'),edition+' ')
      throw Object.assign(new Error('Busy'),{code:'EBUSY'})
    }
    return rename(src,dst)
  }
  syncBuiltinESMExports()
  try{
    const copy=()=>recover(dir,{action:'copy',approval})
    if(changed){
      assert.throws(copy)
      assert.ok(!existsSync(join(dir,'checkpoint')))
      assert.equal(attempts,1)
    }else{
      copy()
      assert.equal(attempts,3)
    }
  }finally{fs.renameSync=rename;syncBuiltinESMExports()}
})
function save(dir) {
  const { copyApproval } = recover(dir, diff)
  recover(dir, { action: 'copy', approval: copyApproval })
  return { action: 'activate', approval: recover(dir, replay).activateApproval }
}

test('direct engine, CLI, Claude Code and Codex agree through separate copy, switch and restore', t => {
  const { dir, edition, visit } = scratch(t)
  const before = snapshot(dir)
  const planned = recover(dir, diff)
  const copy = { action: 'copy', approval: planned.copyApproval }
  assert.deepEqual(snapshot(dir), before)
  assert.throws(() => recover(dir, replay))
  assert.throws(() => recover(dir, { action: 'copy' }))
  assert.throws(() => recover(dir, { ...copy, player: true }))
  assert.deepEqual(snapshot(dir), before)
  const copied = recover(dir, copy)
  assert.equal(copied.selected, 'original')
  assert.equal(copied.copyState, 'verified')
  assert.equal(copied.activateApproval, undefined)
  assert.deepEqual(openRecovery(dir), { edition, visit })
  const saved = snapshot(dir)
  assert.deepEqual(recover(dir, copy), copied)
  const played = recover(dir, replay)
  const activate = { action: 'activate', approval: played.activateApproval }
  assert.throws(() => recover(dir, { ...activate, approval: copy.approval }))
  assert.deepEqual(snapshot(dir), saved)
  const selected = recover(dir, activate)
  assert.equal(selected.selected, 'simulated-successor')
  const plannedPair = planRecovery(edition, visit)
  assert.deepEqual(openRecovery(dir), { edition: plannedPair.edition, visit: plannedPair.visit })
  const restore = { action: 'restore', approval: selected.restoreApproval }
  assert.throws(() => recover(dir, { ...restore, approval: activate.approval }))
  const returned = recover(dir, restore)
  assert.equal(returned.selected, 'restored')
  assert.deepEqual(openRecovery(dir), { edition, visit })
  assert.deepEqual(recover(dir, restore), returned)
  assert.throws(() => recover(dir, activate))
  const after = snapshot(dir)
  for (const [name, info] of Object.entries(saved)) assert.deepEqual(after[name], info)

  for (const run of [cli, claude, codex]) {
    const other = scratch(t).dir
    for (const [request, expected] of [[diff, planned], [copy, copied], [replay, played],
      [activate, selected], [restore, returned], [status, returned]]) {
      const response = run(other, request)
      assert.deepEqual(response, expected)
      assert.doesNotMatch(json(response), privateText)
    }
    for (const file of Object.keys(after)) assert.equal(read(other, file), read(dir, file))
    assert.throws(() => run(other, activate))
    assert.deepEqual(openRecovery(other), { edition, visit })
  }
})

test('new process can retry after interruption before each durable decision', t => {
  const { dir, edition, visit } = scratch(t)
  const copy = { action: 'copy', approval: recover(dir, diff).copyApproval }
  function interrupt(request, name, expected) {
    const result = spawnSync(process.execPath, ['tests/guided-recovery-interrupt.mjs', dir,
      request.action, request.approval, name], { encoding: 'utf8' })
    assert.equal(result.status, 77, result.stderr)
    assert.ok(!existsSync(join(dir, name)))
    assert.equal(recover(dir, status).selected, expected)
  }
  interrupt(copy, 'checkpoint', 'original')
  interrupt(copy, 'successor', 'original')
  assert.equal(recover(dir, status).copyState, 'incomplete')
  assert.throws(() => recover(dir, replay))
  assert.deepEqual(openRecovery(dir), { edition, visit })
  const activate = save(dir)
  interrupt(activate, switched, 'original')
  const restore = { action: 'restore', approval: recover(dir, activate).restoreApproval }
  interrupt(restore, restored, 'simulated-successor')
  assert.equal(JSON.parse(openRecovery(dir).visit).format, 'guided-visit/2')
  assert.equal(recover(dir, restore).selected, 'restored')
  assert.deepEqual(openRecovery(dir), { edition, visit })
  assert.equal(readdirSync(dir).filter(s => s.startsWith('.pending-')).length, 4)
})

test('stale input, changed disclosure, overwritten successor or damaged checkpoint cannot switch', t => {
  for (const file of ['source.json','visit.json','successor','checkpoint']) {
    const { dir } = scratch(t)
    const request = save(dir)
    const old = read(dir, file)
    put(dir, file, file === 'visit.json' ? old.replace('true', 'false') : old + ' ')
    const before = snapshot(dir)
    assert.throws(() => recover(dir, request))
    assert.throws(() => recover(dir, replay))
    assert.deepEqual(snapshot(dir), before)
    assert.equal(existsSync(join(dir, switched)), false)
  }
  const { dir, visit } = scratch(t)
  const copy = { action: 'copy', approval: recover(dir, diff).copyApproval }
  put(dir, 'visit.json', visit + ' ')
  assert.throws(() => recover(dir, copy), /stale/)
  assert.equal(existsSync(join(dir, 'checkpoint')), false)
})

test('reopen refuses a corrupt successor and restore rescues the exact earlier pair independently', t => {
  const { dir, edition, visit } = scratch(t)
  const selected = recover(dir, save(dir))
  put(dir, 'successor', 'damaged')
  put(dir, 'visit.json', 'newer-branch')
  put(dir, 'source.json', 'unavailable')
  assert.throws(() => openRecovery(dir))
  assert.equal(recover(dir, status).copyState, 'invalid')
  recover(dir, { action: 'restore', approval: selected.restoreApproval })
  assert.deepEqual(openRecovery(dir), { edition, visit })
  assert.equal(read(dir, 'visit.json'), 'newer-branch')
  assert.equal(read(dir, 'successor'), 'damaged')
})

test('unmarked directory, player data, malformed text and unsafe output collisions fail closed', t => {
  const { dir, edition } = scratch(t)
  put(dir, 'recovery.json', '{}')
  assert.throws(() => recover(dir, diff))
  put(dir, 'recovery.json', marker)
  for (const bad of ['fixture-secret', json({ ...dry(), player: 'fixture-secret' }), Buffer.from([255])]) {
    put(dir, 'source.json', bad)
    const before = snapshot(dir)
    for (const run of [cli, claude, codex]) {
      assert.throws(() => run(dir, diff), error => !privateText.test(error.message))
    }
    assert.deepEqual(snapshot(dir), before)
  }
  put(dir, 'source.json', edition)
  const copy = { action: 'copy', approval: recover(dir, diff).copyApproval }
  put(dir, 'successor', 'unrelated')
  const before = snapshot(dir)
  assert.throws(() => recover(dir, copy))
  assert.deepEqual(snapshot(dir), before)
})

test('no visit means no simulated activation, even for a valid copy', t => {
  const { dir } = scratch(t)
  unlinkSync(join(dir, 'visit.json'))
  recover(dir, { action: 'copy', approval: recover(dir, diff).copyApproval })
  assert.throws(() => recover(dir, replay))
  assert.throws(() => recover(dir, { action: 'activate', approval: true }))
  assert.equal(recover(dir, status).selected, 'original')
})

test('checkpoint cannot carry extra fields through private reopen or override the retained visit', t => {
  const { dir } = scratch(t)
  const activate = save(dir)
  const checkpoint = JSON.parse(read(dir, 'checkpoint'))
  checkpoint.original.player = 'fixture-secret'
  put(dir, 'checkpoint', json(checkpoint))
  assert.throws(() => openRecovery(dir), /Checkpoint mismatch/)
  assert.throws(() => recover(dir, activate), /Checkpoint mismatch/)
  assert.ok(!existsSync(join(dir, switched)))
})

test('district files copy only as lossy studies with no visit, replay or switch', t => {
  const { dir } = scratch(t)
  const district = { name: 'Private square', units: 'relative', width: 1080, height: 640, revision: 3,
    places: [{ id: 'shop', name: 'Shop', kind: 'house', x: 80, y: 60, w: 32, d: 12, angle: 8, roof: 'red' }],
    cottages: [], fields: [], hills: [], groves: [], roads: [], notes: 'fixture-secret' }
  const text = json(district)
  put(dir, 'source.json', text)
  assert.throws(() => recover(dir, diff), /Footprints/)
  unlinkSync(join(dir, 'visit.json'))
  const planned = claude(dir, diff)
  const saved = codex(dir, { action: 'copy', approval: planned.copyApproval })
  assert.equal(saved.report.diff.geography, 'footprints-only')
  assert.doesNotMatch(json(saved), privateText)
  assert.equal(read(dir, 'source.json'), text)
  const pair = JSON.parse(read(dir, 'successor'))
  assert.equal(pair.visit, null)
  assert.equal(JSON.parse(pair.edition).world.start, null)
  assert.doesNotMatch(pair.edition, /fixture-secret/)
  assert.throws(() => cli(dir, replay), /guided visit/)
  assert.equal(recover(dir, status).selected, 'original')
})
