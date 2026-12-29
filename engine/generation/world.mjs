import { places, siteProfile } from './places.mjs'
import { streets } from './streets.mjs'
import { rng } from './random.mjs'
import { rect, toWorld, toLocal } from '../geography/coordinates.mjs'
import { channel, shore, terrain, relief, riverAt, groveCenter } from '../geography/terrain.mjs'
import { interiors } from '../geography/interiors.mjs'
import { styleLandmark } from '../geography/skyline.mjs'
import { transit } from '../geography/transit.mjs'

export { places }
export const dimensions = { w:[32,36,40], d:[28,32,36], side:[-1,1], bay:[-7,0,7], wing:[false,true] }
const check = (ok, msg) => { if (!ok) throw new Error(msg) }
const side = i => i ? 1 : -1
const address = i => i ? 'east' : 'west'
const seedOK = s => typeof s === 'string' && /^[a-zA-Z0-9][\w.-]{0,39}$/.test(s)
const gap = (p,q) => Math.hypot(p[0]-q[0], p[1]-q[1])

function distance(p, a, b) {
  const dx=b[0]-a[0], dz=b[1]-a[1]
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
}

function onRoad(roads, p, margin) {
  return roads.some(({points,width}) => points.some((a,i) =>
    i && distance(p,points[i-1],a) < width/2+margin))
}

// A landmark's reserved lot includes every allowed door position and extension.
// The site stays constant while surrounding, unprotected streets regenerate.
function landmark(w, i, config) {
  const profile=w.profile
  const [name,width,depth,turn]=profile.landmarks[i]
  const id=address(i)
  const settings = {
    w:width, d:depth, bay:0, wing:i===0, side:side(i), ...config
  }
  for (const key of Object.keys(settings)) {
    if(key==='style' && w.wave>=8){
      check(['elven','gnomish','human','dwarven'].includes(settings.style),'Unknown building tradition')
      continue
    }
    check(Object.hasOwn(dimensions,key) && dimensions[key].includes(settings[key]), 'Invalid building dimension')
  }
  const origin=[side(i)*profile.setback,w.wave?-30:-31+(i?3:0)]
  const b={id,name,landmark:true,origin,base:relief(w,...origin),turn,
    tradition:profile.tradition,roof:i?profile.roofs[2]:profile.roof,...settings}
  b.footprint=rect(b)
  b.door={id:id+'-entry',center:toWorld(b,b.bay,b.d/2),width:6}
  b.path=[b.door.center,toWorld(b,b.bay,34)]
  if(b.wing)b.rear={id:id+'-back',center:toWorld(b,0,-b.d/2-12),width:6}
  Object.assign(b,interiors(b,w.kind))
  if(w.wave>=8){
    const style=settings.style??(i && w.kind==='canopy'?'gnomish':profile.tradition)
    return styleLandmark(b,style,{kind:w.kind,grade:profile.grade,space:31})
  }
  return b
}

function connect(w) {
  const roads=[]
  const add=(id,width,...points)=>roads.push({id,width,points})
  add('span',w.bridge.width,[-w.bridge.length/2,0],[w.bridge.length/2,0])
  for (const [i,b] of w.buildings.entries()) {
    const sign=side(i),r=rng(w.seed+'/'+b.id+'/street')
    const square=toWorld(b,0,34),first=toWorld(b,-sign*16,34)
    const last=toWorld(b,sign*21,34)
    const end=[sign*141,last[1]+r.range(-8,8)]
    const head=[sign*w.bridge.length/2,0]
    add(b.id+'-way',11,head,first,square,last,end)
    add(b.id+'-door',5,...b.path)
    // The quay follows the actual bank, keeping the street out of the river.
    const bank = [head]
    for (let z=18;z<=146;z+=16) {
      const sample=riverAt(w,z)
      bank.push([sample.x+sign*(sample.width/2+18+r.range(-1.6,1.6)),z])
    }
    add(b.id+'-bank',8,...bank)
    const middle=[sign*r.range(103,121),r.range(66,79)]
    add(b.id+'-lane',8,last,middle,[sign*129,130])
    add(b.id+'-row',7,bank[4],middle,[sign*149,middle[1]-9])
    add(b.id+'-end',7,bank[7],[sign*129,130])
    add(b.id+'-crest',7,end,[sign*128,-38],[sign*120,-72])
    if (b.wing) add(b.id+'-rear',4,b.rear.center,toWorld(b,0,-35))
    b.approach=[head,first,square,b.path[1],b.path[0]]
    if (sign*b.bay<0)b.approach.splice(2,1)
    else if (!b.bay)b.approach.splice(3,1)
  }
  return roads
}

