(()=>{
const {map,art}=window.plateData
const key=map.id
const one=selector=>document.querySelector(selector)
const available=()=>key!=='goblin-trail'||one('#stage')?.hidden===false
const surface=()=>{
  if (!available() || (key==='tor'&&one('[data-view="plan"][aria-pressed="true"]'))) return null
  if (key==='atlas') return one('#relief')
  if (key==='phandalin') return one('#view')
  if (key==='tor') return one('#scene')
  return window.presentRenderer?.domElement??null
}
let wasDay=false,last=0
function tick(frame){
  if(key!=='phandalin')return
  const trial=window.trial, app=trial?.live?.app
  if(!app||trial.state.mode==='plan'||window.livingWalk.stats.active||app.cam.keys.size)return
  if(frame && frame.time-last<(frame.quality==='lite'?.21:.068))return
  if(frame?.hour!=null){
    app.hour=app.wantHour=frame.hour
    wasDay=true
  } else if(wasDay){
    app.hour=app.wantHour=trial.state.visit.hour
    wasDay=false
  }
  if(frame){
    const step=Math.min(.22,frame.time-last)
    last=frame.time
    app.step(step)
  }else app.step(0)
}
// A key released inside a shadow dialog never reaches the native camera.
const stopKeys=()=>window.trial?.live?.app?.cam?.keys?.clear()
window.addEventListener('blur',stopKeys)
document.addEventListener('click',e=>{
  if(e.composedPath().some(n=>n.localName==='lm-presentation'||n.localName==='ph-tools'))stopKeys()
},true)
const runtime=window.presentation=LivingMaps.mount({map,art,surface,available,
 currentSheet:()=>key==='stonehill'&&one('[data-sheet="upper"][aria-pressed="true"]')?'upper':key,
 finish:window.nativeFinish,onTick:tick})
one('lm-presentation').addEventListener('fold',e=>{one('ph-tools').hidden=e.detail})
const inset=document.createElement('style')
inset.textContent='@media screen and (max-width:780px){html{scroll-padding-bottom:76px}body{padding-bottom:72px!important}}ph-tools[hidden]{display:none!important}'
document.head.append(inset)
if(window.presentArgs)runtime.scene.capture(...window.presentArgs)
window.presentArgs=null
})()