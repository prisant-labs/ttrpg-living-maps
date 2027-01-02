import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { readRecords } from '../scripts/acceptance.mjs'
import { preview } from '../engine/settlements/detail-edition.mjs'
import { assess, policiesFor } from '../scripts/eligibility.mjs'
import {angledHall} from '../examples/angled-hall.mjs'
import {shallowHall} from '../examples/shallow-hall.mjs'
import {legacyPorts} from '../examples/port-rehearsal.mjs'
import {porchFixture} from '../engine/settlements/porch/fit.mjs'
import {digest} from '../engine/settlements/guided-recovery.mjs'
import {route} from '../engine/settlements/model.mjs'

const records = readRecords()
const policies = await policiesFor(records)
const source = path => readFileSync(path, 'utf8')
const port = source('examples/port-settlement.json')
const awning = source('tests/fixtures/ravine/awning.json')
const district = {
  name: 'Smithy', units: 'relative', width: 1080, height: 640, revision: 2,
  places: [{ id: 'inn', name: 'Bell', kind: 'inn', x: 180, y: 64, w: 30, d: 16, angle: 0, roof: 'slate' }],
  roads: [], fields: [], hills: [], groves: [], cottages: [], notes: 'Private draft'
}

test('every registered capability recognizes an example and rejects a near miss', async () => {
  const study=preview(JSON.parse(port))
  study.props.push({kind:'well',x:0,y:0,z:0,angle:0})
  const examples = {
    'articulated-flight': [JSON.stringify({version:'flight/1', units:'ft', space:'outdoor', clock:'scene',
      count:8, x:90, z:-80, altitude:72, highestRoof:40, radius:68}), {highestRoof:51}, 'preview-copy'],
    'rainward-port-copy':[JSON.stringify(legacyPorts()[0]),{formatVersion:2},'convert-copy'],
    'rainward-roof':[JSON.stringify({world:angledHall(),site:'guild',after:'clay'}),{site:'missing'},'author-review'],
    'rainward-front':[JSON.stringify(angledHall()),{version:0},'preview-copy'],
    'rainward-landing':[JSON.stringify({world:angledHall(),site:'guild'}),{site:'missing'},'gm-review'],
    'rainward-profiles':[JSON.stringify({world:angledHall(),seed:31}),{seed:null},'author-review'],
    'rainward-windows':[JSON.stringify({world:angledHall(),doorId:'hall-south'}),{doorId:'missing'},'gm-review'],
    'rainward-stone-courses':[JSON.stringify({world:angledHall(),doorId:'hall-south',seed:31}),{seed:-1},'author-review'],
    'rainward-current':[JSON.stringify(angledHall()),JSON.parse(source('examples/trindle-chalk.json')),'preview-copy'],
    'rainward-cistern':[JSON.stringify({world:angledHall(),site:'guild',alternate:true}),{site:'missing'},'author-review'],
    'rainward-sill':[JSON.stringify({world:angledHall(),aperture:{site:'guild',id:'hall-south',width:2,height:2.3,units:'m'}}),
      {aperture:{}},'gm-review'],
    'rainward-lift':[JSON.stringify({rail:[{x:0,z:0,y:1},{x:0,z:0,y:12}],yaw:0,units:'ft'}),{yaw:null},'gm-review'],
    'rainward-cavern':[JSON.stringify({layout:{sluices:['one','two'],floors:[{id:'rock',x:0,z:0,y:0,w:20,d:14,thickness:.5}],
      channels:[{samples:[{x:0,z:-6,y:.08,width:2},{x:0,z:6,y:.08,width:2}],rise:{one:.24,two:.15}}]},
      sluices:{one:0,two:0},point:{level:'rock',x:0,z:0,eye:1.55}}),{sluices:{}},'gm-review'],
    'rainward-measured-floors':[JSON.stringify(shallowHall()),{measured:null},'author-review'],
    'settlement-styles':[port,{version:0},'preview-copy'],
    'surface-library':[port,{version:0},'preview-copy'],
    'study-edition':[JSON.stringify(study),{runtime:'unknown'},'preview-copy'],
    'weather-light':[port,{version:0},'gm-review'],
    'vernacular-buildings':[port,{version:0},'author-review'],
    'market-props':[JSON.stringify(study),{props:[]},'author-review'],
    'free-walk':[port,{version:0},'gm-review'],
    'working-doors':[port,{version:0},'gm-review'],
    'upper-room':[port,{version:0},'gm-review'],
    'quench-cut-workshop': [awning, { survey: { cfg: {} } }, 'preview-copy'],
    'settlement-survey': [port, { version: 999 }, 'preview-copy'],
    'district-footprints': [JSON.stringify(district), { units: 'feet' }, 'author-review']
  }
  for(const id of ['verified-surround','baked-relief','scanned-stone'])examples[id]=[port,{version:0},'author-review']
  for(const id of ['sky-reflections','hardware-surface','contact-shade','edge-smoothing','exposure-lift','lantern-glow'])
    examples[id]=[port,{version:0},'preview-copy']
  for(const id of ['standing-clearance','floor-sheets','seasonal-ground','rehearsal-recovery'])
    examples[id]=[port,{version:0},'gm-review']
  const a={site:'gate',id:'hall',edition:'gate-v1',floor:'ground',x:4,y:5,units:'m',scale:'reference',
    bearing:90,to:'pier',target:'end',targetEdition:'pier-v1',reverse:'both',visibility:'arrival'}
  const b={...a,site:'pier',id:'end',edition:'pier-v1',targetEdition:'gate-v1',to:'gate',target:'hall'}
  examples['reciprocal-passage']=[JSON.stringify([a,b]),{},'gm-review']
  const edition=source('examples/trindle-chalk.json'),survey=JSON.parse(edition)
  for(const name of ['tracks','contours'])examples['rainward-'+name]=[edition,{version:0},'preview-copy']
  const target=survey.targets[0]
  const visit=JSON.stringify({format:'guided-visit/1',party:'red',edition:digest(edition),target,
    metres:0,closed:[],path:route(survey,target).map(n=>n.id),known:[survey.start],blackout:true})
  const ends=[a,b].map(p=>({portal:{...p,scale:'measured'},route:[[0,0,p.y],[8,0,p.y]],stair:null}))
  examples['rainward-visit']=[JSON.stringify({edition,visit}),{visit:'{}'},'convert-copy']
  examples['rainward-paired']=[JSON.stringify({version:1,id:'gate',ends}),{ends:[]},'gm-review']
  examples['rainward-porch']=[JSON.stringify({survey,doorId:'loomDoor',dimensions:porchFixture()}),{dimensions:null},'author-review']
  for(const key of ['survey','floors'])examples['rainward-'+key]=[edition,{version:0},'preview-copy']
  for(const key of ['terrain','water','wet-routes','drainage','ecology','shelter'])
    examples['rainward-'+key]=[JSON.stringify(angledHall()),{version:0},'preview-copy']
  if (records['docs/acceptance/presentation.json']) {
    const { edition, features } = await import('../engine/presentation/contract.mjs')
    examples['table-presentation'] = [JSON.stringify({
      id: 'inn', version: edition, features, profile: 'inn', view: 'scene', sheets: [{ key: 'inn', title: 'Inn' }]
    }), { sheets: [] }, 'gm-review']
    examples['rainward-player']=[JSON.stringify({map:JSON.parse(examples['table-presentation'][0]),
      reviewedSheet:'inn',maskReviewed:true,dedicatedCanvas:true}),{maskReviewed:false},'gm-review']
    examples['field-styles']=[JSON.stringify({map:JSON.parse(examples['table-presentation'][0]),reviewedHost:true}),
      {reviewedHost:false},'gm-review']
  }
  assert.deepEqual([...policies.keys()].sort(), Object.keys(examples).sort())
  for (const [id, [text, change, action]] of Object.entries(examples)) {
    const results = assess(policies, text)
    const match = results.find(r => r.id === id)
    assert.equal(match.eligible, true, id)
    assert.equal(match.next, action, id)
    assert.ok(!JSON.stringify(results).includes('Private draft'))
    const damaged = JSON.stringify({ ...JSON.parse(text), ...change })
    const failed = assess(policies, damaged).find(r => r.id === id)
    assert.equal(failed.eligible, false)
    assert.equal(failed.next, 'keep-original')
    assert.ok(failed.reason && failed.rollback)
  }
})

