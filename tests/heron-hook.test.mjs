import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSession, restoreSession, review, evening, depart, arrive, sha256 } from '../engine/heron-hook/exchange.mjs'
import { sampleRoom, sampleReturn, furnish } from '../experiments/heron-hook/room.mjs'

const fixture = name => readFileSync(new URL('../experiments/heron-hook/'+name,import.meta.url))
const street = fixture('street.json'), link = fixture('link.json')
const original = Buffer.from(JSON.stringify(sampleRoom()))
const {format,placeId,buildingId,placeRevision,placeSha256,mapId,mapSha256} = JSON.parse(link)
const enter = {format,placeId,buildingId,placeRevision,placeSha256,mapId,mapSha256,
  kind:'enter',tripId:'visit-one',levelId:'labs_floor_0',portalId:'inn-front',sessionDay:1,minuteOfDay:1140}
const back = {...enter,kind:'return',portalId:'inn-kitchen',savedMapSha256:mapSha256}
const receipt = Buffer.from(JSON.stringify(back))
const bytes = obj => Buffer.from(JSON.stringify(obj))
const clone = obj => JSON.parse(JSON.stringify(obj))
const clear = () => true
const toFront = bytes({...back,portalId:'inn-front'})
const start = () => createSession(street,link,original)
const trip = async () => depart(review(await start(),'approved'),enter.tripId)
const revise = (source,change) => {
  const data = JSON.parse(source)
  change(data)
  return bytes(data)
}
const edited = revise(original,map => {
  map.levels[1].objects.find(o => o.typeId === 'bed').props.label = 'The blue canopy'
  map.levels[1].cells[8][4].note = 'Private "k": clue by the bed'
})
const returned = async (state,map,portalId='inn-kitchen') =>
  bytes({...state.pending, kind:'return',portalId,savedMapSha256:await sha256(map)})

test('unaltered fixtures produce exact v1 entry, preserve raw bytes and consume kitchen return once',async () => {
  const state = await trip()
  assert.deepEqual(state.pending,enter)
  assert.deepEqual(Buffer.from(state.map),original)
  const prior = clone(state)
  const result = await arrive(state,receipt,original,id => id === 'inn-kitchen')
  assert.deepEqual(state,prior)
  assert.equal(result.pending,null)
  assert.equal(result.lastPortal,'inn-kitchen')
  assert.deepEqual(result.consumed,[enter.tripId])
  await assert.rejects(arrive(result,receipt,original,clear),/consumed/)
  assert.throws(() => depart(result,enter.tripId),/used/)
  assert.notEqual(depart(result).pending.tripId,depart(result).pending.tripId)
})

test('only pinned original bytes and exact link geometry can start the first trip',async () => {
  await assert.rejects(createSession(Buffer.concat([street,Buffer.from('\n')]),link,original),/street/)
  await assert.rejects(createSession(street,link,Buffer.concat([original,Buffer.from('\r\n')])),/original/)
  await assert.rejects(createSession(street,link,edited),/original/)
  for (const change of [
    l => l.portals[1].edge = [5,5,'w'], l => l.portals[1].wall = 'n',
    l => l.portals[1].status = 'confirmed', l => l.portals[1].outside = [2,8],
    l => l.neighbor.wall = 's', l => l.building.center[0]++, l => l.ground.bounds[3]++,
    l => l.units = 'meters', l => l.buildingId = 'heron-stable',
    l => l.extra = 'private', l => delete l.ground.levelId
  ]) await assert.rejects(createSession(street,revise(link,change),original),/Link/)
})

test('proposed or declined kitchen refuses a return, main door remains available',async () => {
  for (const approval of ['proposed','declined']) {
    const state = depart(review(await start(),approval),enter.tripId)
    assert.throws(() => review(state,'approved'),/pending/)
    assert.throws(() => evening(state,2,true),/pending/)
    assert.throws(() => depart(state),/pending/)
    await assert.rejects(arrive(state,receipt,original,clear),/approved/)
    const next = await arrive(state,toFront,original,id => id === 'inn-front')
    assert.equal(next.lastPortal,'inn-front')
    assert.equal(next.approval,approval)
  }
})

