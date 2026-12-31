import {tools,sun,profile,lamp,ink,oak,cedar,honey,jade,sea,mint,brass,copper,red,lime,stone,sand,paper} from './craft.mjs'

const pi=Math.PI
function casement(t,o,shut){
  const {width:w,sill:y,head:top,kind}=o
  const {box,face,line}=t
  const h=top-y,r=w/2
  const sash=kind==='sash'
  for(const s of [-1,1]){
    box(s*(r+.11),y-.15,0,.26,h+.35,.78,oak)
    box(s*(r+.09),y,.405,.14,h,.055,honey)
    if(!sash)line([s*r,top-1,.18],[s*(r-.8),top,.18],.15,jade)
  }
  box(0,y-.29,0,w+.78,.29,1.04,ink)
  box(0,y-.12,0,w+.9,.148,1.13,honey)
  box(0,top,0,w+.94,.26,.86,jade)
  box(0,top+.21,0,w+.62,.12,.94,brass)
  if(shut){
    box(0,y,.27,w,h,.08,ink)
    for(let i=0;i<10;i++)box(-r+(i+.5)*w/10,y,.27,w/10-.024,h,.16,i%2?jade:sea)
    for(const q of [y+.6,top-.6])box(0,q,.27,w,.18,.39,oak)
    line([-r,y+.6,.42],[r,top-.6,.42],.18,honey)
    return
  }
  face([[-r,y,0],[r,y,0],[r,top,0],[-r,top,0]],sash?'#fff5d5':'#99d6cc',1,'glass')
  // Preserve the entire solar aperture over the sample, including its center.
  if(!sash){
    box(0,y,0,.12,h,.17,oak)
    box(0,y+h*.68,0,w,.14,.16,oak)
    for(const s of [-1,1])line([s*r,y+h*.68,0],[0,top,0],.078,honey)
  }
}

function portal(t,closed){
  const {box,line}=t
  for(const s of [-1,1]){
    box(s*3.26,0,0,.52,8.41,.97,ink)
    box(s*3.29,0,.47,.23,8.1,.1,jade)
    for(const y of [.31,.79,6.77,7.61])box(s*3.33,y,0,.65,.16,1.07,y<1?sand:brass)
    if(closed){
      for(let i=0;i<6;i++)box(s*(i+.5)*.5,0,0,.49,8,.38,i%2?sea:jade)
      for(const y of [1.3,6.2])box(s*1.5,y,.25,3,.28,.12,ink)
      line([s*2.8,1.5,.26],[s*.2,6.25,.26],.25,oak)
      box(s*.54,3.6,.31,.31,.75,.2,brass)
    }
  }
  box(0,8,0,7.72,.5,1.12,ink)
  box(0,8.34,0,7.95,.18,1.23,copper)
  box(0,.015,0,6,.045,1.1,brass)
  for(const z of [-.51,.51])box(0,8.04,z,6.66,.12,.08,brass)
}

