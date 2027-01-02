// The caller sets the lot's translation and angle exactly once per view.
// All details use the same site-local coordinates and share a relief batch.
const css=n=>'#'+n.toString(16).padStart(6,'0')

export function drawRoof(c,roof,scale){
  c.save()
  const polygon=(points,color)=>{
    c.beginPath()
    points.forEach(([x,,z],i)=>c[i?'lineTo':'moveTo'](x*scale,z*scale))
    c.closePath()
    c.fillStyle=c.strokeStyle=color
    c.lineWidth=.75
    c.fill();c.stroke()
  }
  for(const {points,color} of roof.tiles)polygon(points,css(color))
  const {ridge,w,d,trim,chimney}=roof
  c.fillStyle='#14263142'
  c.fillRect(-w*scale/2,0,w*scale,d*scale/2)
  c.strokeStyle='#27353b'
  c.lineWidth=1.4
  c.strokeRect(-w*scale/2,-d*scale/2,w*scale,d*scale)
  c.lineWidth=1
  for(const sx of [-1,1])for(const sz of [-1,1]){
    c.beginPath();c.moveTo(sx*ridge*scale,0);c.lineTo(sx*w*scale/2,sz*d*scale/2);c.stroke()
  }
  c.fillStyle=css(trim)
  c.fillRect(-ridge*scale,-1,2*ridge*scale,2)
  for(const {x,z,half,back} of roof.dormers){
    c.fillStyle='#21393b';c.fillRect((x-half)*scale,back*scale,2*half*scale,(z-back)*scale)
    c.fillStyle='#f6ce88';c.fillRect((x-half)*scale,back*scale,half*scale,(z-back)*scale)
  }
  c.fillStyle='#402e25'
  c.fillRect((chimney.x-.58)*scale,(chimney.z-.58)*scale,1.16*scale,1.16*scale)
  c.restore()
}

export function buildRoof(g,roof){
  g.use('roof')
  const {h,ridge,peak,trim,chimney}=roof
  for(const {points,color,edge} of roof.tiles){
    g.face(color,...points)
    if(edge){
      const a=points[1],b=points[2]
      g.face(0x533b2d,[a[0],h,a[2]],[b[0],h,b[2]],b,a)
    }
  }
  g.box(trim,0,peak,0,ridge*2+.35,.22,.37)
  for(const side of [-1,1]){
    g.lathe(0xeac07b,side*ridge,peak,0,.19,0,.58,6)
  }
  for(const {x,z,half,sill,lintel,top,back} of roof.dormers){
    g.box(0xebd2a1,x,(lintel+sill)/2,(z+back)/2,2*half,lintel-sill,z-back)
    g.face(0xe3b98b,[x-half,lintel,z],[x+half,lintel,z],[x,top,z])
    g.face(0xe3b98b,[x+half,lintel,back],[x-half,lintel,back],[x,top,back])
    for(const side of [-1,1]){
      const end=x+side*(half+.08)
      const p=[x,top,z+.13],q=[end,lintel,z+.13],r=[end,lintel,back],s=[x,top,back]
      if(side>0)g.face(0x67432d,p,q,r,s)
      else g.face(0x855333,s,r,q,p)
      g.beam(trim,p,q,.11)
      g.box(0x314451,x+side*half*.3,sill+.56,z+.04,half*.46,.7,.1)
    }
  }
  const {x,z,bottom,top}=chimney
  g.box(0x976754,x,(bottom+top)/2,z,.92,top-bottom,.92)
  g.box(0x593b30,x,top,z,1.16,.25,1.16)
  for(const side of [-1,1])g.lathe(0xb76245,x+.23*side,top+.12,z,.18,.15,.41,6)
}
