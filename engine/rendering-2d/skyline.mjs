const ink = '#3c2926', cream = '#fff0bc', brass = '#e8a944', pine = '#17403b'

function symbols(g) {
  function stroke(color, width) {
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  function line(x,z,u,v,color,width) {
    g.beginPath()
    g.moveTo(x,z)
    g.lineTo(u,v)
    stroke(color,width)
  }
  function rect(x,z,w,d,color,edge=ink,width=.22) {
    g.beginPath()
    g.rect(x-w/2,z-d/2,w,d)
    g.fillStyle = color
    g.fill()
    if (edge) stroke(edge,width)
  }
  function disk(x,z,r,color,edge=ink,width=.45) {
    g.beginPath()
    g.arc(x,z,r,0,2*Math.PI)
    g.fillStyle = color
    g.fill()
    stroke(edge,width)
  }
  return { line, rect, disk }
}

// Cut the pavilions at eye level. Arrows mark the two ways through each court
// and the opening into the hall. The main walls are drawn over this layer.
export function drawCourts(g, b) {
  const { line, rect, disk } = symbols(g)
  g.save()
  for (const {x,z,w,d} of b.skyline.courts) {
    rect(x,z,w,d,'#d6be90')
    for (let i = -d/2+2; i < d/2; i+=2) {
      line(x-w/2,i,x+w/2,i,'#9f8059',.1)
      line(x+(i%4)*.45,i,x+(i%4)*.45,i-2,'#9f8059',.09)
    }
    for (const s of [-1,1]) {
      const end = s*d/2
      for (const u of [-1,1]) {
        line(x+u*.76,end-1.2*s,x,end-.35*s,pine,.21)
      }
      line(x,end-.35*s,x,end-2.4*s,pine,.21)
    }
    disk(x,0,2.03,pine)
    disk(x,0,1.55,brass,cream,.15)
    disk(x,0,.65,b.roof)
    rect(x,-d*.24,6,2,pine,cream,.1)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '700 1.18px DM,sans-serif'
    g.fillStyle = cream
    g.fillText('YARD',x,-d*.24+.07,5.4)
  }
  for (const segment of b.skyline.walls) {
    line(...segment,ink,1)
    line(...segment,'#97603a',.59)
  }
  for (const {x,d,width} of b.skyline.courts) {
    for (const s of [-1,1]) for (const u of [-1,1]) {
      rect(x+u*(width/2+.25),s*d/2,.5,.9,brass)
    }
  }
  g.restore()
}

// Atlas is already in world feet. Turn this layer with the building exactly
// once, leaving the camera, selection outline and the village labels alone.
export function drawSkyline(g, b) {
  const { line, rect, disk } = symbols(g)
  const { courts, covers, fixtures, gate, profile } = b.skyline
  g.save()
  g.translate(...b.origin)
  g.rotate(b.turn)
  for (const {x,z,w,d} of courts) {
    rect(x,z,w,d,'#debf83')
    disk(x,d/5,1.8,b.roof,cream,.5)
  }
  for (const wall of b.skyline.walls) line(...wall,ink,.94)
  for (const {x,z,w,d} of covers) {
    rect(x,z,w,d,b.roof,ink,.72)
    for (const s of [-1,1]) {
      line(x-w/2,z+s*d/2,x,z,brass,.46)
      line(x+w/2,z+s*d/2,x,z,brass,.46)
    }
    disk(x,z,1.75,cream)
  }
  if (gate) disk(gate.x,gate.z,1.06,cream)
  const depth = b.d/2
  if (b.style === 'dwarven') {
    for (const i of [5,3,1]) {
      const w = profile[i][0]*2
      rect(0,0,w,b.d,'#3b2c3455',brass,.57)
    }
  } else if (b.style !== 'elven') {
    // Replace the conventional central ridge with a valley and twin ridges.
    const peak = profile.reduce((a,c) => c[1] > a[1] ? c : a)[0]
    line(0,-depth,0,depth,ink,1.36)
    for (const s of [-1,1]) {
      const u = peak*s
      line(u,-depth,u,depth,ink,1.86)
      line(u,-depth,u,depth,brass,.96)
      if (b.style === 'gnomish') {
        for (let z = 3-depth; z < depth; z+=4.8) line(u*.13,z,u*1.87,z,brass,.48)
      }
    }
  }
  for (const {kind,x,z,scale} of fixtures) {
    if (kind === 'spire') {
      disk(x,z,4.9*scale,b.roof,brass,.81)
      for (let j=0; j<8; j++) line(x,z,x+4.85*scale*Math.cos(j*Math.PI/4),z+4.85*scale*Math.sin(j*Math.PI/4),cream,.39)
      disk(x,z,1.27,brass)
    } else if (kind === 'vent' || kind === 'kiln') {
      const span = kind === 'vent' ? 8 : 6
      rect(x,z,span,span,brass,ink,.77)
      rect(x,z,span-2,span-2,'#b54a26',ink,.68)
      rect(x,z,1.63,span-3.5,'#fff28e',null)
    } else if (kind === 'mast' || kind === 'hoist') {
      if (kind === 'mast') line(x-5,z,x+5,z,ink,1.45)
      else line(x,z-4,x,z+7,ink,1.45)
      disk(x,z,1.87,cream)
    } else if (kind === 'orrery') {
      disk(x,z,5.29,brass)
      disk(x,z,4,b.roof,cream)
      line(x-4,z-4,x+5,z+5,ink,1.59)
      disk(x,z,1.41,cream)
    } else if (kind === 'pipe') disk(x,z,1.66,ink,brass,.7)
    else if (kind === 'clock') rect(x,z,8.3,1.8,brass)
  }
  g.restore()
}
