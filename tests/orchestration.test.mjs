import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { readRecords, requireCoverage, validateRecord } from '../scripts/acceptance.mjs'
import { build, validate } from '../scripts/progress.mjs'

const item = () => ({
  id:'bridge',name:'Bridge clearance',owner:'Engine',updated:'2026-12-30T10:00:00Z',
  session:'working',maturity:'experimental',engine:'candidate',ci:'unrun',
  publication:'https://example.org/bridge/',acceptance:'open',examples:['Orchard'],
  result:'Landing moves',limit:'One layout',next:'Try the street',links:{Survey:'checks.md'}
})
const check = row => validate({version:1,items:[row]}, link => link === 'checks.md')
const proof = (row,...keys) => { for (const key of keys) row.links[key] = 'checks.md' }

test('shared acceptance records name existing tests and all three guides', () => {
  const records = readRecords()
  for (const r of Object.values(records)) validateRecord(r)
  const r = records['docs/acceptance/quench-cut.json']
  assert.throws(()=>validateRecord({...r,tests:['tests/missing.test.mjs']}),/Missing test/)
  assert.throws(()=>validateRecord({...r,agent:'../untracked.md'}),/agent guide/)
  assert.throws(()=>validateRecord({...r,covers:['engine/']}),/bounded/)
  assert.throws(()=>validateRecord({...r,counterexample:''}),/counterexample/)
})

test('source changes require a matching record even for a second subsystem', () => {
  const r = readRecords()['docs/acceptance/quench-cut.json']
  requireCoverage(['engine/ravine/stage.mjs','studio/ravine.css'],[r])
  requireCoverage(['docs/ARCHITECTURE.md'],[])
  assert.throws(()=>requireCoverage(['studio/ravine.mjs'],[]),/acceptance/)
  assert.throws(()=>requireCoverage(['engine/ravine/stage.mjs','engine/geography/travel.mjs'],[r]),/travel/)
})

test('publication, review and archival confer no integration or support', () => {
  const r = item()
  check(r)
  r.session = 'archived'
  assert.throws(()=>check(r),/Wrap/)
  proof(r,'Wrap','Review')
  r.disposition='experiment'
  assert.throws(()=>check(r),/Archive/)
  proof(r,'Archive')
  check(r)
  r.maturity='verified'
  assert.throws(()=>check(r),/Tests/)
  proof(r,'Tests','Reuse')
  r.maturity='reusable'
  r.examples.push(' orchard ')
  assert.throws(()=>check(r),/two different/)
  r.examples[1]='Ravine'
  check(r)
  r.maturity='integrated'
  assert.throws(()=>check(r),/passing CI/)
  r.engine='main'
  r.ci='passed'
  assert.throws(()=>check(r),/revision/)
  r.revision='a'.repeat(40)
  proof(r,'Source','Main','CI')
  check(r)
  r.maturity='supported'
  assert.throws(()=>check(r),/acceptance/)
  r.acceptance='accepted'
  proof(r,'Acceptance','User guide','Technical guide','Agent guide')
  assert.throws(()=>check(r),/Compatibility/)
  proof(r,'Compatibility')
  check(r)
})

test('unassigned work, duplicate IDs, missing and unsafe links cannot render', () => {
  const r = item()
  assert.throws(()=>validate({version:1,items:[r,r]},()=>true),/duplicate/)
  assert.throws(()=>check({...r,owner:''}),/owner/)
  assert.throws(()=>check({...r,next:''}),/next/)
  for (const path of ['absent','javascript:alert(1)','//host/path','file:///etc','/path']) {
    assert.throws(()=>check({...r,links:{Source:path}}),/unsafe/)
  }
})

test('offline board rejects stale output and cannot insert HTML from working notes', () => {
  const dir = mkdtempSync(join(tmpdir(),'living-maps-'))
  try {
    const path = join(dir,'state.json')
    const r = item()
    r.name='</script><script>unwanted()'
    writeFileSync(join(dir,'checks.md'),'Walk verified')
    writeFileSync(path,JSON.stringify({version:1,items:[r]}))
    assert.equal(build(path),1)
    assert.equal(build(path,true),1)
    assert.ok(!readFileSync(join(dir,'index.html'),'utf8').includes(r.name))
    r.next='Check another route'
    writeFileSync(path,JSON.stringify({version:1,items:[r]}))
    assert.throws(()=>build(path,true),/out of date/)
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
})
