import {tools,lamp,sun,ink,oak,cedar,honey,jade,sea,mint,brass,copper,red,lime,stone,sand,paper} from './craft.mjs'

function table(t,w,d,h=3){
  const {box}=t
  for(const s of [-1,1]){
    for(const q of [-1,1]){
      box(s*(w/2-.27),0,q*(d/2-.27),.39,h,.39,oak)
      box(s*(w/2-.27),.15,q*(d/2-.27),.44,.26,.44,ink)
    }
    box(s*(w/2-.27),.44,0,.28,.28,d-.31,honey)
  }
  box(0,h-.65,0,w-.21,.58,d-.22,oak)
  box(0,h-.29,0,w,.28,d,ink)
  for(let i=0;i<5;i++)box(0,h-.15,(i-2)*d/5,w+.04,.15,d/5-.017,cedar,.9+i%3*.1)
}
function crate(t,x,y,z,w,d,h){
  const {box,line}=t
  box(x,y,z,w,h,d,cedar)
  for(const s of [-1,1]){
    for(const r of [.15,h-.21])box(x,y+r,z+s*d/2,w,.16,.12,oak)
    line([x-w*.45,y+.38,z+s*d/2],[x+w*.45,y+h-.38,z+s*d/2],.16,oak)
    box(x+s*w*.32,y,z,.13,h+.1,d+.12,ink)
  }
  box(x,y+h*.48,z+d/2+.08,.65,.47,.055,lime)
  box(x,y+h*.54,z+d/2+.13,.29,.17,.05,red)
}

function gauge(t){
  const {box,line,vase}=t
  table(t,4,8)
  box(0,3,0,3.72,.025,4.64,sea)
  for(const s of [-1,1])box(s*1.72,3.026,0,.06,.021,4.64,honey)
  vase(0,3.03,0,1.46,1.44,.1,36,copper)
  sun(t,0,3.143,0,1.31,true)
  // Fly press with brass feed screw, offset die and wooden handle.
  box(-1.32,3,-2,.49,2.69,.75,ink)
  box(-.45,5.44,-2,2.25,.42,.74,jade)
  vase(.18,3.68,-2,.13,.13,2.87,10,brass)
  vase(.18,3.61,-2,.37,.39,.22,10,ink)
  for(let i=0;i<7;i++)vase(.18,4+i*.21,-2,.19,.19,.055,10,oak)
  line([-1.4,6.34,-2],[1.73,6.34,-2],.15,ink)
  for(const a of [-1,1])vase(.18+a*1.43,6.11,-2,.17,.17,.46,10,copper)
  box(1.6,2.61,1,.41,.72,.63,ink)
  box(1.28,3.13,1,.21,.22,.47,honey)
  line([.54,3.12,1.87],[1.08,3.12,3.55],.15,oak)
  box(.97,3.06,3.42,.88,.46,.35,ink)
  for(let i=0;i<8;i++)vase(-1.45,3,2.51+.15*i,.074,.074,.6+i%3*.09,8,honey)
}
function finish(t){
  const {box,vase,line}=t
  table(t,5,2,2.95)
  box(0,2.945,0,2.69,.02,1.94,sea)
  vase(0,2.968,0,.94,.94,.032,40,copper)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    vase(Math.sin(a)*.81,3,Math.cos(a)*.81,.034,.034,.027,5,brass)
    if(i%2===0&&i!==4)
      line([Math.sin(a)*.52,3.011,Math.cos(a)*.52],[Math.sin(a)*.72,3.011,Math.cos(a)*.72],.041,oak)
  }
  for(let i=0;i<5;i++)vase(-1.8,2.96+i*.098,.15,.54,.54,.098,18,i%2?honey:copper)
  vase(2,2.96,0,.31,.38,.63,12,jade)
  for(let i=0;i<6;i++)line([2,3,0],[1.47+i*.19,4.25+i%2*.3,.2-i*.09],.072,brass)
  line([.98,3,-.63],[2.21,3,-.79],.074,ink)
}

function stand(t,w,d){
  const {box,vase,line}=t
  table(t,w,d,2.7)
  box(0,2.7,0,.5,4.75,.48,sea)
  box(0,6.34,0,6.58,.21,.28,honey)
  t.wheel(0,6.44,.34,.64,8,ink,brass,copper)
  for(const s of [-1,1]){
    const x=2.47*s
    for(const u of [-1,1])for(const v of [-1,1])line([x,6.49,0],[x+.64*u,3.64,.6*v],.059,brass)
    vase(x,3.51,0,.68,1.06,.29,20,copper)
    vase(x,3.77,0,1.07,1.07,.11,20,honey)
    for(let i=0;i<3;i++)vase(x+(i-1)*.37,3.86,0,.22,.15,.58,8,ink)
  }
  box(1.07,2.71,.82,1.29,.02,1.45,lime)
  sun(t,1.07,2.75,.82,.49,true)
}

