// Local measurements in metres. The side opening has no route node.
export function shallowHall(angle=30){
  const w=10.9728,d=7.3152,y=2
  const rad=angle*Math.PI/180
  const world={
    version:1,id:'ridge',name:'Ridge',bounds:{west:-15,east:15,north:-15,south:15},
    land:[{x:0,z:0,y,w:30,d:30}],water:[],
    sites:[{id:'hall',name:'Stone hall',x:0,z:0,y,angle,w,d,doors:['entry'],floors:2,roof:'clay',culture:'elven'}],
    nodes:[{id:'entry',name:'Entry',x:-Math.sin(rad)*d/2,z:Math.cos(rad)*d/2,y},
      {id:'room',name:'Room',x:0,z:0,y}],
    edges:[{id:'path',a:'entry',b:'room',width:1,kind:'room'}],start:'entry',targets:['room']
  }
  const measured={site:'hall',w,d,stair:{x:-3,z:.4,w:1.2,d:3.2,h:3.020568,steps:14},
    openings:[{id:'entry',side:0,offset:0,width:1.2},{side:1,offset:-1.9812,width:1.5}],
    furniture:[{kind:'table',level:0,x:2,z:1,w:1,d:1},{kind:'bed',level:1,x:2,z:1,w:1,d:2}]}
  return {world,measured}
}
