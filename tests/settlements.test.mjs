import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ashbell, dry, fromPort} from '../examples/settlements.mjs'
import {validate, route, edit, open, save} from '../engine/settlements/model.mjs'

const length = path => path.slice(1).reduce((sum,p,i) =>
  sum + Math.hypot(p.x-path[i].x,p.y-path[i].y,p.z-path[i].z),0)

// The port adapter is exercised on a compact control survey in CI.
// A maintainer can also compare against the source of a frozen projection.
const small = {
  key:'port-control', name:'Port control', revision:1, units:'illustrative metres', axes:'x east, z south, y elevation',
  terraces:[
    {west:-32,east:32,north:-6,south:24,y:3},
    {west:-32,east:32,north:-32,south:-6,y:12},
    {west:-32,east:32,north:-52,south:-32,y:24}
  ],
  channel:{west:-5,east:5,head:-32,mouth:24,level:0},
  bridge:{id:'crossing',name:'Arch',west:-6,east:6,z:18,width:5,y:3},
  stair:{name:'Steps',width:4}, door:{site:'hotel',x:18,z:10,width:2.6},
  route:[[-19,12,-11],[-19,12,-6],[-19,3,6],[-19,3,18],[0,3,18],[18,3,18],[18,3,10],[18,3,4]],
  sites:[{id:'hotel',name:'Inn',x:18,z:4,y:3,w:14,d:12,floors:2,type:'inn',roof:'verdigris'}]
}
const port = open(readFileSync(new URL('../examples/port-settlement.json',import.meta.url),'utf8'))
const vale = ashbell()
const hill = dry()

test('port projection requires complete dry foundations, allowing exact bank contact', () => {
  for (const side of [-1,1]) {
    const lot={...small.sites[0],id:'shed',type:'home',x:side*7,z:0,w:4,d:4}
    const place=change=>({...small,sites:[...small.sites,{...lot,...change}]})
    assert.equal(fromPort(place({})).sites.length,2)
    for (const bad of [{x:side*6.99},{x:0},{y:12},{z:-5},{x:side*31}]) {
      const raw=place(bad), before=structuredClone(raw)
      assert.throws(()=>fromPort(raw), /dry foundation/)
      assert.deepEqual(raw,before)
    }
    assert.equal(fromPort(place({})).sites.length,2)
  }
})

test('project a port without rewriting its survey or changing the stair distance', () => {
  const before = structuredClone(small)
  const projected = fromPort(small)
  assert.equal(length(route(projected,'inside')),83)
  assert.deepEqual(small,before)
  assert.equal(projected.sites.length,small.sites.length)
  assert.deepEqual(route(projected,'inside',[small.bridge.id]),[])
  assert.throws(() => fromPort({...small,units:'feet'}))
  assert.throws(() => fromPort({...small,revision:2}))
  assert.throws(() => fromPort({...small,formatVersion:1}))
  for (const change of [{locked:true},{angle:90}]) {
    assert.throws(() => fromPort({...small,sites:[{...small.sites[0],...change}]}))
  }
  assert.throws(() => fromPort({...small,route:small.route.toReversed()}))
  assert.equal(length(route(port,'inside')),83)
  assert.equal(port.sites.length,34)
  if (process.env.PORT_CONTROL) {
    const survey = JSON.parse(readFileSync(process.env.PORT_CONTROL,'utf8'))
    assert.deepEqual(fromPort(survey),port)
  }
})

test('routes agree with independent all-pairs distances under all bridge closures', () => {
  for (const world of [vale, hill, port]) {
    const keys = world.nodes.map(n => n.id)
    const bridges = world.edges.filter(e => e.kind === 'bridge')
    for (let mask=0; mask<2**bridges.length; mask++) {
      const closed = bridges.filter((e,i) => mask & (1<<i)).map(e => e.id)
      const costs = keys.map(a => keys.map(b => a===b ? 0 : Infinity))
      for (const edge of world.edges) {
        if (closed.includes(edge.id)) continue
        const i = keys.indexOf(edge.a), j = keys.indexOf(edge.b)
        costs[i][j] = costs[j][i] = length([world.nodes[i],world.nodes[j]])
      }
      for (let k=0; k<keys.length; k++) for (let i=0; i<keys.length; i++) for (let j=0; j<keys.length; j++) {
        costs[i][j] = Math.min(costs[i][j], costs[i][k]+costs[k][j])
      }
      for (const [i,start] of keys.entries()) for (const [j,end] of keys.entries()) {
        const path = route({...world,start},end,closed)
        if (!Number.isFinite(costs[i][j])) assert.deepEqual(path,[])
        else {
          assert.equal(path[0].id,start)
          assert.equal(path.at(-1).id,end)
          assert.ok(Math.abs(length(path)-costs[i][j]) < 1e-8)
          for (let n=1;n<path.length;n++) {
            const a = path[n-1].id, b = path[n].id
            assert.ok(world.edges.some(e => !closed.includes(e.id) &&
              ((e.a===a && e.b===b) || (e.a===b && e.b===a))))
          }
        }
      }
    }
  }
})

