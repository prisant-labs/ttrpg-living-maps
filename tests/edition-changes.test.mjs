import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {angledHall} from '../examples/angled-hall.mjs'
import {fromPort} from '../examples/settlements.mjs'
import {open, route, save} from '../engine/settlements/model.mjs'
import {edition,proposeRoof,applyRoof,undoRoof,portEditions} from '../engine/settlements/edition-changes.mjs'

const wire = data => JSON.parse(JSON.stringify(data))
const reorder = row => Object.fromEntries(Object.entries(row).reverse())
const other = roof => roof === 'clay' ? 'verdigris' : 'clay'
const chalk = open(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url),'utf8'))
function invalidProof(receipt,forward,backward) {
  for (const bad of [null,{},[],{...receipt,op:'extra'},...Object.keys(receipt).flatMap(key=>{
    const absent = wire(receipt)
    delete absent[key]
    return [absent,{...receipt,[key]:null}]
  })]) {
    assert.throws(()=>forward(bad))
    assert.throws(()=>backward(bad))
  }
}

for (const [world,site] of [[angledHall(),'guild'],[chalk,'skyloom']]) {
  test(world.name+' keeps route, doors and rotations through portable stacked edits',()=>{
    const before = wire(world), base = edition(world), stack = []
    let current = base
    for (let i=0;i<8;i++) {
      const roof = current.world.sites.find(s=>s.id===site).roof
      const receipt = wire(proposeRoof(current,site,other(roof)))
      const next = applyRoof(reorder(current),reorder(receipt))
      assert.equal(next.revision,i+2)
      assert.deepEqual(undoRoof(wire(next),receipt),current)
      assert.deepEqual(open(save(next.world)),next.world)
      for (const target of world.targets) assert.deepEqual(route(next.world,target),route(world,target))
      assert.throws(()=>applyRoof(next,receipt))
      assert.throws(()=>undoRoof(current,receipt))
      stack.push(receipt)
      current = wire(next)
    }
    assert.throws(()=>undoRoof(current,stack[0]))
    while (stack.length) current = undoRoof(current,stack.pop())
    assert.deepEqual(current,base)
    assert.deepEqual(world,before)
  })

  test(world.name+' rejects stale source, modified receipt, changed result and locks',()=>{
    const current = edition(world)
    const oldRoof = world.sites.find(s=>s.id===site).roof
    const receipt = proposeRoof(current,site,other(oldRoof))
    const next = applyRoof(current,receipt)
    invalidProof(receipt,r=>applyRoof(current,r),r=>undoRoof(next,r))
    assert.throws(()=>applyRoof(current,{...receipt,after:'slate'}))
    for (const after of [oldRoof,'tin',null]) assert.throws(()=>proposeRoof(current,site,after))
    const locked = wire(world)
    locked.sites.find(s=>s.id===site).locked = true
    assert.throws(()=>proposeRoof(edition(locked),site,other(oldRoof)))
    assert.throws(()=>proposeRoof(edition(world,Number.MAX_SAFE_INTEGER),site,other(oldRoof)))
    next.world.name += ' changed'
    assert.throws(()=>undoRoof(next,receipt))
    current.world.name += ' changed'
    assert.throws(()=>applyRoof(current,receipt))
    assert.equal(world.name,locked.name)
  })
}

// Small synthetic port matching the released projection contract.
const source = {
  key:'receipt-control',name:'Receipt control',revision:1,units:'illustrative metres',
  axes:'x east, z south, y elevation',
  terraces:[
    {west:-32,east:32,north:-6,south:24,y:3},
    {west:-32,east:32,north:-32,south:-6,y:12},
    {west:-32,east:32,north:-52,south:-32,y:24}
  ],
  channel:{west:-5,east:5,head:-32,mouth:24,level:0},
  bridge:{id:'crossing',name:'Arch',west:-6,east:6,z:18,width:5,y:3},
  stair:{name:'Steps',width:4,meta:{title:'Steps'}},door:{site:'hotel',x:18,z:10,width:2.6},
  route:[[-19,12,-11],[-19,12,-6],[-19,3,6],[-19,3,18],[0,3,18],[18,3,18],[18,3,10],[18,3,4]],
  sites:[{id:'hotel',name:'Inn',x:18,z:4,y:3,w:14,d:12,floors:2,type:'inn',roof:'verdigris',extras:[1]}],
  story:JSON.parse('{"__proto__":{"local":true},"tags":["灯",false,null]}')
}
const ports = portEditions(fromPort)

test('explicit preview, rejection, acceptance and exact rollback preserve extensions and the reader gate',()=>{
  const old = ports.legacy(source), snapshot = wire(old)
  assert.throws(()=>fromPort(old))
  const preview = ports.previewMigration(old)
  assert.equal(preview.from,1)
  assert.equal(preview.to,2)
  assert.deepEqual(preview.city,source)
  preview.city.sites[0].extras.push(2)
  assert.deepEqual(ports.rejectMigration(old),snapshot)
  const city = ports.migrate(old)
  assert.deepEqual(city,source)
  assert.deepEqual(ports.legacy(city),old)
  const archive = ports.open(city)
  const receipt = wire(archive.propose(city,'clay'))
  const edited = archive.apply(reorder(city),receipt)
  assert.equal(edited.revision,2)
  assert.equal(edited.sites[0].roof,'clay')
  assert.throws(()=>fromPort(edited))
  assert.throws(()=>ports.open(edited))
  assert.throws(()=>ports.rollbackMigration(edited,old))
  invalidProof(receipt,r=>archive.apply(city,r),r=>archive.undo(edited,r))
  const restored = archive.undo(edited,receipt)
  assert.deepEqual(ports.rollbackMigration(restored,old),snapshot)
  assert.deepEqual(fromPort(restored),fromPort(source))
  restored.stair.meta.title = 'changed'
  assert.throws(()=>ports.rollbackMigration(restored,old))
  assert.throws(()=>archive.apply(restored,receipt))
  edited.story.tags.push('changed')
  assert.throws(()=>archive.undo(edited,receipt))
  assert.deepEqual(old,snapshot)
})

test('ambiguous migration, projected geometry errors and lossy data fail closed',()=>{
  const old = ports.legacy(source)
  const bad = [null,source,{...old,route:[]},{...old,formatVersion:2},{...old,revision:2},
    {...old,bridge:{...old.bridge,y:99}},{...old,walk:old.walk.toReversed()},
    {...old,sites:[{...old.sites[0],roof:'clay'}]},{...old,sites:[{}]}]
  for (const item of bad) assert.throws(()=>ports.migrate(item))
  assert.throws(()=>ports.legacy({...source,walk:[]}))
  assert.throws(()=>ports.legacy({...source,formatVersion:2}))
  const cycle = {}
  cycle.self = cycle
  let invoked = false
  const accessor = {get extra(){invoked=true}}
  const hidden = Object.defineProperty({},'hidden',{value:1})
  for (const value of [undefined,NaN,Infinity,-0,Symbol(),new Date(),cycle,Array(2),accessor,hidden]) {
    assert.throws(()=>ports.migrate({...old,value}))
  }
  assert.equal(invoked,false)
})