// Each panel is split at the survey apertures. Broad patches of limewash
// alternate with inset wainscot, turned knees and a dark continuous foot.
export function storey(k,d,b,base){
  const shop=b.id==='shop', dwarf=shop&&d.style==='dwarven'
  const style=shop?d.style:b.id==='pattern'?'elven':'human'
  const col=dwarf?'#bba593':style==='elven'?'#f9edc5':style==='human'?'#e4b579':'#ffcf79'
  const top=shop?10:14
  for(const [side,a] of [['south',0],['east',-pi/2],['north',pi],['west',pi/2]]){
    const edge=side==='south'?b.z1:side==='north'?b.z0:side==='east'?b.x1:b.x0
    const vert=side==='east'||side==='west'
    const start=vert?b.z0:b.x0, end=vert?b.z1:b.x1
    const sign=side==='north'||side==='east'?-1:1
    const at=u=>tools(k,vert?edge:u,base,vert?u:edge,a)
    function panel(start,end,bottom,head,full=false){
      const w=end-start,h=head-bottom
      if(w<=.001||h<=.001)return
      const t=at((start+end)/2)
      t.box(0,bottom,0,w,h,.5,col)
      if(!bottom){
        t.box(0,0,0,w,.66,.74,stone)
        t.box(0,.62,0,w,.21,.79,sand)
        t.box(0,.83,0,w,1.06,.58,dwarf?stone:jade)
        t.box(0,1.89,0,w,.14,.71,dwarf?sand:oak)
        const n=Math.ceil(w/1.23)
        for(let i=1;i<n;i++)t.box(w*(i/n-.5),.87,0,.062,.98,.61,sea)
      }
      if(!full||w<2.4)return
      const bays=Math.ceil(w/7)
      for(let i=0;i<bays;i++){
        const l=-w/2+w*i/bays+.21,r=l+w/bays-.42
        if(i)t.box(l-.21,0,0,.39,h,.72,dwarf?stone:oak)
        if(dwarf){
          for(let j=0;j<5;j++)t.box((l+r)/2,2.2+j*1.33,.29,r-l,.046,.11,stone)
        }else{
          for(const side of [-1,1])t.line([l,2.05,.27*side],[r,head-.6,.27*side],.24,oak)
          t.line([l,head-2.4,.28],[l+(r-l)*.4,head-.4,.28],.21,oak)
        }
      }
    }
    const slots=b.doors.concat(b.lights).filter(q=>q.side===side&&q.base===base).sort((a,b)=>a.k-b.k)
    let cursor=start
    for(const q of slots){
      const lo=q.k-q.width/2,hi=q.k+q.width/2
      panel(cursor,lo,0,top,true)
      panel(lo,hi,0,q.sill)
      panel(lo,hi,q.head,top)
      if(q.kind==='door'||q.kind==='closed')portal(at(q.k),q.kind==='closed')
      else casement(at(q.k),q,q.kind==='sash'&&d.shutter)
      cursor=hi
    }
    panel(cursor,end,0,top,true)
    const t=at((start+end)/2)
    for(const [h,v,w,c] of [[top-.73,.59,.93,ink],[top-.78,.12,1.03,copper],[top-.18,.18,1.11,jade]])
      t.box(0,h,0,end-start+.73,v,w,c)
    for(const u of [start,end]){
      const t=at(u+.13*sign)
      t.box(0,0,.13,.78,top,.68,dwarf?stone:oak)
      for(const y of [0,1.77,top-1.34,top-.8])t.box(0,y,.13,.94,.26,.84,dwarf?sand:honey)
    }
  }
}

export function signboard(k,d){
  const t=tools(k,d.door,0,18)
  const {box,line}=t
  // Suspended openwork emblem, visible from the bridge and the street.
  for(const s of [-1,1]){
    box(s*3.8,8.86,.82,.4,.4,2.12,oak)
    line([s*3.8,9,1.46],[s*3.8,11.51,.32],.14,ink)
    line([s*3.7,9,1.65],[s*2.18,11.72,1.65],.16,brass)
    box(s*3.79,9.2,1.57,.41,.84,.14,red)
    lamp(t,s*3.76,6.06,.76,.91)
  }
  box(0,8.85,1.58,8.43,.41,.4,sea)
  box(0,8.84,1.8,8.56,.09,.085,brass)
  sun(t,0,11.7,1.69,2.47)
  for(const s of [-1,1]){
    const v=tools(k,s*15.6,0,18.52)
    v.box(0,16.95,0,3.23,.19,.29,honey)
    v.box(0,11.1,0,2.23,5.85,.12,red)
    v.face([[-1.115,11.11,.04],[0,9.75,.04],[1.115,11.11,.04]],red)
    for(const q of [-1,1])v.box(q*.93,11.1,.07,.061,5.83,.04,honey)
    v.wheel(0,14.42,.11,.84,6,sea,brass,honey)
  }
}

export function canopy(k,d){
  const a=d.awning
  const t=tools(k,d.sash,8,18),depth=a.z1-18
  for(let i=0;i<8;i++){
    const x=-3+(i+.5)*.75
    t.box(x,0,depth/2,.75,.13,depth,i%2?jade:'#ffdc9a')
    if(a.deployed){
      t.box(x,.22,depth-.06,.75,.19,.12,i%2?jade:lime)
      t.face([[x-.375,.23,depth],[x,0,depth],[x+.375,.23,depth]],i%2?jade:lime)
    }
  }
  for(const s of [-1,1]){
    t.box(2.91*s,.125,depth/2,.18,.17,depth,oak)
    if(a.deployed)t.line([s*2.91,.26,5.82],[s*2.91,2.72,.28],.082,ink)
  }
  t.box(0,.131,depth-.1,6,.14,.18,copper)
}