test('closures use the remaining bank, indoor turns follow door nodes, and the dry loop has no bridge', () => {
  assert.equal(vale.sites.length,36)
  assert.equal(hill.sites.length,19)
  assert.equal(hill.water.length,0)
  assert.ok(!hill.edges.some(e => e.kind === 'bridge'))
  assert.deepEqual(route({...vale,start:'hall-west'},'hall-south').map(n=>n.id),['hall-west','hall','hall-south'])
  assert.ok(route(vale,'hall',['high']).some(n => n.id==='low-west'))
  assert.ok(route(vale,'hall',['low']).some(n => n.id==='high-east'))
  assert.deepEqual(route(vale,'mill',['low','high']),[])
  assert.ok(route(vale,'forge',['low','high']).length)
  assert.throws(() => route(vale,'mill',['other']))
  assert.throws(() => route(hill,'mill'))
  const reordered = {...vale,edges:vale.edges.toReversed(),nodes:vale.nodes.toReversed()}
  assert.deepEqual(route(vale,'hall'),route(reordered,'hall'))
})

test('reproducible frontage generation preserves every surveyed entrance', () => {
  assert.deepEqual(ashbell(),ashbell())
  assert.notDeepEqual(ashbell(17).sites,ashbell(53).sites)
  for (const seed of [17,53,91]) for (const world of [ashbell(seed),dry(seed),port]) {
    for (const site of world.sites) {
      for (const other of world.sites) {
        if (site.id === other.id) continue
        assert.ok(Math.abs(site.x-other.x) >= (site.w+other.w)/2 ||
          Math.abs(site.z-other.z) >= (site.d+other.d)/2, site.id+' overlaps '+other.id)
      }
      for (const e of world.edges) {
        if (site.doors.includes(e.a) || site.doors.includes(e.b)) continue
        const a = world.nodes.find(n => n.id===e.a), b = world.nodes.find(n => n.id===e.b)
        // Independent broad clearance check along the sampled center line.
        const count = Math.ceil(length([a,b])*4)
        for (let i=0;i<=count;i++) {
          const dx = Math.abs(site.x-(a.x+(b.x-a.x)*i/count))
          const dz = Math.abs(site.z-(a.z+(b.z-a.z)*i/count))
          assert.ok(dx >= (site.w+e.width)/2 || dz >= (site.d+e.width)/2,
            world.id+' '+site.id+' obstructs '+e.id)
        }
      }
    }
  }
})

test('three places share round-trip edits without altering accepted geography', () => {
  for (const world of [vale,hill,port]) {
    const before = structuredClone(world)
    for (const site of world.sites.filter(s=>s.doors.length)) {
      for (const culture of ['elven','gnomish','dwarven']) {
        const next = edit(world,site.id,{culture,roof:'slate'})
        const copy = open(save(next))
        assert.deepEqual(copy,next)
        const changed = copy.sites.find(s=>s.id===site.id)
        assert.deepEqual(changed,{...site,culture,roof:'slate'})
        assert.deepEqual(route(copy,world.targets[0]),route(world,world.targets[0]))
      }
    }
    assert.deepEqual(world,before)
  }
})

test('reject unsupported saves, invalid geometry, unsafe labels and edits without changing the source', () => {
  const before = structuredClone(vale)
  for (const damage of [
    w=>w.version++, w=>w.nodes.push(w.nodes[0]), w=>w.edges[0].b='missing',
    w=>w.edges[0].a=w.edges[0].b, w=>w.edges[0].kind='portal',
    w=>w.nodes[0].x=Infinity, w=>w.water[0].width=0, w=>w.land[0].y=null,
    w=>w.sites[0].doors=['mill-door'], w=>w.sites[0].x++, w=>w.name='<b>Town</b>',
    w=>w.sites[0].floors=1e10, w=>w.edges[0].script='bad', w=>w.targets.push('unknown'),
    w=>w.sites=[], w=>w.edges.pop(), w=>w.edges[0].b='mill',
    w=>w.sites.find(s=>s.id==='house-1').z=139
  ]) {
    const bad = structuredClone(vale)
    damage(bad)
    assert.throws(() => open(JSON.stringify(bad)))
  }
  assert.throws(() => open(save(vale).slice(0,-1)))
  assert.throws(() => open(' '.repeat(1_000_001)))
  assert.throws(() => edit(vale,'guild',{x:1}))
  assert.throws(() => edit(vale,'guild',{roof:'unknown'}))
  assert.throws(() => edit(vale,'forge',{}))
  const locked = structuredClone(vale)
  locked.sites[0].locked = true
  assert.throws(() => edit(locked,'guild',{roof:'slate'}))
  const side = structuredClone(hill)
  side.nodes.find(n=>n.id==='yard').x=48
  side.nodes.find(n=>n.id==='yard').z=187
  assert.throws(() => validate(side), /Approach the doorway from outside/)
  const raised = structuredClone(vale)
  raised.land.push({x:313,y:26,z:87,w:2,d:2})
  validate(raised)
  raised.land.at(-1).x -= .01
  assert.throws(() => open(JSON.stringify(raised)), /Terrain intrudes/)
  assert.deepEqual(vale,before)
  assert.equal(validate(vale),vale)
})
