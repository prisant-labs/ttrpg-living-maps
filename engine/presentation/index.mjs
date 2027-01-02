import {validateMap, edition} from './contract.mjs'
import {openDisplay} from './display.mjs'
import {installWalk} from './walk.mjs'
import {mountMotion} from './motion.mjs'
import {sceneClock} from './scene.mjs'
import {sample,length} from '../settlements/walk.mjs'

export {edition, sample, length}
export function mount({map, art, surface, currentSheet, available, onTick, finish}) {
  validateMap(map)
  if (document.querySelector('lm-presentation')) throw new Error('Duplicate presentation')
  const images = new Map()
  for (const sheet of map.sheets) {
    const src=art[sheet.key]
    if (typeof src!=='string' || !/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+=*$/.test(src))
      throw new Error('Missing offline player illustration')
    const image = new Image()
    image.src = src
    images.set(sheet.key,image)
  }
  const host=document.createElement('lm-presentation')
  const shadow=host.attachShadow({mode:'open'})
  shadow.innerHTML=markup
  document.body.append(host)
  const find=id=>shadow.getElementById(id)
  const settings=find('settings')
  let close, stopped=false
  const scene=sceneClock(finish)
  const motion=mountMotion({root:find('clock'),profile:map.profile,surface,onTick:frame=>{
    if (document.querySelector('lm-display')) return
    scene.step(frame,surface(),window.livingWalk.stats.active)
    onTick?.(frame)
  }})
  function sync() {
    const running=motion.state.playing
    if (running) window.livingWalk.play()
    else window.livingWalk.pause()
    find('motion').textContent=running?'Motion':'Motion off'
    find('motion').setAttribute('aria-label',running?'Motion settings':'Motion settings, paused')
    find('motion').dataset.running=String(running)
    if (!running) onTick?.(null)
  }
  sync()
  const pref=matchMedia('(prefers-reduced-motion: reduce)')
  pref.addEventListener('change',sync)
  find('motion-toggle').addEventListener('click',sync)
  find('motion').onclick=()=>{find('warning').textContent='';settings.showModal()}
  find('fold').onclick=()=>{
    const folded=host.toggleAttribute('data-folded')
    find('fold').textContent=folded?'Tools':'×'
    find('fold').setAttribute('aria-label',folded?'Show tools':'Hide tools')
    find('fold').setAttribute('aria-expanded',String(!folded))
    host.dispatchEvent(new CustomEvent('fold',{detail:folded}))
  }
  find('done').onclick=()=>settings.close()
  for(const name of ['keydown','keypress','keyup'])shadow.addEventListener(name,e=>e.stopPropagation())
  find('present').onclick=()=>{
    const sheet=currentSheet?.() ?? map.sheets[0].key
    const image=images.get(sheet)
    const error = available && !available() ? 'Discover the route before opening this map.' :
      !image?.naturalWidth ? 'Player drawing unavailable. Try again after the map loads.' : ''
    if (error) {
      find('warning').textContent=error
      settings.showModal()
      return
    }
    window.livingWalk.finish()
    close=openDisplay({image,title:map.sheets.find(s=>s.key===sheet).title})
  }
  function destroy() {
    if (stopped) return
    stopped=true
    close?.()
    motion.destroy()
    pref.removeEventListener('change',sync)
    host.remove()
  }
  return {motion, scene, destroy, pause(){motion.pause();sync()}, play(){motion.play();sync()}}
}
export function start(){installWalk()}

const markup=`<style>
:host{all:initial;font:14px/1.45 system-ui;color:#173c35}
*{box-sizing:border-box}
button,select{background:#fffcf1;color:#163e38;border:1px solid #8c9581;padding:8px 11px;border-radius:6px;font:inherit;cursor:pointer;min-height:36px}
button:focus-visible,select:focus-visible{outline:3px solid #ec932b;outline-offset:2px}
#dock{display:flex;gap:4px;position:fixed;z-index:2147483645;right:115px;bottom:10px}
#dock button{box-shadow:0 2px 7px #152c2850;font-weight:650;background:#113c36;color:#ffefc4;border:1px solid #abb995}
#dock #fold{border-radius:50%;min-width:36px;padding:0;font-size:19px}
:host([data-folded]) #dock{right:8px}
:host([data-folded]) #dock button:not(#fold){display:none}
:host([data-folded]) #dock #fold{font-size:14px;padding:4px 9px;border-radius:6px}
#dock #present{background:#f4c576;color:#142e2a;border-color:#6f5129}
#motion:before{content:"";display:inline-block;border-radius:50%;width:7px;height:7px;margin-right:6px;background:#abb3b0}
#motion[data-running=true]:before{background:#94dfbb}
button:hover{filter:brightness(1.1)}
dialog{margin:auto 12px auto auto;color:#183e38;background:#fff9e8;border:1px solid #bfa882;border-radius:14px;padding:22px;box-shadow:0 12px 60px #07181866;width:min(370px,94vw);max-height:90dvh}
dialog::backdrop{background:#10272255}
h2{font:29px Georgia;margin:0 0 20px}
h3{font:21px Georgia;margin:15px 0 4px}
#warning{color:#962e17}
#done{float:right}
p{margin:.45em 0}
@media(max-width:430px){#dock{right:109px}#dock button{font-size:13px;padding:7px 8px;height:38px}}
@media(max-width:345px){#dock{bottom:56px;right:10px}}
@media print{:host{display:none}}
</style>
<div id="dock"><button id="fold" aria-label="Hide tools" aria-expanded="true">×</button><button id="present" aria-haspopup="dialog">DM mode</button><button id="motion" aria-haspopup="dialog">Motion</button></div>
<dialog id="settings" aria-labelledby="head"><button id="done">Done</button>
<h2 id="head">Scene motion</h2><p id="warning" role="status"></p><div id="clock"></div>
<h3>Present a map</h3><p>DM mode starts covered. Paint on the original drawing, check the preview and send only what the party can see. Changes to the live scene stay private.</p>
<p>Share only the player window. Use Blackout to darken it immediately.</p></dialog>`
