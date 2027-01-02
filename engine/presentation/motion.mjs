// Shared presentation clock. No writes to terrain, map visits or saved time.
import {rng, clamp} from '../generation/random.mjs'

const outdoor = ['clear','mist','rain']
const indoor = ['fire','dust','still']
const climates = {outdoor, woodland:outdoor, river:outdoor, atlas:outdoor, cave:indoor, inn:indoor}
const settings = {
  full: {fps:30, pixels:1_600_000, density:1},
  lite: {fps:15, pixels:420_000, density:.48}
}
const {sin,cos,PI} = Math
const wrap = x => x-Math.floor(x)

export function motionClock(profile, reduced = false) {
  if (!Object.hasOwn(climates,profile)) throw new RangeError('Unknown climate')
  const choices = climates[profile]
  let playing = !reduced, time = 0, frames = 0, day = false, hour = 15
  let quality = 'full', weather = choices[0], last
  function read() {
    return {profile, playing, quality, weather, frames, time, hour:day ? hour : null}
  }
  function configure(change) {
    const next = {...read(), day, ...change}
    if (!choices.includes(next.weather) || typeof next.quality!=='string' || !Object.hasOwn(settings,next.quality) ||
        typeof next.playing !== 'boolean' || typeof next.day !== 'boolean' ||
        next.day && choices !== outdoor) throw new RangeError('Invalid animation settings')
    weather = next.weather
    quality = next.quality
    playing = next.playing
    day = next.day
    last = undefined
  }
  function tick(now,visible) {
    if (!visible || !playing || !Number.isFinite(now)) {
      last = undefined
      return null
    }
    const gap = last === undefined ? 0 : now-last
    if (last !== undefined && gap >= 0 && gap < 1000/settings[quality].fps - .5) return null
    // Returning from sleep should never cause a leap in the sun or the camera.
    const dt = clamp(gap/1000,0,.1)
    last = now
    frames++
    time += dt
    if (day) hour = (hour + dt*.35)%24
    return {...read(),dt}
  }
  return {read,configure,tick}
}

function wash(ctx,w,h,color,alpha) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.fillRect(0,0,w,h)
}

function glow(ctx,x,y,r,color,alpha) {
  const light = ctx.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color)
  light.addColorStop(1,'transparent')
  ctx.globalAlpha = alpha
  ctx.fillStyle = light
  ctx.fillRect(x-r,y-r,r*2,r*2)
}

