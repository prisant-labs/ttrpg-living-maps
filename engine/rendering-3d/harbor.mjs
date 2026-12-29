import { Frame, pen } from './kit.mjs'

const brass='#d69443',wood='#532b24',white='#ffdb99',ink='#253d49'
const polar=(a,r,h)=>[Math.sin(a)*r,h,Math.cos(a)*r]
function beacon(t,lit){
  const {vase,face,line}=t
  vase(0,-13,0,5.8,5.6,14,ink)
  for(let i=0;i<6;i++){
    const r=5.7-i*.43
    vase(0,i*5,0,r,r-.43,5,i%2?'#bc472d':'#fff0cb')
    vase(0,i*5,0,r+.08,r+.08,.32,brass)
  }
  vase(0,29,0,3.4,5.7,2,ink)
  vase(0,31,0,5.7,5.7,.52,brass)
  vase(0,31.5,0,3.76,3.76,6.6,ink)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=a+Math.PI/6
    line(polar(a,5.5,31.6),polar(a,5.5,34),.25,ink)
    line(polar(a,5.5,34),polar(b,5.5,34),.18,brass)
    face([polar(a+.04,3.83,32),polar(b-.04,3.83,32),polar(b-.04,3.83,37.6),
      polar(a+.04,3.83,37.6)],lit?'#ffe59c':'#e0c383',lit?1.55:.86,lit?'glow':'wood')
    line(polar(a,4,31.5),polar(a,4,38.1),.23,brass)
    if(i%3===0)line(polar(a,4.7,21),polar(a,4.4,24),.99,ink)
  }
  vase(0,38,0,5.2,4.9,.8,brass)
  vase(0,38.8,0,5.1,.32,6.5,'#176462')
  vase(0,45,0,.6,.13,4.2,brass)
  face([[0,49,0],[6,47.4,.6],[0,46,0]],lit?'#f9be31':'#d34828')
}

function store(t,b,lit){
  const {box,line,face}=t
  const a=b.width/2,d=b.depth/2,h=7*b.floors,c=b.roof
  box(0,-12,0,b.width,12,b.depth,'#74584c')
  box(0,0,0,b.width,h,b.depth,'#e4aa73')
  for(const s of [-1,1]){
    const z=s*(d+.16)
    face([[-a,h,z],[0,h+6,z],[a,h,z]],'#eace96')
    face([[0,h+6, -d-.82],[s*(a+.55),h-.18,-d-.82],
      [s*(a+.55),h-.18,d+.82],[0,h+6,d+.82]],c,s===1?1:.85)
    for(const u of [-1,1]){
      box(u*(a-.25),-1,z,.44,h+1,.35,wood)
      line([u*(a+.5),h-.15,z*1.15],[0,h+6.1,z*1.15],.41,wood)
      for(let i=0;i<b.floors;i++){
        const x=u*2.28
        box(x,i*7+1.6,z,2.65,4.3,.25,wood)
        for(const k of [-1,1]){
          const y=i*7+2
          const X=x+k*.55,Z=z+s*.16
          face([[X-.41,y,Z],[X+.41,y,Z],[X+.41,y+3.45,Z],[X-.41,y+3.45,Z]],
            lit?'#ffbf57':'#426b75',1,lit?'glow':'wood')
        }
      }
    }
    for(let j=0;j<=b.floors;j++)box(0,j*7,z,2*a+.35,.49,.47,wood)
    line([0,h,z],[0,h+5.5,z],.34,wood)
  }
  box(0,h+5.76,0,.6,.67,2*d+1.9,brass)
  box(0,-.4,5.34,a*2+.57,.45,2.3,wood)
  for(let i=-4;i<=4;i++)box(i,0,6.2,.14,2,.14,brass)
  box(0,1.96,6.2,a*2,.21,.2,wood)
}

export function waterfront(k,w){
  const district=w.transit?.district
  if(!district)return
  const lit=w.river.water>0
  for(const b of district.buildings){
    const t=pen(k,new Frame(b.x,b.base,b.z,b.turn))
    if(b.tower)beacon(t,lit)
    else store(t,b,lit)
  }
  for(const {x,y,z} of district.lamps){
    const {vase,face}=pen(k,new Frame(x,y,z))
    vase(0,-10,0,.34,.2,9.18,ink,6)
    vase(0,-1.15,0,.76,.83,.42,brass,6)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=(i+1)*Math.PI/3
      face([polar(a,.72,-.8),polar(b,.72,-.8),polar(b,.72,.89),polar(a,.72,.89)],
        lit?'#ffdf82':white,lit?1.5:.83,lit?'glow':'wood')
    }
    vase(0,.9,0,1,0,1.32,ink,6)
  }
}
