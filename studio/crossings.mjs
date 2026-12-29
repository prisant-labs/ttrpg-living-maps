import { dimensions, edit, generate, places, reseed } from '../engine/generation/world.mjs'
import { toWorld, toLocal } from '../engine/geography/coordinates.mjs'
import { surface } from '../engine/geography/terrain.mjs'
import { travel, walkable, floorLevel } from '../engine/geography/travel.mjs'
import { floorPlan } from '../engine/rendering-2d/floor-plan.mjs'
import { atlas } from '../engine/rendering-2d/atlas.mjs'
import { stage } from '../engine/rendering-3d/scene.mjs'

import { heightOf, liftAt, liftY, moveLift, transitName, keepLanding } from '../engine/geography/transit.mjs'
import { stormSite, tide, saveMap, openMap, portPath } from '../engine/geography/storm.mjs'
import { siteProfile } from '../engine/generation/places.mjs'

const $=id=>document.getElementById(id)
const all=selector=>[...document.querySelectorAll(selector)]
const query=new URLSearchParams(location.search)
const paper=$('paper'),glass=$('glass'),frame=$('frame')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const keys=new Set()
const saves=new Map()
const chapter=Number(query.get('wave'))
const requested=[5,6,7,8,9,10].includes(chapter)?chapter:6
const initial=requested===10?'port':Object.hasOwn(places,query.get('world'))?query.get('world'):'canopy'
const edition=w=>w.wave??5
const slot=w=>edition(w)+'/'+w.kind
const recipe=query.get('seed')||'alder-17'
const safeSeed=/^[A-Za-z0-9][\w.-]{0,39}$/.test(recipe)?recipe:'alder-17'
let w=generate(initial,safeSeed,{},requested)
if(stormSite(w)&&query.get('tide')==='high')w=tide(w,true)
let index=query.get('bank')==='east'?1:0
let b=w.buildings[index],mode='plan',level=0,p=null
let light=['day','dusk','rain',...(requested>=7?['clearing']:[])].includes(query.get('weather'))?query.get('weather'):w.river.water?'rain':'day'
let scene,pick,drag,approach=null,paused=reduced,time=8,zoom=false,trace=false,previous=null
let ride=null,original=false,gray=false
const orbit={angle:0,tilt:0,scale:1}
const reset=()=>Object.assign(orbit,{angle:0,tilt:0,scale:1})
const surveyed=()=>original?{...w,materials:false}:w
const paintScene=()=>{if(scene){scene.load(surveyed());scene.light(light);scene.gray(gray)}}
const message=s=>$('message').textContent=s
function stop(){
  keys.clear()
  drag=null
  approach=null
  if(ride){
    p=moveLift(w,p,ride.end)
    ride=null
  }
}
const mark=(key,value)=>all('[data-'+key+']').forEach(el=>{
  el.setAttribute('aria-pressed',String(el.dataset[key]===String(value)))
})
for(const key of ['w','d'])for(const n of dimensions[key])$(key).add(new Option(n+' ft',n))

function size(){
  const ratio=Math.min(devicePixelRatio,2,1680/frame.clientWidth)
  paper.width=Math.round(frame.clientWidth*ratio)
  paper.height=Math.round(frame.clientHeight*ratio)
  scene?.resize(paper.width,paper.height)
}

function inside(){
  if(!p)return
  return w.buildings.slice(0,2).find(q=>{
    const [u,v]=toLocal(q,p.x,p.z)
    return (Math.abs(u)<=q.w/2 && Math.abs(v)<=q.d/2) ||
      (q.wing&&Math.abs(u)<=8&&v<0&&v>=-q.d/2-12) ||
      q.skyline?.courts.some(c=>Math.abs(u-c.x)<=c.w/2&&Math.abs(v-c.z)<=c.d/2)
  })
}

