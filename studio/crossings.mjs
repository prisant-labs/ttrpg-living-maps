import { dimensions, edit, generate, places, reopen, reseed } from '../engine/generation/world.mjs'
import { toWorld, toLocal } from '../engine/geography/coordinates.mjs'
import { surface } from '../engine/geography/terrain.mjs'
import { travel, walkable, floorLevel } from '../engine/geography/travel.mjs'
import { floorPlan } from '../engine/rendering-2d/floor-plan.mjs'
import { atlas } from '../engine/rendering-2d/atlas.mjs'
import { stage } from '../engine/rendering-3d/scene.mjs'

const $=id=>document.getElementById(id)
const all=selector=>[...document.querySelectorAll(selector)]
const query=new URLSearchParams(location.search)
const paper=$('paper'),glass=$('glass'),frame=$('frame')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const keys=new Set()
const saves=new Map()
const initial=Object.hasOwn(places,query.get('world'))?query.get('world'):'canopy'
let w=generate(initial),index=query.get('bank')==='east'?1:0
let b=w.buildings[index],mode='plan',level=0,p=null
let light=['day','dusk','rain'].includes(query.get('weather'))?query.get('weather'):'day'
let scene,pick,drag,approach=null,paused=reduced,time=8,zoom=false,trace=false,previous=null
const message=s=>$('message').textContent=s
const stop=()=>{keys.clear();drag=null;approach=null}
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
      (q.wing&&Math.abs(u)<=8&&v<0&&v>=-q.d/2-12)
  })
}

function sync(){
  document.body.dataset.site=w.kind
  const labs=location.protocol==='file:'?'https://projects.prisantlabs.com/ttrpg-living-maps/labs/':'../../'
  $('labs').href=labs+'#wave5-'+w.kind
  document.querySelector('.history').href=labs+'#archive'
  document.title=w.name+' · Three Crossings'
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
  const local=(u,v,e,yaw,pitch,fov)=>{
    const [x,z]=toWorld(b,u,v)
    return pose(x,z,(surface(w,x,z)??b.base)+e,b.turn+yaw,pitch,fov)
  }
  if(name==='high'){
    const port=w.kind==='port'
    return pose(port?30:14,port?218:183,w.bridge.y+(port?148:126),port?-.138:-.07,port?-.586:-.56,53)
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

function locate(){
  const now=inside()
  const s=now?now.name+' · '+(p.eye>now.base+5.55&&p.eye<now.base+15.45?'Stairs':
    floorLevel(now,p)?'Upper floor':'Ground floor'):w.name+' · '+w.profile.description
  if($('location').textContent!==s)$('location').textContent=s
}
function refresh(){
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
    high:'Choose Walk to descend. Use the map to select a different landmark.',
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
  if(!['high','walk','plan','floor','bridge','door','stair','loft','harbor'].includes(next))next='high'
  if(!['plan','floor'].includes(next)&&!scene){
    try{
      scene=stage(glass)
      size()
      scene.load(w)
      scene.light(light)
    }catch(e){
      console.error(e)
      scene?.dispose()
      scene=null
      next='plan'
      message('3D unavailable. You can still explore the plans.')
    }
  }
  if(next==='walk'&&!p)next='door'
  if(next==='door'&&mode==='high'&&!reduced)approach=performance.now()
  if(['bridge','door','stair','loft','harbor'].includes(next)){
    p=camera(next)
    next='walk'
  }
  if(next==='floor'&&inside())level=floorLevel(b,p)
  mode=next
  refresh()
}

function select(i){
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
  const changed=next.kind!==w.kind
  w=next
  index=i
  b=w.buildings[i]
  previous=old
  if(changed){p=null;level=0;trace=false;zoom=false}
  if(scene){scene.load(w);scene.light(light)}
  if(p&&!walkable(w,p))p=camera('door')
  sync()
  jump(view)
}

function change(make,notice,view=mode){
  try{
    const next=make()
    load(next,index,{w,index},view)
    message(notice)
  }catch(e){sync();message(e.message)}
}
function update(key,value){
  if(b[key]===value)return
  const view=key==='bay'&&mode==='walk'&&!inside()?'door':mode
  change(()=>edit(w,b.id,{[key]:value}),'Edited · save to keep',view)
}
for(const el of all('[data-world]'))el.onclick=()=>{
  if(el.dataset.world===w.kind)return
  saves.set(w.kind,{w,index,previous})
  const next=saves.get(el.dataset.world)
  load(next?.w??generate(el.dataset.world),next?.index??0,next?.previous??null,mode==='walk'?'door':mode)
  message('')
}
for(const el of all('[data-view]'))el.onclick=()=>jump(el.dataset.view)
for(const el of all('[data-jump]'))el.onclick=()=>jump(el.dataset.jump)
for(const el of all('[data-floor]'))el.onclick=()=>{jump('floor');level=+el.dataset.floor;refresh()}
for(const key of ['bay','side'])for(const el of all('[data-'+key+']'))el.onclick=()=>update(key,+el.dataset[key])
for(const key of ['w','d'])$(key).onchange=()=>{update(key,+$(key).value);$(key).blur()}
$('wing').onchange=()=>{update('wing',$('wing').checked);$('wing').blur()}
for(const el of all('[data-light]'))el.onclick=()=>{
  light=el.dataset.light
  scene?.light(light)
  if(glass.hidden)jump(p?'walk':'high')
  else refresh()
}
$('next').onclick=()=>select(1-index)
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
$('save').onclick=()=>download(w.kind+'-'+w.seed+'.json',new Blob([JSON.stringify(w)],{type:'application/json'}))
$('png').onclick=()=>(glass.hidden?paper:glass).toBlob(blob=>download(w.kind+'-'+w.seed+'-'+mode+'.png',blob))
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>2e6)throw new Error('Too large')
    const next=reopen(JSON.parse(await file.text()))
    if(next.kind!==w.kind)saves.set(w.kind,{w,index,previous})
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
  if(k==='m')jump(mode==='walk'||mode==='high'?'plan':'walk')
  if(k==='f')jump(mode==='floor'?'walk':'floor')
  if(k==='escape'){
    if(document.body.classList.contains('wide'))document.body.classList.remove('wide')
    else jump('plan')
  }
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',stop)
for (const el of all('[data-key]')){
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
  el.onlostpointercapture=()=>keys.delete(el.dataset.key)
}
glass.onpointerdown=e=>{
  if(mode==='walk'){
    approach=null
    glass.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
}
glass.onlostpointercapture=()=>drag=null
glass.onpointermove=e=>{
  if(!drag||mode!=='walk')return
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
  if(keys.size&&mode==='walk'){
    approach=null
    const down=k=>+keys.has(k),s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    const u=down('d')-down('a'),v=down('w')+down('arrowup')-down('s')-down('arrowdown')
    const amt=dt*(keys.has('shift')?17:9.5)/Math.max(1,Math.hypot(u,v))
    p.yaw+=dt*1.65*(down('arrowright')-down('arrowleft'))
    move(amt*(u*c+v*s),amt*(u*s-v*c))
    render()
    locate()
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
jump(query.get('view')||'high')
if(mode==='floor'&&query.get('level')==='1'){level=1;refresh()}
new ResizeObserver(()=>{size();render()}).observe(frame)
document.fonts.ready.then(render)
requestAnimationFrame(loop)
window.crossings={
  get state(){return {mode,index,level,p,light,paused,legal:!p||walkable(w,p),metrics:scene?.metrics}},
  get survey(){return w},
  move,render
}
