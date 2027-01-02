import {rng} from '../generation/random.mjs'
import {roomLayout} from './detail-walk-layout.mjs'
import {interior} from './detail-props.mjs'

const oak=0x74442b, umber=0x4a3025, iron=0x392d2a, stone=0xa6927a, brass=0xc19454
const tiles={slate:0x495770, clay:0x9d4830, verdigris:0x35756d}
const shutters={elven:0x32594e, dwarven:0x793524, gnomish:0x31516a}
const level=3.35

// A flush pane with narrow lead strips. Model the recess only in the foreground.
function light(g,x,y,side,paint,full,lit){
  const {use,face,box}=g
  const pane=(c,X,Y,w,h,z)=>{
    z=side>0?.086+z:-.166-z
    face(c,[X-w/2,Y-h/2,z],[X+w/2,Y-h/2,z],[X+w/2,Y+h/2,z],[X-w/2,Y+h/2,z])
  }
  use('timber')
  pane(umber,x,y,1.18,1.57,.005)
  use(lit?'glass':'metal')
  pane(lit?0xffb562:0x3d4547,x,y,.92,1.29,.012)
  use('timber')
  pane(iron,x,y,.062,1.38,.018)
  pane(iron,x,y+.22,.98,.056,.02)
  if(!full)return
  const z=side>0?.15:-.18
  box(umber,x,y-.762,z,1.42,.11,.27)
  box(oak,x,y+.76,z,1.24,.14,.19)
  for(const s of [-1,1]){
    box(umber,x+s*.52,y,z,.089,1.47,.17)
    pane(iron,x+s*.24,y,.014,1.32,.02)
    pane(iron,x,y-.189+s*.23,.95,.021,.022)
    if(side>0){
      box(paint,x+s*.8,y,.116,.39,1.38,.09)
      for(const dy of [-.51,.51])box(iron,x+s*.8,y+dy,.168,.39,.053,.032)
    }
  }
}

// Small folded leaves and flower heads keep the display inside the window
// bay. All planting is generated from the local wall, never saved as terrain.
function planter(g,x,y,seed){
  const {use,box,face}=g
  const rand=rng(seed)
  use('timber')
  box(oak,x,y,.175,1.33,.206,.147,1.45,.216)
  box(umber,x,y+.092,.182,1.52,.053,.237)
  for(const dx of [-.54,.54])box(iron,x+dx,y,.282,.055,.241,.034)
  use('metal')
  for(let i=0;i<23;i++){
    const X=x+rand.range(-.64,.64),Z=rand.range(.15,.266)
    const dx=rand.range(-.18,.18),dy=rand.range(-.24,.4)
    const tip=[X+dx,y+.12+dy,Z+.091]
    const start=[X,y+.116,Z],cx=X+dx*.5,cy=y+.102+dy*.57
    face(rand.pick([0x39542c,0x5d7736,0x799241]),start,[cx-.071,cy,Z+.094],tip,[cx+.06,cy,Z+.063])
    if(dy<.09)continue
    const [a,b,c]=tip,r=rand.range(.048,.085)
    const bloom=rand.pick([0xedac43,0xb92738,0xf7e6bf,0xab344a])
    for(let k=0;k<5;k++){
      const v=2*Math.PI*k/5
      face(bloom,[a,b,c+.016],[a+r*Math.sin(v),b+r*Math.cos(v),c],
        [a+r*Math.sin(v+1),b+r*Math.cos(v+1),c+.023])
    }
  }
}