test('changed upstairs accepted only on commit, reopened bytes drive the next trip, lock is temporary',async () => {
  const originalTrip = await restoreSession(clone(await trip()))
  const savedBytes = Buffer.concat([edited,Buffer.from('\r\n')])
  const reply = await returned(originalTrip,savedBytes)
  const candidate = await arrive(originalTrip,reply,savedBytes,clear)
  assert.deepEqual(Buffer.from(originalTrip.map),original)
  assert.deepEqual(originalTrip.pending,enter)
  const accepted = await restoreSession(clone(candidate))
  assert.deepEqual(Buffer.from(accepted.map),savedBytes)
  assert.match(accepted.map,/blue canopy/)
  const second = depart(evening(accepted,2,true),'night-two')
  assert.equal(second.pending.sessionDay,2)
  assert.equal(second.pending.mapSha256,await sha256(savedBytes))
  assert.equal(second.link.mapSha256,enter.mapSha256)
  await assert.rejects(arrive(second,await returned(second,savedBytes),savedBytes,clear),/locked/)
  const out = await arrive(second,await returned(second,savedBytes,'inn-front'),savedBytes,clear)
  const reset = evening(out,1)
  assert.equal(reset.locked,false)
  assert.equal(reset.approval,'approved')
  assert.deepEqual(Buffer.from(reset.map),savedBytes)
  assert.deepEqual((await start()).consumed,[])
})

test('reject stale, ambiguous and unsafe receipts without consuming departure, then recover',async () => {
  const state = await trip()
  for (const [key,value] of Object.entries({
    format:'heron-hook/2', kind:'enter', placeId:'larkweir', placeRevision:2,
    placeSha256:'a'.repeat(64), buildingId:'heron-stable', mapId:'LABS_HERON',
    levelId:'labs_floor_1', tripId:'other', sessionDay:2, minuteOfDay:1141,
    portalId:'inn-internal', mapSha256:enter.mapSha256.toUpperCase(),
    savedMapSha256:'b'.repeat(64), metadata:{ secret:'private' }
  })) await assert.rejects(arrive(state,bytes({...back,[key]:value}),original,clear),undefined,key)
  for (const key of Object.keys(back)) {
    const missing = {...back}
    delete missing[key]
    await assert.rejects(arrive(state,bytes(missing),original,clear))
  }
  await assert.rejects(arrive(state,Buffer.from(receipt.toString().replace('{','{"placeId":"other",')),original,clear),/Duplicate/)
  await assert.rejects(arrive(state,Buffer.alloc(20000),original,clear),/oversized/)
  await assert.rejects(arrive(state,Buffer.from([0xff]),original,clear),/UTF-8/)
  await assert.rejects(arrive(state,receipt,edited,clear),/bytes/)
  for (const blocked of [() => false, () => undefined, undefined, async () => true])
    await assert.rejects(arrive(state,receipt,original,blocked),/blocked/)
  assert.deepEqual(state,await trip())
  assert.equal((await arrive(state,receipt,original,clear)).lastPortal,'inn-kitchen')
})

test('a matching saved digest cannot authorize invalid floors, altered exterior, blocked approaches or a missing start',async () => {
  const state = await trip()
  for (const change of [
    (g,u,m) => m.id = 'different', (g,u,m) => m.levels.reverse(), (g,u,m) => m.gridFeetPerCell = 10,
    g => g.id = 'foreign', g => g.width = 150000, g => g.cells[0].pop(),
    g => g.edges = g.edges.filter(e => e.y !== 9 || e.x !== 2),
    g => g.edges.find(e => e.y === 9 && e.x === 2).state = 'locked',
    g => g.edges.find(e => e.type === 'door' && e.x === 7).variant = 'wood',
    g => Object.assign(g.edges[0],{ type:'door',variant:'wood',state:'closed' }),
    g => g.edges.push({...g.edges[0]}), g => g.cells[9][2].passable = false,
    g => g.objects.find(o => o.typeId === 'player_start').x++,
    g => Object.assign(g.objects[0],{ x:7,y:3 }),
    g => g.objects[0].x = 2.25, g => g.objects[0].rotation = 55,
    (g,u) => u.objects.find(o => o.typeId === 'stairs_down').props.linkedLevelId = 'other',
    (g,u) => u.cells[0][0] = g.cells[0][0], (g,u) => u.edges[0].side = 's',
    (g,u) => u.objects[0].id = g.objects[0].id
  ]) {
    const file = revise(original,m => change(m.levels[0],m.levels[1],m))
    await assert.rejects(arrive(state,await returned(state,file),file,clear),undefined,change.toString())
  }
  assert.deepEqual(state,await trip())
})