test('an otherwise clear survey without a reachable destination cannot offer traversal',()=>{
  for(const targets of [[],['lonely']]){
    const world=JSON.parse(port)
    world.nodes.push({id:'lonely',name:'Isolated',x:world.nodes[0].x,y:0,z:world.nodes[0].z})
    const report=assess(policies,JSON.stringify({...world,targets}))
    assert.equal(report.find(r=>r.id==='surface-library').eligible,true)
    for(const key of ['free-walk','working-doors','upper-room'])
      assert.equal(report.find(r=>r.id===key).eligible,false)
  }
})

test('a printable inferred footprint cannot authorize a missing or inconsistent measured room',()=>{
  const {world,measured}=shallowHall()
  const key='rainward-measured-floors'
  const evaluate=input=>assess(new Map([[key,policies.get(key)]]),JSON.stringify(input))[0]
  assert.equal(evaluate({world,measured}).next,'author-review')
  assert.equal(evaluate(world).next,'keep-original')
  for(const patch of [{site:'missing'},{w:1},{openings:[]},{stair:{...measured.stair,steps:1}},
   {furniture:[{...measured.furniture[0],x:500}]}]){
    const answer=evaluate({world,measured:{...measured,...patch}})
    assert.equal(answer.next,'keep-original')
    assert.match(answer.reason,/door alignment/)
    assert.match(answer.rollback,/original atlas/)
  }
})