function signboard(g,x){
  const {use,beam,box,face}=g
  use('metal')
  box(iron,x,2.74,.169,1.46,.057,.125)
  for(const dx of [-.33,.33]){
    box(brass,x+dx,2.591,.212,.044,.31,.041)
    box(iron,x+dx,2.74,.118,.055,.161,.215)
  }
  // A brass sunrise over twin ridges, suspended from the lintel.
  const point=(i,r,z)=>[x+Math.sin(i*Math.PI/8)*r,1.99+Math.cos(i*Math.PI/8)*r,z]
  for(let i=0;i<16;i++){
    use('timber')
    face(umber,point(i,.552,.143),point(i+1,.552,.143),point(i+1,.552,.236),point(i,.552,.236))
    face(0x244641,point(0,0,.236),point(i,.552,.236),point(i+1,.552,.236))
    use('metal')
    face(brass,point(i,.534,.24),point(i+1,.534,.24),point(i+1,.49,.24),point(i,.49,.24))
    if(i<8){
      const a=i*Math.PI/4
      beam(0xf1c06b,[x+.19*Math.sin(a),2.134+.19*Math.cos(a),.267],
        [x+.268*Math.sin(a),2.134+.268*Math.cos(a),.267],.032,.046)
    }
    const sun=(k)=>[x+.142*Math.sin(k*Math.PI/8),2.134+.142*Math.cos(k*Math.PI/8),.26]
    face(0xf6bd48,[x,2.134,.308],sun(i),sun(i+1))
  }
  for(const s of [-1,1]){
    const peak=[x+s*.232,2.017,.268]
    beam(0xedd6a0,[x+s*.422,1.82,.265],peak,.049)
    beam(0xedd6a0,peak,[x,1.69,.266],.049)
  }
}

function entrance(g,roof,wide,modular){
  const {use,box,lathe,beam,face}=g
  use('timber')
  if(!modular)box(umber,0,2.57,0,2.58,.24,.4)
  for(const sign of [-1,1]){
    const x=1.12*sign
    if(!modular){
      use('timber')
      box(oak,x,1.23,0,.24,2.46,.35)
      box(umber,x,1.36,.181,.178,1.94,.047)
      box(0xad723d,x,1.39,.212,.037,1.95,.025)
      for(const y of [.59,.73,2.12,2.26])box(brass,x,y,.198,.217,.043,.083)
      box(umber,x,2.34,0,.24,.22,.48)
      use('masonry')
      box(stone,x,.27,0,.24,.54,.45)
    }
    const X=1.32*sign
    use('hardware')
    box(iron,X,2.44,.34,.059,.064,.65)
    beam(iron,[X,2.17,.11],[X,2.44,.57],.047)
    lathe(iron,X,2.23,.61,.022,.022,.21,6)
    lathe(iron,X,2.15,.61,.198,.05,.13,6)
    lathe(iron,X,1.83,.61,.115,.18,.06,6)
    use('glass')
    lathe(0xffc453,X,1.89,.61,.139,.14,.26,6)
    use('hardware')
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      box(iron,X+Math.sin(a)*.14,2.022,.61+Math.cos(a)*.14,.016,.285,.016)
    }
    if(!wide)continue
    if(!modular){
      use('timber')
      beam(umber,[x,2.72,.04],[x,2.72,.82],.14)
      beam(oak,[x,2.02,.075],[x,2.72,.76],.114)
    }
    const end=1.72*sign
    use('timber')
    beam(oak,[0,3.58,.93],[end,2.64,.93],.145)
    beam(umber,[0,2.65,.91],[end,2.65,.91],.136)
    use('roof')
    face(roof,[0,3.64,0],[end,2.7,0],[end,2.7,.97],[0,3.64,.97])
  }
  if(wide){
    use('timber')
    box(oak,0,3.12,.9,.14,.91,.17)
    use('metal')
    for(const s of [-1,1]){
      beam(brass,[0,2.76,1],[.27*s,3.03,1],.065)
      beam(brass,[0,3.3,1],[.27*s,3.03,1],.065)
    }
  }
}