test('private save reopening checks pending identity, approval, history and accepted map bytes',async () => {
  const state = await trip()
  for (const change of [
    s => s.approval = 'unchecked', s => s.pending.mapSha256 = 'e'.repeat(64),
    s => s.pending.day = 2, s => s.pending.portalId = 'inn-kitchen',
    s => s.consumed = [s.pending.tripId], s => s.consumed = ['used','used'],
    s => s.map = edited.toString(), s => s.locked = 1, s => s.day = 3,
    s => s.link.portals[1].wall = 'n', s => s.other = 42
  ]) {
    const copy = clone(state)
    change(copy)
    await assert.rejects(restoreSession(copy))
  }
  assert.throws(() => depart({...state,pending:null},'../other'),/Invalid/)
})

test('separately reviewed five-foot move requires a fresh local pin, keeps upstairs, refuses prior revision',async () => {
  const first = await trip()
  const saved = await arrive(first,await returned(first,edited),edited,clear)
  const moved = revise(street,m => {
    m.revision = 2
    m.place.buildings.find(b => b.id === 'heron-and-hook').x = 541
  })
  const override = { placeRevision:2, placeSha256:await sha256(moved),
    building:{...saved.link.building,center:[541,344]} }
  const updated = bytes({...saved.link,...override})
  await assert.rejects(createSession(moved,updated,original))
  await assert.rejects(createSession(moved,link,original,override))
  const fresh = await createSession(moved,updated,original,override)
  assert.equal(fresh.approval,'proposed')
  const merged = {...saved,link:fresh.link,approval:fresh.approval}
  await assert.rejects(restoreSession(merged))
  await assert.rejects(restoreSession(saved,override))
  const next = depart(await restoreSession(merged,override),'after-move')
  assert.equal(next.pending.placeRevision,2)
  assert.equal(next.pending.placeSha256,override.placeSha256)
  assert.equal(next.pending.mapSha256,saved.mapSha256)
  const reply = await returned(next,edited,'inn-front')
  await assert.rejects(arrive(next,revise(reply,r => r.placeRevision=1),edited,clear))
  assert.equal((await arrive(next,reply,edited,clear)).map,saved.map)
})

test('Labs walkthrough retains furniture and recovers from a locked yard without a second departure',async () => {
  const first = await trip()
  const room = furnish(JSON.parse(first.map))
  const yard = await sampleReturn(first.pending,room,'inn-kitchen')
  const saved = await arrive(first,yard.receipt,yard.map,clear)
  const next = depart(evening(await restoreSession(saved),2,true),'visit-two')
  const upstairs = JSON.parse(next.map).levels[1].objects
  assert.equal(upstairs.find(o=>o.id==='east').props.label,'Blue canopy')
  assert.equal(upstairs.filter(o=>o.typeId==='round_rug').length,1)
  const blocked = await sampleReturn(next.pending,room,'inn-kitchen')
  await assert.rejects(arrive(next,blocked.receipt,blocked.map,clear),/locked/)
  const street = await sampleReturn(next.pending,room,'inn-front')
  const done = await arrive(next,street.receipt,street.map,clear)
  assert.equal(done.lastPortal,'inn-front')
  assert.equal(done.pending,null)
  assert.equal(done.map,saved.map)
  assert.equal(done.locked,true)
  assert.deepEqual(done.consumed,['visit-one','visit-two'])
})
