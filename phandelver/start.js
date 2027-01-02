LivingMaps.start()
window.nativeFinish=phLight.frame
phLight.frame=(renderer,scene,camera)=>{
 if(scene && camera){
  window.presentRenderer=renderer
  if(window.presentation)window.presentation.scene.capture(renderer,scene,camera)
  else window.presentArgs=[renderer,scene,camera]
 }
 window.nativeFinish(renderer)
}
