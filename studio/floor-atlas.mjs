import {floorAtlas} from '../engine/settlements/route-atlas.mjs'
import {atlasMap} from './floor-atlas-map.mjs'

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label=item=>`<bdi>${escape(item.name??item.id)}</bdi>`
const m=value=>Number(value.toFixed(2))+' m'
const styles=`
  @page{size:portrait;margin:12mm}
  *{box-sizing:border-box}
  body{margin:0;color:#203d40;background:#e1e7e3;font:10pt/1.35 Arial,sans-serif;font-variant-numeric:tabular-nums}
  nav,article{max-width:180mm;margin:6mm auto;background:white;padding:6mm}
  nav{display:flex;align-items:center;gap:4mm}
  button{font:inherit;font-weight:bold;padding:3mm 6mm;background:#203d40;color:white;border:0;cursor:pointer}
  article{break-after:page}
  article:last-child{break-after:auto}
  header,footer{display:flex;align-items:center;justify-content:space-between;gap:5mm;
    font-weight:bold;text-transform:uppercase;letter-spacing:.1em;font-size:8pt}
  header{border-top:1.3mm solid;padding-top:3mm;color:#963c21}
  footer{border-top:.3mm solid;margin-top:4mm;padding-top:2mm}
  h1{font:normal 23pt/1.15 Georgia,serif;margin:3mm 0 1mm}
  h1,p,.details,td,header bdi{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  p{margin:1mm 0 3mm}
  strong{color:#963c21}
  section>svg{display:block;width:100%;height:auto}
  section{border-block:.3mm solid #96a7a0;padding-block:2mm}
  .details{font-weight:bold;margin-bottom:1mm}
  aside{font-size:9.5pt;line-height:1.4;margin:3mm 0;overflow-wrap:anywhere}
  table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:4mm}
  th,td{text-align:right;border-bottom:.3mm solid #b9c5bf;padding:2.1mm 0}
  th:first-child,td:first-child{text-align:left;width:34%}
  @media print{
    body{background:white}
    nav{display:none}
    article{padding:0;margin:0 auto;width:100%;max-width:168mm;break-inside:avoid}
  }`

function summary({status,journey,links}) {
  const count=links.filter(e=>e.closed).length
  const closures=count?` · ${count} closed link${count===1?'':'s'}`:''
  if(status==='blocked')return '<strong>Blocked · No open guided route</strong>'+closures
  if(status==='survey')return 'Survey only · No destination selected'+closures
  return `<strong>${m(journey.metres)} guided</strong> · ${m(journey.ascent)} up · ${m(journey.descent)} down${closures}`
}

function overview(atlas) {
  const {name,start,target,journey,selected,reason}=atlas
  const endpoints=target?label(start)+' → '+label(target):'Building footprints'
  const marks=journey.marks.length?` · Small rings every ${Number(journey.interval.toPrecision(3))} m where space allows`:''
  const key=(target?'Circle marks start · Square marks destination':'North is up')+marks
  const line=journey.metres?'Heavy line follows the guided route. ':''
  const closure=atlas.links.some(e=>e.closed)?'A cross marks a closed link. ':''
  const action=selected?'Bold outline · '+label(selected)+'. ':''
  const interior=atlas.floors[0]?.inferred?'See the inferred study sheets for the interior.':'See the measured floor sheets for the interior.'
  return `<h1>${escape(name)}</h1><p>${endpoints}</p>
    <section><div class="details">${summary(atlas)}</div>${atlasMap(atlas)}</section>
    <aside>${key}.<br>${line}${closure}${action}${reason??interior}</aside>
    <aside>Distances include elevation. The bar measures horizontal distance. Free walking, locks, obstacles and player knowledge require separate review.</aside>`
}

