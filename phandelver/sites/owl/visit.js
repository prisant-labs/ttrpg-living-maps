'use strict'
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)]
const params=new URLSearchParams(location.search)
// A file URL may reject changes to the query. A tab's history state still survives reload.
const retained=history.state?.owlParty
if(retained==='A'||retained==='B'){
 params.set('party',retained);params.delete('entry');params.delete('place')
}
const key='living.phandelver.owl-1.ridge.v1'
const names={ridge:'Low ridge',west:'West gap',east:'East gap',well:'Well lip',tent:'Pavilion','tower-shell':'Watchtower',side:'West flank',back:'Way out'}
const notes={
 owl:'The ridge drops into a walled yard. A bright seam of canvas catches the light between the stones.',
 ridge:'Follow the old path to either gap. The west path faces canvas. The eastern scramble passes below the tower.',
 west:'The pavilion is straight ahead. Skirt its west side, cross to the well or call out from the gap.',
 east:'The dark stump rises to the right. Leave room to retreat through this breach.',
 well:'The windlass has worn grooves across the lip. Inspect the water independently of the camp.',
 tent:'A gold seam marks the closed flap. Inside, allow for a cot, desk, chair, provisions and clothes chest. Resolve entry separately.',
 'tower-shell':'The sill faces south. Check for an odor before approaching. Twelve can emerge into two ranks with the center of the yard open.',
 side:'A narrow path passes between the canvas and the west wall. The north breach leads back around the camp.',
 back:'Follow either fork uphill to the low crest. The coast is a regional link only.'
}
let party=params.get('party')==='B'?'B':'A',mode,focus,render,raw,storeOK=true,dirty=false
let plan={...Ground.base},g=Ground.survey(plan),texture,visits={A:Ground.fresh(),B:Ground.fresh()},v=visits[party]
function tell(s){$('feedback').textContent=s}
function read(){
 try{return globalThis.phState.store.getItem(key)}catch{storeOK=false;return null}
}
// raw is set only after successful full validation or a successful save.
// A full byte comparison includes the other party and edits to shared ground.
function checkOutput(){
 const latest=read(),conflict=!storeOK||latest!==raw
 const saved=conflict||latest===null?null:JSON.parse(latest)
 const samePlan=!conflict&&Object.keys(Ground.base).every(k=>plan[k]===(saved?.plan??Ground.base)[k])
 const allowCourt=samePlan&&v.water===true&&saved?.visits[party].water===true
 $('arrival').disabled=!samePlan
 $('court').disabled=!allowCourt
 $('print').disabled=conflict
 if(conflict)$('printmap').removeAttribute('src')
 $('guard').textContent=conflict?'Storage changed or is unavailable. Print and downloads locked. Copy any unsaved notes before restoring.':
  !samePlan?'Save the revised plan before downloading.':
  v.water&&!allowCourt?'Save the inspection before downloading the courtyard.':''
 return {current:!conflict,arrival:samePlan,court:allowCourt}
}
window.addEventListener('phandelver-record',e=>{if(e.key===key||e.key===null)checkOutput()})
window.addEventListener('pageshow',checkOutput)
window.addEventListener('focus',checkOutput)
function restore(){
 const data=read()
 if(!data){tell(storeOK?'No saved visit in this browser.':'Browser storage unavailable. This visit is temporary.');return false}
 try{
  const d=JSON.parse(data),a=Ground.survey(d.plan)
  if(d.site!==Ground.site||!['A','B'].every(k=>Ground.validVisit(d.visits[k],a)))throw Error()
  raw=data;g=a;plan=d.plan;visits=d.visits;v=visits[party];dirty=false
  tell('Saved positions and notes restored.');return true
 }catch{tell('Invalid or older save. Kept current work. Writes paused.');return false}
}
function pinParty(){
 const u=new URL(location.href)
 u.searchParams.delete('entry');u.searchParams.delete('place');u.searchParams.set('party',party)
 try{history.replaceState({owlParty:party},'',u)}
 catch{history.replaceState({owlParty:party},'')}
}
function save(){
 const latest=read()
 if(!storeOK||latest!==raw)checkOutput()
 if(!storeOK){tell('Storage unavailable. Leave this tab open.');return false}
 if(latest!==raw){tell('Storage changed elsewhere. Save blocked. Restore to use the other copy.');return false}
 if(!Object.values(visits).every(a=>Ground.validVisit(a,g))){tell('Invalid visit. Save blocked.');return false}
 try{
  const data=JSON.stringify({site:Ground.site,plan,visits})
  globalThis.phState.store.setItem(key,data);raw=data;dirty=false;pinParty();stats();tell('Saved both visits and this proposal locally.');return true
 }catch{tell('Browser could not store this visit. Keep this tab open.');return false}
}
const fields=['scout','water','odor','inside','mark','tor','name','report','answer','note']
function stats(){
 $('party').value=party;$('atlas').href='../../atlas/index.html?entry=owl&party='+party
 $('place').textContent=names[focus]|| (focus==='owl'?'From the crest':'On foot')
 $('description').textContent=notes[focus]||'Walk to within eight feet of the tent or near the tower to resolve a first approach. The encounter distance is provisional.'
 all('#stops button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===focus))
 $('coords').textContent=v.pos.slice(0,2).map(a=>a.toFixed(1)).join(', ')+' ft · '+Math.round(v.pos[2])%360+'°'
 let line=v.approach?(Ground.living(v)?Ground.living(v)+' of 12 '+(v.talk?'halted for talks':'active')+' · '+names[v.approach]+' approach.':'All twelve down.'):'No emergence.'
 if(v.talk)line+=' Temporary parley. Confirm on return.'
 line+=' '+{open:'Daran’s report is open.',witness:'Only observations reported.',purpose:'Purpose reported.'}[v.report]
 $('situation').textContent=line
 $('call').textContent=v.talk?'End talks':v.contact?'Address Kost':'Call out'
 $('loss').disabled=!Ground.living(v)||v.talk
 for(let id of fields)$(id)[$(id).type==='checkbox'?'checked':'value']=v[id]
 for(let id of ['mark','tor','name'])$(id).disabled=!v.contact
 $('answer').disabled=!(v.tor==='done'||v.name==='done')
 $('inside').disabled=!v.approach;checkOutput()
 $('save').textContent=dirty?'Save visit *':'Save visit'
}
function ink(){
 let c=Ink.draw(g,texture,v,$('grid').checked,$('ink').checked,focus),m=$('map')
 m.width=c.width;m.height=c.height;m.getContext('2d').drawImage(c,0,0)
}
function show(){
 stats()
 if(mode==='plan')ink()
 else try{
  render??=window.makeRidge($('world'));render(g,texture,v,mode)
 }catch{tell('3D unavailable. The illustrated plan and stops still work.');setMode('plan')}
}
function setMode(m){
 mode=['aerial','walk'].includes(m)?m:'plan'
 all('#modes a').forEach(a=>{if(a.hash==='#'+mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 $('world').hidden=$('moves').hidden=mode==='plan';$('map').hidden=mode!=='plan'
 all('.checks input').forEach(a=>a.disabled=mode!=='plan')
 $('hint').textContent={plan:'Select a landmark or use the stops. The arrow shows your gaze. S marks a scout. K marks the speaker.',
 aerial:'Drag to orbit. Use ↑ and ↓ to zoom. Switch to Walk to stand at the selected stop.',
 walk:'Drag to look. Use arrows or WASD to walk and turn. Q and E tilt. Walking close can start the encounter.'}[mode]
 all('#moves button').forEach((b,i)=>{b.hidden=i>3&&mode==='aerial';b.textContent=(mode==='aerial'?['↶ Left','Closer','Farther','Right ↷']:['↶ Left','Forward','Back','Right ↷','Look up','Look down'])[i]||''})
 show()
}
function stop(id){
 focus=id;v.pos=[...g.stops[id]];v.pitch=id==='well'?-12:id==='ridge'||id==='owl'?-8:id==='tower-shell'?9:0
}
function changed(){dirty=true;tell('');show()}
function draft(){
 for(let k of Object.keys(plan))$(k).value=plan[k]
}
function reload(){
 texture=Ink.terrain(g);draft();focus=Object.keys(names).find(k=>Ground.dist(v.pos,g.stops[k])<.01);show()
}
for(const [k,label] of Object.entries(names)){
 let b=document.createElement('button');b.textContent=label;b.dataset.id=k
 b.onclick=()=>{stop(k);changed()}
 $('stops').append(b)
}
for(let [k,[a,b]] of Object.entries(Ground.limits)){
 let l=document.createElement('label'),sel=document.createElement('select')
 l.textContent=k.replace('X',' east').replace('Y',' south');sel.id=k
 for(let i=a;i<=b;i+=5)sel.add(new Option(i+' ft',i))
 l.append(sel);$('edits').append(l)
}
$('cancel').onclick=()=>{draft();tell('Discarded pending changes.')}
$('apply').onclick=()=>{
 const p=Object.fromEntries(Object.keys(plan).map(k=>[k,Number($(k).value)]))
 if(!Ground.valid(p))return tell('Outside the draft limits.')
 const next=Ground.survey(p)
 if(Object.values(visits).some(a=>next.obstruction(a.pos)||(!a.approach&&next.trigger(a.pos)&&!g.trigger(a.pos))))return tell('Edit would block a visitor or start an encounter. Move clear first.')
 plan=p;g=next;dirty=true;reload();tell('Draft updated for both parties. Save to keep it.')
}
$('save').onclick=save
$('resume').onclick=()=>{if((!dirty||confirm('Replace unsaved edits and both visits with the last local save?'))&&restore())reload()}
$('party').onchange=e=>{party=e.target.value;pinParty();v=visits[party];focus=Object.keys(names).find(k=>Ground.dist(v.pos,g.stops[k])<.01);tell('Party '+party+' · separate visit');show()}
$('atlas').onclick=e=>{if(dirty&&!save())e.preventDefault()}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
$('reverse').onclick=()=>{v.pos[2]=Ground.heading(v.pos,g.stops.ridge);v.pitch=4;changed()}
$('crest').onclick=()=>{stop('ridge');changed()}
$('grid').onchange=$('ink').onchange=ink
$('map').onclick=e=>{
 let a=e.currentTarget.getBoundingClientRect(),p=[(e.clientX-a.left)*130/a.width,(e.clientY-a.top)*110/a.height]
 let k=Ground.dist(p,g.tower)<17?'tower-shell':Ground.dist(p,g.tent)<14?'tent':Ground.dist(p,g.well)<7?'well':
 Object.keys(names).sort((u,v)=>Ground.dist(p,g.stops[u])-Ground.dist(p,g.stops[v]))[0]
 stop(k);changed()
}
for(const el of all('[data-close]'))el.onclick=()=>{
 const k=el.dataset.close;stop(k);v.pos[1]=k==='tent'?g.tent[1]+17:55.5;v.pitch=7
 Ground.close(v,k);changed()
}
$('call').onclick=()=>{v.contact=true;v.talk=!v.talk;changed()}
$('loss').onclick=()=>{if(Ground.living(v)&&!v.talk){v.loss++;changed()}}
for(let k of fields)$(k).oninput=e=>{
 let old=v[k];v[k]=e.target.type==='checkbox'?e.target.checked:e.target.value
 if(v.answer&&v.tor!=='done'&&v.name!=='done'){
  v[k]=old;stats();tell('Undo the negotiated lead before withdrawing its only favor.');return
 }
 if(k==='note'){dirty=true;$('save').textContent='Save visit *';return}
 changed()
}
const limit=(x,a,b)=>Math.max(a,Math.min(b,x))
function turn(dx,dy){
 if(mode==='walk'){
  v.pos[2]=((v.pos[2]+dx)%360+360)%360;v.pitch=limit(v.pitch+dy,-65,50)
 }else if(mode==='aerial'){
  v.orbit=(v.orbit+dx)%360;v.zoom=limit(v.zoom+dy*.02,.65,2)
 }
}
function move(k){
 if(mode==='plan')return
 const key=({a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'})[k]||k
 if(key==='ArrowRight'||key==='ArrowLeft')turn(key==='ArrowRight'?10:-10,0)
 else if(key==='q'||key==='e')turn(0,key==='q'?6:-6)
 else{
  const sign=key==='ArrowUp'?1:-1
  if(mode==='aerial')turn(0,sign*5)
  else{
   let [x,y,b]=v.pos,a=b*Ground.rad
   for(let i=0;i<5;i++){
    const n=[x+=sign*.5*Math.sin(a),y-=sign*.5*Math.cos(a),b]
    if(g.obstruction(n))break
    v.pos=n;focus='';Ground.close(v,g.trigger(n))
   }
  }
 }
 changed()
}
for(let b of all('#moves button'))b.onclick=()=>move(b.dataset.key)
window.onkeydown=e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||mode==='plan')return
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','a','w','s','d','q','e'].includes(e.key)){e.preventDefault();move(e.key)}
}
let drag
$('world').onpointerdown=e=>{drag=[e.clientX,e.clientY];$('world').setPointerCapture(e.pointerId)}
$('world').onpointermove=e=>{
 if(!drag)return
 turn((e.clientX-drag[0])*.25,(drag[1]-e.clientY)*.17);drag=[e.clientX,e.clientY];changed()
}
$('world').onlostpointercapture=()=>drag=null
$('world').addEventListener('webglcontextlost',()=>{tell('Graphics context lost. Use the plan or reload after saving.');setMode('plan')})
window.onresize=()=>{if(mode!=='plan')show()}
window.onhashchange=()=>{if(party!==params.get('party')||!params.has('entry')&&!params.has('place'))pinParty();setMode(location.hash.slice(1))}
window.onbeforeprint=()=>{
 $('printmap').removeAttribute('src')
 if(!checkOutput().current)return
 const image=Ink.draw(g,texture,v,true,true).toDataURL()
 if(checkOutput().current)$('printmap').src=image
}
window.onafterprint=()=>$('printmap').removeAttribute('src')
$('print').onclick=()=>{if(checkOutput().current)window.print()}
// New standalone document, only constant text and freshly rendered, sanitized raster pixels.
function handout(court){
 const kind=court?'court':'arrival'
 if(!checkOutput()[kind])return
 let src
 if(court)src=Ink.draw(g,texture,null,true,false).toDataURL()
 else{
  const w=$('world'),old=w.style.cssText
  try{
   w.hidden=false;w.style.cssText='position:fixed;left:-3000px;top:0;width:1280px;height:800px;max-width:none'
   render??=window.makeRidge(w)
   render(g,texture,Ground.fresh(),'walk')
   if(renderLost())throw Error()
   src=w.toDataURL('image/jpeg',.94)
  }finally{w.style.cssText=old;w.hidden=mode==='plan';show()}
 }
 if(!checkOutput()[kind])return
 const title=court?'Courtyard · 5 ft per square':'From the ridge'
 const print=court?'@page{size:26in 22in;margin:0}img{width:26in}':'@page{size:landscape;margin:8mm}img{width:100%}'
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{margin:0;background:#242e2a}img{display:block;width:100%}@media print{'+print+'}</style><img alt="'+title+'" src="'+src+'"></html>'
}
function renderLost(){return $('world').getContext('webgl2')?.isContextLost()!==false}
for(const k of ['arrival','court'])$(k).onclick=()=>{
 try{
  let html=handout(k==='court')
  if(!html)return
  const a=document.createElement('a');a.download=k==='arrival'?'ridge.html':'courtyard.html'
  a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}))
  if(!checkOutput()[k]){URL.revokeObjectURL(a.href);return}
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }catch{tell('Could not render that copy. No file issued.')}
}
raw=null
if(read()!=null)restore()
else if(!storeOK)tell('Browser storage unavailable. This visit is temporary.')
if(params.get('entry')==='coast')stop('ridge')
else if(Object.hasOwn(g.stops,params.get('place')))stop(params.get('place'))
else focus=Object.keys(names).find(k=>Ground.dist(v.pos,g.stops[k])<.01)
texture=Ink.terrain(g);draft();setMode(location.hash.slice(1))
