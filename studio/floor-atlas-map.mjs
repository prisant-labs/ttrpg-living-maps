import {viewport} from '../engine/settlements/chart.mjs'
import {niceDistance} from '../engine/settlements/route-atlas.mjs'
import {measuredTreads} from '../engine/settlements/measured-room.mjs'

const ink='#203d40', rust='#963c21', paper='#fffefa'
const width=720,height=570
const n=v=>Number(v.toFixed(4))
const path=(d,color=ink,weight=2,extra='')=>
  `<path d="${d}" stroke="${color}" stroke-width="${weight}" fill="none" ${extra}/>`
const circle=(x,y,r,fill=paper,stroke=ink)=>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
const group=(x,y,angle,body)=>`<g transform="translate(${n(x)} ${n(y)}) rotate(${angle})">${body}</g>`
const diamond=(x,y,angle)=>group(x,y,45-angle,'<rect x="-5" y="-5" width="10" height="10" stroke="#203d40" stroke-width="2.5" fill="white"/>')

function boundsOf(site) {
  const angle=(site.angle??0)*Math.PI/180
  const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle))
  const dx=(c*site.w+s*site.d)/2,dz=(s*site.w+c*site.d)/2
  return {west:site.x-dx,east:site.x+dx,north:site.z-dz,south:site.z+dz}
}

function planBounds({bounds,sites}) {
  const all=[bounds,...sites.map(boundsOf)]
  return {west:Math.min(...all.map(b=>b.west)),east:Math.max(...all.map(b=>b.east)),
    north:Math.min(...all.map(b=>b.north)),south:Math.max(...all.map(b=>b.south))}
}

function legend(scale) {
  const metres=Number(niceDistance(165/scale).toPrecision(3)),bar=n(metres*scale)
  return `<g font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="${ink}">
    <text x="16" y="608">0</text><text x="${38+bar}" y="608">${metres} m</text>
    ${path(`M30 595v12h${bar}v-12M30 601h${bar}`,ink,2)}
    ${path(`M30 604h${bar/2}`,ink,6)}
    <text x="680" y="608" text-anchor="end">N</text>
    <path d="M696 584l-9 27 9-6 9 6z"/></g>`
}

// Arrows point up the flight on the ground sheet and back down from the
// opening on the upper sheet. Preserve the local stair axis under rotation.
function flight(stair,scale,upper,inferred) {
  const {x,z,w,d,steps}=stair
  const W=w*scale,D=d*scale
  let lines=''
  if(inferred){
    for(let i=1;i<steps;i++)lines+=path(`M${-W/2} ${D*(i/steps-.5)}h${W}`,'#777d75',1)
  }else{
    for(const tread of measuredTreads(stair).slice(1)){
      const y=(tread.z+tread.d/2-z)*scale*(upper?-1:1)
      lines+=path(`M${-W/2} ${y}h${W}`,'#777d75',1)
    }
  }
  const arrow=`M0 ${D*.36}V${-D*.36}m${-W*.27} ${W*.38}l${W*.27} ${-W*.38} ${W*.27} ${W*.38}`
  return group(x*scale,z*scale,upper?180:0,
    `<rect x="${-W/2}" y="${-D/2}" width="${W}" height="${D}" fill="white" stroke="${ink}" stroke-width="2" ${upper?'stroke-dasharray="5 3"':''}/>`+
    lines+path(arrow,paper,6)+path(arrow,rust,2.6))
}

function furnishings({kind,x,z,w,d},s) {
  const W=w*s,D=d*s
  if(!['bed','hearth','table'].includes(kind)){
    const fill=kind==='partition'?ink:'#e1e7e3'
    return group(x*s,z*s,0,`<rect x="${-W/2}" y="${-D/2}" width="${W}" height="${D}" fill="${fill}" stroke="${ink}" stroke-width="1.4"/>`)
  }
  const detail=kind==='bed'?path(`M${-W/2} ${-D*.23}h${W}`):
    kind==='hearth'?path(`M${-W/2} ${-D/2}l${W} ${D}m${-W} 0l${W} ${-D}`):
    [-1,1].map(sign=>circle(sign*W*.28,0,Math.min(W,D)*.17)).join('')
  return group(x*s,z*s,0,`<rect x="${-W/2}" y="${-D/2}" width="${W}" height="${D}" fill="#eddcbd" stroke="${ink}" stroke-width="2"/>`+detail)
}

function watercourse(water,point) {
  return water.slice(1).map((b,i)=>{
    const a=water[i],angle=Math.atan2(b.z-a.z,b.x-a.x)
    const bank=(p,side)=>point({x:p.x+Math.sin(angle)*side*p.width/2,z:p.z-Math.cos(angle)*side*p.width/2})
    return `<polygon points="${bank(a,1)} ${bank(b,1)} ${bank(b,-1)} ${bank(a,-1)}" fill="#d1e6e3" stroke="#aecfce"/>`
  }).join('')
}

