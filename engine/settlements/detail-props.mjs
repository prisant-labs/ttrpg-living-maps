// The traversal helper owns the floor plan. Keep every solid piece of furniture
// inside its declared footprint and the centre line clear above a walker.
const oak=0x815332, dark=0x482c21, brass=0xc28a43, iron=0x362f30
const floorHeight=3.35

function stairs(g,{x,z,w,d,h,steps}){
  const {box,beam,use,tint}=g
  const run=d/steps,rise=h/steps
  use('timber')
  for(let j=0;j<steps;j++){
    const top=rise*(j+1),mid=z+d/2-(j+.5)*run
    box(dark,x,top*.5,mid,w,top,run)
    box(tint(oak,1-.09*(j%3)),x,top-.028,mid,w,.056,run+.018)
  }
  for (const sign of [-1,1]){
    const side=x+sign*(w/2-.045)
    for(let j=0;j<=steps;j+=3){
      const y=j*rise,p=z+d/2-j*run*(1-.09/d)-.045
      if(y<h-.89){
        box(dark,side,y+.47,p,.085,.94,.085)
        box(oak,side,h+.49,p,.079,.98,.079)
      }else box(dark,side,y+.45+(h-y)/2,p,.085,h+.91-y,.085)
      if(j%9===0)box(0xb08a4a,side,h+1.01,p,.09,.09,.09)
    }
    box(oak,side,h+.95,z,.09,.105,d)
    beam(oak,[side,.91,z+d/2],[side,h+.91,z-d/2],.075)
  }
  for(const dy of [.38,.95])box(oak,x,h+dy,z+d/2-.045,w,.09,.09)
}

function deck(g,site,stair,y,lite){
  const {w,d}=site
  const {use,box,tint}=g
  use('timber')
  const section=(x,z,width,depth)=>{
    const n=lite?1:Math.min(50,Math.ceil(width/.32))
    box(dark,x,y-.1,z,width,.2,depth)
    for(let i=0;i<n;i++){
      const X=x+width*((i+.5)/n-.5)
      box(tint(oak,.83+(i%7)*.045),X,y,z,width/n-.009,.023,depth)
    }
  }
  if(stair){
    const left=stair.x-stair.w/2,right=stair.x+stair.w/2
    section((left-w/2)/2,0,w/2+left,d)
    section((right+w/2)/2,0,w/2-right,d)
    for(const s of [-1,1])section(stair.x,s*(d+stair.d)/4,stair.w,(d-stair.d)/2)
  }else section(0,0,w,d)
}

function hearth(g,{x,z,w,d},lite){
  const {box,lathe,use,beam,tint}=g
  use('masonry')
  box(0x54443e,x,.09,z,w,.18,d)
  box(0x392621,x-.18,.73,z,.32,1.12,d)
  for(const s of [-1,1])for(let j=0;j<6;j++){
    box(tint(0x927f6a,1-(j%3)*.09),x, j*.215+.107,z+s*(d/2-.14),w,.206,.28)
  }
  box(0x92836a,x-.098,2.24,z,w-.213,2.14,d,.64,d*.56)
  use('timber')
  box(dark,x,1.34,z,w,.17,d)
  for(const s of [-1,1]){
    beam(dark,[x+.29,.24,z+s*.49],[x-.07,.36,z-s*.43],.12)
    lathe(brass,x+.39,1.42,z+s*.55,.098,.055,.18)
    if(!lite){
      use('metal')
      lathe(0xffdf94,x+.39,1.6,z+s*.55,.049,.05,.22,6)
      use('glass')
      lathe(0xffac4b,x+.39,1.82,z+s*.55,.047,0,.095,6)
      use('timber')
      box(0xc09153,x+.496,1.339,z+s*.614,.008,.052,.542)
    }
  }
  if(!lite){
    use('metal')
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      beam(brass,[x+.32,2.21+.15*Math.cos(a),z+.15*Math.sin(a)],
        [x+.33,2.21+.33*Math.cos(a),z+.33*Math.sin(a)],.044)
    }
    lathe(iron,x+.22,.47,z,.161,.211,.211,8)
    lathe(iron,x+.22,.68,z,.211,.17,.071,8)
  }
  use('glass')
  for(let i=-3;i<=3;i++){
    const k=(i*i+1)%5
    lathe(0xff8532,x+.05,.23,z+i*.126,.117,0,.25+k*.12,5)
    lathe(0xffce59,x+.12,.23,z+i*.126,.09,0,.15+k*.083,5)
  }
}

