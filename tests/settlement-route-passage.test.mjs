import test from 'node:test'
import assert from 'node:assert/strict'
import {advancePassage, readPassage, readPassageVisit} from '../engine/settlements/route-passage.mjs'

function end(site, to, x, y, bearing, route, stair = null) {
  return {portal:{site, to, id:site+'-gate', target:to+'-gate', edition:site+'-2',
    targetEdition:to+'-2', floor:'deck', x, y, bearing, units:'m', scale:'measured',
    visibility:'arrival', reverse:'both'}, route, stair}
}
function bridge() {
  return {version:1, id:'river', ends:[
    end('quay','tower',4,0,270,[[0,0,0],[8,0,0]]),
    end('tower','quay',2,1,0,[[2,0,1],[2,0,3],[2,3,8],[4,3,8]],
      {from:'deck',to:'loft',segment:1,rise:3,steps:16})
  ]}
}
function ridge() {
  return {version:1, id:'ridge', ends:[
    end('slope','mine',-6,-2,45,[[-9,0,-5],[-6,0,-2]]),
    end('mine','slope',0,3,180,[[0,0,3],[0,0,5],[2,0,10]])
  ]}
}
const encode = JSON.stringify
const read = pair => readPassage(encode(pair))
const enter = {type:'enter',party:'red',revision:0,site:'quay',event:'1'.repeat(32),
  outside:'f'.repeat(64),inside:'a'.repeat(64)}
function run(pair, before, action) {
  const prior = before && encode(before)
  const after = advancePassage(pair, prior, action)
  assert.deepEqual(readPassageVisit(pair, action.party, encode(after)), after)
  assert.equal(before && encode(before), prior)
  return after
}

test('Passage reader retains different local frames and rejects broken arrivals', () => {
  for (const pair of [bridge(),ridge()]) assert.deepEqual(read(pair), pair)
  for (const mutate of [
    p => p.version++, p => p.ends.pop(), p => p.ends[1].portal.site = 'quay',
    p => p.ends[0].portal.y += 0.01, p => p.ends[1].portal.targetEdition = 'old',
    p => p.ends[0].portal.reverse = 'out', p => p.ends[1].portal.visibility = 'discovery',
    p => p.ends[0].portal.bearing = 360, p => delete p.ends[1].portal.units,
    p => p.ends[1].stair.steps = 0, p => p.ends[1].stair.to = 'deck',
    p => p.ends[1].stair.segment++, p => p.ends[1].route[2][1]++,
    p => p.ends[1].stair = null, p => p.ends[1].note = 'private',
    p => p.ends[1].route[1] = p.ends[1].route[0]
  ]) {
    const pair = bridge()
    mutate(pair)
    const before = encode(pair)
    assert.throws(() => read(pair))
    assert.equal(encode(pair), before)
  }
  for (const text of ['{','null','[]',42]) assert.throws(() => readPassage(text))
})

test('A round trip survives interruption, independently for two parties on each layout', () => {
  for (const pair of [bridge(), ridge()]) for (const party of ['red','blue']) {
    const [a,b] = pair.ends.map(end => end.portal.site)
    const first = {...enter, party, site:a}
    const pending = run(pair,null,first)
    const inside = run(pair,pending,{...first,revision:1,type:'receive',site:b})
    const leave = {...first,site:b,revision:2,type:'leave',inside:'c'.repeat(64),event:'2'.repeat(32)}
    const returning = run(pair,inside,leave)
    const home = run(pair,returning,{...leave,site:a,revision:3,type:'receive'})
    assert.equal(home.phase,'home')
    assert.equal(home.event,null)
    assert.equal(home.visit,first.event)
    assert.throws(() => run(pair,home,{...first,revision:4}))
    assert.equal(run(pair,home,{...first,event:'3'.repeat(32),revision:4}).phase,'entering')
  }
})

test('Wrong party, site, ticket, changed geography, stale saves and duplicate receipts fail closed', () => {
  const pair = bridge()
  const pending = run(pair,null,enter)
  const receive = {...enter,type:'receive',site:'tower',revision:1}
  const inside = run(pair,pending,receive)
  const leave = {...enter,type:'leave',site:'tower',revision:2,event:'2'.repeat(32)}
  const returning = run(pair,inside,leave)
  const back = {...leave,site:'quay',type:'receive',revision:3}
  const home = run(pair,returning,back)
  for (const [record,action] of [[pending,receive],[inside,leave],[returning,back]]) {
    for (const change of [{party:'blue'},{revision:0},{outside:'e'.repeat(64)},
      {site:'elsewhere'},{event:'invalid'},{note:'secret'},{type:'resume'}])
      assert.throws(() => run(pair,record,{...action,...change}))
  }
  assert.throws(() => run(pair,inside,{...enter,revision:2}))
  assert.throws(() => run(pair,inside,{...receive,revision:2}))
  assert.throws(() => run(pair,returning,{...back,inside:'b'.repeat(64)}))
  assert.throws(() => run(pair,returning,{...back,event:enter.event}))
  assert.throws(() => run(pair,home,{...back,revision:4}))
  for (const change of [{version:2},{phase:'unknown'},{revision:-1},{visit:null},{event:null}])
    assert.throws(() => readPassageVisit(pair,'red',encode({...pending,...change})))
  for (const mutate of [
    p => p.ends[0].portal.bearing++, p => p.ends[1].stair.steps++,
    p => p.ends[1].route[0][1]++, p => p.ends[0].portal.x++
  ]) {
    const changed = bridge()
    mutate(changed)
    assert.throws(() => run(changed,returning,back))
  }
})
