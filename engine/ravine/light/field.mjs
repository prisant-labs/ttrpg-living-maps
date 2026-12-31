import * as T from 'three'
import {clamp, smooth} from '../../generation/random.mjs'

// Two distinct projections of the accepted solid triangles. Vertical for rain,
// parallel to the sun for the plan. The walk uses the renderer's full
// precision depth test, including surfaces below other floors.
const size=1152, south=32
// Keep rain in feet on a quarter-foot grid. Sample twice as finely for
// the plan to resolve a 0.2 ft glazing bar. Store those heights as signed
// fixed point (1/128 ft) to keep the optional projection around 10 MiB.
const rainGrid={step:4,side:size,units:1}
const lightGrid={step:8,side:2*size,units:128}
const cell=(x,z,{side,step})=>Math.floor((z-south)*step+side/2)*side+Math.floor(x*step+side/2)
const valid=(x,z)=>Math.abs(x)<144 && Math.abs(z-south)<144

function scan(field,a,b,c,sx,sz,{step,side:size,units}){
  const half=size/2
  const ax=(a.x-a.y*sx)*step+half, az=(a.z-south-a.y*sz)*step+half
  const bx=(b.x-a.x-(b.y-a.y)*sx)*step, bz=(b.z-a.z-(b.y-a.y)*sz)*step
  const cx=(c.x-a.x-(c.y-a.y)*sx)*step, cz=(c.z-a.z-(c.y-a.y)*sz)*step
  const area=bx*cz-cx*bz
  if(Math.abs(area)<1e-7)return
  const x0=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)-.5))
  const x1=Math.min(size-1,Math.floor(ax+Math.max(0,bx,cx)-.5))
  const z0=Math.max(0,Math.ceil(az+Math.min(0,bz,cz)-.5))
  const z1=Math.min(size-1,Math.floor(az+Math.max(0,bz,cz)-.5))
  const du=cz/area, dv=-bz/area
  for(let j=z0;j<=z1;j++){
    let u=((x0+.5-ax)*cz-(j+.5-az)*cx)/area
    let v=((j+.5-az)*bx-(x0+.5-ax)*bz)/area
    for(let i=x0;i<=x1;i++,u+=du,v+=dv){
      if(u<-.00001||v<-.00001||u+v>1.00001)continue
      const y=(a.y+(b.y-a.y)*u+(c.y-a.y)*v)*units
      const k=j*size+i
      if(field[k]<y)field[k]=Math.min(y,32767)
    }
  }
}