function drawing(t,w,d){
  table(t,w,d)
  const {box,line,vase}=t
  box(0,3,0,7.56,.05,3.72,paper)
  for(const s of [-1,1]){
    box(0,3.053,s*1.66,7.08,.01,.044,red)
    box(s*3.34,3.053,0,.044,.01,3.37,red)
    line([s*3.77,3.17,-1.9],[s*3.77,3.17,1.9],.32,lime)
    for(let i=0;i<8;i++)box(2.42*s,3.06,-1.11+i*.28,1.35-i%3*.22,.024,.04,oak)
  }
  sun(t,0,3.075,0,1.48,true,false)
  vase(4.16,3,.96,.24,.23,.45,8,sea)
  line([4.16,3.14,.96],[4.34,4.77,.36],.08,oak)
}

export function furnish(k,f){
  const {x,y,z,w,d,kind}=f,t=tools(k,x,y,z),{box,vase,line}=t
  switch(kind){
    case 'gauge':return gauge(t)
    case 'finish':return finish(t)
    case 'scale':return stand(t,w,d)
    case 'drawing':return drawing(t,w,d)
    case 'post':case 'pier':case 'fork':{
      const fork=kind==='fork',pier=kind==='pier'
      const h=f.lot==='pattern'?14:9.46
      box(0,0,0,w*.77,h,d*.77,pier?stone:oak)
      for(const a of [0,1.1,h-1.2,h-.39])box(0,a,0,w,.31,d,pier?sand:jade)
      for(const s of [-1,1]){
        line([0,h-2.46,0],[s*2.22,h,0],.35,fork?jade:oak)
        if(fork)line([0,h-3.1,0],[s*2.54,h,0],.13,honey)
      }
      return
    }
    case 'hearth':case 'stack':{
      box(0,0,0,w,9.64,d,stone)
      for(let i=0;i<10;i++)box(0,i*.95,0,w+.09,.08,d+.12,sand)
      if(kind==='hearth'){
        box(0,.63,d/2,w*.64,3.86,.13,ink)
        for(let i=-4;i<=4;i++)t.glow(i*.41,.66,d/2+.12,.4,1+.5*Math.cos(i),.11,i%2?copper:honey)
      }
      return
    }
    case 'press':case 'pulleys':{
      box(0,0,0,w-.4,1.7,d-.3,ink)
      const side=tools(k,x+.6,y,z,-Math.PI/2)
      side.box(0,1.7,-.6,1,4,.75,jade)
      side.wheel(0,4.62,0,1.78,12,oak,copper,brass)
      side.wheel(1.14,2.14,.05,.84,8,sea,brass,honey)
      return
    }
    case 'dies':case 'scrolls':case 'stock':case 'spools':{
      for(const s of [-1,1])for(const q of [-1,1])box(s*(w/2-.12),0,q*(d/2-.12),.22,6.2,.22,oak)
      for(let i=0;i<4;i++){
        box(0,i*1.75+.34,0,w,.21,d,cedar)
        for(let j=0;j<4;j++){
          const u=w>=d?(j-1.5)*w/4:0,v=w>=d?0:(j-1.5)*d/4
          const r=Math.max(w,d)*.088
          vase(u,i*1.75+.55,v,r,r*.94,.76+.19*((j+2*i)%3),8,kind==='scrolls'?lime:i%2?copper:jade)
          vase(u,i*1.75+.71,v,r+.05,r+.05,.11,8,brass)
        }
      }
      return
    }
    case 'orders':{
      table(t,w,d)
      box(0,3,0,3.9,.12,2.31,jade)
      box(-.52,3.14,0,2.42,.04,1.86,paper)
      for(let i=-3;i<4;i++)box(-.48,3.18,i*.21,1.68+(i%2)*.25,.022,.046,ink)
      for(let i=0;i<4;i++)vase(2.48,3+i*.11,0,.77,.77,.11,12,i%2?brass:copper)
      lamp(t,-2.61,3,0)
      return
    }
    case 'bundles':{
      for(const i of [-1,0,1]){
        crate(t,2.61*i,0,0,2.42,2.89,2.31)
        for(let j=0;j<2-Math.abs(i);j++){
          const x=i*2.61,h=j*1.1+2.31
          box(x,h,0,2,1,2.1,j?jade:lime)
          for(const p of [-1,1])box(x+p*.52,h,0,.14,1.04,2.14,oak)
          box(x,h+1.05,0,2,.05,.13,red)
        }
      }
      return
    }
    case 'crate':case 'chest':return crate(t,0,0,0,w,d,3.52)
    case 'trough':box(0,0,0,w,2,d,sand);box(0,2,0,w-.37,.06,d-.37,sea);return
    default:
      table(t,w,d,kind==='reading'?1.44:3)
      if(kind==='reading')box(0,1.44,0,w-.18,.43,d-.2,red)
      else if(kind==='packing')for(const x of [-2.31,.1,2.5])crate(t,x,3,0,1.97,2,1.44)
      else if(kind==='ledger'){
        box(0,3,.12,2.47,.12,2.95,lime)
        for(let i=0;i<9;i++)box(0,3.13,-.96+i*.24,1.98,.026,.06,ink)
        lamp(t,0,3,-2.6)
      }else for(let i=-3;i<=3;i++)vase(i,3,.12,.34,.27,.34+i*i*.16,12,copper)
  }
}