// Screen-space atmosphere follows the view. The host can light its real meshes
// from the same tick, with its own shadows, reflections and occlusion.
function paint(ctx,w,h,s,seeds) {
  const {profile,weather,hour,time:t,quality} = s
  const inside = climates[profile] === indoor
  const density = settings[quality].density * clamp(w*h/420000,.65,1.35)
  const span = Math.min(w,h)
  ctx.clearRect(0,0,w,h)
  if (hour !== null) {
    const altitude = -cos(hour*PI/12)
    wash(ctx,w,h,'#0b1843',clamp(.18-.47*altitude,0,.6))
    wash(ctx,w,h,'#fa8332',.2*clamp(1-3*Math.abs(altitude)))
    if (altitude>0) glow(ctx,w*(hour-6)/12,0,span*.84,'#ffe5ad',altitude*.18)
  }
  if (weather === 'still') return
  const flame = weather === 'fire'
  if (flame) {
    const pulse = .14 + .022*sin(t*6) + .018*cos(t*3.83) + .008*sin(t*11)
    glow(ctx,w*(.45+.035*sin(t*2)),h*1.08,span*.96,'#ff932c',pulse)
  }
  if (weather === 'mist' || weather === 'rain') {
    const fog = weather === 'mist'
    wash(ctx,w,h,fog ? '#d0e4dd' : '#183553',fog ? .12 : .2)
    for (let i=0;i<6;i++) {
      const p = seeds[i], x = wrap(p.a+t*(.016+.008*p.b))
      glow(ctx,(2*x-.5)*w,h*(.32+.45*p.c+.08*sin(t*.54+i)),
        w*.54,'#eafff9',(fog ? .24 : .09)*sin(PI*x))
    }
    if (fog) return
    ctx.strokeStyle = '#e9f8ff'
    const wind = .19 + .065*sin(t*.83)
    for (let i=0;i<130*density;i++) {
      const {a,b,c} = seeds[i]
      const y = (h+34)*wrap(b+t*(.75+c*.74))
      const x = w*wrap(a + wind*(h-y)/w - t*.09)
      const len = 5+c*15
      ctx.globalAlpha = .24+.37*c
      ctx.lineWidth = .6+c*.8
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+wind*len,y-len)
      ctx.stroke()
    }
    return
  }

  if (profile==='river') {
    // Flecks of reflected light near the lower edge of the lens.
    for (let i=0;i<25*density;i++) {
      const {a,b,c} = seeds[i], wave = sin(t*2+b*24)
      const x = w*wrap(a+t*.032), y = h*(.77+c*.22)+wave*3
      ctx.globalAlpha = .5*wave*wave
      ctx.fillStyle = '#c1f4ff'
      ctx.fillRect(x,y,2+b*7,.8+b)
    }
  }
  const leaf = profile==='woodland'
  const count = leaf ? 11 : flame ? 31 : inside ? 25 : 18
  for (let i=0;i<count*density;i++) {
    const {a,b,c} = seeds[i], phase = t*(.6+c)+12*b
    const f = wrap(b+t*(leaf ? .14 : flame ? .21 : .055)*(.5+c))
    const x = w*wrap(a+(inside ? .016 : .075)*t + .036*sin(phase))
    const y = h*(leaf ? f : flame ? 1-.68*f : 1-f)+9*sin(phase*.7)
    const r = .7+c*1.6
    ctx.globalAlpha = sin(PI*f)*(.45+.38*c)
    if (leaf) {
      ctx.fillStyle = c<.3 ? '#93562a' : c<.7 ? '#ddb04f' : '#76823c'
      ctx.beginPath()
      ctx.ellipse(x,y,r*3.4,r*(.35+Math.abs(sin(phase))),phase*.83,0,PI*2)
      ctx.fill()
    } else {
      ctx.fillStyle = flame ? '#ffce70' : inside ? '#cde9ff' : '#fff4c6'
      ctx.beginPath()
      ctx.arc(x,y,r*.85,0,PI*2)
      ctx.fill()
      if (flame) glow(ctx,x,y,r*4.7,'#ff8820',.37*sin(PI*f))
    }
  }
}

// A map may sit inside a panning frame or a scrolling panel. Clip the weather
// to that viewport even when part of the underlying drawing extends beyond it.
function bounds(el,win) {
  if (!el?.isConnected || el.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false) return
  const rect = el.getBoundingClientRect()
  let left = Math.max(0,rect.left), top = Math.max(0,rect.top)
  let right = Math.min(win.innerWidth,rect.right), bottom = Math.min(win.innerHeight,rect.bottom)
  for (let p=el.parentElement;p && p !== el.ownerDocument.body;p=p.parentElement) {
    const css = win.getComputedStyle(p)
    if (css.overflowX==='visible' && css.overflowY==='visible') continue
    const clip = p.getBoundingClientRect()
    if (css.overflowX!=='visible') {
      left = Math.max(left,clip.left)
      right = Math.min(right,clip.right)
    }
    if (css.overflowY!=='visible') {
      top = Math.max(top,clip.top)
      bottom = Math.min(bottom,clip.bottom)
    }
  }
  if (right-left>1 && bottom-top>1) return {left,top,w:right-left,h:bottom-top}
}

