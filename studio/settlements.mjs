import {route,edit,open,save,validate} from '../engine/settlements/model.mjs'
import {length} from '../engine/settlements/walk.mjs'
import {chart,viewport} from '../engine/settlements/chart.mjs'
import {createScene} from '../engine/settlements/scene.mjs'

const $=id=>document.getElementById(id)
const worlds=SURVEYS.map(validate)
const byId=(rows,id)=>rows.find(x=>x.id===id)
const url=new URLSearchParams(location.search)
let imported,world,scene,path=[],closed=[],distance=0,total=0,mode='paper',dusk=false,grade=true,hit
let yaw=0,pitch=.73,zoom=1,pan={x:0,z:0},focus=null,playing=false,previous=0
let undo=[],pointer,frame,revision=0
const site=()=>byId(world.sites,$('site').value)
const label=t=>t.name||t.id.replaceAll('-',' ')
const bridgeTitle=e=>e.id.charAt(0).toUpperCase()+e.id.slice(1).replaceAll('-',' ')
const status=t=>$('status').textContent=t
const pressed=(b,v)=>b.setAttribute('aria-pressed',v)
const clip=(n,a,b)=>Math.max(a,Math.min(b,n))
function menu(id,items,selected) {
  const el=$(id)
  el.replaceChildren(...items.map(t=>new Option(label(t),t.id)))
  if(items.some(t=>t.id===selected))el.value=selected
}
function draw(){
  const mini=mode!=='paper'
  if(mini){
    try{
      if(!scene)scene=createScene($('scene'),world)
      scene.draw({mode,yaw,pitch,zoom,path,distance,closed,dusk,focus,grade})
    }catch(error){
      console.warn(error.message)
      stop();scene?.dispose();scene=null
      view('paper');status('3D is unavailable. Explore and edit the illustrated plan.');return
    }
  }
  hit=chart($('plan'),world,{path,distance,zoom,pan,closed,site:$('site').value,mini,dusk})
  $('readout').textContent=path.length?Math.round(distance)+' m':'—'
  $('distance').value=total?1000*distance/total:0
}
function stop(){
  playing=false;cancelAnimationFrame(frame);$('play').textContent='▶'
}
function tick(time){
  if(!playing)return
  const step=Math.min((time-previous)/1000,.2);previous=time
  distance=Math.min(total,distance+step*4)
  draw()
  if(distance>=total)stop()
  if(playing)frame=requestAnimationFrame(tick)
}
function reset(){
  zoom=1;yaw=0;pitch=mode==='walk'?0:.73;focus=null;pan={x:0,z:0}
}
function view(next){
  if(next==='walk'&&!total)next='paper'
  if(next!==mode){stop();mode=next;reset()}
  $('turn').hidden=mode!=='walk'
  for(const id of ['paper','air','walk'])pressed($(id),mode===id)
  $('scene').hidden=mode==='paper'
  $('grade').disabled=mode==='paper'
  $('plan').classList.toggle('inset',mode!=='paper')
  $('hint').textContent=mode==='paper'?'Pick a roof · Drag to pan':mode==='air'?'Drag to orbit · Select the inset for the plan':'Drag to look around · Scrub to move'
  draw()
}
function reroute(){
  stop()
  if(mode==='walk')reset()
  path=world.targets.length?route(world,$('target').value,closed):[]
  total=length(path);distance=0
  $('length').textContent=path.length?total.toFixed(1)+' m':world.targets.length?'No route':'Survey only'
  for(const id of ['play','walk','distance'])$(id).disabled=!total
  for(const b of $('crossings').children){
    const off=closed.includes(b.value)
    pressed(b,!off)
    b.textContent=bridgeTitle(byId(world.edges,b.value))+' · '+(off?'Closed':'Open')
  }
  status(path.length?'Route follows surveyed elevations.':world.targets.length?'No open path. Reopen a crossing or choose another destination.':'This survey contains no guided journey.')
  view(mode)
}
function inspect(){
  const t=site()
  $('culture').value=t.culture;$('roof').value=t.roof
  for(const id of ['culture','roof'])$(id).disabled=!!t.locked
  $('undo').disabled=!undo.length
  if(focus)focus=t.id
  status(t.locked?'Protected building.':label(t)+' · '+t.floors+' storey'+(t.floors===1?'':'s')+' · '+t.doors.length+' surveyed entrances')
}
function install(data){
  validate(data)
  stop();revision++;scene?.dispose();scene=null
  world=data;closed=[];undo=[];reset()
  menu('place',worlds,data.id)
  if(imported)$('place').add(new Option(imported.name+' · file','@file',false,imported===data))
  $('summary').textContent=world.sites.length+' buildings · '+world.nodes.length+' route points · '+world.edges.filter(e=>e.kind==='bridge').length+(world.edges.filter(e=>e.kind==='bridge').length===1?' crossing':' crossings')
  menu('site',world.sites,world.sites.find(t=>t.doors.length&&!t.locked)?.id)
  menu('target',world.targets.map(id=>byId(world.nodes,id)))
  $('target').disabled=!world.targets.length
  $('from').textContent=byId(world.nodes,world.start)?.name||'survey'
  $('crossings').replaceChildren(...world.edges.filter(e=>e.kind==='bridge').map(e=>{
    const b=document.createElement('button');b.value=e.id
    b.onclick=()=>{closed=closed.includes(e.id)?closed.filter(k=>k!==e.id):[...closed,e.id];reroute()}
    return b
  }))
  inspect();reroute()
}
function replace(next){
  stop();revision++;scene?.dispose();scene=null
  world=next;inspect();draw()
}
function link(blob,filename){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
for(const id of ['paper','air','walk'])$(id).onclick=()=>view(id)
$('place').onchange=()=>install($('place').value==='@file'?imported:byId(worlds,$('place').value))
$('site').onchange=()=>{inspect();draw()}
$('target').onchange=reroute
$('distance').oninput=()=>{stop();distance=total*Number($('distance').value)/1000;draw()}
$('play').onclick=()=>{
  if(playing){stop();return}
  if(distance>=total)distance=0
  playing=true;previous=performance.now();$('play').textContent='Ⅱ'
  frame=requestAnimationFrame(tick)
}
$('grade').onclick=()=>{grade=!grade;pressed($('grade'),grade);draw()}
$('dusk').onclick=()=>{dusk=!dusk;pressed($('dusk'),dusk);draw()}
for(const field of ['roof','culture'])$(field).onchange=()=>{
  const next=edit(world,site().id,{[field]:$(field).value})
  undo.push(world);if(undo.length>20)undo.shift()
  replace(next)
}
$('undo').onclick=()=>{if(undo.length)replace(undo.pop())}
$('turn').onclick=()=>{yaw+=Math.PI;pitch=0;draw()}
$('reset').onclick=()=>{reset();draw()}
$('locate').onclick=()=>{
  if(mode==='walk')view('air')
  const t=site();reset()
  if(mode==='paper'){
    const p=$('plan'), {scale,X,Z}=viewport(world.bounds,p.clientWidth,p.clientHeight-106,1,pan)
    zoom=clip(Math.min(p.clientWidth,p.clientHeight)*.33/(Math.max(t.w,t.d)*scale),1,14)
    pan={x:(p.clientWidth/2-X(t.x))*zoom,z:((p.clientHeight-106)/2-Z(t.z))*zoom}
  }else{focus=t.id;zoom=4}
  draw()
}
function magnify(f){
  const z=clip(zoom*f,mode==='walk'?.79:.65,mode==='paper'?14:mode==='walk'?1.78:8)
  pan.x*=z/zoom;pan.z*=z/zoom;zoom=z;draw()
}
$('plus').onclick=()=>magnify(1.32);$('minus').onclick=()=>magnify(1/1.32)
$('surface').addEventListener('wheel',e=>{e.preventDefault();magnify(e.deltaY>0?.89:1.12)},{passive:false})
for(const el of [$('plan'),$('scene')]){
  el.onpointerdown=e=>{
    el.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,moved:0,id:e.pointerId}
  }
  el.onpointermove=e=>{
    if(!pointer||e.pointerId!==pointer.id)return
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
    pointer.moved+=Math.abs(dx)+Math.abs(dy);pointer.x=e.clientX;pointer.y=e.clientY
    if(mode==='paper'){pan.x+=dx;pan.z+=dy}
    else{yaw-=dx*.009;pitch=clip(pitch+dy*.006,mode==='walk'?-.7:.22,mode==='walk'?.85:1.48)}
    draw()
  }
  el.onpointercancel=()=>{pointer=null}
  el.onpointerup=e=>{
    if(pointer&&pointer.moved<6&&el===$('plan')){
      if(mode!=='paper')view('paper')
      else{
        const id=hit(e.offsetX,e.offsetY)
        if(id){$('site').value=id;inspect();draw()}
      }
    }
    pointer=null
  }
}
$('help').onclick=()=>$('tips').showModal()
$('save').onclick=()=>link(new Blob([save(world)],{type:'application/json'}),world.id+'.json')
$('picture').onclick=()=>{
  stop();draw()
  $(mode==='paper'?'plan':'scene').toBlob(blob=>{if(blob)link(blob,world.id+'-'+mode+'.png')})
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const input=$('file'),file=input.files[0],at=revision
  input.value=''
  if(!file)return
  try{
    if(file.size>4000000)throw Error('Too large')
    const data=open(await file.text())
    if(at!==revision)throw Error('Map changed')
    // Imported copies retain their own identity and never overwrite the built-ins.
    imported=data
    install(data)
    status('Opened a copy. The original file has not changed.')
  }catch{status('File refused. The current settlement is unchanged. Use a version 1 settlement map.')}
}
install(byId(worlds,url.get('world'))||worlds[0])
if(url.get('view')==='air'||url.get('view')==='walk')view(url.get('view'))
new ResizeObserver(draw).observe($('surface'))
document.fonts.ready.then(draw)