function sync(){
  document.body.dataset.site=w.kind
  const labs=location.protocol==='file:'?'https://projects.prisantlabs.com/ttrpg-living-maps/labs/':'../../'
  const wave=edition(w)
  const anchor=wave===5?'wave5-'+w.kind:'wave'+wave+'-riverlands'
  $('labs').href=labs+'#'+anchor
  document.querySelector('.history').href=labs+'#archive'
  document.title=w.name+' · Living Maps'
  $('wave').value=String(wave)
  for(const el of all('[data-world]')){
    const profile=siteProfile(el.dataset.world,wave)
    el.hidden=wave===10&&el.dataset.world!=='port'
    el.querySelector('b').textContent=profile.name
    el.querySelector('small').textContent=profile.description
  }
  document.querySelector('[data-light=clearing]').hidden=wave<7
  $('guild').hidden=wave<8
  $('style').value=b.tradition
  $('action').hidden=wave<6
  $('compare').hidden=wave!==7
  $('mono').hidden=wave!==6&&wave!==8
  $('lift').hidden=!w.transit?.lifts
  $('quay').hidden=!w.transit?.docks
  $('surge').hidden=$('recover').hidden=!stormSite(w)
  $('name').textContent=b.name
  $('region').textContent=(index?'East':'West')+' bank · '+b.tradition
  $('info').textContent='Enter from the street. The stairs are on your '+(b.side===1?'right':'left')+
    (b.wing?'. The rear exit is in the center of the far wall.':'. Climb to the window above the road.')
  $('seed').value=w.seed
  $('undo').disabled=!previous
  $('w').value=b.w
  $('d').value=b.d
  $('wing').checked=b.wing
  mark('world',w.kind)
  mark('side',b.side)
  mark('bay',b.bay)
}

const pose=(x,z,eye,yaw,pitch,fov)=>({x,z,eye,yaw,pitch,fov})
function camera(name){
  if(name==='lift'){
    const a=w.transit.lifts[index]
    return pose(a.x,a.z,liftY(w,a)+5.5,index?-Math.PI/2:Math.PI/2,-.065,76)
  }
  if(name==='quay'){
    const [x,z]=portPath(w,index?1:-1).at(-1)
    const dock=w.transit.docks.find(d=>d.side===(index?1:-1))
    return pose(x,z,(w.river.water?surface(w,x,z):dock.y)+5.5,index?-1.41:1.41,-.13,76)
  }
  const local=(u,v,e,yaw,pitch,fov)=>{
    const [x,z]=toWorld(b,u,v)
    return pose(x,z,(surface(w,x,z)??b.base)+e,b.turn+yaw,pitch,fov)
  }
  if(name==='high'){
    const port=w.kind==='port'
    const tilt=Math.max(.23,Math.min(1.55,(port?.67:.625)+orbit.tilt))
    const yaw=(port?-.12:-.07)+orbit.angle
    const r=(port?255:231)*orbit.scale
    const horizontal=Math.cos(tilt)*r
    return pose(-Math.sin(yaw)*horizontal,(port?22:15)+Math.cos(yaw)*horizontal,
      w.bridge.y+7+Math.sin(tilt)*r,yaw,-tilt,53)
  }
  if(name==='bridge')return pose(2.6,0,w.bridge.y+5.5,-.025,w.kind==='forge'?.29:.17,70)
  if(name==='harbor')return pose(-2,0,w.bridge.y+5.5,Math.PI,.055,70)
  if(name==='loft')return local(0,b.d/2-3,15.5,Math.PI+(index?.46:-.46),-.28,76)
  if(name==='stair')return local(b.stair.x,b.d/2-3.5,5.5,0,.27,74)
  return local(b.bay,38,5.5,0,.349,87)
}

function render(){
  if(mode==='plan')pick=atlas(paper,w,{index,zoom,trace,pose:p})
  else if(mode==='floor')floorPlan(paper,b,level,p)
  else {
    let q=mode==='high'?camera('high'):p
    if(approach!==null){
      const t=Math.min(1,(performance.now()-approach)/1550)
      const h=camera('high'),ease=a=>a*a*(3-2*a)
      const mix=(k,a)=>h[k]+(p[k]-h[k])*a
      const a=ease(Math.min(1,t*1.55)),d=ease(t)
      q=pose(mix('x',a),mix('z',a),mix('eye',d),mix('yaw',d),mix('pitch',d),mix('fov',d))
      if(t>=1)approach=null
    }
    scene.draw(q,time)
  }
}

function activities(){
  const up=heightOf(w)===1
  const t=w.transit
  $('orbit').hidden=mode!=='high'||!w.wave
  $('stone').textContent=gray?'Show color':'Gray model'
  $('patina').textContent=original?'Restore materials':'Show original'
  $('jetty').textContent=w.river.water?'Upper street':'At quay'
  $('surge').setAttribute('aria-pressed',String(!!w.river.water))
  $('recover').setAttribute('aria-pressed',String(!w.river.water))
  const aboard=!!(mode==='walk'&&p&&liftAt(w,p.x,p.z))
  $('ride').textContent=ride?'Moving…':up?'Ride down':'Ride up'
  $('ride').disabled=$('skip').disabled=!aboard||!!ride
  const tip=t?.lifts ? ride?'The counterweight travels in the opposite direction.':
    aboard?(up?'Walk across or descend here.':'Ride up, then walk to the other bank.'):
    'Board either lift to reach the high crossing.':
    t?.docks?(w.river.water?'Quays flooded · follow the upper street on the map.':
    stormSite(w)?'Both quays open · try the storm, then check the map.':'Follow the bank from the warehouse to the pier.'):
    w.wave===7?'Compare the same surfaces before and after rain.':
    w.wave===8?'Change tradition to reshape the roof and courts.':
    'Compare the street patterns from above.'
  if($('note').textContent!==tip)$('note').textContent=tip
}

