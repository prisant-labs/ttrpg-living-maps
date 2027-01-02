import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {legacyPorts,previewPort,applyCopy} from '../examples/port-rehearsal.mjs'
import {fromPort} from '../examples/settlements.mjs'

for (const old of legacyPorts()) {
  test(old.name+' stays intact across inspection, reopening and reversal',()=>{
    const before = JSON.stringify(old)
    assert.throws(()=>fromPort(old))
    const preview = previewPort(old)
    assert.deepEqual(preview.roofs,old.sites.map(s=>[s.id,s.roofMaterial]))
    assert.equal(preview.waypoints,8)
    assert.equal(JSON.stringify(old),before)
    const {city,rollback} = applyCopy(old,preview.approval)
    assert.equal(fromPort(city).id,old.key)
    assert.equal(Object.hasOwn(fromPort(city),'annotations'),false)
    assert.deepEqual(city.annotations,old.annotations)
    assert.deepEqual(city.route,old.walk)
    assert.equal(JSON.stringify(rollback(JSON.parse(JSON.stringify(city)))),before)
    city.annotations.changed = true
    assert.throws(()=>rollback(city),/Migration result changed/)
    assert.equal(JSON.stringify(old),before)
  })

  test(old.name+' refuses stale approvals and unsupported inputs',()=>{
    const {approval} = previewPort(old)
    assert.throws(()=>applyCopy(old),/Preview/)
    assert.throws(()=>applyCopy({...old,annotations:{}},approval),/Preview/)
    assert.throws(()=>applyCopy({...old,revision:2},approval),/first-revision/)
    assert.throws(()=>previewPort({...old,route:old.walk}),/conflicting/)
    assert.throws(()=>previewPort({...old,bridge:{...old.bridge,y:12}}))
  })
}

test('port command previews by default and accepts only the matching copy command',()=>{
  const run = (...args)=>spawnSync(process.execPath,['examples/port-rehearsal.mjs',...args],
    {cwd:new URL('../',import.meta.url),encoding:'utf8'})
  const preview = run()
  assert.equal(preview.status,0,preview.stderr)
  assert.doesNotMatch(preview.stdout,/rollback verified/)
  const commands = preview.stdout.split(/\r?\n/).filter(s=>s.startsWith('node ')).map(s=>s.split(' ').slice(2))
  assert.equal(commands.length,2)
  for (const cmd of commands) {
    const applied = run(...cmd)
    assert.equal(applied.status,0,applied.stderr)
    assert.match(applied.stdout,/bridge closure verified · exact rollback verified/)
  }
  for (const args of [['--apply-copy','wick',commands[0][2]],['--apply-copy','sedge'],
    ['--apply-copy','unknown',commands[1][2]],['--apply'],[...commands[1],'extra']]) {
    const refused = run(...args)
    assert.equal(refused.status,1)
    assert.equal(refused.stdout,'')
  }
})
