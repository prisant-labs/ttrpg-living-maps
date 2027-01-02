import {rng} from '../generation/random.mjs'
import {plant} from './detail-planting.mjs'

// Optional surveyed markings and solid props. These do not add graph edges.
export function market(g,study,{lite,environment}){
  const {use,frame,box,face,lathe,beam,tint}=g
  const oak=0x795032, metal=0x413a34,stone=0x968578
  const mix=([a,b],[c,d],t)=>[a+(c-a)*t,b+(d-b)*t]
  const lift=([x,z],h)=>[x,h,z]
  frame(0,0,0)
  for(const {area:[a,b,c,d],grain} of study.plots??[]){
    use('fields')
    const random=rng(a)
    const width=Math.hypot(a[0]-b[0],a[1]-b[1])
    const rows=Math.ceil(Math.min(width,64)/(lite?1.6:.83))
    for(let j=0;j<rows;j++){
      const u=j/rows,v=(j+.94)/rows
      const p=mix(a,b,u),q=mix(a,b,v),r=mix(d,c,v),s=mix(d,c,u)
      const color=tint(grain?0xca9638:0x6c822a,.79+.34*random())
      face(color,lift(p,-.09),lift(q,-.09),lift(r,-.09),lift(s,-.09))
      beam(color,lift(mix(p,q,.5),.02),lift(mix(r,s,.5),.02),.14,.23)
    }
  }
  use('road')
  for(const {a,b,width} of study.roads){
    const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz),h=width/2
    frame(a[0],-.068,a[1],Math.atan2(dx,dz))
    face(0xc7a885,[-h,0,0],[-h,0,len],[h,0,len],[h,0,0])
    lathe(0xc7a885,0,-.012,0,h,h,.01,10)
    if(environment&&!lite){
      const random=rng(a)
      use('verge')
      for(let j=0;j<Math.min(84,len*2);j++){
        const sign=random()>.5?1:-1
        const x=sign*(h+.09+random()**2*1.4),z=len*random()
        const hue=random.pick([0x686329,0x827c36,0xb6a44a,0x6f833c,0xc29a41])
        for(let k=-2;k<=2;k++){
          const X=x+k*.038
          face(hue,[X-.03,-.11,z],[X+.04,-.11,z],[X+k*.077,.02+random()*.21,z+.06])
        }
        if(j%6===0)lathe(random.pick([0xffd555,0xf4ecda,0xb19cf6]),x,.12,z,.047,.068,.06,5)
      }
      use('road')
    }
  }
  for(const {kind,x,y,z,angle} of study.props){
    frame(x,y,z,-angle*Math.PI/180)
    const random=rng([x,z])
    use('timber')
    if(kind==='tree'&&environment){
      plant(g,{x,z},lite)
    }else if(kind==='tree'){
      const h=random.range(3.7,6)
      lathe(oak,0,-.12,0,.29,.12,h,6)
      for(let j=0;j<(lite?4:9);j++){
        const t=j*2.4, r=j?random.range(.72,2):0, X=r*Math.cos(t),Z=r*Math.sin(t)
        const Y=h+.8-r*.64+random.range(-.55,.55),w=random.range(1.1,1.9)
        use('timber');beam(oak,[0,h*.49,0],[X,Y,Z],.14)
        use('trees')
        const leaf=random.pick([0x526632,0x829044,0x5a712c,0x45603c,0x9a8134])
        lathe(tint(leaf,.84),X,Y-w*.71,Z,w*.28,w,w*.71,7,false,t)
        lathe(tint(leaf,1.11),X,Y,Z,w,w*.27,w*.9,7,true,t)
      }
    }else if(kind==='well'){
      use('masonry')
      for(let i=0;i<4;i++)for(let j=0;j<14;j++){
        const a=(j+i*.5)*Math.PI/7
        frame(x+.83*Math.sin(a),y,z+.83*Math.cos(a),a)
        box(tint(stone,.8+random()*.4),0,.05+i*.25,0,.37,.24,i===3?.36:.29)
      }
      frame(x,y,z,0)
      use('water');lathe(0x235155,0,.1,0,.72,.72,.28,16)
      use('timber')
      for(const s of [-1,1]){
        box(oak,.82*s,1.49,0,.15,1.7,.15)
        use('roof');face(0x753a23,[-1.2,2.45,0],[-1.2,1.91,s],[1.2,1.91,s],[1.2,2.45,0]);use('timber')
      }
      box(oak,0,1.54,0,2.1,.17,.17)
      lathe(0x594135,.23,.4,0,.021,.021,1.18)
    }else if(kind==='stall'){
      const dye=random.pick([0xa73825,0x326467,0xc0771c])
      for(const s of [-1,1])for(const t of [-1,1])box(oak,1.36*s,1.1,t*.85,.09,2.47,.09)
      for(let i=0;i<10;i++){
        const a=i*.32-1.6,b=a+.32,c=i%2?dye:0xfce8bb
        use('cloth')
        for(const s of [-1,1]){
          face(c,[a,2.71,0],[b,2.71,0],[b,2.2,s*1.14],[a,2.2,s*1.14])
          face(c,[a,2.2,s*1.14],[b,2.2,s*1.14],[b,1.96,s*1.14],[a,1.96,s*1.14])
        }
      }
      use('timber')
      for(let j=0;j<5;j++)box(oak,0,.09+.17*j,.4,2.68,.158,.78)
      if(!lite)for(let i=0;i<72;i++)lathe([0x952919,0xe99b24,0x678d46][i%3],(i%18-8.5)*.139,.837,Math.floor(i/18)*.159+.1,.073,.056,.133,6)
    }else if(kind==='board'){
      for(const s of [-1,1])box(oak,s*.77,.92,0,.1,2.06,.1)
      box(oak,0,1.39,0,1.95,1.22,.14)
      use('cloth')
      for(let i=-1;i<2;i++)box(0xe6c890,i*.53,1.45,0,.46,.69,.15)
    }else{
      for(let i=0;i<4;i++)box(kind==='cart'?oak:0xc4a455,0,.21+i*.23,0,1.5,.21,1.2)
      if(kind==='cart')for(const s of [-1,1])box(metal,s*.76,.25,0,.29,.6,1.35)
    }
  }
  frame(0,0,0)
}