// Shadow-only instances retain the complete accepted silhouette regardless of
// which storey the studio chooses to show. Buffer geometry remains caller-owned.
export function survey(scene,direction=[0,2,1]){
  if(!Array.isArray(direction)||direction.length!==3||!direction.every(Number.isFinite)||direction[1]<=0){
    throw Error('Use a finite sun direction above the horizon')
  }
  const source=new T.Vector3(...direction).normalize()
  const sx=source.x/source.y,sz=source.z/source.y
  scene.updateMatrixWorld(true)
  let angled
  const casters=new T.Group(), planes=new T.MeshBasicMaterial({side:T.DoubleSide})
  casters.name='Ravine · physical silhouette'
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  let lamp=null
  scene.traverse(obj=>{
    if(obj.userData.workLamp)lamp=obj.getWorldPosition(new T.Vector3())
    if(!obj.isMesh||!obj.castShadow||obj.userData.water)return
    const geo=obj.geometry, pos=geo.getAttribute('position')
    if(!pos)return
    const mat=Array.isArray(obj.material)?obj.material:[obj.material]
    if(mat.every(m=>m.transparent||m.visible===false))return
    for(let n=0;n<(obj.isInstancedMesh?obj.count:1);n++){
      const mesh=new T.Mesh(geo,planes)
      mesh.matrixAutoUpdate=false
      if(obj.isInstancedMesh){
        obj.getMatrixAt(n,mesh.matrix)
        mesh.matrix.premultiply(obj.matrixWorld)
      }else mesh.matrix.copy(obj.matrixWorld)
      mesh.castShadow=true
      mesh.layers.set(30)
      mesh.name=obj.name||obj.parent?.name||'surface'
      casters.add(mesh)
      mesh.frustumCulled=obj.frustumCulled
    }
  })
  casters.updateMatrixWorld(true)
  function raster(xSlope,zSlope,grid,ArrayType){
    const data=new ArrayType(grid.side**2).fill(-128*grid.units)
    for(const mesh of casters.children){
      const geo=mesh.geometry,pos=geo.getAttribute('position'),ix=geo.index
      const count=ix?ix.count:pos.count
      const get=(v,i)=>v.fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(mesh.matrix)
      for(let i=geo.drawRange.start,end=Math.min(count,i+geo.drawRange.count);i+2<end;i+=3){
        get(a,i);get(b,i+1);get(c,i+2)
        scan(data,a,b,c,xSlope,zSlope,grid)
      }
    }
    return data
  }
  const vertical=raster(0,0,rainGrid,Float32Array)
  const cover=new T.DataTexture(vertical,size,size,T.RedFormat,T.FloatType)
  cover.needsUpdate=true
  const sky=(x,z)=>valid(x,z)?vertical[cell(x,z,rainGrid)]:-128
  function sun(x,y,z){
    // The plan is optional. Allocate its projection only on first use.
    angled??=raster(sx,sz,lightGrid,Int16Array)
    const u=x-y*sx,v=z-y*sz
    return valid(u,v)&&angled[cell(u,v,lightGrid)]<=(y+.18)*lightGrid.units
  }
  // Smooth at the threshold, invariant to head turn, frame rate or direction
  // of travel. Separate from actual sky visibility at a shaded pixel.
  function shelter(x,y,z){
    let weight=0,total=0
    // Keep taps fixed in world space. Slide the kernel rather than all
    // samples across a roof edge at once when the eye crosses a texel.
    const u=Math.round(x*2),v=Math.round(z*2)
    for(let j=v-10;j<=v+10;j++)for(let i=u-10;i<=u+10;i++){
      const d=(x-i*.5)**2+(z-j*.5)**2
      const k=Math.max(0,25-d)
      weight+=k*smooth(0,2,sky(i*.5,j*.5)-y)
      total+=k
    }
    return weight/total
  }
  const ray=new T.Raycaster()
  ray.layers.set(30)
  function inspect(x,y,z){
    const p=new T.Vector3(x,y,z)
    function hit(dir,distance=Infinity){
      ray.set(p,dir.normalize())
      ray.near=.022;ray.far=distance
      const first=ray.intersectObjects(casters.children,false)[0]
      return first?{name:first.object.name,point:first.point.toArray(),distance:first.distance}:null
    }
    const solar=hit(source.clone())
    const overhead=hit(new T.Vector3(0,1,0))
    const wall=lamp?hit(lamp.clone().sub(p),lamp.distanceTo(p)-.025):null
    return {sun:!solar,rain:!overhead,lamp:lamp?!wall:null,solar,overhead,wall}
  }
  return {casters,cover,sky,sun,shelter,inspect,lamp,source,
    dispose(){casters.removeFromParent();casters.clear();planes.dispose();cover.dispose()}}
}

// Stipple direct light on each requested receiving surface. Caller supplies
// the actual bounds and heights, in feet. No room layout is inferred here.
export function drawLight(ctx,field,state,view){
  const {scale=4,mono=false,receivers=[]}=view
  const stride=clamp(Math.ceil(18/scale),1,6)/4
  const strength=smooth(.04,.6,state.sun)
  if(strength===0)return
  ctx.save()
  for(const {x0,x1,z0,z1,y} of receivers){
    const small=Math.max(x1-x0,z1-z0)<6
    const delta=small?1/lightGrid.step:stride
    ctx.globalAlpha=strength*(small?.88:.49)
    ctx.fillStyle=mono?'#2a2720':'#a34809'
    for(let z=z0+delta/2;z<z1;z+=delta)
      for(let x=x0+delta/2;x<x1;x+=delta)
        if(field.sun(x,y,z))ctx.fillRect(x-.18*delta,z-.18*delta,delta*.36,delta*.36)
    if(!small)continue
    // A small illuminated object needs a contour too. Trace the boundary of
    // its actual sun patch so the symbol underneath stays recognizable.
    const marked=(x,z)=>x>x0&&x<x1&&z>z0&&z<z1&&field.sun(x,y,z)
    ctx.beginPath()
    for(let z=z0+delta/2;z<z1;z+=delta)
      for(let x=x0+delta/2;x<x1;x+=delta){
        if(!marked(x,z))continue
        for(const [u,v] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]){
          if(marked(x+u,z+v))continue
          ctx.moveTo(x+(u-v)/2,z+(u+v)/2)
          ctx.lineTo(x+(u+v)/2,z+(v-u)/2)
        }
      }
    ctx.lineCap='round'
    for(const [color,width] of [['#432309',3.5],[mono?'#fff':'#ffe753',1.9]]){
      ctx.strokeStyle=color
      ctx.lineWidth=Math.min(width/scale,width*.14)
      ctx.stroke()
    }
  }
  ctx.restore()
}
