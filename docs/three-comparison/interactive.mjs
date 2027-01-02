import {ashbell} from '../../examples/settlements.mjs'
import {chart} from '../../engine/settlements/chart.mjs'
import {route} from '../../engine/settlements/model.mjs'
import {length} from '../../engine/settlements/walk.mjs'

const $=id=>document.getElementById(id)
const survey=ashbell()
const scenes={
  quay:['Vesperreach','The same 34 sites rise across three terraces. Look for the roof seams, gables, stair treads and open door behind the quay.'],
  street:['Toll Arch','Both examples draw the deck and railings. Only the settlement renderer adds lanterns, wall trim and a layered sky.'],
  hills:['Trindle Chalk','The angled street loop and 19 building lots line up. Different roof families, trees and facade details come from the settlement rules.']
}
function select(key){
  $('before').src=plates[key+'Base']
  $('after').src=plates[key]
  $('before').alt=scenes[key][0]+' in the plain Three.js example'
  $('after').alt=scenes[key][0]+' in Living Maps'
  $('fig').textContent=scenes[key][0]
  $('explain').textContent=scenes[key][1]
  for(const el of document.querySelectorAll('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===key)
}
for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>select(el.dataset.view)
select('quay')
for(const k of ['elven','dwarven','gnomish','night','nightGlow'])$(k).src=plates[k]
$('independent').src=plates.hills
function slide(){
  const pct=Number($('split').value)
  $('wipe').style.setProperty('--cut',pct+'%')
  $('split').setAttribute('aria-valuetext',pct+'% Three.js, '+(100-pct)+'% Living Maps')
  const limit=100*Math.min(.43,123/$('wipe').clientWidth)
  $('leftLabel').hidden=pct<limit
  $('rightLabel').hidden=(100-pct)<limit
  $('seam').hidden=pct===0||pct===100
}
$('split').oninput=slide
slide()
const bridges=['low','high']
let path=[],closed=[],total=0
function redraw(){
  const distance=total*Number($('travel').value)/1000
  $('position').textContent=path.length?'· '+distance.toFixed(1)+' m':''
  chart($('plan'),survey,{path,distance,zoom:1,pan:{x:0,z:0},closed,site:'',mini:false,dusk:false})
}
function calculate(){
  const target=$('target').value
  path=route(survey,target,closed)
  total=length(path)
  $('metres').textContent=path.length?total.toFixed(1)+' m':'No route'
  const crossing=path.some(n=>n.id==='low-west')?'Low':path.some(n=>n.id==='high-west')?'High':null
  $('directions').textContent=!path.length?'Both crossings are closed. Try a destination on the west bank or reopen a bridge.':
    crossing?crossing+' bridge · '+path[0].name+' to '+path.at(-1).name+'. '+(closed.length?'The remaining crossing is in use.':'Shortest open route.') :
    'The destination is on the west bank. No bridge is needed.'
  $('travel').value=0
  $('travel').disabled=!path.length
  redraw()
}
for(const k of bridges)$(k).onclick=()=>{
  const off=!closed.includes(k)
  closed=off?[...closed,k]:closed.filter(id=>id!==k)
  $(k).textContent=k[0].toUpperCase()+k.slice(1)+' · '+(off?'Closed':'Open')
  $(k).setAttribute('aria-pressed',!off)
  calculate()
}
$('target').onchange=calculate
$('travel').oninput=redraw
new ResizeObserver(()=>{slide();redraw()}).observe($('map'))
calculate()
