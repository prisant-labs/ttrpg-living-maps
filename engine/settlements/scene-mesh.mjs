import * as T from 'three'

// Static facets with baked colour. Author in metres in a site's south-facing frame.
export function forge(root) {
  const batches = new Map(), palette = new Map()
  const V = T.Vector3
  const a = new V(), b = new V(), normal = new V()
  let mesh, ox=0, oy=0, oz=0, sn=0, cs=1
  const frame = (x,y,z,angle=0) => {
    ox=x; oy=y; oz=z; sn=Math.sin(angle); cs=Math.cos(angle)
  }
  function use(kind='stone') {
    if (!batches.has(kind)) batches.set(kind,{p:[],c:[],n:[],i:[]})
    mesh=batches.get(kind)
  }
  function tint(color,k=1) {
    if (color.isColor) return color.clone().multiplyScalar(k)
    if (!palette.has(color)) palette.set(color,new T.Color(color))
    return palette.get(color).clone().multiplyScalar(k)
  }
  function face(color,P,Q,R,S) {
    a.set(Q[0]-P[0],Q[1]-P[1],Q[2]-P[2])
    b.set(R[0]-P[0],R[1]-P[1],R[2]-P[2])
    normal.crossVectors(a,b).normalize()
    const {x,y,z}=normal, nx=x*cs+z*sn, nz=z*cs-x*sn
    const start=mesh.p.length/3
    mesh.i.push(start,start+1,start+2)
    if(S) mesh.i.push(start,start+2,start+3)
    const c=tint(color)
    for(const [i,j,k] of S?[P,Q,R,S]:[P,Q,R]) {
      const X=ox+i*cs+k*sn, Y=oy+j, Z=oz+k*cs-i*sn
      mesh.p.push(X,Y,Z); mesh.n.push(nx,y,nz)
      mesh.c.push(c.r,c.g,c.b)
    }
  }
  function block(c,A,B,C,D,E,F,G,H) {
    face(c,A,B,F,E); face(c,B,C,G,F); face(c,C,D,H,G); face(c,D,A,E,H)
    face(c,E,F,G,H); face(c,D,C,B,A)
  }
  function box(c,x,y,z,w,h,d,W=w,D=d) {
    const l=x-w/2,r=x+w/2,f=z+d/2,n=z-d/2, bot=y-h/2,t=y+h/2
    const L=x-W/2,R=x+W/2,F=z+D/2,N=z-D/2
    block(c,[l,bot,f],[r,bot,f],[r,bot,n],[l,bot,n],[L,t,F],[R,t,F],[R,t,N],[L,t,N])
  }
  function beam(c,p,q,w,d=w) {
    const axis=new V(...q).sub(new V(...p)).normalize()
    const side=new V().crossVectors(axis,Math.abs(axis.z)<.95 ? new V(0,0,1) : new V(0,1,0)).normalize()
    const front=new V().crossVectors(side,axis).multiplyScalar(d/2)
    side.multiplyScalar(w/2)
    const end=p=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([s,t])=>
      new V(...p).addScaledVector(side,s).addScaledVector(front,t).toArray())
    block(c,...end(p),...end(q))
  }
  function lathe(c,x,y,z,r,R,h,n=8,cap=true,phase=0) {
    const pt=(i,j,a)=>[x+a*Math.sin(phase+i*2*Math.PI/n),y+j,z+a*Math.cos(phase+i*2*Math.PI/n)]
    for(let i=0;i<n;i++){
      const A=pt(i,0,r),B=pt(i+1,0,r),C=pt(i+1,h,R),D=pt(i,h,R)
      if(!R) face(c,A,B,C)
      else if(!r) face(c,A,C,D)
      else face(c,A,B,C,D)
      if(cap && R) face(c,[x,y+h,z],D,C)
      if(cap && r) face(c,[x,y,z],B,A)
    }
  }
  function finish(){
    for (const [kind,{p,c,n,i}] of batches) {
      const geo=new T.BufferGeometry()
      for(const [name,array] of [['position',p],['normal',n],['color',c]]) geo.setAttribute(name,new T.Float32BufferAttribute(array,3))
      geo.setIndex(i)
      geo.computeBoundingSphere()
      const lit=kind==='glass'
      const mat=lit ? new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}) :
        new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:kind==='roof' ? .69 : .95})
      const m=new T.Mesh(geo,mat)
      m.name=kind
      m.castShadow=!lit && kind!=='grass'
      m.receiveShadow=!lit
      root.add(m)
    }
    batches.clear()
  }
  return {use,frame,box,face,beam,lathe,tint,finish}
}
