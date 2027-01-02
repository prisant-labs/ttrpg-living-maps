import {preview,profiles,approach,obstacles} from '../engine/settlements/detail-edition.mjs'
import {studyKit} from '../engine/settlements/detail-scene.mjs'
import {createScene} from '../engine/settlements/scene.mjs'
import {chart} from '../engine/settlements/chart.mjs'
import {freeWalk} from '../engine/settlements/detail-walk.mjs'
import {roomLayout} from '../engine/settlements/detail-walk-layout.mjs'
import {sample,length} from '../engine/settlements/walk.mjs'
import {changeKit,loadThreshold,sockets} from '../engine/settlements/threshold.mjs'
import {floorPlate,drawPlate,destinationSite,underRoof} from '../engine/settlements/floor-atlas.mjs'
import {openFloorAtlas} from './floor-atlas.mjs'
import {seasonalVisit} from '../engine/settlements/landscape.mjs'
import {seasonalKit,seasonMarks} from '../engine/settlements/landscape-view.mjs'

const $=id=>document.getElementById(id),dialog=document.querySelector('dialog')
const studies=STUDIES, views=['plan','air','walk','roam'],keys=new Set()
const step=$('step'),town=$('town'),goal=$('goal'),profile=$('profile'),sky=$('sky')
const main=document.querySelector('main'),drawing=$('drawing'),space=$('space')
let current,world,path,mode,view,walk,pose,playing=false,animated=false,dusk=false,drag,scheduled
let yaw,pitch,zoom,pan,clock=0,prev=0,timer,savedYaw=0,savedPitch=0
const pack=THRESHOLD
const graphics={}
const checks=['iron','photo','contact','smooth','exposure','glow']
let kit=null,loading=false,failed=false,visit=null
const replace=changeKit(value=>{
  dispose();kit=value
  if(value)loading=false
  request()
},()=>{loading=false;failed=true;request()})
function refreshForm(){
  const kind=$('form').value
  failed=false;loading=!!kind
  replace(kind?()=>loadThreshold(pack,kind,$('prop').value):null)
}
function workshop(){
  const {value:style}=profile
  const model=profiles[style].architecture&&!profiles[style].lite
  const advanced=style==='full'
  const options={pack,kit:model?kit:null,sky:$('photo').checked,iron:$('iron').checked}
  const effects=Object.fromEntries(checks.slice(2).map(k=>[k,$(k).checked]))
  options.lens=advanced&&Object.values(effects).some(Boolean)?effects:null
  const count=sockets(world).length
  $('form').disabled=!model||!count
  $('season').disabled=!!pose
  $('conditions').textContent=pose?'Choose Walk before changing ground.':visit?visit.summary+(path.length?'':' · No route, use Plan.'):''
  $('prop').disabled=$('form').disabled||!$('form').value
  for(const k of checks)$(k).disabled=!advanced
  $('atlas').disabled=$('approach').disabled=!destination()
  $('material').textContent=failed?'Asset unavailable · original restored':loading?'Checking local model…':
    (!model?'Use a detailed style for joinery.':!advanced?'Use Realistic for lighting.':
    count?(kit?'Fitted':'Available')+' · '+count+' matching doors':'No matching opening')
  return options
}
$('form').onchange=refreshForm
$('prop').onchange=refreshForm
$('atlas').onclick=()=>{
  keys.clear();stop()
  const plate=floorPlate(world,path)
  const sheet=$('sheets')
  sheet.querySelector('h2').textContent=world.name+' · '+(plate.site.name||'Destination')
  sheet.querySelector('p').textContent=plate.distance.toFixed(1)+' m guided route · '+plate.site.w.toFixed(1)+' × '+plate.site.d.toFixed(1)+' m · '+plate.heading.toFixed(1)+'° rotation'
  $('plate').innerHTML=drawPlate(plate)
  sheet.showModal()
}
$('print').onclick=()=>window.print()
$('routeAtlas').onclick=()=>{
  keys.clear()
  stop()
  try { openFloorAtlas(world,{target:goal.value||null,closed:visit?.closed??[]}) }
  catch(error) { note(error.message) }
}
for(const k of checks)$(k).onchange=()=>{
  if(k==='iron'||k==='photo')dispose()
  request()
}
$('control').onclick=()=>{
  for(const k of checks)$(k).checked=false
  $('form').value=$('prop').value='';refreshForm()
}
$('approach').onclick=()=>{
  const site=destination()
  const index=site?path.length-2:-1
  if(index<0)return
  $('craft').open=false
  step.value=Math.max(0,length(path.slice(0,index+1))-4.6)
  change('walk');reset()
}
space.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  dispose();change('plan');note('Graphics paused. Your position is on the plan.')
})
space.addEventListener('webglcontextrestored',()=>note('Graphics restored. Choose a view to resume.'))
function destination(){
  return destinationSite(world,path)
}
function forget(){pose=walk=null}
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const press=(id,val)=>$(id).setAttribute('aria-pressed',String(val))
function note(text){
  clearTimeout(timer)
  $('message').textContent=text
  $('message').hidden=!text
  timer=setTimeout(()=>$('message').hidden=true,4600)
}
function dispose(){view?.dispose();view=null}
function request(){
  if(!scheduled)scheduled=requestAnimationFrame(frame)
}
function move(dt){
  const n=k=>Number(keys.has(k))
  const dx=n('d')-n('a'),dz=n('w')-n('s')
  yaw+=(n('arrowright')-n('arrowleft'))*dt*1.45
  pitch=clamp(pitch+(n('arrowup')-n('arrowdown'))*dt,-1.4,1.4)
  if(dx||dz){
    const v=dt*(n('shift')?5:2.55)/Math.hypot(dx,dz)
    pose=walk.move(v*(dz*Math.sin(yaw)+dx*Math.cos(yaw)),v*(dx*Math.sin(yaw)-dz*Math.cos(yaw)))
  }
}
function frame(now){
  scheduled=null
  const dt=clamp((now-prev)/1000,0,.12)
  prev=now
  if(!dialog.open){
    if(animated)clock+=dt
    if(mode==='roam'&&keys.size)move(dt)
    if(playing){
      step.value=Number(step.value)+dt*2.2
      if(step.valueAsNumber>=Number(step.max)-.01)stop()
    }
  }
  const roaming=mode==='roam',plan=mode==='plan',distance=Number(step.value)
  const where=roaming?pose:path.length?sample(path,distance):null
  const focus=destination()?.id
  drawing.hidden=!plan;space.hidden=plan
  $('readout').textContent=pose?(pose.level?'Upper floor':pose.site?'Inside':pose.blocked?'Blocked':'On foot'):
    path.length?distance.toFixed(1)+' / '+Number(step.max).toFixed(1)+' m':'Survey'
  if(roaming){
    $('door').disabled=!pose.door
    $('door').textContent=pose.open.includes(pose.door)?'Close · E':'Open · E'
  }
  const options=workshop()
  if(plan){
    chart(drawing,world,{path,distance,zoom,pan,closed:visit?.closed??[],site:focus,dusk,props:current.props,roads:current.roads,plots:current.plots,position:pose,bearing:pose?savedYaw:undefined,
      marks:visit?(c,X,Z,s)=>seasonMarks(c,visit,X,Z,s):null})
  }else{
    try{
      if(!view&&!space.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true}))throw new Error('WebGL unavailable')
      view??=createScene(space,world,seasonalKit(studyKit({...current,world},profile.value,options),visit),graphics)
      const sheltered=roaming?!!pose.site:mode==='walk'&&where&&underRoof(world,where)
      const stats=view.draw({mode:roaming?'walk':mode,path:roaming?[pose]:path,distance:roaming?0:distance,
        open:pose?.open,position:pose,dusk,yaw,pitch,zoom,focus,closed:visit?.closed??[],weather:sky.value,time:clock,sheltered,lens:options.lens})
      space.dataset.metrics=JSON.stringify(stats)
      if(options.lens&&!stats.applied)$('material').textContent='Effects unavailable · base view'
      $('stats').textContent=stats.triangles.toLocaleString()+' submitted triangles including any shadow pass · '+stats.calls+' draw calls · '+space.width+' × '+space.height+' pixels'
    }catch(err){
      console.warn(err)
      dispose();change('plan');note('3D unavailable. The plan is still usable.');return
    }
  }
  if(!dialog.open&&(playing||animated&&!plan||roaming&&keys.size))request()
}
function stop(){playing=false;$('play').textContent='▶'}
function reset(){
  yaw=mode==='air'?-.34:0;pitch=mode==='air'?.71:.075
  zoom=mode==='air'&&path.length?2.2:1;pan={x:0,z:0}
  request()
}
function controls(){
  views.forEach(k=>press(k,k===mode))
  const roaming=mode==='roam',plan=mode==='plan'
  $('pad').hidden=!roaming
  $('turn').disabled=plan
  const site=destination()
  $('stairs').hidden=!roaming||!site||!roomLayout(site,world.nodes).stair
  $('dusk').disabled=plan
  $('play').disabled=step.disabled=roaming||!path.length
  $('walk').disabled=$('roam').disabled=!path.length
  profile.disabled=plan
  for(const choice of profile.options)choice.disabled=roaming&&!profiles[choice.value].architecture
  sky.disabled=plan||!profiles[profile.value].environment
  if(sky.disabled&&!plan)sky.value='clear'
  $('motion').disabled=plan
  $('tip').textContent=roaming?'WASD to move · Drag to look · E at a door':plan?'Drag to pan · Scroll to zoom':mode==='air'?'Drag to orbit · Scroll to zoom':'Drag to look around · Slide to walk'
  request()
}
function change(next){
  stop();keys.clear();note('')
  const old=mode
  if(old==='roam'){savedYaw=yaw;savedPitch=pitch}
  if(next==='roam'){
    if(!path.length)return
    if(pose&&walk&&profiles[profile.value].architecture){
      mode='roam';reset();yaw=savedYaw;pitch=savedPitch;controls();return
    }
    try{
      const p=sample(path,Number(step.value))
      const opts={obstacles:obstacles(current.props),closed:visit?.closed,grade:visit?.grade}
      const threshold=world.sites.flatMap(s=>s.doors).filter(id=>path.some(v=>v.id===id&&Math.hypot(p.x-v.x,p.z-v.z)<.6))
      try{walk=freeWalk(world,{...opts,start:p,open:threshold})}
      catch{walk=freeWalk(world,opts);note('Resumed at the clear start of the route.')}
      pose=walk.read()
      if(!profiles[profile.value].architecture){profile.value='full';dispose()}
      mode=next;reset();yaw=sample(path,pose.x===p.x&&pose.z===p.z?Number(step.value):0).yaw
    }catch{note('No clear starting point. Try the guided walk.');return}
  }else{
    mode=next
    if(old!==mode||mode==='air'||mode==='plan')reset()
  }
  if(next==='walk')forget()
  controls()
}
function target(){
  forget()
  path=visit?visit.path(goal.value):approach(world,goal.value)
  step.max=length(path);step.value=0
  change(path.length?'walk':'plan');reset()
}
function choose(){
  visit=null;$('season').value=''
  current=studies[town.selectedIndex];world=current.world;dispose()
  $('name').textContent=world.name
  $('intro').textContent=current.notes.join(' ')||'One shared settlement survey. Try a second destination or a different landscape.'
  $('links').replaceChildren()
  for(const [label,href] of Object.entries(LINKS)){
    const a=document.createElement('a');a.href=href;a.textContent=label
    $('links').append(a,document.createElement('br'))
  }
  goal.replaceChildren()
  for(const t of world.targets)goal.add(new Option(world.nodes.find(n=>n.id===t).name,t))
  if(!goal.length)goal.add(new Option('Footprints',''))
  goal.disabled=!world.targets.length
  target()
}
for(const [i,s] of studies.entries())town.add(new Option(s.world.name,i))
town.onchange=choose;goal.onchange=target
$('season').onchange=()=>{
  if(pose)return
  const season=$('season').value
  try{
    visit=season?seasonalVisit(current.world,{season}):null
    world=visit?.world??current.world
    dispose();target()
    if(visit)note(visit.summary)
  }catch{
    visit=null;world=current.world;$('season').value=''
    dispose();target();note('Season unavailable. Original survey restored.')
  }
}
views.forEach(k=>$(k).onclick=()=>change(k))
$('turn').onclick=()=>{yaw+=Math.PI;request()}
$('dusk').onclick=()=>{dusk=!dusk;press('dusk',dusk);request()}
$('motion').onclick=()=>{animated=!animated;press('motion',animated);request()}
$('door').onclick=()=>{if(walk){pose=walk.toggle();if(pose.blocked)note('Step away from the door.');request()}}
$('stairs').onclick=()=>{
  const site=destination()
  const stair=roomLayout(site,world.nodes).stair
  const a=(site.angle??0)*Math.PI/180,r=stair.d/2+.68
  const start={x:site.x+stair.x*Math.cos(a)-r*Math.sin(a),z:site.z+r*Math.cos(a)+stair.x*Math.sin(a),y:site.y}
  try{
    walk=freeWalk(world,{start,open:pose.open,obstacles:obstacles(current.props),closed:visit?.closed,grade:visit?.grade})
    pose=walk.read();yaw=a;pitch=.3;request();note('Walk forward to climb. Look back to descend.')
  }catch{note('The foot of this staircase is obstructed.')}
}
$('reset').onclick=()=>{if(mode==='roam'){forget();step.value=0;change('roam')}else reset()}
profile.onchange=()=>{if(!profiles[profile.value].architecture)forget();dispose();controls()}
sky.onchange=request
step.oninput=()=>{forget();stop();request()}
$('play').onclick=()=>{
  if(playing){stop();return}
  forget()
  if(Number(step.value)>=Number(step.max)-.01)step.value=0
  playing=true;$('play').textContent='Ⅱ';prev=performance.now();request()
}
function scale(factor){
  zoom=clamp(zoom*factor,.62,mode==='walk'||mode==='roam'?1.73:12);request()
}
$('plus').onclick=()=>scale(1.3);$('minus').onclick=()=>scale(1/1.3)
main.onwheel=e=>{if(e.target.tagName==='CANVAS'){e.preventDefault();scale(e.deltaY<0?1.15:1/1.15)}}
main.onpointerdown=e=>{
  if(e.target.tagName!=='CANVAS')return
  drag=[e.clientX,e.clientY];main.setPointerCapture(e.pointerId)
}
main.onpointermove=e=>{
  if(!drag)return
  const x=e.clientX-drag[0],y=e.clientY-drag[1]
  drag=[e.clientX,e.clientY]
  if(mode==='plan'){pan.x+=x;pan.z+=y}
  else{yaw-=x*.005;pitch=clamp(pitch+y*.005,mode==='air'?.06:-1.42,1.52)}
  request()
}
main.onlostpointercapture=()=>drag=null
window.onkeydown=e=>{
  const k=e.key.toLowerCase()
  if(dialog.open||$('sheets').open||mode!=='roam'||e.ctrlKey||e.metaKey||e.altKey)return
  if(k==='e'&&!e.repeat)$('door').click()
  if(['w','a','s','d','shift','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    if(k.startsWith('arrow')&&e.target.tagName==='SELECT')return
    e.preventDefault();keys.add(k);request()
  }
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onblur=()=>{keys.clear();stop()}
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);request()}
  b.onlostpointercapture=()=>keys.delete(b.dataset.key)
  b.onclick=e=>{if(e.detail===0&&walk){keys.add(b.dataset.key);move(.15);keys.clear();request()}}
}
$('help').onclick=()=>{keys.clear();stop();dialog.showModal()}
dialog.onclose=request
$('save').onclick=()=>{
  const a=document.createElement('a')
  a.download=world.id+'-study.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(current)],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>2000000)throw new Error()
    const study=preview(JSON.parse(await file.text()))
    studies.push(study);town.add(new Option(study.world.name,studies.length-1))
    town.selectedIndex=studies.length-1;choose();dialog.close();$('result').textContent=''
    if(study.notes.length)note(study.notes[0].slice(0,150))
  }catch{$('result').textContent='Unsupported or damaged file. The current survey is unchanged.'}
  e.target.value=''
}
new ResizeObserver(request).observe(main)
window.addEventListener('pagehide',event=>{
  keys.clear()
  if(event.persisted)return
  replace(null);dispose()
  graphics.renderer?.dispose()
  graphics.renderer=null
})
window.addEventListener('pageshow',event=>{if(event.persisted)refreshForm();request()})
choose()
const query=new URLSearchParams(location.search)
const requested=studies.findIndex(s=>s.world.id===query.get('world'))
if(requested>=0){town.selectedIndex=requested;choose()}
if(Object.hasOwn(profiles,query.get('profile')))profile.value=query.get('profile')
if(world.targets.includes(query.get('target'))){goal.value=query.get('target');target()}
if(query.has('metres')&&Number.isFinite(Number(query.get('metres'))))step.value=query.get('metres')
if(query.get('dusk')==='1')$('dusk').click()
if(views.includes(query.get('view')))change(query.get('view'))
if(['high','low','baked'].includes(query.get('joinery'))){$('form').value=query.get('joinery');refreshForm()}
for(const k of checks)$(k).checked=query.get(k)==='1'
controls()
