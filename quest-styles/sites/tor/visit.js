'use strict'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const names={tor:'Distant tor',crag:'Lower slopes',ravine:'Ridge',lee:'Cover',sentry:'Lookout',mouth:'Threshold','orc-camp':'Shelter',exit:'Looking out'}
const copy={
  tor:['The cleft summit','Two stone teeth break the skyline south of the trail near Conyberry. The crag is visible from as far as twenty miles. This silhouette gives a bearing only.','crag'],
  crag:['On the lower slopes','The broken face fills the horizon. Choose a search leader. Count one hour per attempt, even if the group leaves with only a bearing.','tor','ravine'],
  ravine:['First sight','Look east across the hollow. The smoke drifts to the right of the dark mouth. The lookout stands left of the opening. Seeing the post settles neither surprise nor a warning.','lee','sentry','crag'],
  lee:['Behind the outcrop','A shoulder of stone screens this pocket. Return to the same ridge, or skirt the south edge toward the door. Only the pocket has been checked for cover.','ravine','mouth'],
  sentry:['A single watch','The flat stone marks a single lookout. The red line runs 60 ft to the mouth. Intercept before the guard gets there, or pursue through the same entrance.','ravine','mouth'],
  mouth:['At the lip','A fifteen-foot opening narrows the approach. Face west to pick out the watch stone and trace the ridge on the return.','orc-camp','sentry','ravine'],
  'orc-camp':['The hearth chamber','The shelter is cut open in plan and from above. Six bedrolls surround the hearth. Keep the central lane clear. The only way out is back through the mouth.','exit','mouth'],
  exit:['Back toward daylight','The same passage leads west to the ridge. A blocked entrance leaves the withdrawal unresolved.','mouth','orc-camp','ravine']
}
let party=params.get('party')==='B'?'B':'A'
const key='living-maps.phandelver.tor-1.visit.'+party
const validPlace=id=>Object.hasOwn(names,id)
let g=Tor.project(),s=Tor.initial(),angle=g.angle,mode='walk',stop='tor',pos=g.stops.tor.slice(),orbit=0
let grid=true,labels=true,rays=true,dirty=false,historyStack=[],baseline=null,locked=false,previewing=false
const landmark=()=>['tor','crag'].includes(stop)
const atCamp=()=>['orc-camp','exit'].includes(stop)
let conflict=false,cameraBefore=null
const warning='A different copy changed this visit or storage is unavailable. Output paused. Copy your private notes or restore the saved visit.'
const msg=t=>$('notice').textContent=conflict?warning:t
function clearSheet(){
  $('copy').hidden=true
  $('copy').width=0
}
function outputLock(blocked){
  conflict=blocked
  document.body.dataset.output=blocked?'blocked':'ready'
  $('show').disabled=$('download').disabled=$('print').disabled=blocked
  clearSheet()
  if(blocked){
    $('release').textContent='Sheet unavailable. Restore a current visit first.'
    dirtyState(dirty);msg(warning)
  }
}
// Compare the complete validated snapshot. Storage events can be late or missing.
function current(){
  if(locked||conflict)return false
  try{if(globalThis.phState.store.getItem(key)===baseline)return true}catch{}
  outputLock(true)
  return false
}
window.addEventListener('phandelver-record',e=>{if(e.key===null||e.key===key)current()})
for(const event of ['focus','pageshow','beforeprint'])window.addEventListener(event,current)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)current()})
function dirtyState(value){
  dirty=value;$('status').textContent=locked||conflict?'Read only':dirty?'Unsaved':baseline?'Saved':'New visit'
}
function save(){
  if(previewing||locked){msg('Resolve the preview or storage conflict before saving.');return false}
  if(!current())return false
  try{
    const item=JSON.stringify({edition:'tor-1',party,angle,stop,pos,mode,orbit,grid,labels,rays,events:s})
    globalThis.phState.store.setItem(key,item);baseline=item
    if(!current())return false
    dirtyState(false);msg('Visit and camera saved for party '+party+'.');return true
  }catch{outputLock(true);return false}
}
function restore(first=false){
  try{
    const raw=globalThis.phState.store.getItem(key)
    if(raw===null){
      if(baseline!==null||conflict){outputLock(true);return}
      if(!first)msg('No saved visit for this party.')
      return
    }
    const v=JSON.parse(raw),draft=Tor.project(v.angle)
    if(v.edition!=='tor-1'||v.party!==party||!Tor.valid(v.events)||!validPlace(v.stop)||!Array.isArray(v.pos)||v.pos.length!==3||
       !v.pos.every(Number.isFinite)||v.pos[2]<0||v.pos[2]>=360||!['walk','aerial','plan'].includes(v.mode)||
       !Number.isInteger(v.orbit)||Math.abs(v.orbit)>360||![v.grid,v.labels,v.rays].every(x=>typeof x==='boolean')||
       (['tor','crag'].includes(v.stop)? Math.abs(v.pos[1]-62.5)>17||v.pos[0]<0||v.pos[0]>85:!Tor.passable(draft,...v.pos.slice(0,2))))throw Error()
    if(!first&&s.note&&s.note!==v.events.note){
      $('recovery').value=[$('recovery').value,s.note].filter(Boolean).join('\n\n')
      $('recoveryBox').hidden=false
    }
    baseline=raw;locked=false;outputLock(false);historyStack=[];previewing=false;cameraBefore=null;g=draft;s=v.events
    ;({angle,stop,pos,mode,orbit,grid,labels,rays}=v)
    $('angle').value=angle;$('note').value=s.note;dirtyState(false)
    if(!first){msg('Returned to the saved visit.');render()}
  }catch{locked=true;outputLock(true);$('save').disabled=true}
}
function jump(id){
  if(!validPlace(id))return
  stop=id;pos=g.stops[id].slice();orbit=0
  if(id==='sentry')$('watch').open=true
  if(atCamp())$('camp').open=true
}
function button(parent,text,fn,disabled=false,pressed){
  const el=document.createElement('button')
  el.textContent=text;el.disabled=disabled;el.onclick=fn
  if(pressed!==undefined)el.setAttribute('aria-pressed',pressed)
  $(parent).append(el);return el
}
function events(parent,list){
  $(parent).replaceChildren()
  list.forEach(([event,text])=>{
    const btn=button(parent,text,()=>change(Tor.move(s,event,angle)),Tor.move(s,event,angle)===s||previewing)
    btn.dataset.event=event
  })
}
function change(next){
  if(next===s)return
  historyStack.push(s);s=next;msg('');dirtyState(true);render()
}
function look(id){jump(id);dirtyState(true);render()}
function motion(code){
  if(mode==='aerial')orbit=(orbit+code*30)%360
  else if(Math.abs(code)===1)pos[2]=(pos[2]+code*15+360)%360
  else{
    const a=pos[2]*Tor.D,dx=Math.sin(a)*Math.sign(code),dy=-Math.cos(a)*Math.sign(code)
    for(let i=1;i<=5;i++){
      const x=pos[0]+dx*i,y=pos[1]+dy*i
      if(landmark()?x<0||x>85||Math.abs(y-62.5)>17:!Tor.passable(g,x,y,s.blocked)){
        $('readout').textContent='Movement stopped at the edge, stone or blocked passage. Turn or choose a viewpoint.';return
      }
    }
    pos[0]+=5*dx;pos[1]+=5*dy
  }
  dirtyState(true);draw()
}
function draw(){
  const big=landmark(),inset=atCamp(),[x,y,b]=pos
  const tokens=Tor.cast(g,s)
  if(!big&&mode==='plan'){
    window.livingWalk.reset($('scene'));chart($('scene'),g,{zoom:inset,cut:inset,furnish:true,grid,labels,rays,pos,block:s.blocked,chest:inset&&!s.loot,tokens:tokens.filter(a=>inset||a[1]<170)})
  }else window.livingWalk.software($('scene'),pos,mode==='walk',big,(a,b)=>{
    if(big)return true
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2))
    for(let j=0;j<=n;j++){
      const t=j/n
      if(!Tor.passable(g,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,s.blocked))return false
    }
    return true
  },eye=>relief($('scene'),g,{overview:big,pos:eye,orbit,mode,zoom:inset,cast:tokens,block:s.blocked,chest:!s.loot}))
  $('name').textContent=names[stop]+(previewing?' · draft preview':'')
  $('units').textContent=big?'Landmark · relative only':mode==='plan'?(inset?'18 × 14 · NW (130, 25)':'44 × 24 · NW (0, 0)')+' · 5 ft per cell':'Ground · proposed feet'
  const here='x '+x.toFixed(1)+' · y '+y.toFixed(1)+' · '+(big?'relative':'z '+Tor.floor(x,y).toFixed(1)+' ft')+' · '+b+'°'
  $('readout').textContent=mode==='plan'?(big?'North up · relative relief · no tactical scale':'North up · proposed grid · '+(inset?'B leader, S scout, G ogre, W watch':'W watch · red distances · dashed green flank')+' · teal camera'):
    mode==='aerial'?'Cutaway bearing '+((420+orbit)%360)+'° · ← / → to orbit':here+' · Arrow keys or WASD to walk and turn'
  $('scene').setAttribute('aria-label',names[stop]+' · '+mode+' · '+$('readout').textContent)
}
function render(){
  $('party').value=party;$('coast').href='../../atlas/index.html?entry=tor&party='+party
  document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===mode))
  document.querySelectorAll('#stops button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.id===stop))
  $('tools').replaceChildren()
  if(mode==='walk'||mode==='aerial'){
    const moves=mode==='walk'?[[-1,'↶ Left'],[2,'↑ Step'],[-2,'↓ Back'],[1,'Right ↷']]:[[-1,'↶ Orbit'],[1,'Orbit ↷']]
    for(const [n,t] of moves)button('tools',t,()=>motion(n))
    if(mode==='walk')button('tools','Turn around',()=>{pos[2]=(pos[2]+180)%360;dirtyState(true);draw()})
    button('tools','Recenter',()=>look(stop))
  }else if(!landmark()){
    button('tools','Grid',()=>{grid=!grid;dirtyState(true);render()},false,grid)
    button('tools','Labels',()=>{labels=!labels;dirtyState(true);render()},false,labels)
    button('tools','Spans',()=>{rays=!rays;dirtyState(true);render()},false,rays)
    button('tools',atCamp()?'Full grid':'Cave inset',()=>look(atCamp()?'ravine':'orc-camp'))
  }else button('tools','Inspect ridge grid',()=>look('ravine'))
  const [title,desc,...links]=copy[stop]
  $('title').textContent=title;$('description').textContent=desc
  $('phase').textContent=landmark()?'Regional link · unscaled':'Ground · proposed layout'
  $('path').replaceChildren()
  for(const id of links)button('path','→ '+names[id],()=>look(id))
  $('undo').disabled=!historyStack.length
  $('discovery').textContent=s.interior?'Inside the shelter':s.sight?'Mouth in sight':s.found?'Bearing found':'Summit only'
  $('summary').textContent=s.hours+' h searched · '+(s.warned?'Warning delivered':'No warning delivered')
  events('search',!s.found?[['miss','Search +1 h · miss'],['find','Search +1 h · find']]:!s.sight?[['sight','Confirm clear sight']]:!s.interior?[['inside','Confirm interior surveyed']]:[])
  $('hint').textContent=!s.found?'One check per hour. Record the leader’s result after Perception DC 15 or Survival DC 10.':
    !s.sight?'Take the ridge view before releasing the exterior. A bearing alone reveals no cave.':
    !s.interior?'Confirm only after crossing and seeing the chamber.':'Surveyed terrain only. Roster and outcomes stay private.'
  $('warning').textContent=({post:'At the boulder',lane:'Halfway to the cave',stopped:'Intercepted',inside:'Inside with the others',gone:'Left the site'})[s.watch]+'. '+(s.warned?'The warning arrived.':'No warning yet.')
  events('signal',[['run','Start retreat'],['stop','Intercept'],['warn','Reach mouth & warn']])
  $('roster').textContent=(s.blocked?'Door blocked. ':'Door open. ')+(s.fallen?'Brughor fell. ':'Brughor stands. ')+(s.fled?'Orcs fled. ':s.fallen?'Orcs seek a way out. ':'')+
    (s.fled?0:s.scout==='away'?5:6)+' scouts inside'+(s.scout==='away'?', one away':'')+(s.watch==='inside'?', plus the watch.':'.')
  events('morale',[['block',s.blocked?'Clear door':'Block door'],['patrol','Send scout out'],['return','Return scout'],['lose','Leader falls'],['leave','Resolve flight']])
  for(const id of ['gog','harbin','kost'])$(id).value=s[id]
  $('loot').textContent=s.loot?'Restore chest':'Take chest'
  $('trail').textContent=s.trail?'Clear scout clue':'Recognize wilderness scouts'
  $('release').textContent=s.interior?'Surveyed floor plan, without occupants or valuables.':s.sight?'Observed exterior only, as first seen.':'Distant summit only. Search records stay private.'
  if(conflict)$('release').textContent='Sheet unavailable. Restore a current visit first.'
  clearSheet()
  const sight=Tor.clear(g,Tor.ridge,Tor.mouth)&&Tor.clear(g,Tor.ridge,g.watch)&&!Tor.clear(g,Tor.lee,g.watch)
  $('measure').textContent='Ridge to cave '+Tor.dist(Tor.ridge,Tor.mouth)+' ft · lookout to cave '+Tor.dist(g.watch,Tor.mouth).toFixed(1)+' ft · post ('+g.watch.map(v=>v.toFixed(1)).join(', ')+'). '+(sight?'Ridge sees both. Screen blocks the post from the lee.':'Recheck sight before using this draft.')
  $('apply').disabled=!previewing;$('cancel').disabled=!previewing;$('save').disabled=locked||previewing
  draw()
}
// The outgoing raster starts blank. No text, objects or camera are copied from the GM scene.
function player(){
  if(!current())return null
  const sheet=$('copy'),art=document.createElement('canvas')
  const publicMap=Tor.project(s.observed||angle)
  if(!s.sight)relief(art,publicMap,{overview:true,pos:publicMap.stops.tor,mode:'walk'})
  else chart(art,publicMap,{cut:s.interior,zoom:s.interior,grid:true,tokens:!s.interior&&s.seen?[['W',...publicMap.watch]]:[]})
  sheet.width=art.width;sheet.height=art.height+88
  const p=sheet.getContext('2d')
  p.fillStyle='#f9efdb';p.fillRect(0,0,sheet.width,sheet.height);p.drawImage(art,0,0)
  p.fillStyle='#183c36';p.font='32px Georgia'
  p.fillText(!s.sight?'The split summit   /   distant view':s.interior?'Stone shelter   /   north up   /   proposed 5 ft squares':'The hollow   /   north up   /   proposed 5 ft squares'+(s.seen?'   /   W · watch at first sight':''),32,art.height+55)
  return current()?sheet:null
}
$('show').onclick=()=>{const sheet=player();if(sheet)sheet.hidden=false}
$('download').onclick=()=>{
  const sheet=player()
  if(!sheet)return
  const a=document.createElement('a')
  a.download='field-sketch.png';a.href=sheet.toDataURL('image/png')
  if(current())a.click()
}
$('print').onclick=()=>{if(current())window.print()}
$('large').onclick=()=>{$('large').textContent=$('frame').classList.toggle('large')?'Fit':'Enlarge'}
$('save').onclick=save
for(const link of [$('coast'),$('index')])link.onclick=e=>{
  if((dirty||previewing)&&!confirm('Leave without saving your current visit and view?'))e.preventDefault()
}
$('restore').onclick=$('resume').onclick=()=>{if(!dirty||confirm('Restore the saved visit? Pending notes stay on this page for copying. Other unsaved changes will be discarded.'))restore()}
$('undo').onclick=()=>{if(historyStack.length){s={...historyStack.pop(),note:s.note};dirtyState(true);render()}}
for(const id of ['loot','trail'])$(id).onclick=()=>change(Tor.move(s,id))
for(const id of ['gog','harbin','kost'])$(id).onchange=()=>change({...s,[id]:$(id).value})
$('note').oninput=()=>{s={...s,note:$('note').value};dirtyState(true)}
$('preview').onclick=()=>{
  if(!previewing)cameraBefore={stop,pos:pos.slice(),mode,orbit,grid,labels,rays,dirty,events:s}
  g=Tor.project(Number($('angle').value));previewing=true
  if(landmark()||atCamp())jump('ravine')
  else if(stop==='sentry'||!Tor.passable(g,pos[0],pos[1]))jump(stop)
  render()
}
$('apply').onclick=()=>{angle=g.angle;previewing=false;cameraBefore=null;dirtyState(true);if(s.sight)msg('Player sheet retains the angle at first sight.');render()}
$('cancel').onclick=()=>{
  if(!cameraBefore)return
  g=Tor.project(angle);$('angle').value=angle;previewing=false
  ;({stop,pos,mode,orbit,grid,labels,rays}=cameraBefore)
  dirtyState(cameraBefore.dirty||s!==cameraBefore.events)
  cameraBefore=null;render()
}
$('angle').onchange=()=>{if(previewing)$('preview').click()}
$('party').onchange=()=>{
  if((dirty||previewing)&&!confirm('Leave this draft without saving?')){$('party').value=party;return}
  location.href='?party='+$('party').value
}
for(const id of Object.keys(names))button('stops',names[id],()=>look(id)).dataset.id=id
document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{
  mode=el.dataset.view;dirtyState(true);render()
})
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select'))return
  const n={arrowleft:-1,a:-1,arrowright:1,d:1,arrowup:2,w:2,arrowdown:-2,s:-2}[e.key.toLowerCase()]
  if(n&&(mode==='walk'||mode==='aerial'&&Math.abs(n)===1)){e.preventDefault();motion(n)}
})
restore(true)
if(params.get('entry')==='coast')jump('tor')
else if(validPlace(params.get('place')))jump(params.get('place'))
if(['#walk','#aerial','#plan'].includes(location.hash))mode=location.hash.slice(1)
else if(params.has('place')&&!landmark())mode='plan'
else if(params.get('entry')==='coast')mode='walk'
$('angle').value=angle;dirtyState(false);render()
window.addEventListener('hashchange',()=>{
  if(['#walk','#aerial','#plan'].includes(location.hash)){
    mode=location.hash.slice(1);render()
  }
})