function locate(){
  const now=inside()
  const s=transitName(w,p)||(now?now.name+' · '+(p.eye>now.base+5.55&&p.eye<now.base+15.45?'Stairs':
    floorLevel(now,p)?'Upper floor':'Ground floor'):w.name+' · '+w.profile.description)
  if($('location').textContent!==s)$('location').textContent=s
}
function refresh(){
  activities()
  const flat=mode==='plan'||mode==='floor'
  paper.hidden=!flat
  glass.hidden=flat
  $('tools').hidden=mode!=='plan'
  $('location').hidden=$('pad').hidden=mode!=='walk'
  $('zoom').textContent=zoom?'Whole town':'Town detail'
  $('trace').textContent=trace?'Hide route':'Trace route'
  $('motion').textContent=paused?'▶':'Ⅱ'
  $('motion').title=paused?'Play animation':'Pause animation'
  $('motion').setAttribute('aria-label',$('motion').title)
  $('motion').disabled=flat
  $('hint').textContent=({
    plan:'Choose a named roof. Trace a path from the bridge to its door.',
    floor:'The red arrow follows you indoors. Press F to resume walking.',
    high:w.wave?'Drag to orbit · Scroll or use + and − to zoom · Walk to descend':'Choose Walk to descend.',
    walk:'WASD to walk · Drag or ← → to turn · Shift to hurry · M for map · F for floor'
  })[mode]
  mark('floor',mode==='floor'?level:-1)
  mark('view',mode)
  mark('light',light)
  if(mode==='walk')locate()
  render()
}

function jump(next){
  stop()
  if($('message').textContent.includes('moved to bridge'))message('')
  if(next==='lift'&&!w.transit?.lifts||next==='quay'&&!w.transit?.docks)next='high'
  if(!['high','walk','plan','floor','bridge','door','stair','loft','harbor','lift','quay'].includes(next))next='high'
  if(!['plan','floor'].includes(next)&&!scene){
    try{
      scene=stage(glass)
      size()
      paintScene()
    }catch(e){
      console.error(e)
      scene?.dispose()
      scene=null
      next='plan'
      message('3D unavailable. You can still explore the plans.')
    }
  }
  if(next!=='high'&&gray){gray=false;scene?.gray(false)}
  if(next==='walk'&&!p)next='door'
  if(next==='door'&&mode==='high'&&!reduced)approach=performance.now()
  if(['bridge','door','stair','loft','harbor','lift','quay'].includes(next)){
    p=camera(next)
    next='walk'
  }
  if(next==='floor'&&inside())level=floorLevel(b,p)
  mode=next
  refresh()
}

function select(i){
  stop()
  index=i
  b=w.buildings[index]
  p=null
  level=0
  sync()
  message('')
  jump(mode==='walk'?'door':mode)
}

function load(next,i,old,view){
  stop()
  const changed=slot(next)!==slot(w)
  if(!changed)keepLanding(w,next)
  w=next
  index=i
  b=w.buildings[i]
  previous=old
  if(changed){
    p=null;level=0;trace=false;zoom=false;original=false;gray=false;reset()
    if(edition(w)<7&&light==='clearing')light='day'
    if(w.river.water)light='rain'
  }
  paintScene()
  if(p&&!walkable(w,p))p=camera('door')
  sync()
  jump(view)
}

