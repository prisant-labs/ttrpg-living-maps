import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ashbell,dry} from '../examples/settlements.mjs'
import {route,save,open} from '../engine/settlements/model.mjs'
import {preview} from '../engine/settlements/detail-edition.mjs'
import {frame} from '../engine/settlements/detail-walk-layout.mjs'
import {createLandscape,acceptsLandscape} from '../engine/settlements/landscape.mjs'

const read=name=>open(readFileSync(new URL('../examples/'+name+'.json',import.meta.url),'utf8'))
const port=read('port-settlement'),chalk=read('trindle-chalk'),valley=ashbell(),hill=dry()
const land=(w,o={})=>createLandscape(w,{enabled:true,...o})
const approx=(a,b)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-6,a+' differs from '+b)
const flood=land(valley,{tide:4}),summer=land(valley),winter=land(port,{season:'winter',rain:true})

test('off by default, strict settings, saved editions stay untouched',()=>{
  const before=save(valley)
  assert.equal(createLandscape(valley),null)
  assert.equal(createLandscape(valley,{rain:true}),null)
  for(const options of [{season:'monsoon'},{rain:'true'},{seed:1.1},{tide:Infinity},{tide:-1},
    {wind:{x:0,z:-2}},{wind:null},{melt:1.1},{enabled:1},{migration:true}]){
    assert.throws(()=>land(valley,options),/settings/)
  }
  assert.throws(()=>land(hill,{tide:1}),/requires water/)
  assert.throws(()=>land({...valley,version:2}))
  const pinned=preview(valley),original=structuredClone(pinned)
  const changed=land(pinned,{tide:4})
  assert.deepEqual(changed.closed,['low'])
  assert.deepEqual(pinned,original)
  assert.equal(save(valley),before)
  assert.deepEqual(land(open(before)).closed,[])
})

test('Vesperreach historical rise, equality at bridge deck and recovery',()=>{
  const rising=land(port,{tide:1.4}),high=land(port,{tide:3})
  approx(rising.at(0,18).water,1.4)
  assert.equal(rising.support(0,18,3,true),3)
  assert.equal(high.support(0,18,3,true),null)
  assert.deepEqual(high.closed,['span'])
  assert.deepEqual(route(port,'inside',high.closed),[])
  assert.equal(route(port,'inside',rising.closed).at(-1).id,'inside')
  assert.equal(high.support(NaN,18),null)
  assert.equal(high.support(0,18,3,true,-1),null)
})

test('Ashbell loses its lower crossing first, retains manual closures, then drains',()=>{
  assert.deepEqual(flood.closed,['low'])
  const path=closed=>route(valley,'mill',closed).map(p=>p.id)
  assert.ok(path(summer.closed).includes('low-east'))
  assert.ok(path(flood.closed).includes('high-east'))
  assert.deepEqual(path([...flood.closed,'high']),[])
  assert.deepEqual(path(land(valley,{tide:10}).closed),[])
  assert.deepEqual(path(summer.closed),path([]))
  assert.equal(flood.support(184,183,10,true),null)
  assert.equal(flood.support(170,74,24,true),24)
})

test('continuous channel grades at every station and through freeze and thaw',()=>{
  const frozen=land(valley,{season:'winter'})
  for(const p of valley.water){
    approx(summer.at(p.x,p.z).water,p.y)
    approx(flood.at(p.x,p.z).water,p.y+4)
    for(const dz of [-.0001,.0001]){
      if(p.z+dz>=0&&p.z+dz<=260)assert.ok(Math.abs(summer.at(p.x,p.z+dz).water-p.y)<.001)
    }
    if(p.z>0&&p.z<260)for(const x of [-5,-1,2,4])
      approx(summer.at(p.x+x,p.z+1).water,frozen.at(p.x+x,p.z+1).water)
  }
  assert.equal(winter.at(4,18).ice,true)
  assert.equal(winter.at(0,18).ice,false)
  const half=land(port,{season:'winter',melt:.5}),thaw=land(port,{season:'winter',melt:1})
  assert.equal(half.at(3,18).ice,false)
  assert.equal(half.at(4,18).ice,true)
  assert.equal(thaw.at(4,18).ice,false)
  for(const l of [winter,half,thaw]){
    assert.equal(l.support(4,18),null)
    assert.equal(l.support(4,18,3,true),3)
  }
})