function table(g,{x,z,w,d}){
  const {box,lathe,use}=g
  use('timber')
  for(const s of [-1,1]){
    const X=x+s*(w/2-.32)
    box(dark,X,.39,z,.2,.77,.42)
    box(oak,X,.11,z,.25,.17,d-.08)
  }
  box(dark,x,.3,z,w-.3,.13,.16)
  for(let i=-2;i<=2;i++)box(oak,x,.82,z+i*d/5,w,.11,d/5-.009)
  use('metal')
  for(const sign of [-1,1]){
    lathe(0xe8d3a8,x+sign*.54,.875,z,.16,.213,.036,12)
    lathe(0xbab7a2,x+sign*.27,.875,z+.28*sign,.09,.079,.19)
  }
  lathe(brass,x,.875,z,.13,.056,.19)
  lathe(0xffecb0,x,1.065,z,.05,.049,.185)
  use('glass')
  lathe(0xffbd51,x,1.25,z,.047,0,.1,6)
}

function bed(g,{x,z,w,d}){
  const y=floorHeight
  const {box,lathe,use}=g
  use('timber')
  box(dark,x,y+.26,z,w,.47,d)
  box(oak,x,y+.63,z-d/2+.08,w,.78,.12)
  for(const s of [-1,1])for(const t of [-1,1]){
    lathe(oak,x+s*(w/2-.1),y,z+t*(d/2-.1),.09,.061,t<0?1.15:.76)
  }
  use('plaster')
  box(0xe7d5b9,x,y+.59,z,w-.08,.22,d-.17)
  box(0xf3e7ce,x,y+.76,z-d*.32,w*.71,.16,.4,w*.59,.33)
  box(0x803939,x,y+.66,z+d*.116,w-.025,.19,d*.68)
  box(brass,x,y+.759,z+d*.33,w-.06,.02,.07)
}

export function interior(g,site,{stair,furniture},lite){
  const {box,lathe,use}=g
  const {w,d}=site
  deck(g,site,null,0,lite)
  deck(g,site,stair,floorHeight,lite)
  if(stair){
    deck(g,site,null,floorHeight*2,lite)
    stairs(g,stair)
  }
  for(const item of furniture){
    if(item.kind==='table')table(g,item)
    if(item.kind==='hearth')hearth(g,item,lite)
    if(item.kind==='bed')bed(g,item)
  }
  use('plaster')
  box(0x832f21,0,.028,0,Math.min(2.65,w*.5),.02,Math.min(4,d*.55))
  for(const side of [-1,1]){
    box(0xd5ab6e,side*Math.min(1.21,w*.22),.04,0,.048,.01,Math.min(3.98,d*.54))
  }
  if(!lite&&Math.min(w,d)>6){
    const depth=Math.min(4,d*.55)
    for(const side of [-1,1]){
      box(brass,0,.041,side*(depth/2-.12),2.32,.008,.037)
      for(let i=-5;i<=5;i++)for(const s of [-1,1]){
        const z=i*depth*.076,x=.98*side
        g.face(brass,[x,.046,z-.106],[x+s*.118,.046,z],[x,.046,z+.106])
      }
      for(const end of [-1,1]){
        g.face(0xbc713b,[0,.045,end*1.268],[side*.87,.045,0],[0,.045,0])
        g.face(0x4b2523,[0,.046,end*1.19],[side*.813,.046,0],[0,.046,0])
        g.face(0xe5b369,[0,.047,end*.87],[side*.258,.047,0],[0,.047,0])
      }
    }
  }
  if(Math.min(w,d)<4)return
  use('timber')
  for(const sign of [-1,1]){
    box(dark,0,3.02,sign*d*.32,w,.25,.19)
    if(stair)box(dark,0,6.37,sign*d*.32,w,.25,.19)
  }
  use('metal')
  lathe(iron,0,2.53,0,.69,.69,.086,12,false)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=.66*Math.cos(a),z=.66*Math.sin(a)
    use('metal')
    if(i%2===0)g.beam(iron,[x,2.57,z],[0,3.16,0],.026)
    lathe(0xffe6af,x,2.59,z,.04,.04,.155,6)
    use('glass')
    lathe(0xffcf5e,x,2.745,z,.04,0,.09,6)
  }
}