function wallDressing(g,width,bays,culture){
  const {box,face,beam,use}=g
  // Keep the decorative layer shallower than a projecting windowsill.
  use('timber')
  box(0x60402d,0,.408,-.18,width,.816,.053)
  box(umber,0,.818,-.21,width,.076,.085)
  box(0xbf8850,0,.744,-.212,width,.024,.023)
  const count=Math.min(24,Math.ceil(width/.57))
  for(let i=0;i<count;i++)
    box(oak,width*((i+.5)/count-.5),.366,-.213,.036,.73,.044)
  if(bays%2||width<6)return
  const dye=shutters[culture],ink=0xeac580
  box(umber,0,2.759,-.22,1.5,.079,.079)
  use('plaster')
  const p=(x,y)=>[x,y,-.261-.022*Math.sin(12*x)]
  for(let i=0;i<8;i++){
    const a=i*.13-.52,b=a+.13
    face(i%2?dye:g.tint(dye,.75),p(a,2.76),p(b,2.76),p(b,1.026+Math.abs(b)*.57),p(a,1.026+Math.abs(a)*.57))
  }
  use('metal')
  for(const s of [-1,1]){
    box(ink,s*.45,2.06,-.288,.026,1.53,.013)
    beam(ink,[s*.45,1.32,-.288],[0,1.071,-.288],.024)
    for(const t of [-1,1]){
      beam(ink,[0,1.98+t*.52,-.294],[s*.31,1.98,-.294],.034)
      beam(brass,[0,1.98+t*.26,-.292],[s*.148,1.98,-.292],.052)
    }
  }
}

function wall(g,site,width,open,base,full,random,modular){
  const {box,use,tint,beam}=g
  const h=site.floors*level, block=site.culture==='dwarven'
  const pier=block?0x917969:umber
  function panel(x,w){
    if(w<=0)return
    use(block?'masonry':'plaster')
    box(base,x,h/2,-.04,w,h,.24)
    use('masonry')
    box(stone,x,.37,-.012,w,.74,.27)
    use('timber')
    box(umber,x,.77,.082,w,.115,.16)
    if(full){
      const n=Math.min(30,Math.max(1,Math.floor(w/.68)))
      use('masonry')
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        box(tint(stone,random.range(.69,1.22)),x+w*((i+.5)/n-.5),j*.36+.19,.119,
          w/n-.018,.336,random.range(.028,.077))
      }
    }
  }
  if(open){
    const span=(width-2)/2
    for(const sign of [-1,1])panel(sign*(1+span/2),span)
    use('plaster')
    box(base,0,(h+2.45)/2,-.04,2,h-2.45,.24)
    entrance(g,tiles[site.roof],width>3.7,modular)
  }else panel(0,width)
  const bays=Math.min(8,Math.max(1,Math.floor(width/2.8)))
  const step=width/bays
  if(full&&!open)wallDressing(g,width,bays,site.culture)
  if(full&&open&&width>=6.55&&bays===2){
    const offset=width*.317
    signboard(g,-offset)
    light(g,offset,1.839,1,shutters[site.culture],true,true)
    light(g,offset,1.839,-1,null,true,true)
    for(const s of [-1,1])planter(g,s*offset,.926,site.id+s)
  }
  for(let j=0;j<site.floors;j++){
    const y=j*level
    use('timber')
    box(umber,0,y+level-.14,0,width+.11,.22,.35)
    if(full)box(oak,0,y+level-.31,.11,width,.057,.2)
    for(let i=0;i<=bays;i++){
      const x=width*(i/bays-.5)
      if(open&&!j&&Math.abs(x)<1.44)continue
      use(block?'masonry':'timber')
      box(pier,x,y+level/2,-.014,block?.31:.167,level,.34)
      if(full&&!block){
        const dir=i===bays?-1:i===0?1:random()<.5?1:-1
        if(!open||j||Math.abs(x+dir*.68)>1.44)
          beam(oak,[x,y+2.37,.119],[x+dir*.68,y+3.18,.119],.13,.104)
      }
      if(full&&block&&(i===0||i===bays)){
        for(let k=0;k<7;k++)box(tint(stone,.93+(k%3)*.083),x,y+.24+k*.47,.053,k%2?.42:.65,.449,.32)
      }
    }
    for(let i=0;i<bays;i++){
      const x=step*(i+.5)-width/2
      if(step<1.9||(open&&!j&&Math.abs(x)<2.18))continue
      const glow=random()<.43
      light(g,x,y+1.77,1,shutters[site.culture],full,glow)
      if(full&&open&&j===1&&Math.abs(x)<4)planter(g,x,y+.85,site.id+x)
      if(site.doors.length && j<=1)light(g,x,y+1.77,-1,null,full,true)
      if(full&&!block){
        for(const s of [-1,1])
          beam(oak,[x,y+.978,.113],[x+s*step*.44,y+.15,.113],.091,.081)
      }
    }
  }
}

