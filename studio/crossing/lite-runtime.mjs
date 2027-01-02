// Build-time replacement for optional imports only. The host still owns all
// geometry, navigation, local and valley plans, player masking and lifecycle.
export function createPorchKit() {
  return {
    async place() { throw new Error('Imported models are unavailable in Lite.') },
    dispose() {}
  }
}
export function porchFixture() { return null }
export function assessPorchSurvey() { return {eligible:false} }

export function createStudyOptics(renderer,scene,camera) {
  let disposed = false
  const status = {
    light:{surfaces:[],environment:'off',omissions:[]},
    finish:{active:[],mode:'direct',reason:''}
  }
  return {
    render() {
      if (!disposed && renderer.getRenderTarget() === null && !renderer.getContext().isContextLost())
        renderer.render(scene,camera)
      return status
    },
    attach() {}, detach() {},
    dispose() { disposed = true }
  }
}
