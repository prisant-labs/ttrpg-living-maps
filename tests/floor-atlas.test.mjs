import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ashbell,dry} from '../examples/settlements.mjs'
import {open,save,route,validate} from '../engine/settlements/model.mjs'
import {preview} from '../engine/settlements/detail-edition.mjs'
import {roomLayout,frame} from '../engine/settlements/detail-walk-layout.mjs'
import {length,sample} from '../engine/settlements/walk.mjs'
import {floorAtlas,atlasEligibility} from '../engine/settlements/route-atlas.mjs'
import {floorAtlasHTML,openFloorAtlas} from '../studio/floor-atlas.mjs'

const read=name=>open(readFileSync(new URL('../examples/'+name+'.json',import.meta.url),'utf8'))
const close=(a,b,epsilon=1e-7)=>assert.ok(Math.abs(a-b)<epsilon,a+' differs from '+b)
const pages=html=>html.split('<article>').slice(1).map(s=>s.split('</article>')[0])

test('valley closures detour then block the route without borrowing another floor or a stale distance',()=>{
  const world=ashbell(),before=save(world)
  const print=closed=>floorAtlas(world,{target:'mill',closed})
  const direct=print([]),detour=print(['low']),cut=print(['low','high'])
  assert.equal(direct.links.find(e=>e.id==='low').onRoute,true)
  assert.equal(detour.links.find(e=>e.id==='high').onRoute,true)
  assert.equal(detour.links.find(e=>e.id==='low').onRoute,false)
  assert.ok(detour.journey.metres>direct.journey.metres)
  close(detour.journey.metres,length(route(world,'mill',['low'])))
  assert.equal(cut.status,'blocked')
  assert.equal(cut.journey.metres,null)
  assert.deepEqual(cut.journey.stops,[])
  assert.deepEqual(cut.journey.marks,[])
  assert.ok(!cut.links.some(e=>e.onRoute))
  assert.equal(cut.selected.id,'wheel')
  assert.equal(cut.floors.length,1) // east-facing doorway precludes a stair
  assert.match(cut.reason,/Additional storeys/)
  const html=floorAtlasHTML(world,{target:'mill',closed:['low','high']})
  assert.match(html.replaceAll(/<[^>]*>/g,''),/Blocked · No open guided route · 2 closed links/)
  assert.match(html,/stroke-dasharray="6 5"/)
  assert.doesNotMatch(html,/data-route| m guided|Waypoint/)
  assert.equal(save(world),before)
  assert.deepEqual(print([]),direct)
})

test('port distances and overlay marks follow the elevated walk, including a reversed edge',()=>{
  const world=read('port-settlement')
  const edge=world.edges.find(e=>e.kind==='stair')
  ;[edge.a,edge.b]=[edge.b,edge.a]
  const study=preview(world)
  const {journey,links}=floorAtlas(study)
  const path=route(world,'inside')
  let horizontal=0,metres=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    horizontal+=Math.hypot(b.x-a.x,b.z-a.z)
    metres+=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)
    close(journey.stops[i].metres,metres)
  }
  assert.ok(journey.metres>horizontal)
  close(journey.descent,9)
  close(journey.metres,metres)
  assert.ok(links.find(e=>e.id===edge.id).onRoute)
  assert.ok(journey.marks.length>=5 && journey.marks.length<16)
  journey.marks.forEach(({metres,x,y,z},i)=>{
    close(metres,journey.interval*(i+1))
    const p=sample(path,metres)
    close(x,p.x);close(y,p.y);close(z,p.z)
  })
  assert.equal(floorAtlas(study,{target:'west'}).floors.length,0)
  const closed=floorAtlas(study,{closed:['span']})
  assert.equal(closed.status,'blocked')
})