// A deep-set roundel with wrought tracery. Avoid a second texture atlas
// for the small shapes that break up the high gable.
function roundel(g,y,z,r,sign){
  const {use,face,beam}=g
  const point=(i,radius,depth)=>[
    Math.sin(i*Math.PI/8)*radius,y+Math.cos(i*Math.PI/8)*radius,z+sign*depth
  ]
  for(let i=0;i<16;i++){
    const a=point(i,r,.18),b=point(i+1,r,.18)
    use('timber')
    face(oak,a,b,point(i+1,r,.02),point(i,r,.02))
    face(umber,a,b,point(i+1,r*.83,.18),point(i,r*.83,.18))
    use('glass')
    face(i%4<2?0xffcb85:0xe59453,point(i,r*.83,.18),point(i+1,r*.83,.18),point(0,0,.18))
    use('metal')
    if(!(i%2))beam(iron,point(i,r*.84,.19),point(i,r*.28,.19),.034)
    beam(brass,point(i,r*.28,.19),point(i+1,r*.28,.19),.045)
  }
}

// The short dimension spans the gable. Only the roof frame turns, never the
// underlying footprint, entrance, furnishings or stairs.
function crown(g,site,base,full,random,lite){
  const {box,face,beam,use,tint,lathe}=g
  const w=Math.min(site.w,site.d)/2,d=Math.max(site.w,site.d)/2,h=site.floors*level
  const W=w+.47,D=d+.48
  const block=site.culture==='dwarven',leaf=site.culture==='elven'
  const rise=Math.min(6,w*(block?.56:leaf?1.16:.86))
  const tile=tint(tiles[site.roof],random.range(.87,1.14))
  const apex=h+rise
  const high=t=>apex-rise*t+(leaf?Math.pow(t,5)*.55:0)
  for(const s of [-1,1]){
    use(block?'masonry':'plaster')
    if(!leaf)face(base,[-W,h,s*d],[W,h,s*d],[0,apex,s*d])
    use('timber')
    box(umber,0,h,s*d,2*W,.18,.25)
    box(oak,0,h+rise/2,s*d,.18,rise,.21)
    for(const sign of [-1,1]){
      const n=leaf?6:1
      for(let i=0;i<n;i++){
        const u=i/n,v=(i+1)/n
        const frame=(t,z)=>[sign*W*t,high(t),s*z]
        if(leaf){
          use('plaster')
          face(base,frame(u,d),frame(v,d),[sign*W*v,h,s*d],[sign*W*u,h,s*d])
        }
        use('timber')
        beam(umber,frame(u,d),frame(v,d),.175)
        beam(oak,frame(u,D),frame(v,D),.183)
      }
      if(full||site.name){
        beam(oak,[sign*w*.54,h,s*d],[0,h+rise*.59,s*d],.13)
        box(umber,sign*w*.52,h+rise*.211,s*d,.135,rise*.42,.175)
      }
    }
    if(!block&&full&&rise>2.2)roundel(g,h+rise*.42,s*d,Math.min(.72,rise*.17),s)
    if(block){
      use('masonry')
      for(let j=-4;j<=4;j++){
        const y=rise*(1-Math.abs(j)/4.5)+.36
        box(stone,j*W/4.5,h+y/2,s*d,W/4.5-.018,y,.29)
      }
    }
    if(leaf){
      use('metal')
      lathe(brass,0,apex-.08,s*D,.132,0,.72,6)
      for(let j of [-1,1])beam(brass,[0,apex+.13,s*D],[j*.26,apex+.48,s*D],.062)
    }
    use('timber')
    box(umber,s*W,high(1)-.08,0,.19,.23,2*D)
    const rows=lite?(leaf?6:2):Math.min(24,Math.max(3,Math.ceil(W/(full?.33:.81))))
    const columns=full?Math.min(42,Math.ceil(2*D/.72)):1
    use('roof')
    for(let i=0;i<rows;i++){
      const a=i/rows,b=(i+1)/rows
      const A=high(a)+.055,B=high(b)+.108
      for(let j=0;j<columns;j++){
        const edge=k=>D*(2*k/columns-1)+(i%2&&k&&k<columns?D/columns:0)
        const z=edge(j),q=edge(j+1)
        face(tint(tile,random.range(.83,1.12)),[s*W*a,A,z],[s*W*b,B,z],[s*W*b,B,q],[s*W*a,A,q])
      }
      face(tint(tile,.46),[s*W*b,B,-D],[s*W*b,B,D],[s*W*b,B-.07,D],[s*W*b,B-.07,-D])
    }
  }
  use('roof')
  box(tint(tile,1.17),0,apex+.08,0,.26,.207,2*D+.23)
  // A staggered cap and clay pots break the skyline.
  const x=-.56*w,z=-.44*d,top=high(.56)+1.82
  use('masonry')
  box(stone,x,(h+top)/2,z,.86,top-h,.96,.72,.79)
  box(0x765c50,x,top-.18,z,.88,.142,.93)
  box(stone,x,top,z,.99,.126,1.02)
  if(lite)return
  for(const sign of [-1,1]){
    lathe(0x985d43,x,top,z+sign*.21,.174,.151,.38,8)
    lathe(0x704034,x,top+.36,z+sign*.21,.178,.179,.083,8)
  }
}