function cottages(w) {
  const profile=w.profile
  // Sample streets at regular intervals and keep oriented, dry lots clear of
  // both the road and the reserved edit envelope. IDs come from street slots.
  const sites=[]
  const narrow=w.wave && w.kind!=='forge'
  for (const {id,width,points} of w.roads) {
    if (width<7 || id==='span') continue
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i], length=gap(a,b)
      const slots=Math.max(1,Math.floor(length/22))
      for(let j=0;j<slots;j++)for(const sign of [-1,1]){
        const key=[id,i,j,sign].join('.')
        const r=rng(w.seed+'/'+key)
        const t=(j+r.range(.39,.61))/slots
        const point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
        const turn=Math.atan2(b[1]-a[1],b[0]-a[0])+(sign===1?Math.PI:0)
        const d=r.pick(narrow?[10,12,14]:[12,14,16,18])
        const span=r.pick(narrow?[12,14,16]:[13,15,17,19])
        const setback=narrow?r.range(2.2,3.7):r.range(3,6)
        const origin=toWorld({origin:point,turn},0,-(d/2+width/2+setback))
        const site={id:key,origin,turn,d,w:span,h:r.pick([9,11,12,16]),landmark:false,
          tradition:profile.tradition,roof:r.pick(profile.roofs),base:relief(w,...origin)}
        site.path=[toWorld(site,0,d/2),point]
        site.footprint=rect(site)
        let score=r()
        if(w.wave) {
          // On a slope prefer shallow cuts to stacking a random row.
          const cut=Math.max(...site.footprint.map(p=>Math.abs(relief(w,...p)-site.base)))
          if(cut>4.6)continue
          score+=cut*.28
        }
        sites.push({site,score})
      }
    }
  }
  for(const {site:b} of sites.sort((a,b)=>a.score-b.score)){
    const [x,z]=b.origin,rad=Math.hypot(b.w,b.d)/2
    if (Math.abs(x)>146 || z>141 || z< -71 || shore(w,x,z)<rad+11) continue
    if(w.wave){
      if(profile.layout==='quay' && z>7 && shore(w,x,z)<rad+34)continue
      if(w.kind==='canopy' && gap(b.origin,groveCenter(Math.sign(x)))<rad+13)continue
      if(w.features.some(f=>gap(f.at,b.origin)<f.radius+rad+1))continue
      if(b.footprint.some(p=>shore(w,...p)<11))continue
    }
    if (Math.abs(x)<w.bridge.length/2+17 && Math.abs(z)<19) continue
    if (w.buildings.some(q=>q.landmark ? gap(q.origin,b.origin)<rad+37 :
      gap(q.origin,b.origin)<rad+Math.hypot(q.w,q.d)/2+1))continue
    if (onRoad(w.roads,b.origin,Math.max(b.w,b.d)/2+1))continue
    if (b.footprint.some(p=>onRoad(w.roads,p,2)||Math.abs(relief(w,...p)-b.base)>5)) continue
    w.buildings.push(b)
  }
}