function change(make,notice,view=mode){
  try{
    stop()
    let next=make()
    if(w.river.water)next=tide(next,true)
    load(next,index,{w,index},view)
    message(notice)
  }catch(e){sync();message(e.message)}
}
function update(key,value){
  if(b[key]===value)return
  const view=key==='bay'&&mode==='walk'&&!inside()?'door':mode
  change(()=>edit(w,b.id,{[key]:value}),'Edited · save to keep',view)
}
function switchSite(kind,wave){
  if(slot(w)===wave+'/'+kind)return
  stop()
  saves.set(slot(w),{w,index,previous})
  const next=saves.get(wave+'/'+kind)
  const survey=next?.w??generate(kind,'alder-17',{},wave)
  load(survey,next?.index??0,next?.previous??null,mode==='walk'?'door':mode)
  message('')
}
for(const el of all('[data-world]'))el.onclick=()=>switchSite(el.dataset.world,edition(w))
$('wave').onchange=()=>{
  const n=+$('wave').value
  switchSite(n===10?'port':w.kind,n)
  $('wave').blur()
}
$('style').onchange=()=>{update('style',$('style').value);$('style').blur()}
for(const el of all('[data-view]'))el.onclick=()=>jump(el.dataset.view)
for(const el of all('[data-jump]'))el.onclick=()=>jump(el.dataset.jump)
for(const el of all('[data-floor]'))el.onclick=()=>{jump('floor');level=+el.dataset.floor;refresh()}
for(const key of ['bay','side'])for(const el of all('[data-'+key+']'))el.onclick=()=>update(key,+el.dataset[key])
for(const key of ['w','d'])$(key).onchange=()=>{update(key,+$(key).value);$(key).blur()}
$('wing').onchange=()=>{update('wing',$('wing').checked);$('wing').blur()}
for(const el of all('[data-light]'))el.onclick=()=>{
  light=el.dataset.light
  if(light==='clearing'&&original){original=false;paintScene()}
  else scene?.light(light)
  if(glass.hidden)jump(p?'walk':'high')
  else refresh()
}
$('next').onclick=()=>select(1-index)
$('stone').onclick=()=>{
  gray=!gray
  if(mode!=='high')jump('high')
  scene?.gray(gray)
  refresh()
}
$('patina').onclick=()=>{
  original=!original
  if(original && light==='clearing')light='rain'
  if(glass.hidden)jump('high')
  paintScene()
  refresh()
}
$('board').onclick=()=>jump('lift')
$('jetty').onclick=()=>jump('quay')
function changeTide(high){
  if(!stormSite(w))return
  stop()
  const next=tide(w,high)
  const rescue=p&&!walkable(next,p)
  light=high?'rain':'clearing'
  if(rescue)p=null
  load(next,index,{w,index},rescue&&mode==='walk'?'bridge':mode)
  if(rescue && mode!=='walk')p=camera('bridge')
  message(rescue?'Flooded route · moved to bridge':high?'Water rose 6 ft':'Quays open again')
  refresh()
}
$('surge').onclick=()=>changeTide(true)
$('recover').onclick=()=>changeTide(false)
function board(instant){
  if(ride||!p||mode!=='walk'||!liftAt(w,p.x,p.z))return
  stop()
  const start=heightOf(w),end=1-start
  if(instant){p=moveLift(w,p,end);refresh();return}
  ride={start,end,at:performance.now()}
  activities()
}
$('ride').onclick=()=>board(false)
$('skip').onclick=()=>board(true)
function magnify(f){
  orbit.scale=Math.min(1.4,Math.max(.51,orbit.scale*f))
  render()
}
$('home').onclick=()=>{reset();render()}
$('in').onclick=()=>magnify(.84)
$('out').onclick=()=>magnify(1/.84)
$('above').onclick=()=>{reset();Object.assign(orbit,{tilt:.92,scale:1.3});render()}
glass.addEventListener('wheel',e=>{
  if(mode!=='high'||!w.wave)return
  e.preventDefault()
  magnify(Math.exp(e.deltaY*.0012))
},{passive:false})
$('zoom').onclick=()=>{zoom=!zoom;refresh()}
$('trace').onclick=()=>{trace=!trace;refresh()}
$('wide').onclick=()=>document.body.classList.toggle('wide')
$('motion').onclick=()=>{paused=!paused;refresh()}
$('undo').onclick=()=>{
  if(!previous)return
  load(previous.w,previous.index,null,mode)
  message('Prior survey restored')
}
$('grow').onclick=()=>{
  let seed=$('seed').value.trim()
  if(seed===w.seed){
    const n=Number(/^crossing-(\d{1,7})$/.exec(seed)?.[1]||0)
    seed='crossing-'+(n+1)
  }
  change(()=>reseed(w,seed),'Both landmarks kept')
}
$('seed').onkeydown=e=>{
  if(e.key==='Enter'){$('grow').click();e.target.blur()}
}
paper.onclick=e=>{
  if(mode!=='plan')return
  const i=pick(e.offsetX*paper.width/paper.clientWidth,e.offsetY*paper.height/paper.clientHeight)
  if(i>=0)select(i)
}