test('rotated chalk building aligns the surveyed door, route, stairs and scale on both north-up slices',()=>{
  const world=read('trindle-chalk')
  const atlas=floorAtlas(world,{target:'loom'})
  const {selected:site,floors:[ground,upper],journey}=atlas
  assert.equal(site.id,'skyloom')
  assert.ok(site.angle>36 && site.angle<37)
  assert.equal(journey.metres.toFixed(1),'102.1')
  const expected=roomLayout(site,world.nodes)
  assert.deepEqual(ground.doors,expected.doors)
  assert.deepEqual(upper.stair,expected.stair)
  close(upper.y,site.y+expected.stair.h)
  assert.deepEqual(ground.furniture.map(i=>i.kind),['table','hearth'])
  assert.deepEqual(upper.furniture.map(i=>i.kind),['bed'])
  assert.equal(ground.links.length,1)
  assert.ok(ground.links[0].onRoute)
  assert.deepEqual(upper.links,[])
  assert.deepEqual(upper.doors,[])
  const door=world.nodes.find(n=>n.id==='loomDoor')
  const local=frame(site)(door.x,door.z)
  close(local.x,ground.doors[0].x);close(local.z,ground.doors[0].z)
  const [overview,ledger,base,loft]=pages(floorAtlasHTML(world))
  assert.match(overview,/Small rings every/)
  assert.match(overview,/paint-order="stroke"[^>]*>20 m<\/text>/)
  assert.doesNotMatch(overview,/paint-order="stroke"[^>]*>100 m<\/text>/) // beside finish
  assert.match(ledger,/Waypoint/)
  assert.match(base,/Ground floor/)
  assert.match(loft,/Upper floor/)
  assert.doesNotMatch(loft,/data-route|surveyed door centres|viewBox="0 0 0/)
  // Independent projection. The room link and door symbol use different
  // frames. Resolve both in SVG coordinates and compare at paper scale.
  const scale=.91*Math.min(720/(site.w*.8+site.d*.6),570/(site.d*.8+site.w*.6))
  const x=360+(door.x-site.x)*scale,y=285+(door.z-site.z)*scale
  const match=base.match(/d="M([-\d.]+),([-\d.]+)L([-\d.]+),([-\d.]+)"[^>]+data-route/)
  assert.ok(match)
  const points=match.slice(1).map(Number)
  assert.ok([0,2].some(i=>Math.hypot(points[i]-x,points[i+1]-y)<.001))
  const symbol=base.match(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)"><rect x="-5"/)
  close(Number(symbol[3])+site.angle,45)
  close(360+.8*symbol[1]-.6*symbol[2],x,.001)
  close(285+.6*symbol[1]+.8*symbol[2],y,.001)
  for(const page of [base,loft]){
    assert.ok(page.includes('rotate('+site.angle+')'))
    const bar=page.match(/>([\d.]+) m<\/text>\s*<path d="M30 595v12h([\d.]+)/)
    close(Number(bar[2]),Number(bar[1])*scale,.001)
  }
})

test('dry tower and two-door guild show only supported inferred floors and their own links',()=>{
  const tower=floorAtlas(dry())
  assert.equal(tower.selected.floors,4)
  assert.equal(tower.floors.length,2)
  assert.ok(tower.floors.every(f=>f.inferred))
  assert.match(tower.reason,/Additional storeys/)
  const world=ashbell(),guild=floorAtlas(world).floors[0]
  assert.equal(guild.doors.length,2)
  assert.equal(guild.links.filter(e=>e.onRoute).length,1)
  const other=floorAtlas(world,{site:'smith',target:'hall'})
  assert.ok(!other.floors[0].links.some(e=>e.onRoute))
  assert.equal(floorAtlas(world,{site:'house-1'}).floors.length,0)
  assert.equal(floorAtlas(world,{target:'grove'}).floors.length,0)
  const closed=floorAtlasHTML(world,{target:'hall',closed:['hall-west-hall','hall-south-hall']})
  assert.match(pages(closed)[1],/Cross marks a closed link/)
  assert.doesNotMatch(closed,/data-route/)
})

test('independent eligibility, malformed inputs, survey-only and self routes',()=>{
  const world=dry(),study=preview(world)
  const flags=input=>atlasEligibility(JSON.stringify(input))
  assert.deepEqual(flags(world),{floors:true,route:true})
  assert.deepEqual(flags(study),{floors:true,route:true})
  assert.throws(()=>flags({...study,runtime:'future'}))
  assert.throws(()=>flags({...world,version:2}))
  assert.throws(()=>floorAtlas({units:'relative'}))
  assert.throws(()=>floorAtlas(world,{target:'north-door'}))
  assert.throws(()=>floorAtlas(world,{site:'absent'}))
  assert.throws(()=>floorAtlas(world,{closed:['absent']}))
  assert.throws(()=>floorAtlas(world,{closed:['pass-well','pass-well']}))
  world.targets=[world.start]
  assert.equal(floorAtlas(world).journey.metres,0)
  assert.deepEqual(flags(world),{floors:true,route:false})
  world.targets=['tower']
  world.edges=world.edges.filter(e=>e.a!=='pass')
  assert.equal(floorAtlas(world).status,'blocked')
  assert.deepEqual(flags(world),{floors:true,route:false})
  world.edges=world.edges.filter(e=>e.id==='well-west')
  for(const site of world.sites)site.doors=[]
  world.start='well';world.targets=['west']
  assert.deepEqual(flags(world),{floors:false,route:true})
  world.nodes=[];world.targets=[];world.start=null;world.edges=[]
  validate(world)
  assert.equal(floorAtlas(world).status,'survey')
  assert.equal(pages(floorAtlasHTML(world)).length,1)
  assert.deepEqual(flags(world),{floors:false,route:false})
  assert.throws(()=>floorAtlas(world,{closed:['stale']}))
})

test('offline output escapes labels, omits private study data and refuses invalid input before opening a preview',()=>{
  const study=preview(ashbell())
  study.notes=['PRIVATE VISIT']
  study.world.name='A & B " onload="alert(1) &lt;script'
  const before=JSON.stringify(study)
  const html=floorAtlasHTML(study)
  assert.match(html,/A &amp; B/)
  assert.match(html,/@page/)
  assert.match(html,/@media print/)
  assert.doesNotMatch(html,/PRIVATE VISIT|<script|\bsrc=|\bhref=|NaN|Infinity|undefined/)
  assert.equal(JSON.stringify(study),before)
  const atlas=floorAtlas(study)
  atlas.selected.doors.pop()
  atlas.journey.stops[0].node.x++
  assert.equal(JSON.stringify(study),before)
  assert.throws(()=>openFloorAtlas(study,{target:'stale'}),/destination/)
  assert.equal(floorAtlasHTML(JSON.parse(before)),html)
})

test('valid narrow entrance keeps the survey but cannot supply an inferred room',()=>{
  const world=dry()
  const tower=world.sites.find(s=>s.id==='watch')
  tower.w=2.59
  const atlas=floorAtlas(world)
  assert.equal(atlas.status,'reachable')
  assert.equal(atlas.floors.length,0)
  assert.match(atlas.reason,/Too small/)
  tower.w=2.6
  assert.equal(floorAtlas(world).floors.length,1)
})

test('long journeys keep every waypoint across sheets and bound the number of map marks',()=>{
  const world=dry()
  const sites=world.sites.filter(s=>s.id==='house-1')
  const nodes=Array.from({length:31},(_,i)=>({id:'p'+i,name:'Stop '+i,x:12,z:i+1,y:i%2}))
  const edges=nodes.slice(1).map((b,i)=>({id:'e'+i,a:nodes[i].id,b:b.id,kind:'street',width:1}))
  const survey={...world,sites,nodes,edges,start:'p0',targets:['p30']}
  const html=floorAtlasHTML(survey)
  assert.deepEqual(pages(html).slice(1).map(page=>page.match(/<tr>/g).length-1),[14,14,3])
  assert.ok(floorAtlas(survey).journey.marks.length<16)
  assert.match(html,/Stop 30/)
})

test('a refused pop-up is recoverable and only an explicit preview click requests printing',t=>{
  const world=dry(),before=save(world)
  const button={hidden:true,addEventListener(type,fn){assert.equal(type,'click');this.click=fn}}
  let html,prints=0
  const popup={opener:{},document:{
    open(){},write(text){html=text},close(){},querySelector(){return button}
  },print(){prints++}}
  globalThis.window={open:()=>null}
  t.after(()=>{delete globalThis.window})
  assert.throws(()=>openFloorAtlas(world),/pop-up/)
  window.open=()=>popup
  assert.equal(openFloorAtlas(world),popup)
  assert.equal(popup.opener,null)
  assert.equal(html,floorAtlasHTML(world))
  assert.equal(button.hidden,false)
  assert.equal(prints,0)
  button.click()
  assert.equal(prints,1)
  assert.equal(save(world),before)
})
