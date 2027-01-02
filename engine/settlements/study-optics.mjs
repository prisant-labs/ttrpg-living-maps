import { thresholdLight } from './study-light.mjs'
import { makeThresholdFinish } from './study-finish.mjs'

const modes = ['auto', 'overcast', 'low-sun']
const off = () => ({environment:'off', materials:0, meshes:0, surfaces:[], omissions:[]})
const enabled = (o, key) => Object.hasOwn(o, key) && o[key] === true

// Only the study owns visual grades. There is no player, plan, UI, map or
// persistent state here. The application retains its ordinary direct draw
// and handles loss of the renderer itself by showing the plan.
export function createStudyOptics(renderer, scene, camera, {surface} = {}) {
  const finish = makeThresholdFinish(renderer, scene, camera, {surface})
  let photo, key, disposed = false, warning = ''
  function status() {
    const light = photo?.status() ?? off()
    if (warning) light.omissions.push(warning)
    return {light, finish:finish.status()}
  }
  function release() {
    photo?.dispose()
    photo = undefined
    key = undefined
    warning = ''
  }
  function attach(root) {
    if (!photo || !root || root === scene) return
    // The projection depends on its parent scale. Never claim another
    // scene's objects or modify an uninstalled asset during async loading.
    for (let node=root.parent; node; node=node.parent) {
      if (node === scene) {
        photo.attach(root)
        return
      }
    }
  }
  function detach(root) {
    if (root && root !== scene) photo?.detach(root)
  }
  function render(state = {}) {
    if (disposed || surface !== 'study') return status()
    if (renderer.getContext().isContextLost() || renderer.getRenderTarget() !== null ||
        finish.status().mode === 'lost') {
      finish.render()
      return status()
    }
    const lite = enabled(state, 'lite')
    const materials = !lite && enabled(state, 'materials')
    const requested = !lite && Object.hasOwn(state,'environment') && modes.includes(state.environment)
    const hdr = requested && (renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float'))
    const environment = hdr ? state.environment : 'off'
    if (!materials && !hdr) {
      if (photo) release()
    } else {
      // Material and enabled/disabled transitions restore all original
      // resource references. Changing the sky itself keeps the UVs intact.
      const next = Number(materials) + 2 * Number(hdr)
      if (key !== next) {
        release()
        photo = thresholdLight(scene, {materials, environment})
        key = next
      }
      photo.update({environment, dusk:enabled(state, 'dusk'), night:enabled(state,'night'),
        sheltered:enabled(state,'sheltered'), weather:state.weather})
    }
    warning = requested && !hdr ? 'Sky unavailable. Using the base light.' : ''
    finish.render(Object.hasOwn(state, 'finish') ? state.finish : undefined)
    return status()
  }
  function dispose() {
    if (disposed) return
    disposed = true
    release()
    finish.dispose()
  }
  return {render, status, attach, detach, dispose}
}
