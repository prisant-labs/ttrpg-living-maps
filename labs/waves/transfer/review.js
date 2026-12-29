'use strict'
const $=id=>document.getElementById(id),buttons=id=>[...$(id).querySelectorAll('button')]
const stages=[
 ['South road','The red flag cuts across the same leaf ornament. Watch the sunlit road and roof shadows as the divider passes.'],
 ['At the threshold','The opening frames the orrery. The floor, glass and shadowed jambs change brightness across the split.'],
 ['Above the ravine','Check the roof ridges and the fir on the right against the contour plan. This pair has the closest color match.'],
 ['The orrery','The roof blocks much of the daylight in Cycles. The browser lights the same brass rings with a brighter fill.'],
 ['The shifted hall','The hall and court moved east. The flag, road and camera stayed put. The road now meets the court off center.']
]
const views=['site-day','gate','ridge','inside','gate']
let view=0,mode=0,guides=false,local='',ticket=0,move=false
const on=(el,v)=>el.setAttribute('aria-pressed',String(v))
function clearLocal(){
 ++ticket
 if(local)URL.revokeObjectURL(local)
 local='';$('message').textContent='';$('local').value=''
}
function slide(){
 const p=Number($('split').value)
 $('pair').style.setProperty('--cut',p+'%')
 $('right').hidden=!mode&&p>84
 $('left').hidden=p<16
}
function show(){
 const edition=view===4?'east':'example',shot=views[view],rec=records[edition],cam=rec.cameras[view===4?1:view]
 const key=edition+'-'+shot
 const pair=results.renderPairs[key],info=results.editions[edition]
 const url=t=>''+t+'-'+key+'.png'
 const base=move?'cycles-example-gate.png':url('web')
 const other=local||url('cycles')
 $('pair').classList.toggle('single',mode!==0)
 $('front').src=base;$('front').alt=move?'Original in Blender':'WebGL view'
 $('back').src=[other,base,other,url('delta')][mode]
 $('left').textContent=move?'Original':'WebGL'
 $('right').textContent=mode===3?'RGB difference × 2':mode===1?'WebGL':move?'4 ft east':local?'Local PNG':'Blender'
 $('back').alt=$('right').textContent+' · '+stages[view][0]
 $('split').setAttribute('aria-label',move?'Original hall share of image':'WebGL share of image')
 $('planfile').href=$('plan').src='plan-'+edition+'.png'
 $('pin').style.left=cam.eye[0]/2.4+'%';$('pin').style.top=cam.eye[2]/1.8+'%'
 $('title').textContent=stages[view][0]
 $('note').textContent=stages[view][1]
 $('meta').textContent='View '+(view===4?2:view+1)+' / '+cam.fovY+'° vertical · '+(edition==='east'?'Edit':'Original')
 $('triangles').textContent=info.triangles.toLocaleString('en-US')
 $('project').textContent=local||move?'—':pair.maxAnchorPixels.toFixed(5)+' px'
 $('rgb').textContent=local||move?'—':pair.meanAbsRGB8.toFixed(2)+' / 255'
 $('width').textContent=info.door.clearWidth.toFixed(3)+' ft'
 $('shift').textContent=results.sillShiftPixels.chromium.toFixed(2)
 $('webfile').href=url('web');$('blfile').href=url('cycles');$('diffile').href=url('delta')
 buttons('shots').forEach((b,i)=>on(b,i===view))
 buttons('modes').forEach((b,i)=>on(b,i===mode&&!move&&!local))
 $('anchors').disabled=mode!==0||move
 $('anchors').textContent=guides?'Hide reference points':'Show reference points'
 on($('anchors'),guides)
 $('guides').replaceChildren()
 const points=results.cameraPixels[edition][shot]
 const entries=Object.entries(points).filter(([k,[x,y]])=>x>=0&&y>=0&&x<1280&&y<720)
 if(guides&&!move){
  for(const [k,[x,y]] of entries){
    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle')
    for(const [attr,v] of Object.entries({cx:x,cy:y,r:6}))circle.setAttribute(attr,v)
    $('guides').append(circle)
  }
 }
 $('legend').textContent=move?'Blender before and after. Use Split to return to the two renderers.':local?'Visual comparison only. Select Split to clear the local PNG.':mode===3?'Absolute RGB difference at double intensity. Dark pixels match most closely.':guides?'Projected points include '+entries.map(([k])=>k).join(', ')+'. They may be behind a surface.':'Use keys 1–4 for the cameras and 5 for the edit. Select the map to enlarge.'
 slide()
}
function select(i,m=0){
 clearLocal();view=i;mode=m;guides=false;move=false
 $('split').value=50;show()
}
buttons('shots').forEach((b,i)=>b.onclick=()=>select(i))
buttons('modes').forEach((b,i)=>b.onclick=()=>select(view,i))
$('anchors').onclick=()=>{guides=!guides;show()}
$('split').oninput=slide
$('move').onclick=()=>{select(4);move=true;show();$('shots').scrollIntoView({block:'start'});$('split').focus({preventScroll:true})}
document.onkeydown=e=>{
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[1-5]$/.test(e.key))select(Number(e.key)-1)
}
$('local').onchange=async()=>{
 const file=$('local').files[0]
 if(!file)return
 clearLocal();move=false;mode=0;guides=false;show()
 const id=ticket
 try{
  if(file.type!=='image/png'||file.size>12e6)throw Error()
  const bmp=await createImageBitmap(file),valid=bmp.width===1280&&bmp.height===720
  bmp.close()
  if(id!==ticket)return
  if(!valid)throw Error()
  local=URL.createObjectURL(file);$('message').textContent='Loaded '+file.name
  $('split').value=50;show();$('shots').scrollIntoView({block:'start'})
 }catch{if(id===ticket)$('message').textContent='Choose a 1280 × 720 PNG under 12 MB.'}
}
show()
