// Temporary visual context. Independent of Field visits and of both parties' journals.
(() => {
  'use strict'
  const town = document.documentElement.dataset.map === 'phandalin'
  const medium = matchMedia('(prefers-reduced-motion: reduce)')
  const key = party => 'phandelver:west-door:1.2:look:' + party
  const id = k => document.getElementById(k)
  const motion = () => window.presentation?.motion.state
  const desk = k => document.querySelector('lm-presentation')?.shadowRoot.getElementById(k)
  let party = new URLSearchParams(location.search).get('party')
  let epoch = performance.now(), phase = 0, paused = medium.matches
  let slide = null
  const base = () => ({hour:18.8,weather:'rain',phase:0,paused:false,opened:true,blocked:false,quality:'full',air:'fire'})
  const read = p => {
    try {
      if(!['A','B'].includes(p))return base()
      const x = JSON.parse(sessionStorage.getItem(key(p)))
      if(x && [12,18.8].includes(x.hour) && ['clear','rain','fog'].includes(x.weather)
        && Number.isFinite(x.phase) && x.phase>=0 && ['full','lite'].includes(x.quality)
        && ['fire','dust','still'].includes(x.air) && [x.opened,x.blocked,x.paused].every(v=>typeof v==='boolean'))return x
    } catch {}
    return base()
  }
  let local = read(party)
  phase=local.phase
  paused ||= local.paused
  const invalidate = () => window.dispatchEvent(new Event('phase1:invalidate'))
  const surface = window.phase1 = {
    open:local.opened, blocked:local.blocked, fraction:+local.opened,
    get hour(){return local.hour}, get rain(){return local.weather==='rain'},
    get weather(){return local.weather}, get still(){return paused || document.hidden || medium.matches},
    get time(){return phase+(paused?0:(performance.now()-epoch)/1000)},
    get lite(){return local.quality==='lite'},
    roofCover(point,roof){return window.openingKit?.roofCover(point,roof) ?? (Math.abs(point.x)<=roof.width/2 && point.z>=0 && point.z<=roof.depth && point.y<=roof.height)},
    get occupied(){
      if(town){
        const v=window.trial?.live?.pose?.()
        return window.trial?.state.mode==='walk' && v && Math.hypot(v[0]-477.944246,v[1]-302.555157)<2.6
      }
      const p=window.innVisit?.().pose
      return !!p && p.floor==='ground' && (p.x<5 && Math.abs(p.y-22.5)<4 || !!window.openingKit?.sweepOccupied({x:p.y-22.5,z:-p.x,radius:0.8},{width:4.6}))
    },
    state(atDoor=true){
      let x=0
      if(town && window.trial?.live && window.trial.state.mode==='walk'){
        const [px,py]=window.trial.live.pose()
        x=(px-477.944246)*Math.cos(Math.PI/6)+(py-302.555157)*0.5
      }else if(!town)x=(window.innVisit?.().pose?.y??22.5)-22.5
      const args={x,open:this.open,blocked:this.blocked,fraction:this.fraction,atDoor,occupied:!!this.occupied,
        width:town?3.8:4.6,height:6.8,radius:1,bodyHeight:6}
      return window.openingKit?.openingState(args) || {...args,canClose:!args.occupied,canCross:atDoor&&args.open&&args.fraction===1&&!args.blocked}
    },
    commit(p,required=false){
      if(!['A','B'].includes(p) || party!==p){if(required)throw Error('Party changed');return}
      const visual={hour:local.hour,weather:local.weather,phase:this.time,reducedMotion:this.still}
      const accepted=window.openingKit?.continuity(visual)||visual
      Object.assign(local,{hour:accepted.hour,weather:accepted.weather,phase:accepted.phase,opened:this.open,blocked:this.blocked})
      try{sessionStorage.setItem(key(p),JSON.stringify(local))}catch(e){if(required)throw e}
    },
    setDoor(open,blocked){
      if(open!==this.open && this.occupied)return false
      const from=this.fraction, to=+open
      this.open=open;this.blocked=blocked
      if(slide)cancelAnimationFrame(slide)
      const start=performance.now()
      function frame(now){
        const t=surface.still || from===to ? 1 : Math.max(0,Math.min(1,(now-start)/550))
        if(surface.occupied && from!==to){slide=null;surface.open=!!from;surface.fraction=from;label();return}
        surface.fraction=from+(to-from)*t*t*(3-2*t)
        if(t===1)surface.fraction=to
        if(town && window.trial?.state.mode==='plan')window.trial.redraw()
        if(town && window.trial?.live && surface.still)window.trial.live.app.step(0)
        if(!town && (surface.still || window.innVisit?.().view!=="walk"))window.phaseInnRefresh?.()
        slide=t<1?requestAnimationFrame(frame):null
        if(!slide){
          label()
          if(id('crossing-status')?.textContent.startsWith("Door opening"))id('crossing-status').textContent='Door open.'
        }
      }
      frame(start);this.commit(party);label()
      return true
    }
  }
  function label(){
    if(!id('door-readout'))return
    const v=surface.state()
    id('door-readout').textContent=(surface.blocked?'Blocked · ':'')+(slide?'Moving':surface.open?'Open':'Closed')
    id('latch').textContent=v.action || (surface.open?'Close door':'Open door')
    id('barricade').textContent=surface.blocked?'Clear exit':'Block exit'
    id('scene-status').textContent=(local.hour>17?'Dusk':'Noon')+' · '+({rain:'Rain',fog:'Mist',clear:'Clear'})[local.weather]+(surface.still?' · Still':'')
  }
  function clock(stop){
    if(stop===paused)return
    phase=surface.time;epoch=performance.now();paused=stop
    if(stop && slide)surface.setDoor(surface.open,surface.blocked)
  }
  function change(k,value){
    const e=desk('motion-'+k)
    if(e && [...e.options].some(opt=>opt.value===value)){
      e.value=value;e.dispatchEvent(new Event('change'))
    }
  }
  function pull(){
    const m=motion()
    if(!m)return
    if(town){
      local.hour=window.trial.state.visit.hour
      local.weather=m.weather==='mist'?'fog':m.weather
    }else local.air=m.weather
    local.quality=m.quality
    if(!medium.matches)local.paused=!m.playing
    clock(!m.playing||medium.matches||document.hidden)
    surface.commit(party);label()
  }
  function apply(){
    phase=local.phase;epoch=performance.now()
    surface.open=local.opened;surface.fraction=+local.opened;surface.blocked=local.blocked
    const desired=local.paused
    change('weather',town?(local.weather==='fog'?'mist':local.weather):local.air)
    change('quality',local.quality)
    if(desired||medium.matches)window.presentation.pause()
    else window.presentation.play()
    pull()
  }
  window.addEventListener('DOMContentLoaded',()=>{
    const tools=document.createElement('div')
    tools.className='phase-tools'
    const h=document.querySelector('header')
    const group=document.createElement('div')
    group.id='scene-status'
    tools.append(group,document.querySelector('lm-presentation'),document.querySelector('ph-tools'))
    h.after(tools)
    const host=document.querySelector('lm-presentation').shadowRoot
    apply()
    host.addEventListener('change',pull)
    host.getElementById('motion-toggle').addEventListener('click',pull)
    for(const k of ['noon','dusk'])id(k)?.addEventListener('click',pull)
    medium.addEventListener('change',pull)
    for(const n of ['load','fresh','import','party'])id(n)?.addEventListener(n==='party'&&!town?'change':'click',()=>{
      invalidate()
      queueMicrotask(()=>{
        const p=town?window.trial.state.party:window.innVisit().party
        if(p!==party){
          surface.commit(party)
          if(slide)cancelAnimationFrame(slide)
          slide=null;party=p;local=read(p);apply()
        }else pull()
      })
    })
    document.addEventListener('visibilitychange',()=>clock(document.hidden||medium.matches||!motion()?.playing))
    window.addEventListener('pagehide',()=>{surface.commit(party);invalidate()})
    window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('phandelver:west-door:1.2:'))invalidate()})
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && slide){surface.setDoor(false,surface.blocked);id('crossing-status').textContent='Motion cancelled. Stay on this side.'}
    })
  })
})()