function chimney(t,x,y,z,c,base){
  for(const [u,b,w,h,col] of [[0,base,1.38,y-base,stone],[0,y-.5,1.76,.31,c],[0,y,1.67,.27,ink]])
    t.box(x+u,b,z,w,h,w,col)
  t.vase(x,y+.24,z,.77,.48,.69,8,brass)
  t.vase(x,y+.92,z,.5,.59,.26,8,ink)
}
// Cut copper silhouette over the scales, pointed ribs around the drawing
// room and cooling louvres distinguish the working heights from the street.
function gable(k,b,style,base){
  const x=(b.x0+b.x1)/2
  for(const s of [-1,1]){
    const t=tools(k,x,base,s===1?b.z1:b.z0,s===1?0:pi)
    if(style==='elven'){
      const rise=b.id==='shop'?13.9:11
      const span=b.id==='shop'?10:7
      for(const h of [-1,1]){
        const path=[[0,rise,.38],[1.43*h,rise*.51,.38],[span*.47*h,2.14,.38],[span*h,.07,.38]]
        t.chain(path,.31,jade)
        t.chain(path.map(([x,y])=>[x,y-.18,.57]),.13,honey)
        t.line([.1*h,.12,.42],[2.43*h,2.47,.42],.19,sea)
        t.line([span*.4*h,2,.44],[span*.67*h,.12,.44],.16,jade)
      }
      t.wheel(0,2.31,.67,1.87,12,sea,brass,mint)
      for(const u of [-1,1])t.line([u*1.32,4.21,.55],[0,7.7,.55],.12,jade)
    }else if(style==='dwarven'){
      for(const h of [-1,1]){
        t.box(h*4.93,.2,.29,1.31,7,.94,stone)
        for(const y of [1.35,4.47,6.63])t.box(h*4.93,y,.4,1.58,.47,1.04,sand)
        t.box(h*8.5,1.07,.4,3.85,1.69,.25,ink)
        for(let i=0;i<4;i++)t.box(h*8.5,1.26+.37*i,.6,3.89,.18,.4,copper)
      }
      t.box(0,.56,.36,7.25,5.98,.39,ink)
      for(let i=0;i<8;i++)t.box(0,1.05+.69*i,.68,6.67,.26,.57,i%2?oak:cedar)
      for(const h of [-1,1])t.line([0,1.13,.96],[3.2*h,5.94,.96],.39,copper)
    }else if(style==='human'){
      const u=b.id==='weigh'?0:-9*s
      for(const h of [-1,1])t.line([u+7*h,.1,.27],[u+.16*h,5.19,.27],.34,oak)
      if(b.id==='weigh'){
        for(const u of [-5.5,5.5])t.wheel(u,1.64,.34,1.07,8,oak,copper,brass)
        if(s>0){
          t.box(0,-3.4,.41,7.42,2.67,.34,jade)
          for(const v of [-3.4,-.88])t.box(0,v,.57,7.51,.14,.18,brass)
          t.line([-2.63,-1.24,.64],[2.63,-1.24,.64],.145,honey)
          t.line([0,-1.04,.68],[0,-3.16,.68],.22,honey)
          for(const sign of [-1,1]){
            const u=2*sign
            for(const dx of [-.83,.83])t.line([u+dx,-2.32,.67],[u,-1.23,.67],.086,brass)
            t.face([[u-.99,-2.32,.65],[u+.99,-2.32,.65],[u+.48,-2.9,.65],[u-.48,-2.9,.65]],brass)
          }
        }
      }
    }
  }
}

