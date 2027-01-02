import {makeFinish,paperPixels,grades} from './finish.mjs'
import {attachLighting} from './scene.mjs'

const pass=makeFinish()
const light=attachLighting(pass)
let buttons=[],label,source
function relief(){
  const image=document.querySelector('[data-ph-relief]')
  if(!image)return
  const mode=pass.mode
  if(!source){
    source=new Image()
    source.onload=relief
    source.src=image.src
  }
  if(!source.naturalWidth)return
  if(grades[mode]<3){
    image.src=source.src
    image.style.filter=mode==='original'?'':mode==='lite'?'saturate(1.06)':'saturate(1.08) contrast(1.04) sepia(.06)'
  }else{
    const c=document.createElement('canvas')
    c.width=source.naturalWidth;c.height=source.naturalHeight
    const ctx=c.getContext('2d')
    try{
      ctx.drawImage(source,0,0)
      const pixels=ctx.getImageData(0,0,c.width,c.height)
      ctx.putImageData(paperPixels(pixels,mode),0,0)
      image.style.filter=''
      image.src=c.toDataURL('image/jpeg',.95)
    }catch{
      image.src=source.src
      image.style.filter=''
      pass.stats.backend='fallback'
      return
    }
  }
  pass.stats.backend='illustration'
  pass.stats.frames++
}

function select(value){
  if(!Object.hasOwn(grades,value))return
  pass.set(value)
  relief()
  light.refresh()
  const look=document.querySelector('ph-tools')?.shadowRoot?.querySelector('#look')
  if(look)look.value=value
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.value===value))
  if(label)label.textContent='Style · '+(buttons.find(b=>b.value===value)?.textContent??look?.selectedOptions[0]?.textContent??'Field')
}

// Retain the previous host interface. Neither player art nor a DM overlay is a render input.
window.phLight={
  get mode(){return pass.mode},get native(){return light.attached},
  frame:pass.frame,software:pass.software,stats:pass.stats,capture:light.capture,set:select
}

function install(){
  const host=document.querySelector('lm-presentation'), root=host?.shadowRoot
  if(!root||root.querySelector('#style-open'))return
  const look=document.querySelector('ph-tools')?.shadowRoot?.querySelector('#look')
  const wrap=document.createElement('div')
  wrap.innerHTML=`<style>
    #style-open{color:#f8eac9;background:#183b36;border-color:#afaa8e;position:fixed;bottom:57px;right:12px;z-index:2147483644;box-shadow:0 2px 6px #0003;font-weight:600}
    :host([data-folded]) #style-open{display:none}
    #styles button[aria-pressed=true]{background:#163d35;color:#fff1c9}
    #styles button{margin:4px 4px 4px 0}
    #styles p{margin:12px 0}
    #styles #style-close{float:right}
    #styles a{color:#245e50}
    @media(min-width:540px){#dock #style-open{position:static}}
    @media(max-width:345px){#style-open{bottom:102px}}
    </style><button id="style-open" aria-haspopup="dialog">Style · Field</button>
    <dialog id="styles" aria-labelledby="style-title"><button id="style-close">Done</button>
    <h2 id="style-title">Map style</h2>
    <p>Choose a finish for this scene. Switch to an aerial or walk view to see it. Paper plans and player sheets keep their original ink.</p>
    <div id="choices"></div>
    <p id="scope"></p>
    <p>Illustrated adds contours and hatching. Miniature emphasizes painted colors and shallow focus. Realistic adjusts surface contrast and light.</p>
    <p>Preview saves are separate. Switching styles never sends an image to the player window.</p>
    <p id="return"></p></dialog>`
  root.append(wrap)
  const find=id=>root.getElementById(id)
  label=find('style-open')
  find('dock').append(label)
  const dialog=find('styles')
  const map=window.plateData.map
  const limited=map.view==='relief'?'Regional relief · static artwork.':map.view==='software'?'Software rendering.':'Native scene.'
  label.onclick=()=>{
    find('scope').textContent=pass.stats.backend==='fallback'?
      (light.attached?'Image finish unavailable. Lighting adjustments only.':'Image finish unavailable. Original view retained.'):
      light.attached?
      'Scene lighting, compatible material adjustments and an image finish. Existing models keep their geometry.':
      pass.stats.backend==='waiting'?'Open an aerial, walk or relief view to inspect its rendering support.':limited+' Image finish only on this view.'
    dialog.showModal()
  }
  find('style-close').onclick=()=>dialog.close()
  for(const [value,title] of Object.entries({illustrated:'Illustrated',miniature:'Miniature',realistic:'Realistic',full:'Field'})){
    const b=document.createElement('button')
    b.textContent=title;b.value=value;b.onclick=()=>{select(value);dialog.close()}
    find('choices').append(b);buttons.push(b)
    if(look&&value!=='full')look.add(new Option(title,value))
  }
  function link(text,href){
    const a=document.createElement('a');a.href=href;a.textContent=text
    find('return').append(a,document.createElement('br'))
  }
  link('All maps and style guide',new URL('styles.html',document.querySelector('script[src$="light.js"]').src).href)
  const requested=new URLSearchParams(location.search).get('style')
  select(buttons.some(b=>b.value===requested)?requested:'full')
}
document.addEventListener('DOMContentLoaded',install,{once:true})
window.addEventListener('load',install,{once:true})