test('legacy drawings with unknown version or format markers stay with the original', () => {
  for (const marker of [{ version: 999 }, { format: 'foreign' }, { version: null }]) {
    const results = assess(policies, JSON.stringify({ ...district, ...marker }))
    assert.equal(results.find(r => r.id === 'district-footprints').next, 'keep-original')
  }
})

test('legacy flood saves, incomplete and malformed inputs never authorize upgrades', () => {
  for (const input of [source('tests/fixtures/ravine/high-tide.json'), '{}', '{private', null]) {
    assert.ok(assess(policies, input).every(r => !r.eligible && r.next === 'keep-original'))
  }
})

test('a missing policy, unsafe action, untested claim or incomplete instructions fail acceptance', async () => {
  const record = { 'docs/acceptance/settlements.json': records['docs/acceptance/settlements.json'] }
  const p = policies.get('settlement-survey')
  await assert.rejects(policiesFor({ 'docs/acceptance/unregistered.json': {} }), /unregistered/)
  await assert.rejects(policiesFor(record, () => []), /needs an eligibility/)
  await assert.rejects(policiesFor(record, () => [p, p]), /unique/)
  for (const key of ['requires', 'blocked', 'rollback', 'accepts', 'id', 'test', 'adoption']) {
    await assert.rejects(policiesFor(record, () => [{ ...p, [key]: undefined }]))
  }
  await assert.rejects(policiesFor(record, () => [{ ...p, adoption: 'automatic' }]), /explicit/)
  await assert.rejects(policiesFor(record, () => [{ ...p, test: 'tests/ravine-light.test.mjs' }]), /matching/)
})

test('the command reports eligibility without changing the saved bytes', () => {
  const file = 'examples/port-settlement.json'
  const report = JSON.parse(execFileSync(process.execPath, ['scripts/check-map.mjs', file], { encoding: 'utf8' }))
  assert.deepEqual(report, assess(policies, port))
  assert.equal(source(file), port)
})