function floorSheet(atlas,floor) {
  const {selected:site,status}=atlas
  const {stair,level,links}=floor
  const entry=level?'Upper deck · No surveyed route on this level':
    status==='blocked'?'Blocked · No open guided route':
    links.some(e=>e.onRoute)?'Heavy line follows the surveyed room link':'No guided route drawn inside this room'
  const key=level?'Dashed well · Arrow descends':'Diamonds mark surveyed door centres'+
    (stair?' · Arrow climbs':'')+(links.some(e=>e.closed)?' · Cross marks a closed link':'')
  const stairs=stair?`${stair.steps} steps · ${m(stair.d)} run · ${m(stair.h)} rise`:'No study stair'
  const items=floor.inferred?floor.furniture.map(item=>item.kind).join(', '):''
  const note=floor.inferred?'Study interiors are illustrative. Symbols do not specify opening widths, clearance or permission to enter.':
    (level?'':'Thin red gaps show measured openings. Only diamonds join the survey graph. ')+
    `${floor.furniture.length} solid footprint${floor.furniture.length===1?'':'s'}. Walking clearance and access require review.`
  return `<h1>${level?'Upper floor':'Ground floor'} · ${label(site)}</h1>
    <p>${floor.inferred?'Inferred study':'Measured layout'} · Elevation ${m(floor.y)} · Footprint ${m(site.w)} × ${m(site.d)}</p>
    <section><div class="details">${entry}</div>${atlasMap(atlas,floor)}</section>
    <aside>${key}.<br>${stairs}.${items?' Furnishings include '+items+'.':''}</aside>
    <aside>${note} ${atlas.reason??''}</aside>`
}

function ledger(atlas,rows) {
  const row=({node,kind,span,metres,rise})=>`<tr>
    <td>${label(node)}</td><td>${kind??'Start'}</td><td>${span===undefined?'–':m(span)}</td>
    <td>${rise===undefined?'–':(rise>0?'+':'')+m(rise)}</td><td>${m(metres)}</td></tr>`
  return `<h1>Guided route · ${label(atlas.target)}</h1>
    <p>${summary(atlas)}</p>
    <table><thead><tr><th>Waypoint</th><th>Via</th><th>Leg</th><th>Rise</th><th>Total</th></tr></thead>
    <tbody>${rows.map(row).join('')}</tbody></table>
    <aside>Each leg follows a survey link in three dimensions. Rise is the change in elevation since the previous waypoint. Totals use unrounded lengths. ${atlas.floors[0]?.inferred===false?'Measured':'Inferred'} interior stairs are excluded.</aside>`
}

export function floorAtlasHTML(input,options) {
  const atlas=floorAtlas(input,options)
  const pages=[['Survey',overview(atlas)]]
  const {stops}=atlas.journey
  for(let i=0;i<stops.length;i+=14)pages.push(['Measurements',ledger(atlas,stops.slice(i,i+14))])
  for(const floor of atlas.floors)pages.push([floor.inferred?'Inferred floor':'Measured floor',floorSheet(atlas,floor)])
  const sheet=([kind,content],index)=>`<article>
    <header><bdi>${escape(atlas.name)}</bdi><span>${kind}</span></header>
    ${content}
    <footer><span>Living Maps · Private study</span><span>${index+1} / ${pages.length}</span></footer>
    </article>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Living Maps · Floor atlas</title><style>${styles}</style></head>
    <body><nav><button hidden>Print</button>Private preview · Use portrait paper. Print or save as PDF from your browser.</nav>
    ${pages.map(sheet).join('')}</body></html>`
}

// Generate before opening a window so refused input cannot replace a good
// preview. The saved HTML also works without JavaScript or a parent viewer.
export function openFloorAtlas(input,options) {
  const html=floorAtlasHTML(input,options)
  const preview=window.open('','_blank')
  if(!preview)throw new Error('Allow a pop-up for the floor atlas and try again.')
  try{
    preview.opener=null
    preview.document.open()
    preview.document.write(html)
    preview.document.close()
    const button=preview.document.querySelector('button')
    button.hidden=false
    button.addEventListener('click',()=>preview.print())
    return preview
  }catch(error){
    preview.close()
    throw error
  }
}
