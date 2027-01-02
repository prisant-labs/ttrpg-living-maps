// Building-local axes point east and south. Share these dimensions between
// the detailed geometry and collision tests, including on rotated sites.
export function frame({x,z,angle=0}) {
  const c=Math.cos(angle*Math.PI/180), s=Math.sin(angle*Math.PI/180)
  return (X,Z)=>({x:(X-x)*c+(Z-z)*s,z:(Z-z)*c-(X-x)*s})
}

export function roomLayout(site,nodes) {
  const local=frame(site)
  const doors=site.doors.map(id=>{
    const node=nodes.find(n=>n.id===id)
    const {x,z}=local(node.x,node.z)
    return {id,x,z,side:Math.abs(x)>Math.abs(z)?(x>0?1:3):(z>0?0:2)}
  })
  const {w,d,floors}=site
  const furnished=doors.length>0 && w>=7 && d>=8
  const stair=furnished && floors>=2 && !doors.some(door=>door.side===1)
    ? {x:w/2-1,z:0,w:1.3,d:4.8,h:3.35,steps:18} : null
  const furniture=[]
  if (furnished) {
    furniture.push(
      {kind:'table',level:0,x:-w*.28,z:d*.24,w:2,d:1.2},
      {kind:'hearth',level:0,x:-w/2+.53,z:-d*.24,w:1,d:1.9}
    )
    if (stair) furniture.push({kind:'bed',level:1,x:-w*.26,z:-d*.22,w:1.65,d:2.3})
  }
  return {doors,stair,furniture}
}
