// Alter illumination only during a presentation draw. Never write into the saved survey.
export function lightLevel(frame, flame, phase=0) {
  const t = frame.time
  if (frame.weather==='still') return 1
  if (flame) return 1+.085*Math.sin(7*t+phase)+.052*Math.sin(13*t+phase*2)+.028*Math.sin(19*t)
  const daylight = frame.hour==null ? 1 : .35+.75*Math.max(0,Math.sin(Math.PI*(frame.hour-6)/12))
  return daylight*(frame.weather==='rain'?.8:1)*(.975+.025*Math.cos(t*.85))
}

export function relight(scene, frame, draw) {
  const prior=[]
  try {
    scene.traverseVisible(obj=>{
      if (!obj.isLight) return
      prior.push([obj,obj.intensity])
      obj.intensity*=lightLevel(frame,!!(obj.isPointLight||obj.isSpotLight),prior.length)
    })
    draw()
  } finally {
    for (const [lamp,value] of prior) lamp.intensity=value
  }
}

// An adapter calls capture after a native draw so a replacement scene or camera wins immediately.
export function sceneClock(finish) {
  let current, last=-1, frames=0
  function capture(renderer,scene,camera) {
    if (scene && camera) current={renderer,scene,camera}
  }
  function step(frame,surface,busy) {
    if (busy || !current || frame.weather==='still' || frame.time-last < (frame.quality==='lite'?.24:.095)) return
    const {renderer,scene,camera}=current
    if (renderer.domElement!==surface || !surface.isConnected || renderer.getContext().isContextLost()) return
    last=frame.time
    relight(scene,frame,()=>{
      renderer.render(scene,camera)
      finish(renderer)
      frames++
    })
  }
  return {capture,step,get frames(){return frames}}
}