function download(file,blob){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('save').onclick=()=>download(w.kind+'-'+w.seed+'.json',new Blob([JSON.stringify(saveMap(w))],{type:'application/json'}))
$('png').onclick=()=>(glass.hidden?paper:glass).toBlob(blob=>download(w.kind+'-'+w.seed+'-'+mode+'.png',blob))
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>2e6)throw new Error('Too large')
    const next=openMap(JSON.parse(await file.text()))
    if(slot(next)!==slot(w))saves.set(slot(w),{w,index,previous})
    load(next,index,{w,index},mode)
    message('Town reopened')
  }catch{message('Invalid survey. Town retained.')}
  finally{$('file').value=''}
}
function move(dx,dz){
  p=travel(w,p,dx,dz)
  const q=inside()
  if(q&&q!==b){
    b=q
    index=w.buildings.indexOf(q)
    sync()
  }
}

addEventListener('keydown',e=>{
  if(['INPUT','SELECT'].includes(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return
  const k=e.key.toLowerCase()
  if(mode==='walk'&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){
    keys.add(k)
    e.preventDefault()
  }
  if(e.repeat)return
  if(k==='e')board(reduced)
  if(mode==='high'&&w.wave&&(k==='+'||k==='='||k==='-'))magnify(k==='-'?1/.84:.84)
  if(k==='m')jump(mode==='walk'||mode==='high'?'plan':'walk')
  if(k==='f')jump(mode==='floor'?'walk':'floor')
  if(k==='escape'){
    if(document.body.classList.contains('wide'))document.body.classList.remove('wide')
    else jump('plan')
  }
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',()=>{const moving=!!ride;stop();if(moving)refresh()})
for (const el of all('[data-key]')){
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
  el.onlostpointercapture=()=>keys.delete(el.dataset.key)
}
glass.onpointerdown=e=>{
  if(mode==='walk'||mode==='high'&&w.wave){
    approach=null
    glass.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
}
glass.onlostpointercapture=()=>drag=null
glass.onpointermove=e=>{
  if(!drag)return
  if(mode==='high'){
    orbit.angle+=(e.clientX-drag[0])*.006
    orbit.tilt=Math.max(-.38,Math.min(.92,orbit.tilt-(e.clientY-drag[1])*.005))
    drag=[e.clientX,e.clientY]
    render()
    return
  }
  if(mode!=='walk')return
  p.yaw-=(e.clientX-drag[0])*.005
  p.pitch=Math.max(-1.35,Math.min(1.35,p.pitch+(e.clientY-drag[1])*.005))
  drag=[e.clientX,e.clientY]
  render()
}
let last=performance.now(),lastDraw=0
function loop(now){
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  if(!paused&&!glass.hidden)time+=dt
  if(ride){
    const t=Math.max(0,Math.min(1,(now-ride.at)/3750))
    p=moveLift(w,p,ride.start+(ride.end-ride.start)*t*t*(3-2*t))
    if(t===1){ride=null;keys.clear();activities()}
    locate()
    render()
  }else if(keys.size&&mode==='walk'){
    approach=null
    const down=k=>+keys.has(k),s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    const u=down('d')-down('a'),v=down('w')+down('arrowup')-down('s')-down('arrowdown')
    const amt=dt*(keys.has('shift')?17:9.5)/Math.max(1,Math.hypot(u,v))
    p.yaw+=dt*1.65*(down('arrowright')-down('arrowleft'))
    move(amt*(u*c+v*s),amt*(u*s-v*c))
    render()
    locate()
    activities()
  }else if(approach!==null||!glass.hidden&&!paused&&now-lastDraw>32){
    render()
    lastDraw=now
  }
  requestAnimationFrame(loop)
}

glass.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  scene?.dispose()
  scene=null
  jump('plan')
  message('Save the town and reload to resume 3D.')
})
size()
sync()
const firstView=query.get('view')||'high'
if(firstView==='top'&&w.wave)Object.assign(orbit,{tilt:.92,scale:1.3})
jump(firstView==='top'?'high':firstView)
if(mode==='walk'&&firstView==='lift'&&query.get('level')==='1'){
  p=moveLift(w,p,1)
  refresh()
}
if(mode==='floor'&&query.get('level')==='1'){level=1;refresh()}
new ResizeObserver(()=>{size();render()}).observe(frame)
document.fonts.ready.then(render)
requestAnimationFrame(loop)
window.crossings={
  get state(){return {mode,index,level,p,light,paused,orbit:{...orbit},lift:heightOf(w),riding:!!ride,gray,original,legal:!p||walkable(w,p),metrics:scene?.metrics}},
  get survey(){return w},
  move(dx,dz){if(!ride&&mode==='walk'){move(dx,dz);locate();activities()}},render
}