function trees(w) {
  const r=rng(w.seed+'/grove'),list=[]
  if(w.profile.layout==='groves')for(const s of [-1,1]){
    const [x,z]=groveCenter(s)
    list.push({x,z,y:terrain(w,x,z),height:52,radius:16,kind:'elder'})
  }
  for (let i=0;i<1900 && list.length<w.profile.forest;i++) {
    const x=r.range(-155,155),z=r.range(-80,164),p=[x,z]
    const giant=w.kind==='canopy' && r()<.21
    const radius=giant?r.range(11,19):r.range(3,7.5)
    if (shore(w,x,z)<radius+10 || onRoad(w.roads,p,radius*.7+2))continue
    if(w.wave && (
      (w.profile.layout==='quay' && z>7 && shore(w,x,z)<radius+34) ||
      w.buildings.some(b=>!b.landmark && distance(p,...b.path)<radius*.7+2)
    ))continue
    if (w.features.some(f=>gap(f.at,p)<f.radius+radius))continue
    if (w.buildings.some(b=>{
      const [u,v]=toLocal(b,x,z)
      return Math.abs(u)<(b.landmark?(w.wave?28:24):b.w/2)+radius &&
        Math.abs(v)<(b.landmark?36:b.d/2)+radius
    }))continue
    if(list.some(a=>gap(p,[a.x,a.z])<(a.radius+radius)*.77))continue
    const height=radius*r.range(2.8,4.3)
    list.push({x,z,y:terrain(w,x,z),height,radius,kind:giant?'elder':w.kind==='forge'||r()<.29?'pine':'broadleaf'})
  }
  return list
}

export function generate(kind='canopy',seed='alder-17',edits={},wave=5) {
  check(typeof kind==='string' && Object.hasOwn(places,kind),'Unknown site')
  check(Number.isInteger(wave) && wave>=5 && wave<=10,'Unknown survey edition')
  check(seedOK(seed),'Use 1–40 letters, digits, hyphens, dots or underscores. Start with a letter or digit.')
  check(edits && Object.getPrototypeOf(edits)===Object.prototype &&
    Object.keys(edits).every(k=>['west','east'].includes(k) && edits[k] && Object.getPrototypeOf(edits[k])===Object.prototype),'Invalid edits')
  const profile=siteProfile(kind,wave)
  const w={version:1,format:'living-maps/crossings',units:'ft',kind,seed,name:profile.name,
    profile,edits:structuredClone(edits),...channel(profile,seed)}
  if(wave>5)w.wave=wave
  w.buildings=[landmark(w,0,edits.west),landmark(w,1,edits.east)]
  w.roads=w.wave?streets(w):connect(w)
  // Special structures have map footprints too. Background high walks
  // and moored vessels are scenery, outside the ordinary walking surface.
  w.features=[]
  for(const s of [-1,1]){
    const x=s*(w.wave?34:profile.width/2+13)
    if(kind==='port') {
      const z=s>0?90:53, r=riverAt(w,z)
      w.features.push({kind:'wharf',at:[r.x+s*(r.width/2-3),z],side:s,radius:11})
      w.features.push({kind:'sloop',at:[r.x+s*(r.width/2-18),z],side:s,radius:9})
    } else {
      w.features.push({kind:kind==='canopy'?'nest':'tower',at:[x,-65],side:s,radius:9})
    }
  }
  cottages(w)
  w.trees=trees(w)
  w.lamps=[-1,1].flatMap(s=>[-1,1].map(t=>({x:s*(w.bridge.length/2-2),z:t*6,y:w.bridge.y+9})))
  if(w.wave>=9)w.transit=transit(w)
  return w
}

export function edit(w,id,patch) {
  check(['west','east'].includes(id) && patch && Object.getPrototypeOf(patch)===Object.prototype,'Choose a landmark and a change')
  return generate(w.kind,w.seed,{...w.edits,[id]:{...w.edits[id],...patch}},w.wave)
}

export function reseed(w,seed) {
  return generate(w.kind,seed,w.edits,w.wave)
}

// The file carries the geometry as well as the recipe. Reject inconsistent
// data instead of trusting a modified wall, stair or landing on import.
export function reopen(saved) {
  check(saved?.format==='living-maps/crossings' && saved.version===1 &&
    seedOK(saved.seed) && saved.edits && saved.kind,'Choose a Three Crossings survey')
  const next=generate(saved.kind,saved.seed,saved.edits,saved.wave)
  const canonical=o=>JSON.stringify(o,(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)
  check(canonical(saved)===canonical(next),'Saved geometry differs from the survey')
  return next
}