export function mountMotion({root,profile,surface,onTick=()=>{}}) {
  const doc = root.ownerDocument, win = doc.defaultView
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)')
  const clock = motionClock(profile,reduced.matches)
  const seed = rng('sky-'+profile)
  const seeds = Array.from({length:180},()=>({a:seed(),b:seed(),c:seed()}))
  const layer = doc.createElement('canvas')
  const ctx = layer.getContext('2d')
  layer.dataset.livingAtmosphere = profile
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText = 'display:none;position:fixed;pointer-events:none;z-index:2;max-width:none;max-height:none;border:0;margin:0;padding:0'
  doc.body.append(layer)

  const controls = doc.createElement('div')
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center'
  root.append(controls)
  const create = (type,id,text,parent=controls)=>{
    const el = doc.createElement(type)
    if (id) el.id = 'motion-'+id
    el.textContent = text
    parent.append(el)
    return el
  }
  const toggle = create('button','toggle','')
  toggle.type = 'button'
  function select(id,label,choices) {
    const el = create('select',id,'',create('label','',label+' '))
    for (const [value,text] of choices) create('option','',text,el).value = value
    el.onchange = ()=>update({[id]:el.value})
  }
  const exterior = climates[profile]===outdoor
  select('weather',exterior?'Weather':'Air',climates[profile].map(k=>[k,{
    clear:'Clear',mist:'Mist',rain:'Rain',fire:'Firelight',dust:'Dust',still:'Still'
  }[k]]))
  select('quality','Detail',[['full','Full'],['lite','Lightweight']])
  let timeLabel
  if (exterior) {
    const label = create('label','','')
    const check = create('input','day','',label)
    check.type = 'checkbox'
    timeLabel = create('span','',' Let time pass',label)
    check.onchange = ()=>update({day:check.checked})
  }
  const hint = create('small','hint','')
  hint.style.width = '100%'
  let scheduled, timer, closed = false, status, previous, printing = false
  function showHint(text) {
    if (text!==status) hint.textContent = status = text
  }
  function stop() {
    win.cancelAnimationFrame(scheduled)
    win.clearTimeout(timer)
    scheduled = undefined
    layer.style.display = 'none'
    clock.tick(0,false)
  }
  function draw(now) {
    scheduled = undefined
    if (closed || printing || doc.hidden || !clock.read().playing) return
    const box = bounds(surface(),win)
    if (!box) {
      stop()
      showHint('Ready when you open a 3D view or relief.')
      timer = win.setTimeout(request,170)
      return
    }
    const frame = clock.tick(now,true)
    if (frame) {
      const {w,h,left,top} = box
      if (ctx) {
        const scale = Math.min(win.devicePixelRatio || 1,1.5,Math.sqrt(settings[frame.quality].pixels/(w*h)))
        const width = Math.max(1,Math.floor(w*scale)), height = Math.max(1,Math.floor(h*scale))
        const key = [left,top,w,h,width,height].join(',')
        if (key!==previous) {
          previous = key
          Object.assign(layer.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'})
          layer.width = width
          layer.height = height
          ctx.setTransform(width/w,0,0,height/h,0,0)
        }
        layer.style.display = 'block'
        paint(ctx,w,h,frame,seeds)
      }
      showHint(frame.weather==='still'?'Ambient effects off.':'Motion follows this view only.')
      if (timeLabel && frame.hour!==null) {
        const stamp = ' Let time pass · '+Math.floor(frame.hour)+':'+String(Math.floor(frame.hour*60)%60).padStart(2,'0')
        if (timeLabel.textContent!==stamp) timeLabel.textContent = stamp
      }
      onTick(frame)
    }
    request()
  }
  function request() {
    if (scheduled===undefined && !closed && !printing && !doc.hidden && clock.read().playing) {
      scheduled = win.requestAnimationFrame(draw)
    }
  }
  function refresh() {
    if (closed) return
    stop()
    const s = clock.read()
    toggle.textContent = s.playing ? 'Pause motion' : 'Play motion'
    if (timeLabel && s.hour===null) timeLabel.textContent = ' Let time pass'
    if (!s.playing) showHint(reduced.matches?'Paused · reduced motion enabled.':'Paused · play to see the selected effects.')
    request()
  }
  function update(change) {
    if (!closed) {
      clock.configure(change)
      refresh()
    }
  }
  const pause = ()=>update({playing:false})
  const play = ()=>update({playing:true})
  toggle.onclick = ()=>clock.read().playing ? pause() : play()
  const preference = ()=>{ if (reduced.matches) pause() }
  const beforePrint = ()=>{ printing = true; stop() }
  const afterPrint = ()=>{ printing = false; refresh() }
  win.addEventListener('beforeprint',beforePrint)
  win.addEventListener('afterprint',afterPrint)
  reduced.addEventListener('change',preference)
  doc.addEventListener('visibilitychange',refresh)
  refresh()
  return {
    pause,play,refresh,
    get state(){ return clock.read() },
    destroy(){
      closed = true
      stop()
      win.removeEventListener('beforeprint',beforePrint)
      win.removeEventListener('afterprint',afterPrint)
      reduced.removeEventListener('change',preference)
      doc.removeEventListener('visibilitychange',refresh)
      layer.remove()
      controls.remove()
    }
  }
}