export function roof(k,d,b){
  const t=tools(k),points=profile(b,d.style)
  const shop=b.id==='shop'
  const style=shop?d.style:b.id==='weigh'?'human':'elven'
  const hue={elven:'#277d74',human:'#b24928',gnomish:'#238580',dwarven:'#6a5460'}[style]
  const base=b.y+(shop?20:14),z0=b.z0-1.23,z1=b.z1+1.23
  gable(k,b,style,base)
  // Close the cut above each side wall up to the swept eave.
  for(const x of [b.x0,b.x1]){
    const j=points.findIndex(([a])=>a>x)
    const [a,u]=points[j-1],[c,v]=points[j]
    const h=u+(x-a)*(v-u)/(c-a)-base
    if(h>0)t.box(x,base,(b.z0+b.z1)/2,.31,h,b.z1-b.z0,style==='elven'?jade:oak)
  }
  for(let j=1;j<points.length;j++){
    const [l,y]=points[j-1],[r,h]=points[j]
    if(l===r){
      if(style==='gnomish'){
        t.face([[l,y,z0],[r,h,z0],[r,h,z1],[l,y,z1]],mint,1,'glass')
        for(let z=z0;z<z1;z+=3)t.box(l,h,z,.21,y-h,.19,ink)
      }else t.box(l,Math.min(y,h),0,.34,Math.abs(y-h),z1-z0,stone)
    }else{
      const n=Math.ceil((r-l)/1.48)
      for(let i=0;i<n;i++){
        const P=(f,z)=>[l+(r-l)*f/n,y+(h-y)*f/n,z]
        t.face([P(i,z1),P(i+1,z1),P(i+1,z0),P(i,z0)],hue,[1,.92,1.08,.95,.86][(i+j)%5])
        t.line(P(i,z0),P(i,z1),.11,style==='human'?cedar:sea)
      }
      for(let z=z0+1.25;z<z1;z+=style==='human'?1.4:4){
        t.line([l,y,z],[r,h,z],.105,style==='human'?oak:sea)
      }
      for(const z of [b.z0,b.z1]){
        const a=Math.max(b.x0,l),c=Math.min(b.x1,r)
        const Y=x=>y+(h-y)*(x-l)/(r-l)
        if(c>a){
          const ps=[[a,base,z],[c,base,z]]
          if(Y(c)>base)ps.push([c,Y(c),z])
          if(Y(a)>base)ps.push([a,Y(a),z])
          if(ps.length>2)t.face(ps,style==='elven'?lime:style==='dwarven'?sand:'#cb803c')
          if(Y((a+c)/2)>base+.3)t.line([(a+c)/2,base,z],[(a+c)/2,Y((a+c)/2),z],.32,oak)
        }
      }
    }
    for(const z of [z0,z1]){
      t.line([l,y,z],[r,h,z],.49,ink)
      t.line([l,y+.17,z],[r,h+.17,z],.21,copper)
    }
    t.line([l,y,z0],[l,y,z1],.24,copper)
  }
  const x=(b.x0+b.x1)/2
  if(style==='gnomish'){
    for(const u of [-7,5,17]){
      const q=tools(k,u-2.25,0,b.z1+.26)
      q.wheel(0,22.22,.02,1.45,9,sea,brass,copper)
      q.wheel(-1.79,21.18,.12,.59,6,ink,brass,honey)
    }
    chimney(t,-10,30,-9,copper,24)
    chimney(t,-13,27,-9,copper,22)
    t.vase(3,25,4,1.45,1.23,2,12,sea)
    t.vase(3,27,4,1.62,.22,3,12,copper)
    t.vase(3,30,4,.13,.13,3,8,oak)
    t.face([[3,33,4],[3,31.1,4],[7,32.5,4]],red)
  }else if(style==='elven'){
    const y=shop?36:41
    for(const z of [z0+3,z1-3]){
      t.vase(x,y-.55,z,.93,.21,4,8,honey)
      t.vase(x,y+3,z,.27,0,1.89,8,sea)
    }
  }else if(style==='dwarven'){
    chimney(t,-7,32,-15,red,23)
    chimney(t,8,30,-2,red,23)
    for(const z of [-13,-5,3,11])t.box(0,28,z,12.3,.55,.92,copper)
  }else{
    const u=shop?-9:-42
    const y=shop?25:18
    t.box(u,y,z1,1,.75,7,oak)
    t.line([u,base,z1-1.5],[u,y,z1+2],.42,ink)
    t.line([u,y,z1+2],[u,y-3,z1+2],.09,ink)
    t.wheel(u,y-3,z1+2,.9,6,oak,brass,honey)
  }
}
