// Native scene adjustments are temporary, including on a failed render.
// Use the host's own materials, respecting its authored maps and transparent layers.
export function renderStyle(scene,style,draw){
  if(!scene?.traverseVisible||!['illustrated','miniature','realistic'].includes(style))return draw()
  const original=new Map()
  const miniature=style==='miniature', real=style==='realistic'
  try{
    scene.traverseVisible(obj=>{
      if(obj.isLight){
        const intensity=obj.intensity
        original.set(obj,()=>obj.intensity=intensity)
        obj.intensity*=real?(obj.isPointLight||obj.isSpotLight?1.35:obj.isDirectionalLight?1.17:.91):miniature?1.14:1.08
      }
      if(!obj.isMesh)return
      const visit=m=>{
        if(!m?.isMeshStandardMaterial||m.transparent||original.has(m))return
        const {roughness,metalness}=m
        original.set(m,()=>{m.roughness=roughness;m.metalness=metalness})
        if(real)m.roughness=Math.max(.21,roughness*.84)
        else {m.roughness=miniature?.58:1;m.metalness=miniature?metalness*.28:0}
      }
      if(Array.isArray(obj.material))obj.material.forEach(visit)
      else visit(obj.material)
    })
    return draw()
  }finally{for(const reset of original.values())reset()}
}

export function attachLighting(finish){
  let active
  const installed=new WeakSet()
  return {
    capture(renderer,scene,camera){
      if(!renderer?.render||!scene?.traverseVisible||!camera)return
      active={renderer,scene,camera}
      if(installed.has(renderer))return
      installed.add(renderer)
      const render=renderer.render
      renderer.render=function(s,c,...rest){
        const draw=()=>render.call(this,s,c,...rest)
        return s===active.scene&&c===active.camera?renderStyle(s,finish.mode,draw):draw()
      }
    },
    refresh(){
      if(!active||!active.renderer.domElement.isConnected)return false
      const {renderer,scene,camera}=active
      renderer.render(scene,camera)
      finish.frame(renderer)
      return true
    },
    get attached(){return !!active}
  }
}
