import {Frame} from '../../rendering-3d/kit.mjs'
import {brush} from './stone.mjs'

// The low bridge looks past an undershot hammer mill. A second, smaller
// wheel sits inside the masonry arch. One rigid rotor keeps both rims true.
const timber='#58342c',beam='#90502f',bronze='#d48243',brass='#f4bc63',slate='#266b6c'
export const axle=[-37,-11.7,34]
export function mill(k,wheel){
  const [x,y,z]=axle
  const b=brush(k,new Frame(x,y,z)),p=brush(wheel)
  for(const s of [-1,1]){
    b.box(s*11.7,-13,-2,1.21,24,4,timber)
    for(const h of [-10,1,9])b.box(s*11.7,h,-2,1.61,.61,4.43,bronze)
    b.timber([s*11.7,-5,-3],[s*11.7,10,2],1.11,timber)
    b.box(s*11.7,10,0,1.37,.9,7.74,timber)
    b.timber([s*11.7,10,3],[0,0,3],.92,beam)
    b.timber([s*11.7,-8,-1],[0,0,3],.79,beam)
  }
  b.box(0,10,2.92,25,.84,1.31,timber)
  b.timber([0,0,-5],[0,0,4],1.5,timber)
  b.box(0,-1.26,3.28,2.65,2.56,1.2,bronze)
  b.box(0,-.76,4,1.55,1.55,.25,slate)
  const at=(s,a,r)=>[Math.cos(a)*r,Math.sin(a)*r,s]
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,t=a+Math.PI/12
    for(const s of [-1.47,1.47]){
      p.timber(at(s,a,10.54),at(s,t,10.54),.61,timber,.66)
      p.timber(at(s,a,8.96),at(s,t,8.96),.33,bronze)
      if(i%2===0)p.timber(at(s,a,.38),at(s,a,10.77),.48,beam)
      p.timber(at(s,a,10.86),at(s,a,11.26),.47,brass)
    }
    p.timber(at(-1.69,a,10.6),at(1.69,a,11),.32,bronze,1.71)
  }
}

export function buttresses(k,d){
  const b=brush(k)
  for(const x of [-63,-46,-27,-14,1,17,32,48,62,78]){
    if(x< -50)continue
    b.box(x,-23,30.4,2,21,1.25,'#6c5551')
    b.box(x,-2.1,30.53,2.56,1.47,1.65,'#a78066')
    for(const s of [-1,1]){
      b.timber([x,-6,31],[x+s*3,-1.3,31],.69,beam)
    }
  }
  // Canopies anchor the crossing to the two quays. Posts grow directly out
  // of the parapets. All ties clear the ten-foot deck by at least 9 feet.
  for(const [x,z,h,w] of [[70,1,10,10],[70,d.bank[5][1]-1,10,10],[-60,d.bank[1][1]-1,0,12]]){
    const p=brush(k,new Frame(x,h,z))
    for(const s of [-1,1]){
      p.box(w/2*s,0,0,.73,12,.82,timber)
      for(const top of [1,8.2,10.2])p.box(w/2*s,top,0,.9,.42,1,bronze)
      p.timber([s*(w/2),8.2,0],[s*(w/2-2.5),10.9,0],.39,beam)
      p.timber([s*(w/2+.94),10.93,0],[0,14,0],.41,beam)
      const u=(w/2+1.7)*s
      p.face([[u,10.8,2.32],[0,14.27,2.32],[0,14.27,-2.32],[u,10.8,-2.32]],slate)
      for(const end of [-2.32,2.32])p.timber([u,10.8,end],[0,14.27,end],.23,bronze)
      p.box(u,10.55,0,.33,.32,5.14,brass)
      p.vase(u,10.84,0,.22,.04,1.15,5,bronze)
    }
    p.box(0,10.28,0,w+1,.61,.71,beam)
    p.box(0,14.18,0,.41,.35,5.3,bronze)
    p.vase(0,14.38,0,.45,.02,2.1,6,brass)
    p.box(0,9.66,0,2.08,1.54,.84,slate)
    p.box(0,9.92,0,.85,.85,.96,brass)
  }
}
