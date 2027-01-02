import {test} from 'node:test'
import assert from 'node:assert/strict'
import {motionClock,mountMotion} from '../engine/presentation/motion.mjs'

test('scene time counts visible seconds, with bounded steps and lower-cost scheduling',()=>{
  const clock = motionClock('river')
  assert.equal(clock.tick(0,true).hour,null)
  assert.equal(clock.tick(25,true),null)
  assert.equal(clock.tick(40,true).dt,.04)
  clock.configure({quality:'lite',weather:'rain',day:true})
  assert.equal(clock.tick(50,true).hour,15)
  assert.equal(clock.tick(100,true),null)
  const next = clock.tick(125,true)
  assert.equal(next.weather,'rain')
  assert.equal(next.hour,15+.075*.35)
  assert.equal(clock.tick(130,false),null)
  assert.equal(clock.tick(30000,true).dt,0)
  assert.equal(clock.tick(70000,true).dt,.1)
  assert.equal(clock.tick(NaN,true),null)
  clock.configure({playing:false})
  const stopped = clock.read()
  assert.equal(clock.tick(70020,true),null)
  assert.deepEqual(clock.read(),stopped)
  clock.configure({playing:true,day:false})
  assert.equal(clock.tick(80000,true).hour,null)
  assert.equal(clock.read().time,stopped.time)
})

test('invalid changes preserve active profile, level of detail and timeline',()=>{
  for (const name of ['desert','__proto__','constructor']) assert.throws(()=>motionClock(name),RangeError)
  const c = motionClock('inn',true)
  assert.equal(c.tick(0,true),null)
  c.configure({playing:true,weather:'dust'})
  c.tick(10,true)
  const before = c.read()
  for (const edit of [{playing:1},{weather:'rain',playing:false},{day:true},{quality:'__proto__'}]) {
    assert.throws(()=>c.configure(edit),RangeError)
    assert.deepEqual(c.read(),before)
  }
  assert.equal(c.tick(50,true).dt,.04)
  const outside = motionClock('woodland')
  assert.throws(()=>outside.configure({weather:'fire'}),RangeError)
  const copy = outside.read()
  copy.profile = 'inn'
  assert.equal(outside.read().profile,'woodland')
})

// Headless event fixture exercises the actual controls, timing and clipping.
function mount(profile,reduced=false) {
  const pending = new Map(), elements = [], ticks = [], fills = []
  let id=0,active=true
  const queue = fn=>{ pending.set(++id,fn); return id }
  const cancel = key=>pending.delete(key)
  const preference = Object.assign(new EventTarget(),{matches:reduced})
  const win = Object.assign(new EventTarget(),{
    matchMedia:()=>preference,innerWidth:1200,innerHeight:900,devicePixelRatio:2,
    requestAnimationFrame:queue,cancelAnimationFrame:cancel,setTimeout:queue,clearTimeout:cancel,
    getComputedStyle:()=>({overflowX:'hidden',overflowY:'hidden'})
  })
  const ctx = {
    setTransform(){},clearRect(){},beginPath(){},lineTo(){},moveTo(){},stroke(){},
    fillRect(...p){fills.push(p)},fill(){fills.push([])},ellipse(){},arc(){},
    createRadialGradient(){return {addColorStop(){}}}
  }
  function createElement(tag){
    const node = {
      tag,ownerDocument:doc,style:{},dataset:{},setAttribute(){},append(){},
      getContext:()=>ctx, remove(){this.removed=true}
    }
    elements.push(node)
    return node
  }
  const doc = Object.assign(new EventTarget(),{defaultView:win,hidden:false,createElement})
  doc.body = createElement('body')
  const parent = {parentElement:doc.body,getBoundingClientRect:()=>({top:12,left:20,right:1120,bottom:860})}
  const view = {
    ownerDocument:doc,isConnected:true,parentElement:parent,
    getBoundingClientRect:()=>({top:4,left:-80,right:1360,bottom:940})
  }
  const api = mountMotion({root:createElement('div'),profile,surface:()=>active?view:null,onTick:e=>ticks.push(e)})
  function step(now) {
    assert.equal(pending.size,1)
    const [next] = pending.values()
    pending.clear()
    next(now)
  }
  return {
    api,doc,preference,pending,ticks,step,fills,
    get:id=>elements.find(el=>el.id==='motion-'+id),
    canvas:elements.find(el=>el.tag==='canvas'),
    show:bool=>{active=bool}
  }
}

test('reduced motion, hidden surfaces and background tabs skip both overlay drawing and host updates',()=>{
  const s = mount('outdoor',true)
  assert.equal(s.pending.size,0)
  s.get('toggle').onclick()
  s.step(10)
  assert.equal(s.ticks.length,1)
  s.show(false)
  s.step(100)
  assert.equal(s.canvas.style.display,'none')
  assert.equal(s.ticks.length,1)
  s.show(true)
  s.step(250)
  s.step(260)
  assert.equal(s.ticks.at(-1).dt,0)
  s.doc.hidden=true
  s.doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(s.pending.size,0)
  s.doc.hidden=false
  s.doc.dispatchEvent(new Event('visibilitychange'))
  s.step(90000)
  assert.equal(s.ticks.at(-1).dt,0)
  s.doc.defaultView.dispatchEvent(new Event('beforeprint'))
  assert.equal(s.pending.size,0)
  assert.equal(s.canvas.style.display,'none')
  s.doc.defaultView.dispatchEvent(new Event('afterprint'))
  s.step(120000)
  assert.equal(s.ticks.at(-1).dt,0)
  s.preference.dispatchEvent(new Event('change'))
  assert.equal(s.api.state.playing,false)
  assert.equal(s.pending.size,0)
  s.api.play()
  s.api.destroy()
  s.doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(s.pending.size,0)
  assert.equal(s.canvas.removed,true)
})

test('all profile controls invoke a clipped layer and obey pixel budgets',()=>{
  for (const key of ['outdoor','river','woodland','atlas','cave','inn']) {
    const s = mount(key)
    s.step(0)
    assert.equal(s.canvas.style.top,'12px')
    assert.equal(s.canvas.style.left,'20px')
    assert.equal(s.canvas.style.width,'1100px')
    assert.equal(s.canvas.style.height,'848px')
    assert.ok(s.canvas.width*s.canvas.height<=1_600_000)
    assert.ok(s.fills.length>0)
    const exterior = !['cave','inn'].includes(key)
    assert.equal(Boolean(s.get('day')),exterior)
    if (exterior) {
      s.get('day').checked=true
      s.get('day').onchange()
    }
    s.get('quality').value = 'lite'
    s.get('quality').onchange()
    for (const effect of exterior?['rain','mist']:['dust','still']) {
      s.get('weather').value=effect
      s.get('weather').onchange()
      s.step(100)
      assert.equal(s.ticks.at(-1).weather,effect)
      assert.ok(s.canvas.width*s.canvas.height<=420_000)
    }
    s.api.pause()
    assert.equal(s.canvas.style.display,'none')
    assert.equal(s.pending.size,0)
    s.api.destroy()
  }
})
