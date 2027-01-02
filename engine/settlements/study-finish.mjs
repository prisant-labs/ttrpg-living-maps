import * as T from 'three'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { fragmentShader, vertexShader } from './study-finish-shader.mjs'

const switches = ['contact','smoothing','exposure','glow']
const report = (mode, reason='', active=[]) =>
  Object.freeze({mode, reason, active:Object.freeze(active)})

function sampleCount(renderer, gl) {
  if (!renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float'))
    throw new Error('Half-float color is unavailable.')
  // Preserve canvas antialiasing even in the isolated exposure comparison.
  const samples = gl.getParameter(gl.SAMPLES)
  if (samples > 0 && !gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES).includes(samples))
    throw new Error('Cannot match canvas antialiasing in the light buffer.')
  return samples
}

function pipeline(scene, camera, width, height, samples) {
  const frame = new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType, samples,
    depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)
  })
  frame.texture.name = 'Study linear light'
  const uniforms = {
    source:{value:null}, depthMap:{value:frame.depthTexture},
    pixel:{value:new T.Vector2()}, clipPlanes:{value:new T.Vector2()}
  }
  for (const key of switches) uniforms[key] = {value:false}
  const base = new RenderPass(scene,camera)
  const resolve = new ShaderPass(new T.ShaderMaterial({
    name:'Study finish', uniforms, vertexShader, fragmentShader,
    depthTest:false, depthWrite:false, blending:T.NoBlending, toneMapped:true
  }),'source')
  resolve.renderToScreen = true
  let initialized = false

  function draw(renderer, gl, w, h, active) {
    const allocate = !initialized || frame.width !== w || frame.height !== h
    frame.setSize(w,h)
    uniforms.pixel.value.set(1/w,1/h)
    uniforms.clipPlanes.value.set(camera.near,camera.far)
    for (const key of switches) uniforms[key].value = active.includes(key)

    // Three reports a failed link through debug instead of throwing. Let it
    // unwind the render stack normally before reverting to the direct view.
    const {debug,info,autoClear} = renderer
    const {onShaderError,checkShaderErrors} = debug
    const {autoReset} = info
    let failed = false
    try {
      debug.checkShaderErrors = true
      debug.onShaderError = (...args) => {
        failed = true
        onShaderError?.(...args)
      }
      if (allocate) {
        renderer.setRenderTarget(frame)
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw new Error('Incomplete light buffer.')
        initialized = true
      }
      base.render(renderer,null,frame)
      if (!failed && !gl.isContextLost()) {
        info.autoReset = false
        resolve.render(renderer,null,frame)
      }
      const error = gl.getError()
      if (failed) throw new Error('Shader link failed.')
      if (error !== gl.NO_ERROR) throw new Error('WebGL drawing error.')
    } finally {
      debug.onShaderError = onShaderError
      debug.checkShaderErrors = checkShaderErrors
      renderer.autoClear = autoClear
      info.autoReset = autoReset
      renderer.setRenderTarget(null)
    }
  }
  function dispose() {
    resolve.dispose()
    base.dispose()
    frame.dispose() // Three releases its owned color and depth attachments.
  }
  return {draw,dispose,samples}
}

// Only the private study adapter supplies this factory. A refused surface
// never draws, reads back, attaches a listener or touches a player canvas.
export function makeThresholdFinish(renderer, scene, camera, {surface}={}) {
  if (surface !== 'study') {
    const refused = report('off','Study display only.')
    return {render:()=>refused,status:()=>refused,dispose(){}}
  }

  const canvas = renderer.domElement
  const size = new T.Vector2()
  let current = report('off'), pass, blocked, lost = false, disposed = false
  function release() {
    pass?.dispose()
    pass = undefined
  }
  function onLoss(event) {
    event?.preventDefault()
    lost = true
    release()
    current = report('lost','Graphics context lost. Use the plan while it recovers.')
    return current
  }
  function onRestore() {
    lost = false
    blocked = undefined
    release()
    current = report('off','Graphics restored. Awaiting the next study draw.')
  }
  canvas.addEventListener('webglcontextlost',onLoss)
  canvas.addEventListener('webglcontextrestored',onRestore)

  function render(options) {
    if (disposed || lost) return current
    const gl = renderer.getContext()
    if (gl.isContextLost()) return onLoss()
    if (renderer.getRenderTarget() !== null)
      return current = report('off','Study canvas only.')

    const active = switches.filter(k => options && Object.hasOwn(options,k) && options[k] === true)
    if (!active.length) {
      blocked = undefined
      release()
      current = report('off')
    } else {
      renderer.getDrawingBufferSize(size)
      const {x:w,y:h} = size
      // Latch failures while the same settings are being animated. Off,
      // resize, a new combination or context restore allows another trial.
      const key = [w,h,...active].join('/')
      if (blocked?.key !== key) {
        try {
          if (!camera.isPerspectiveCamera || !(camera.near > 0 && camera.far > camera.near) ||
              !Number.isFinite(camera.far) || renderer.capabilities.logarithmicDepthBuffer ||
              renderer.capabilities.reversedDepthBuffer)
            throw new Error('Use the standard perspective camera.')
          const samples = pass?.samples ?? sampleCount(renderer,gl)
          const limit = renderer.capabilities.maxTextureSize
          // RGBA16F + 32 bits for depth, plus multisample storage when used.
          if (!(w > 0 && h > 0 && w <= limit && h <= limit) ||
              w*h*12*(1+samples) > 160*1024*1024)
            throw new Error('Light buffer exceeds the preview budget. Try a smaller view.')
          pass ??= pipeline(scene,camera,w,h,samples)
          pass.draw(renderer,gl,w,h,active)
          if (gl.isContextLost()) return onLoss()
          blocked = undefined
          return current = report('active','',active)
        } catch (error) {
          release()
          if (gl.isContextLost()) return onLoss()
          blocked = {key, reason:'Using base view. '+(error?.message || 'Optional finish failed.')}
        }
      }
      current = report('fallback',blocked.reason)
    }
    // Any failure in the host's own direct draw belongs to its plan fallback.
    renderer.render(scene,camera)
    return gl.isContextLost() ? onLoss() : current
  }

  function dispose() {
    if (disposed) return
    disposed = true
    canvas.removeEventListener('webglcontextlost',onLoss)
    canvas.removeEventListener('webglcontextrestored',onRestore)
    release()
    current = report('disposed')
  }
  return {render,status:()=>current,dispose}
}