test('unsafe sliver between dry endpoints, invalid upstream and folding inputs',()=>{
  const stream=(x,z,y=3,width=.1)=>({x,z,y,width})
  const narrow={...port,water:[stream(.33,17.9),stream(.33,18.1)]}
  const l=land(narrow)
  assert.deepEqual(l.closed,['span'])
  assert.equal(l.at(0,18).water,null)
  assert.equal(l.support(0,18,3,true),null)
  assert.equal(l.support(0,18,3,true,.2),3)
  // Contact only within the west abutment's footprint, past its endpoint.
  const tip=land({...port,water:[stream(-6.22,17.9),stream(-6.22,18.1)]})
  assert.ok(tip.closed.includes('span'))
  assert.equal(tip.support(-6,18,3,true),null)
  for(const water of [
    [stream(0,1),stream(0,2,4)],
    [stream(0,1),stream(0,2),stream(0,1)],
    [stream(0,1),stream(0,2,3,12),stream(1,2)],
    [stream(-5,-5),stream(5,5),stream(-5,5),stream(5,-5)]
  ])assert.throws(()=>land({...port,water}),/channel/i)
})

test('shared grades keep every foundation corner and landing clear, and preserve gaps',()=>{
  for(const [world,l] of [[port,winter],[valley,summer],[hill,land(hill)],[chalk,land(chalk)]]){
    for(const site of world.sites){
      const r=(site.angle??0)*Math.PI/180
      for(const u of [-site.w/2,site.w/2])for(const v of [-site.d/2,site.d/2]){
        const x=site.x+u*Math.cos(r)-v*Math.sin(r),z=site.z+u*Math.sin(r)+v*Math.cos(r)
        const h=l.at(x,z).ground
        assert.ok(h===null||h<site.y,site.id)
      }
    }
    for(const n of world.nodes){
      const h=l.at(n.x,n.z).ground
      assert.ok(h===null||h<n.y,n.id)
    }
    for(const e of world.edges){
      const a=world.nodes.find(p=>p.id===e.a),b=world.nodes.find(p=>p.id===e.b)
      for(let i=0;i<=50;i++){
        const x=a.x+(b.x-a.x)*i/50,z=a.z+(b.z-a.z)*i/50,y=a.y+(b.y-a.y)*i/50
        approx(l.support(x,z,y,e.kind==='bridge'),y)
      }
    }
  }
  assert.equal(winter.support(-57,10),null)
  assert.equal(winter.support(0,10),null)
  const grade=land(chalk)
  const a=grade.at(40,-33.50001).ground,b=grade.at(40,-33.49999).ground
  assert.ok(a>0&&a<2.2&&Math.abs(a-b)<.001)
})

test('eave to channel paths stay downhill and the event balances on two grades',()=>{
  for(const l of [winter,land(valley,{season:'winter',melt:.5})]){
    const channels=l.drains.filter(d=>d.outlet==='channel')
    assert.ok(channels.some(d=>d.path.length>4))
    for(const d of l.drains){
      assert.ok(d.input>0)
      approx(d.input,d.delivered+d.retained)
      for(let i=1;i<d.path.length;i++)assert.ok(d.path[i].y<=d.path[i-1].y+1e-8)
      if(d.outlet==='channel'){
        const end=d.path.at(-1)
        approx(l.at(end.x,end.z).water,end.y)
      }
    }
  }
  assert.ok(summer.drains.every(d=>d.input===0))
  const dryLand=land(hill,{rain:true})
  assert.deepEqual(dryLand.closed,[])
  assert.equal(dryLand.water.facets.length,0)
  assert.ok(dryLand.drains.every(d=>d.input===d.retained&&d.input>0))
})

