import * as district from '../engine/ravine/district/index.mjs'
import * as rooms from '../engine/ravine/rooms/index.mjs'
import { createEngine, defaults, config, maxFileSize, readFile } from '../engine/ravine/survey.mjs'
import { chart, paperView, section, lightSection } from '../engine/ravine/chart.mjs'
import { stage, overlook } from '../engine/ravine/stage.mjs'
import { icon } from './ravine-icons.mjs'
import legacy from '../_output/crossings/index.html'

const $=id=>document.getElementById(id)
const all=s=>[...document.querySelectorAll(s)]
const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
function mark(key,value){
  for(const el of all('[data-'+key+']'))el.setAttribute('aria-pressed',String(el.dataset[key]===String(value)))
}
const choices=(id,list,value)=>{
  $(id).replaceChildren(...list.map(([k,t])=>new Option(t,k)))
  $(id).value=value
}
const game=createEngine(district,rooms)
const url=new URLSearchParams(location.search)
const pick=(key,list,other)=>list.find(v=>String(v)===url.get(key))??other
const edition=pick('wave',[11,12,13],13)
const winter=matchMedia('(prefers-reduced-motion: reduce)')
const paper=$('paper'),glass=$('world'),frame=$('frame'),keys=new Set()
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const q={
  wave:edition,
  profile:pick('profile',['cut','shelf'],'cut'),
  seed:url.get('seed')||defaults.seed,
  style:pick('style',['gnomish','dwarven','human','elven'],'gnomish'),
  links:pick('links',['both','high','low','none'],'both'),
  door:pick('door',[-6,0,6],0),sash:pick('sash',[-8,8],-8),
  awning:url.get('awning')==='1',shutter:url.get('shutter')==='1'
}
let world
try{world=game.generate(q)}catch{world=game.generate({wave:edition});text('message','Could not use the requested layout. Opened the original.')}
let cfg=world.cfg
let mode='high',spot='bridge',level=pick('level',['upper','lower','all'],'all')
let p,origin=null,lastUndo,pending=null,renderer,flat=null,drag=null,notice,started=false,noGL=false
let orbit=overlook(),mapCam=paperView(),floorCam=paperView(true)
let trace='',tab=edition===11?'town':edition===12?'shop':'sun'
let weather=pick('weather',['day','rain','clearing','dusk'],edition===13?'clearing':'day')
let paused=winter.matches||url.get('still')==='1',age=6,progress=null,playing=false
let cpu,revision=0,drawn=-1,lastPose='',lastSample='',timer=0
const fields=['sun','sky','lamp','mist','reflection','wet','rain'],tuning={}
const levels=['lower','upper']
const terrainName=()=>cfg.profile==='cut'?'Quench Cut':'Opposite shelf'
const activeCamera=()=>mode==='floor'?floorCam:mapCam
const drawing=()=>mode==='floor'||mode==='plan'
const addresses=()=>({...world.land.spots,...world.rooms.spots})
const local=()=>rooms.locate(world.rooms,p)
const deck=()=>p.y>=5?'upper':'lower'
const publicLevel=()=>deck()==='lower'?'Street level':'Upper level'
const trips={
  'land.loop':['Cliff circuit','Both banks, outer stairs and two crossings. The copper sign marks the first turn.'],
  'land.stepFree':['Step-free return','Use the long outer ramps. Both banks stay connected when the stairs and shops are closed.'],
  'land.shop':['To the copper sign','Cross to the north bank, then follow the low street to the workshop.'],
  'rooms.shop':['Through the workshop','Enter from the street, pass the workbench and take the stair to the high lane.'],
  'rooms.trio':['Three workshops','Start at the scales. Cross the covered walk and ascend through the shop to Pattern Hall.'],
  'rooms.loop':['Workshops and return','Through the three trades and back down the shop stair.'],
  'rooms.alley':['Below the gallery','Walk beneath the upper passage, then retrace the alley to the street.']
}
function way(key){
  if(!key)return null
  const [group,id]=key.split('.')
  return world[group].routes[id]
}
function toast(msg){
  clearTimeout(notice)
  text('callout',msg)
  $('callout').hidden=false
  notice=setTimeout(()=>$('callout').hidden=true,4400)
  text('message',msg)
}
function idle(){keys.clear();drag=null;playing=false}
function showStage(){
  if(matchMedia('(max-width:840px)').matches)frame.scrollIntoView({block:'center'})
}
function anim(){
  $('break').title=winter.matches?'Switch between rain and clearing':'Play the twelve-second clearing'
  $('break').setAttribute('aria-label',$('break').title)
  icon($('pause'),paused?'play':'pause')
  $('pause').title=paused?'Resume animation':'Pause animation'
  $('pause').setAttribute('aria-label',$('pause').title)
}
function configure(){
  const {wave,profile,seed,door,sash,links,style,route,awning,shutter}=cfg
  mark('wave',wave)
  for(const [k,v] of Object.entries({profile,links,style,route,seed}))$(k).value=v
  for(const [k,v] of Object.entries({door,sash,awning:+awning,shutter:+shutter}))mark(k,v)
  text('kicker',(profile==='cut'?'Quench Cut':'Opposite shelf')+'  /  '+wave)
  const [title,description,actions]=[
    ['Two ways home','Find the copper sign below the high road. Climb the outer stair and cross to Kiln Court.',['street','stairs','span']],
    ['From street to loft','Step into the copper shop. Climb past the workbench and leave by the upper lane.',['entrance','stair','loft']],
    ['After the shower','Watch light reach the copper on the finishing bench. Extend the awning to see where its shadow falls.',['bench','entrance','lane']]
  ][wave-11]
  text('headline',title);text('intro',description)
  $('visits').replaceChildren(...actions.map((k,i)=>{
    const el=document.createElement('button')
    el.textContent={street:'Sign',stairs:'Stair',span:'Bridge',entrance:'Door',stair:'Stair',loft:'Loft',bench:'Bench',lane:'Lane'}[k]
    el.dataset.jump=k
    el.onclick=()=>jump(k)
    if(!i)el.className='accent'
    return el
  }))
  choices('places',[[ '', 'Choose a destination' ],...Object.entries(addresses()).map(([k,v])=>[k,v.label])],'')
  $('connections').hidden=wave===11
  $('style').disabled=wave===11
  $('break').hidden=wave!==13
  for(const el of all('[data-tab=sun]'))el.hidden=wave!==13
  if(tab==='sun'&&wave!==13)tab='town'
  for(const key of ['town','shop','sun'])$(key).hidden=key!==tab
  mark('tab',tab)
  text('structure',wave===11?'The doors are closed in this study. Open Workshops to go inside.':'The two side passages can close independently. Both street entrances remain open.')
  const pinned=cfg.pins.map(s=>s.split(':')[0])
  const list=world.land.lots.map(l=>[l.id,(pinned.includes(l.id)?'◆ ':'')+l.id.replaceAll('-',' ')])
  const lot=list.some(([id])=>id===$('lot').value)?$('lot').value:list[0]?.[0]
  choices('lot',list,lot)
  pinLabel()
  const options=Object.keys(trips).filter(k=>way(k)?.length>1)
  if(!options.includes(trace))trace=''
  choices('trail',[['','Choose a route'],...options.map(k=>[k,trips[k][0]])],trace)
  routeHint()
  $('undo').disabled=!lastUndo||!!pending
  $('preview').hidden=!pending
  $('save').disabled=!!pending
  $('load').disabled=!!pending
  for(const id of ['town','shop','sun','visits','places','wayfinding'])$(id).inert=!!pending
  $('chapters').inert=!!pending
  anim()
  where()
}
function pinLabel(){
  text('pin',cfg.pins.some(s=>s.startsWith($('lot').value+':'))?'Unpin':'Pin')
  icon($('pin'),'pin')
}
function routeHint(){
  text('journey',trips[trace]?.[1]||'Choose a route to see its path and visit the starting point.')
  text('keys','A filled triangle marks your level. An outline means you are on the other level. The diamond marks the movable road bend.')
  $('trace').disabled=$('go').disabled=!trace
}
function where(){
  const here=local()
  const name=(here?.label||publicLevel())+' · '+Math.round(p.y)+' ft'
  if(lastPose!==name||drawing()||$('wayfinding').open){
    lastPose=name
    text('place',here?.id==='stair'?here.label:name)
    if($('wayfinding').open)section($('section'),p)
  }
  $('place').hidden=mode!=='walk'
  $('break').disabled=noGL&&!$('sunMap').checked
  $('pad').hidden=mode!=='walk'||!!pending
  $('cut').hidden=!(drawing()||mode==='high'&&$('cutaway').checked)
  for(const key of ['plus','minus','reset'])$(key).hidden=mode==='walk'
  for(const key of ['top','turn'])$(key).hidden=mode!=='high'
  for(const el of all('[data-mode="floor"]'))el.hidden=cfg.wave===11
  mark('level',level);mark('mode',mode);mark('weather',progress===null?weather:'')
  $('time').value=Math.round(100*(progress??(weather==='rain'?0:1)))
  text('percent',$('time').value+'%')
  paper.hidden=!drawing();glass.hidden=drawing()
}
function options(){
  return {width:Math.max(1,frame.clientWidth),height:Math.max(1,frame.clientHeight),
    mode,pose:p,orbit,level,cutaway:$('cutaway').checked,gray:$('mono').checked,
    seconds:age,motion:!paused,weather,progress,quality:$('eco').checked?'low':'high',
    exposure:$('exposure').checked?0:undefined,indoor:!!local(),...tuning}
}
function graphics(){
  if(!renderer)renderer=stage(glass)
  return renderer
}
function render(){
  const opt=options()
  const sunKey=weather+':'+opt.sun
  const show=$('sunMap').checked&&cfg.wave===13
  const active=drawing()?show?(renderer??(cpu??=stage(null))):null:renderer
  if(drawing()){
    flat=chart(paper,world,{...opt,cam:activeCamera(),detail:mode==='floor',route:way(trace),
      names:$('names').checked,spot,mono:opt.gray,showLight:show?
        (ctx,view)=>{active.sun(ctx,world,{...opt,...view})}:null})
  }else{
    try{
      if(cpu){cpu.dispose();cpu=null}
      graphics().draw(world,opt)
    }catch(e){
      console.error(e)
      fallback()
      return
    }
    if($('options').open){
      const m=renderer.metrics
      text('metrics',m.triangles.toLocaleString()+' triangles · '+m.calls+' draws · '+m.width+' × '+m.height)
    }
  }
  const model=drawing()?active:renderer
  $('beam').hidden=!model
  if(drawing()&&!$('sunMap').checked)text('sample','Enable light on the plan to trace the sunlit strip.')
  if(model&&cfg.wave===13&&(drawn!==revision||lastSample!==sunKey||$('sample').textContent.startsWith('Enable'))&&(!drawing()||$('sunMap').checked)){
    const s=world.rooms.sample
    const trial=model.inspect(s.x,s.y+.08,s.z)
    if(trial)lightSection($('beam'),world.rooms,trial,opt.sun===0)
    if(trial)text('sample',(opt.sun===0?'Direct sun off':trial.sun?'Sun path clear':'Sun path blocked')+' · '+(trial.rain?'Open to rain':'Sheltered from rain')+' at the finishing bench.')
    drawn=revision;lastSample=sunKey
  }
}
function fallback(){
  noGL=true
  mode='plan'
  renderer?.dispose();renderer=null
  drawn=-1
  idle()
  where()
  render()
  toast('3D unavailable. Explore the map, edit and save here. Reload to retry 3D.')
}
function setView(v){
  idle()
  if(v==='floor'&&cfg.wave<12)v='plan'
  if(noGL&&['high','walk'].includes(v)){toast('Reload with WebGL 2 to enable 3D.');v='plan'}
  if(v==='floor'&&mode!==v)level=deck()
  if(mode==='floor'&&v==='plan')level='all'
  mode=v
  where()
  render()
}
function assignPose(q){
  if(!game.valid(world,q))throw Error('This starting point is no longer walkable.')
  p={x:q.x,y:q.y,z:q.z,yaw:q.yaw??0,pitch:q.pitch??0}
  origin=null
}
function jump(k){
  if(pending)return
  const q=addresses()[k]
  if(!q)return
  spot=k
  assignPose(q)
  $('places').value=''
  setView('walk');showStage()
  focusView()
}
function focusView(){
  const target=drawing()?paper:glass
  target.focus({preventScroll:true})
}
function move(dx,dz){
  if(pending)return
  const a=local()
  const next=game.move(world,p,dx,dz)
  const b=rooms.locate(world.rooms,next)
  if(['shop','weigh','pattern'].includes(a?.id))origin=a.id
  if(!b)origin=null
  const changedHeight=Math.round(p.y)!==Math.round(next.y)
  p=next
  if(a?.id!==b?.id||a?.level!==b?.level||changedHeight||$('wayfinding').open)where()
}
function swap(w,pose,from){
  world=w;cfg=w.cfg;revision++
  p=pose;origin=from
  lastPose=''
  configure();render()
}
function propose(patch,description){
  if(pending)return
  idle()
  try{
    const result=game.change(world,patch,p,origin)
    $('callout').hidden=true
    pending={world,p,origin,trace,spot}
    text('changes',description+(result.relocated?' · Return to '+result.target:''))
    swap(result.world,result.pose,result.relocated?null:origin)
    showStage()
    $('apply').focus({preventScroll:true})
  }catch(e){
    if(pending)discard()
    configure()
    toast(e.message);showStage()
  }
}
function discard(){
  if(!pending)return
  const prev=pending
  pending=null
  trace=prev.trace;spot=prev.spot
  swap(prev.world,prev.p,prev.origin)
  text('message','Previous town restored')
}
function keep(){
  if(!pending)return
  lastUndo={...pending,placed:p}
  pending=null
  configure()
  text('message','Revision kept · Save to keep a copy')
}
function undo(){
  if(pending||!lastUndo)return
  idle()
  try{
    const previous=lastUndo
    const near=['x','y','z'].every(k=>Math.abs(p[k]-previous.placed[k])<.001)
    const result=near?{pose:previous.p}:game.change(world,previous.world.cfg,p,origin)
    if(!near&&result.relocated){
      propose(previous.world.cfg,'Undo and return to the prior layout')
      return
    }
    lastUndo=null
    trace=previous.trace
    swap(previous.world,result.pose,near?previous.origin:origin)
    text('message','Change undone')
  }catch(e){toast(e.message)}
}
function load(w){
  idle()
  world=w;cfg=w.cfg;revision++
  progress=null;weather=cfg.wave===13?'clearing':'day'
  spot='bridge';lastUndo=pending=null
  trace='';level='all'
  tab=cfg.wave===13?'sun':cfg.wave===12?'shop':'town'
  floorCam=paperView(true);mapCam=paperView();orbit=overlook()
  $('cutaway').checked=$('sunMap').checked=false
  assignPose(world.land.spots.bridge)
  configure();setView(noGL?'plan':'high');showStage()
}
function openOld(file){
  idle()
  const box=$('legacy'),frame=box.querySelector('iframe')
  frame.onload=()=>{
    if(!frame.srcdoc)return
    const doc=frame.contentDocument, input=doc.getElementById('file')
    const files=new DataTransfer()
    files.items.add(new File([JSON.stringify(file)],'previous.json',{type:'application/json'}))
    input.files=files.files
    input.dispatchEvent(new Event('change'))
  }
  box.showModal()
  frame.srcdoc=legacy
}
function download(name,file){
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(file)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),6000)
}
$('back').onclick=()=>$('legacy').close()
$('legacy').onclose=()=>{
  const frame=$('legacy').querySelector('iframe')
  frame.onload=null;frame.removeAttribute('srcdoc')
}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>maxFileSize)throw Error('The file exceeds 8 MB.')
    const next=readFile(await file.text())
    if(next.legacy)openOld(next.legacy)
    else{load(game.open(next));text('message','District reopened')}
  }catch{toast('Invalid town file. The previous survey is intact.')}
  finally{e.target.value=''}
}
$('save').onclick=()=>{
  download('Quench-Cut-'+cfg.wave+'-'+cfg.seed+'.json',new Blob([game.save(world)],{type:'application/json'}))
  text('message','Saved editable map')
}
$('snapshot').onclick=()=>{
  render()
  const c=drawing()?paper:glass
  c.toBlob(b=>{if(b)download('Quench-Cut-'+cfg.wave+'-'+mode+'.png',b)})
}
$('apply').onclick=keep
$('cancel').onclick=discard
$('undo').onclick=undo
$('places').onchange=e=>jump(e.target.value)
$('help').onclick=()=>{idle();$('guide').showModal()}
function bind(group,handler){
  for(const el of all('[data-'+group+']'))el.onclick=()=>handler(el.dataset[group])
}
for(const b of all('[data-icon]'))icon(b,b.dataset.icon)
bind('wave',k=>{
  if(+k!==cfg.wave&&!pending){
    progress=null;weather=+k===13?'clearing':'day'
    load(game.generate({...cfg,wave:+k}))
  }
})
bind('mode',setView)
bind('level',v=>{
  level=v
  if(mode==='high'&&v==='all')$('cutaway').checked=false
  where();render()
})
bind('tab',v=>{tab=v;configure()})
bind('weather',v=>{weather=v;progress=null;playing=false;where();render()})
bind('door',v=>propose({door:+v},'Move the doorway and its approach'))
bind('sash',v=>propose({sash:+v},'Shift the window and its wall opening'))
bind('awning',v=>propose({awning:!!+v},+v?'Extend the canvas six feet':'Retract the canvas awning'))
bind('shutter',v=>propose({shutter:!!+v},+v?'Close the workshop shutters':'Open the workshop shutters'))
$('style').onchange=e=>propose({style:e.target.value},'Change the structural frame and stair')
$('links').onchange=e=>propose({links:e.target.value},'Change the passages between the three buildings')
$('profile').onchange=e=>propose({profile:e.target.value,pins:[]},'Change the ravine profile and clear parcel pins')
$('route').onchange=e=>propose({route:+e.target.value},'Move the street bend at Kiln Court')
$('lot').onchange=pinLabel
$('pin').onclick=()=>{
  const id=$('lot').value,rest=cfg.pins.filter(s=>!s.startsWith(id+':'))
  const release=rest.length!==cfg.pins.length
  propose({pins:release?rest:[...rest,district.pin(world.land,id)]},release?'Unpin this lot':'Protect this lot on regeneration')
}
$('shuffle').onclick=()=>{
  let seed=$('seed').value.trim()
  if(seed===cfg.seed)seed=seed.replace(/(-\d+)?$/,n=>'-'+String(n?Number(n.slice(1))+1:2).padStart(2,'0'))
  propose({seed},'Regenerate the unpinned parcels with seed '+seed)
}
$('seed').onkeydown=e=>{if(e.key==='Enter')$('shuffle').click()}
$('trail').onchange=e=>{trace=e.target.value;routeHint();if(trace){level='all';mapCam=paperView();setView('plan');showStage()}else render()}
$('trace').onclick=()=>{level='all';mapCam=paperView();setView('plan')}
$('go').onclick=()=>{
  const [group,name]=trace.split('.'),[[x,z],[u,v]]=way(trace)
  assignPose({x,z,y:world[group].starts?.[name]||0,yaw:Math.atan2(u-x,z-v),pitch:0})
  setView('walk');showStage()
  focusView()
}
$('wayfinding').ontoggle=()=>section($('section'),p)
for(const k of ['mono','eco','names'])$(k).onchange=render
$('cutaway').onchange=()=>{level=$('cutaway').checked?'upper':'all';setView('high')}
$('exposure').onchange=render
$('sunMap').onchange=e=>{if(e.target.checked){setView('floor');showStage()}else{where();render()}}
$('time').oninput=e=>{weather='clearing';progress=+e.target.value/100;playing=false;where();render()}
for(const field of fields){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.checked=true
  label.className='check'
  label.append(input,field[0].toUpperCase()+field.slice(1))
  input.onchange=()=>{if(input.checked)delete tuning[field];else tuning[field]=0;render()}
  $('layers').append(label)
}
$('pause').onclick=()=>{paused=!paused;playing=false;anim();render()}
$('break').onclick=()=>{
  if(drawing()&&!noGL&&!winter.matches)setView('high')
  if(winter.matches||noGL){progress=progress===0||progress===null&&weather==='rain'?1:0;playing=false}
  else{progress=0;playing=true;paused=false}
  weather='clearing';anim();where();render()
}
winter.addEventListener('change',()=>{if(winter.matches){idle();paused=true}anim();render()})
$('wide').onclick=()=>{document.body.classList.toggle('wide');render()}
$('turn').onclick=()=>{orbit.angle+=Math.PI;render()}
$('top').onclick=()=>{orbit.tilt=1.566;orbit.angle=0;render()}
$('reset').onclick=()=>{orbit=overlook();mapCam=paperView();floorCam=paperView(true);render()}
function zoom(k){
  if(drawing()){
    const cam=activeCamera();cam.zoom=clamp(cam.zoom*k,.6,7)
  }else if(mode==='high')orbit.radius=clamp(orbit.radius/k,52,380)
  render()
}
$('plus').onclick=()=>zoom(1.25)
$('minus').onclick=()=>zoom(.8)
function takePoint(u,v){
  if(mode==='walk'||pending)return
  const hit=drawing()?flat?.feet(u,v):renderer?.pick(u/frame.clientWidth,v/frame.clientHeight)
  if(!hit)return
  const [x,z]=Array.isArray(hit)?hit:[hit.x,hit.z]
  const lot=world.rooms.lots.find(t=>x>=t.x0&&x<=t.x1&&z>=t.z0&&z<=t.z1)
  if(lot){
    const key=lot.id==='shop'?'entrance':lot.id
    if(addresses()[key]){
      spot=key;$('places').value=''
      text('message',lot.name+' selected')
      if(mode==='high')Object.assign(orbit,{x:(lot.x0+lot.x1)/2,z:(lot.z0+lot.z1)/2,y:lot.y+6,radius:74})
      else if(mode==='floor')Object.assign(floorCam,{x:(lot.x0+lot.x1)/2,z:0,zoom:2})
      else{mapCam.x=(lot.x0+lot.x1)/2;mapCam.z=0;mapCam.zoom=2.2}
      render()
    }
    return
  }
  const parcel=world.land.lots.find(l=>Math.hypot(x-l.x,z-l.z)<Math.min(l.w,l.depth)*.7)
  if(parcel){
    tab='town';$('lot').value=parcel.id;configure();text('message','Selected '+parcel.id)
  }
}
for(const canvas of [paper,glass]){
  canvas.addEventListener('wheel',e=>{if(mode!=='walk'){e.preventDefault();zoom(e.deltaY>0?.88:1.14)}},{passive:false})
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0}
  }
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.x=e.clientX;drag.y=e.clientY;drag.travel+=Math.abs(dx)+Math.abs(dy)
    if(mode==='walk'){
      p.yaw+=dx*.005;p.pitch=clamp(p.pitch-dy*.005,-1.38,1.38)
    }else if(mode==='high'){
      orbit.angle-=dx*.006;orbit.tilt=clamp(orbit.tilt+dy*.005,.29,1.567)
    }else{
      const cam=activeCamera()
      cam.x=clamp(cam.x-dx/flat.scale,-165,165);cam.z=clamp(cam.z-dy/flat.scale,-110,170)
    }
    render()
  }
  canvas.onpointerup=e=>{if(drag&&drag.id===e.pointerId&&drag.travel<5)takePoint(e.offsetX,e.offsetY);drag=null}
  canvas.onlostpointercapture=()=>{drag=null}
}
const held=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','shift']
addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(document.querySelector('dialog[open]'))return
    if(pending)discard()
    else document.body.classList.remove('wide')
    return
  }
  if(e.target.matches('input,select,textarea')||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return
  const k=e.key.toLowerCase()
  if(mode==='walk'&&held.includes(k)&&!pending){e.preventDefault();keys.add(k);return}
  if(e.repeat)return
  if(k==='m'||k==='f'){
    const name=k==='m'?'plan':'floor'
    setView(mode===name?'walk':name)
  }else if(k==='b')setView('high')
  else if(k==='v')setView('walk')
  else if(k==='+'||k==='=')zoom(1.25)
  else if(k==='-')zoom(.8)
})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
for(const b of all('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)}
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>keys.delete(b.dataset.key)
}
addEventListener('blur',idle)
document.addEventListener('visibilitychange',idle)
glass.addEventListener('webglcontextlost',e=>{e.preventDefault();idle();fallback()})
let now=performance.now()
function frameTick(t){
  const dt=clamp((t-now)*.001,0,.09)
  now=t
  if(started&&!document.hidden&&!document.querySelector('dialog[open]')){
    let redraw=false
    if(!paused&&!drawing()&&!pending)age+=dt
    if(playing&&!paused&&!pending&&!drawing()){
      progress=clamp(progress+dt/12,0,1)
      if(progress===1){playing=false;weather='clearing'}
      where();redraw=true
    }
    if(keys.size&&mode==='walk'&&!pending){
      const down=k=>Number(keys.has(k))
      p.yaw+=dt*1.7*(down('arrowright')-down('arrowleft'))
      const x=down('d')-down('a'),z=down('w')+down('arrowup')-down('s')-down('arrowdown')
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      const step=dt*(keys.has('shift')?18:9)/Math.max(1,Math.hypot(x,z))
      move((x*c+z*s)*step,(x*s-z*c)*step)
      redraw=true
    }
    if(redraw||(!paused&&!pending&&!drawing()&&t-timer>33)){
      render();timer=t
    }
  }
  requestAnimationFrame(frameTick)
}
const first=url.get('view')||'high'
const k=url.get('spot')||(first==='high'?'bridge':first)
spot=Object.hasOwn(addresses(),k)?k:'bridge'
assignPose(addresses()[spot])
configure()
if(first==='top'){orbit.tilt=1.566;orbit.angle=0}
if(url.get('cut')==='1')$('cutaway').checked=true
if(url.get('gray')==='1')$('mono').checked=true
if(url.get('lock')==='1')$('exposure').checked=true
if(url.get('quality')==='low')$('eco').checked=true
setView(['plan','floor','high'].includes(first)?first:first==='walk'||Object.hasOwn(addresses(),first)?'walk':'high')
if(first==='floor'&&levels.includes(url.get('level'))){level=url.get('level');where();render()}
started=true
new ResizeObserver(()=>render()).observe(frame)
document.fonts.ready.then(render)
requestAnimationFrame(frameTick)
window.ravine={
  get survey(){return world},
  get state(){return {pose:{...p},mode,spot,level,weather,progress,paused,playing,orbit,legal:game.valid(world,p),
    from:origin,changed:!!pending,location:local(),metrics:renderer?.metrics}},
  render,move(dx,dz){move(dx,dz);render()},
  face(yaw,pitch){if(Number.isFinite(yaw)&&Number.isFinite(pitch)){p.yaw=yaw;p.pitch=pitch;render()}},
  inspect:(x,y,z)=>renderer?.inspect(x,y,z)
}
