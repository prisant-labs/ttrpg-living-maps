const { sin,cos,PI } = Math
const tau = 2*PI

// A gear with a hollow rim, hub, spokes and sloped teeth. The open spaces
// between its teeth cast their own shadows on the clock face.
export function gear(t,p,x,y,z,r,n=12,clock=false) {
  const { line, face } = t
  const P = (i,d,off=0) => [x+sin(i*tau/n)*r*d, y+cos(i*tau/n)*r*d, z+off]
  for (let i=0; i<n; i++) {
    if (clock) {
      face([P(i,.95,-.19),P(i+1,.95,-.19),P(0,0,-.19)],p.light,i%2 ? 1.24 : .96)
      line(P(i,.72,-.08),P(i,.89,-.08),r*.056,p.dark)
    } else if (!(i%2)) line(P(i,.14),P(i,.92),r*.093,p.metal)
    line(P(i,1),P(i+1,1),r*.124,p.metal)
    face([P(i-.34,1),P(i-.21,1.17),P(i+.21,1.17),P(i+.34,1)],p.metal)
    line(P(i,1),P(i,1.128),r*.121,p.metal)
    face([P(i,.19,.03),P(i+1,.19,.03),P(i,0,.03)],p.frame)
  }
  if (clock) {
    line(P(10,.58,.12),P(4,.16,.12),r*.087,p.frame)
    line(P(2,.78,.14),P(8,.21,.14),r*.063,p.dark)
    line(P(0,0,.16),P(6,.81,.16),r*.03,p.cloth)
  }
}

// A round brass tube in the x/y plane with a collar at each end.
function tube({face},p,a,b,r,R,color) {
  const dx = b[0]-a[0], dy = b[1]-a[1], length = Math.hypot(dx,dy)
  const point = (i,u,d) => {
    const angle = tau*i/10, k = cos(angle)*d/length
    return [a[0]+dx*u-dy*k, a[1]+dy*u+dx*k, a[2]+sin(angle)*d]
  }
  for (let i=0; i<10; i++) {
    for (const [start,end,s,e,c] of [
      [0,.12,r*1.17,r*1.17,p.metal],[.12,.88,r,R,color],[.88,1,R*1.13,R*1.13,p.metal]
    ]) {
      face([point(i,start,s),point(i+1,start,s),point(i+1,end,e),point(i,end,e)],c,i%3 ? 1 : .82)
    }
    face([point(i,1,R*1.13),point(i+1,1,R*1.13),b],p.dark)
  }
}

function observatory(t,p,b,x,y,z) {
  const { vase,line } = t
  const r = 5.2
  vase(x,y-4,z,r,r,4.71,p.frame)
  vase(x,y+.4,z,r+.51,r+.51,.53,p.metal)
  vase(x,y+.92,z,r,r,2.53,p.accent)
  const ring = (i,d,h) => [x+sin(i*tau/12)*d,y+h,z+cos(i*tau/12)*d]
  for (let i=0; i<12; i++) {
    line(ring(i,r,.97),ring(i,r,3.45),.29,p.metal)
    t.face([ring(i+.12,r+.21,1.42),ring(i+.88,r+.21,1.42),
      ring(i+.88,r+.21,2.81),ring(i+.12,r+.21,2.81)],'#ffd279',2.2)
  }
  vase(x,y+3.4,z,r+.33,r+.33,.42,p.metal)
  const cap = [[3.82,r],[6.31,r*.87],[8.13,r*.59],[9.04,r*.21]]
  for (let k=1; k<cap.length; k++) {
    const [h,d] = cap[k-1], [H,D] = cap[k]
    vase(x,y+h,z,d,D,H-h,b.roof)
    for (let i=0; i<12; i++) line(ring(i,d,h),ring(i,D,H),.16,p.metal)
  }
  vase(x,y+9,z,1.02,.81,.69,p.metal)
  tube(t,p,[x+1,y+5,z],[x+8,y+10.6,z],1.33,2.05,p.frame)
  tube(t,p,[x+8,y+10.6,z],[x+10,y+12.2,z],2.03,2.38,p.accent)
  t.wheel(x,y+6,z+r,.98,6,p.cloth,p.metal,p.light)
  // A brass meridian and a smaller tilted equator surround the sun.
  const orbit = (i,tilt) => {
    const a = i*tau/20
    return [x+cos(a)*3.1,y+13+sin(a)*3.1*cos(tilt),z+sin(a)*3.1*sin(tilt)]
  }
  for (const tilt of [.24,1.25]) {
    for (let i=0; i<20; i++) line(orbit(i,tilt),orbit(i+1,tilt),.14,p.metal)
  }
  vase(x,y+9.4,z,.14,.14,7.25,p.metal,6)
  vase(x,y+11.94,z,.21,1.16,1.07,p.light,10)
  vase(x,y+13,z,1.16,.21,1.07,p.light,10)
}

export function mechanism(t,p,b,{kind,x,y,z}) {
  if (kind === 'orrery') observatory(t,p,b,x,y,z)
  if (kind === 'pipe') {
    t.vase(x,21,z,1.27,1.27,y-21,p.frame,10)
    for (let h=27; h<y; h+=2.4) t.vase(x,h,z,1.41,1.41,.49,p.metal,10)
    tube(t,p,[x,y-1,z],[x-3.2,y+2.2,z],1.22,1.32,p.cloth)
    t.vase(x-3.2,y+1.54,z,1.51,1.31,2.17,p.frame,10)
    t.vase(x-3.2,y+3.69,z,1.43,1.95,1.16,p.metal,10)
    t.vase(x-3.2,y+4.86,z,1.42,1.42,.08,p.dark,10)
  }
  if (kind === 'clock') {
    gear(t,p,x,y,z+1.38,3.69,12,true)
    gear(t,p,x+4.66,y-2.36,z+1.59,1.44,9)
    gear(t,p,-x,y,z,2.99,14)
    gear(t,p,-x-3.71,y-1.58,z+.26,1.14,8)
    t.box(x,y-3.4,z-.52,6.81,6.81,1.4,p.frame)
    t.box(x,y-3.21,z+.39,6.5,6.41,.69,p.accent)
  }
}