export function detailCity(g,world,bottom,{lite=false,modular=false}={}){
  if(world.sites.some(s=>s.doors.length&&Math.min(s.w,s.d)<2.6)){
    throw new RangeError('Detailed entrances require a footprint at least 2.6 m in each direction.')
  }
  for(const site of world.sites){
    const {x,y,z,w,d,angle=0}=site
    const layout=roomLayout(site,world.nodes)
    const theta=-angle*Math.PI/180
    const full=!lite&&site.doors.length>0
    const random=rng(site.id)
    const base=g.tint(site.culture==='dwarven'?0xb8a790:0xf3d9af,random.range(.79,1.055))
    g.frame(x,y,z,theta)
    g.use('masonry')
    g.box(stone,0,(bottom-y)/2-.023,0,w,y-bottom,d)
    if(Math.min(w,d)<2.6&&!site.doors.length){
      g.box(base,0,site.floors*level/2,0,w,site.floors*level,d)
      continue
    }
    for(let side=0;side<4;side++){
      const a=theta+side*Math.PI/2,offset=(side%2?w:d)/2
      g.frame(x+Math.sin(a)*offset,y,z+Math.cos(a)*offset,a)
      const width=side%2?d:w
      wall(g,site,width,layout.doors.some(door=>door.side===side),base,full,rng(site.id+'-'+side),modular&&width>=4.25)
    }
    if(site.doors.length){
      g.frame(x,y,z,theta)
      interior(g,site,layout,lite)
    }
    g.frame(x,y,z,theta+(w>d?Math.PI/2:0))
    crown(g,site,base,full,random,lite)
  }
  g.frame(0,0,0)
}
