import {roomLayout,frame} from './detail-walk-layout.mjs'
import {validate} from './model.mjs'
import {length} from './walk.mjs'

// Each plate uses metres in the building frame. Printing is a separate
// GM output and never reads a visit or takes a screenshot of the viewer.
export function destinationSite(world,path){
  const door=path.at(-2)?.id,end=path.at(-1)?.id
  if(!door||!world.edges.some(e=>e.kind==='room'&&
    (e.a===door&&e.b===end||e.b===door&&e.a===end)))return
  return world.sites.find(s=>s.doors.includes(door))
}
export function underRoof(world,p){
  return world.sites.some(site=>{
    const {x,z}=frame(site)(p.x,p.z)
    return Math.abs(x)<site.w/2&&Math.abs(z)<site.d/2
  })
}
export function floorPlate(world,path){
  validate(world)
  const site=destinationSite(world,path)
  if(!site)throw new Error('Choose a destination with a doorway')
  const {doors,furniture,stair}=roomLayout(site,world.nodes)
  const local=frame(site)
  const approach=doors.find(d=>d.id===path.at(-2).id)
  const feet=path.slice(-2).map(n=>local(n.x,n.z))
  return {site,doors,approach,feet,stair,furniture,distance:length(path),
    floors:stair?[0,1]:[0],heading:site.angle??0}
}

const fixed=n=>Number(n.toFixed(3))
export function drawPlate(plate){
  const {site:{w,d},doors,approach,stair,furniture,floors,feet}=plate
  const gap=2.3
  const rect=(x,z,width,depth,fill,stroke='#453c32')=>
    '<rect x="'+fixed(x-width/2)+'" y="'+fixed(z-depth/2)+'" width="'+fixed(width)+'" height="'+fixed(depth)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".07"/>'
  const text=(x,y,label,size=.52)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="#263c3a">'+label+'</text>'
  const panels=floors.map(level=>{
    let marks=rect(0,0,w,d,'#f5edd9')
    for(let x=1;x<w;x++)marks+=rect(x-w/2,0,.014,d-.08,'#c1b290','none')
    for(let z=1;z<d;z++)marks+=rect(0,z-d/2,w-.08,.014,'#c1b290','none')
    if(!level){
      for(const door of doors)marks+=rect(door.x,door.z,door.side%2?.4:2,door.side%2?2:.4,door===approach?'#b34329':'#347268')
      marks+='<polyline points="'+feet.map(p=>fixed(p.x)+','+fixed(p.z)).join(' ')+'" stroke="#ac381a" stroke-width=".14" fill="none" stroke-dasharray=".35 .13"/>'
    }
    for(const f of furniture)if(f.level===level)marks+=rect(f.x,f.z,f.w,f.d,'#ac8962')
    if(stair){
      const {x,z,w,d,steps}=stair
      marks+=rect(x,z,w,d,'#fff9ec')
      for(let j=1;j<steps;j++)marks+=rect(x,z-d/2+j*d/steps,w,.035,'#61462c','none')
      const dir=level?1:-1
      marks+='<path transform="translate('+x+' '+z+') scale(1 '+dir+')" d="M0 -1.5 V1.5 M-.36 .9 L0 1.5 .36 .9" stroke="#aa381c" stroke-width=".13" fill="none"/>'
    }
    return '<g transform="translate('+(level*(w+gap))+' 0)">'+text(-w/2,-d/2-.68,level?'Upper gallery · down':'Ground · entry',.72)+marks+'</g>'
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[-w/2-1,-d/2-2,floors.length*(w+gap),d+5].join(' ')+'">'+panels.join('')+
    rect(-w/2+1,d/2+1.1,2,.18,'#263c3a')+text(-w/2+2.4,d/2+1.28,'2 m · 1 m grid')+'</svg>'
}