// Label alternating measured ticks only when the text clears the route,
// closures and other labels. The ledger still includes every leg.
function distances({journey:{marks},links,start,target},X,Z) {
  const clear=p=>[start,target].every(end=>Math.hypot(X(end.x)-X(p.x),Z(end.z)-Z(p.z))>14)
  const occupied=links.filter(e=>e.closed).map(({a,b})=>({
    x:X((a.x+b.x)/2),y:Z((a.z+b.z)/2),r:10
  }))
  const segments=links.filter(e=>e.onRoute).map(({a,b})=>{
    const x=X(a.x),y=Z(a.z),dx=X(b.x)-x,dy=Z(b.z)-y
    return (u,v)=>{
      const t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy)))
      return Math.hypot(u-x-t*dx,v-y-t*dy)
    }
  })
  const labels=[]
  for(let i=1;i<marks.length;i+=2){
    if(!clear(marks[i]))continue
    const {x,z,yaw,metres}=marks[i]
    const text=Number(metres.toPrecision(6))+' m',r=5*text.length+6
    for(const sign of [1,-1]){
      const u=X(x)+sign*(r+12)*Math.cos(yaw),v=Z(z)+sign*(r+12)*Math.sin(yaw)
      if(u<r||u>width-r||v<12||v>height-12)continue
      if(occupied.some(p=>Math.hypot(u-p.x,v-p.y)<r+p.r))continue
      if(segments.some(distance=>distance(u,v)<r+9))continue
      occupied.push({x:u,y:v,r})
      labels.push(path(`M${X(x)} ${Z(z)}L${u} ${v}`,rust,1),
        `<text x="${u}" y="${v+5}" fill="${rust}" stroke="white" stroke-width="5" paint-order="stroke" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="bold">${text}</text>`)
      break
    }
  }
  return labels.join('')+marks.filter(clear).map(mark=>circle(X(mark.x),Z(mark.z),4,paper,rust)).join('')
}

export function atlasMap(atlas,floor) {
  const {selected,status,target,start}=atlas
  const bounds=floor?boundsOf(selected):planBounds(atlas)
  const {X,Z,scale:s}=viewport(bounds,width,height,1,{x:0,z:0})
  const point=p=>n(X(p.x))+','+n(Z(p.z))
  const line=e=>'M'+point(e.a)+'L'+point(e.b)
  const links=floor?floor.links:atlas.links
  const sites=floor?[selected]:atlas.sites
  const body=[]
  if(!floor)body.push(watercourse(atlas.water,point))
  for(const site of sites){
    const W=site.w*s,D=site.d*s
    const focus=site===selected
    let box=`<rect x="${-W/2}" y="${-D/2}" width="${W}" height="${D}" fill="${floor?paper:focus?'#f1d6a0':'#e6e5dc'}" stroke="${ink}" stroke-width="${floor?5:focus?3:1.3}"/>`
    if(floor){
      for(const item of floor.furniture)box+=furnishings(item,s)
      if(floor.stair)box+=flight(floor.stair,s,floor.level,floor.inferred)
      if(!floor.inferred)for(const door of floor.doors){
        const gap=`M${-door.width*s/2} 0h${door.width*s}`
        box+=group(door.x*s,door.z*s,door.side*90,path(gap,paper,8)+path(gap,rust,2))
      }
    }
    body.push(group(X(site.x),Z(site.z),site.angle??0,box))
  }
  for(const e of links){
    if(e.closed)body.push(path(line(e),rust,2.5,'stroke-dasharray="6 5"'))
    else if(!floor){
      const weight=Math.max(2,Math.min(14,e.width*s))
      body.push(path(line(e),'#747f79',weight+1.7),path(line(e),paper,weight))
    }
  }
  const guided=links.filter(e=>e.onRoute)
  if(guided.length){
    const d=guided.map(line).join('')
    body.push(path(d,paper,8),path(d,rust,4,'data-route="guided"'))
    if(!floor)body.push(distances(atlas,X,Z))
  }
  if(!floor && target){
    body.push(circle(X(start.x),Z(start.z),8))
    body.push(group(X(target.x),Z(target.z),0,
      `<rect x="-6" y="-6" width="12" height="12" fill="${status==='blocked'?paper:ink}" stroke="${ink}" stroke-width="2"/>`))
  }
  if(floor)for(const door of floor.doors){
    if(door.id===undefined)continue
    const angle=selected.angle??0
    body.push(group(X(selected.x),Z(selected.z),angle,diamond(door.x*s,door.z*s,angle)))
  }
  for(const e of links.filter(link=>link.closed)){
    const cross='M-6 -6l12 12M-6 6L6 -6'
    body.push(group(X((e.a.x+e.b.x)/2),Z((e.a.z+e.b.z)/2),0,path(cross,paper,7)+path(cross,ink,3)))
  }
  return `<svg viewBox="0 0 ${width} 624" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${floor?floor.level?'Upper floor':'Ground floor':'Settlement plan'}, north up" stroke-linejoin="round">
    <svg width="${width}" height="${height}" overflow="hidden">${body.join('')}</svg>
    ${legend(s)}</svg>`
}