test('roof runoff does not shortcut through foundations, including on tilted lots',()=>{
  for(const [w,l] of [[port,winter],[valley,summer],[chalk,land(chalk)],[hill,land(hill)]]){
    for(const site of w.sites){
      const local=frame(site)
      for(const {path} of l.drains)for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i]
        for(let j=0;j<=20;j++){
          const p=local(a.x+(b.x-a.x)*j/20,a.z+(b.z-a.z)*j/20)
          assert.ok(Math.abs(p.x)>=site.w/2||Math.abs(p.z)>=site.d/2,site.id)
        }
      }
    }
  }
})

test('rotated doorway, sheltered and exposed sides, wind shadow, thaw and regrowth',()=>{
  const snow=land(chalk,{season:'winter',wind:{x:1,z:0}})
  const thaw=land(chalk,{season:'winter',melt:1}),spring=land(chalk,{season:'spring'})
  const site=chalk.sites.find(s=>s.angle&&s.doors.length)
  assert.ok(site)
  const door=chalk.nodes.find(n=>n.id===site.doors[0])
  const d=Math.hypot(door.x-site.x,door.z-site.z)
  const outside=t=>[door.x+(door.x-site.x)*t/d,door.z+(door.z-site.z)*t/d]
  const porch=outside(.8),yard=outside(1.2)
  assert.equal(snow.sheltered(...porch,door.y+1.65),true)
  assert.equal(snow.sheltered(...porch,door.y+3),false)
  assert.equal(snow.at(...porch).snow,0)
  assert.ok(snow.at(...yard).snow>0)
  assert.equal(thaw.at(...porch).wetness,0)
  assert.ok(thaw.at(...yard).wetness>0)
  assert.equal(thaw.at(...yard).snow,0)
  assert.equal(winter.at(18,10.8).sheltered,true)
  assert.equal(winter.at(18,11.2).sheltered,false)
  assert.ok(winter.at(28,4).exposure<winter.at(8,4).exposure)
  assert.ok(snow.plants.length>0)
  assert.deepEqual(snow.plants.map(p=>[p.x,p.z]),spring.plants.map(p=>[p.x,p.z]))
  assert.ok(spring.plants.every((p,i)=>p.height>snow.plants[i].height))
})

test('planting is repeatable and respects routes, rotated props, fields and display roads',()=>{
  const study=preview(port)
  const a=land(study)
  assert.deepEqual(a.plants,land(study).plants)
  assert.notDeepEqual(a.plants,land(study,{seed:2}).plants)
  const [p,q,r]=a.plants
  study.props.push({kind:'stall',angle:47,x:p.x,y:p.y,z:p.z})
  study.roads.push({a:[q.x-1,q.z],b:[q.x+1,q.z],width:2})
  study.plots=[{grain:true,area:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>[r.x+x,r.z+z])}]
  const b=land(study)
  for(const plant of b.plants){
    assert.ok(![p,q,r].some(t=>t.x===plant.x&&t.z===plant.z))
    assert.equal(b.at(plant.x,plant.z).water,null)
    assert.ok(a.plants.some(t=>t.x===plant.x&&t.z===plant.z&&t.height===plant.height))
  }
})

test('feature readers hold incompatible inputs independently',()=>{
  assert.ok(acceptsLandscape(save(hill),'terrain'))
  assert.ok(acceptsLandscape(save(port),'shelter'))
  assert.equal(acceptsLandscape('{}','shelter'),false)
  assert.ok(acceptsLandscape(JSON.stringify(preview(chalk)),'ecology'))
  for(const feature of ['water','drainage','wet-routes']){
    assert.ok(acceptsLandscape(save(port),feature))
    assert.equal(acceptsLandscape(save(hill),feature),false)
    assert.equal(acceptsLandscape('{"version":9}',feature),false)
  }
  assert.equal(acceptsLandscape(JSON.stringify({...preview(port),runtime:'earlier'}),'terrain'),false)
  assert.equal(acceptsLandscape(save(port),'other'),false)
})
