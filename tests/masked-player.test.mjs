import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { angledHall } from '../examples/angled-hall.mjs'
import { validate } from '../engine/settlements/model.mjs'
import { createMaskedPlayer } from '../engine/presentation/masked-player.mjs'

// No browser and no shared graphics. Every submitted RGBA frame is retained.
function fixture(reduce = false, animation = true) {
  const view = new EventTarget(), doc = new EventTarget(), calls = [], frames = []
  const media = new EventTarget()
  media.matches = reduce
  doc.defaultView = view
  view.matchMedia = q => q.includes('reduce') ? media : new EventTarget()
  view.devicePixelRatio = 1
  if (animation) {
    view.requestAnimationFrame = cb => calls.push(cb)
    // Retain even cancelled callbacks so tests can deliver them late.
    view.cancelAnimationFrame = () => {}
  }
  class Canvas extends EventTarget {
    width = 100
    height = 80
    clientWidth = 100
    clientHeight = 80
    isConnected = true
    style = {}
    ownerDocument = doc
    data = new Uint8ClampedArray(this.width*this.height*4)
    ctx = {
      reset: () => this.data.fill(0),
      fillRect: () => { for (let i = 3; i < this.data.length; i+=4) this.data[i] = 255 },
      getImageData: () => ({ data: this.data.slice() }),
      createImageData: (w,h) => ({ data: new Uint8ClampedArray(w*h*4) }),
      putImageData: frame => { this.data.set(frame.data); frames.push(frame.data.slice()) }
    }
    getContext() { return this.ctx }
  }
  view.HTMLCanvasElement = Canvas
  const output = new Canvas(), image = new Canvas(), mask = new Canvas()
  output.data.fill(255)
  const player = createMaskedPlayer(output)
  mask.data.fill(255)
  image.data.fill(75)
  const packet = { image, mask, generation:1, motion:true, weather:'rain' }
  const black = () => {
    assert.equal(player.status().active,false)
    for (let k=0; k<output.data.length; k++)
      assert.equal(output.data[k], k%4 === 3 ? 255 : 0)
  }
  black()
  return { player, packet, calls, frames, doc, view, output, black, media }
}

const chalk = validate(JSON.parse(readFileSync(new URL('../examples/trindle-chalk.json',import.meta.url))))
for (const [world,id] of [[angledHall(),'guild'],[chalk,'skyloom']]) {
  test(world.name + ' • irregular reveal stays opaque and independent of hidden color', () => {
    const site = world.sites.find(s => s.id === id)
    const theta = (site.angle ?? 0)*Math.PI/180
    const a = fixture(), b = fixture()
    const visible = new Set()
    for (let p=0; p<8000; p++) {
      const pixelsPerMetre = 50 / Math.max(site.w,site.d)
      const x = (p%100-50)/pixelsPerMetre, z = (Math.floor(p/100)-40)/pixelsPerMetre
      const u = x*Math.cos(theta)+z*Math.sin(theta), v = -x*Math.sin(theta)+z*Math.cos(theta)
      if (Math.abs(u)<site.w/2 && Math.abs(v)<site.d/2 && (v>0 || u<1)) visible.add(p)
      else {
        a.packet.image.data.set([255,0,255,255],4*p)
        const edge = [[255,255,255,254],[254,255,255,255],[0,0,0,0]][p%3]
        for (const f of [a,b]) f.packet.mask.data.set(edge,4*p)
      }
    }
    assert.ok(visible.size>500 && visible.size<4000)
    for (const f of [a,b]) {
      assert.equal(f.player.send(f.packet),true)
      f.packet.mask.data.fill(255)
      f.packet.image.data.fill(f===a ? 0 : 255)
      for (let j=1; j<=12; j++) f.calls.shift()(j*53)
    }
    assert.equal(a.frames.length,13)
    assert.deepEqual(a.frames,b.frames)
    assert.notDeepEqual(a.frames[0],a.frames[3])
    for (const frame of a.frames) for (let p=0; p<8000; p++) {
      assert.equal(frame[4*p+3],255)
      if (!visible.has(p)) assert.equal(frame[4*p]|frame[4*p+1]|frame[4*p+2],0)
    }
  })
}

test('generation is monotone through failure, blackout, late frames and permanent disposal', () => {
  const {player,packet,black,calls,output} = fixture()
  assert.ok(player.send(packet))
  player.blackout()
  calls[0](200)
  black()
  assert.equal(player.send(packet),false)
  assert.ok(player.send({...packet,generation:3}))
  const sent = output.data.slice()
  calls[0](900)
  assert.deepEqual(output.data,sent)
  assert.equal(player.send({...packet,generation:2}),false)
  black()
  assert.equal(player.send({...packet,generation:4,mask:null}),false)
  assert.equal(player.send({...packet,generation:4}),false)
  assert.ok(player.send({...packet,generation:5}))
  player.dispose()
  for (const callback of calls.slice()) callback(1200)
  assert.equal(player.send({...packet,generation:6}),false)
  black()
})

test('reduced motion, explicit still and missing animation APIs keep the approved frozen still', () => {
  for (const [reduce,raf,motion] of [[true,true,true],[false,false,true],[false,true,false]]) {
    const {player,packet,calls,output} = fixture(reduce,raf)
    assert.ok(player.send({...packet,motion}))
    assert.deepEqual(player.status(),{active:true,animated:false,generation:1})
    assert.equal(calls.length,0)
    assert.deepEqual([...output.data.slice(0,4)],[22,22,22,255])
  }
})

test('bad input, mismatched dimensions and read or render failures black out immediately', () => {
  for (const corrupt of [
    f => { f.packet.mask.width-- }, f => { f.packet.image.height-- },
    f => { f.packet.image = f.output }, f => { f.packet.mask = f.packet.image },
    f => { f.packet.weather = 'unknown' }, f => { f.packet.motion = 'yes' },
    f => { f.packet.generation = Number.MAX_SAFE_INTEGER+1 },
    f => { f.packet.mask.ctx.getImageData = () => {throw Error()} },
    f => { f.output.ctx.putImageData = () => {throw Error()} },
    f => { f.doc.hidden = true }, f => { f.output.isConnected = false }
  ]) {
    const f = fixture()
    assert.ok(f.player.send(f.packet))
    f.packet.generation = 2
    corrupt(f)
    assert.equal(f.player.send(f.packet),false)
    f.black()
  }
})

test('visibility, resize, context, keyboard, device and disconnect holds never auto-resume', () => {
  for (const [target,name] of [['view','resize'],['view','offline'],['doc','freeze'],
    ['view','pagehide'],['doc','visibilitychange'],['output','contextlost'],
    ['output','contextrestored'],['media','change'],['view','keydown']]) {
    const f = fixture()
    assert.ok(f.player.send(f.packet))
    f[target].dispatchEvent(Object.assign(new Event(name),{key:'Escape'}))
    f.calls[0](100)
    f.black()
    assert.equal(f.player.send(f.packet),false)
  }
  for (const change of [f=>f.output.width++,f=>f.output.clientWidth--,
    f=>f.view.devicePixelRatio++,f=>{f.output.isConnected=false},
    f=>{f.output.ctx.putImageData=()=>{throw Error()}}]) {
    const f = fixture()
    assert.ok(f.player.send(f.packet))
    change(f)
    f.calls[0](100)
    f.black()
  }
})

test('loss keeps an independent opaque backing until an explicit new Send', () => {
  const { output, player, packet } = fixture()
  assert.ok(player.send(packet))
  output.ctx.isContextLost = () => true
  output.dispatchEvent(new Event('contextlost'))
  assert.equal(output.style.backgroundColor,'#000')
  assert.equal(output.style.filter,'brightness(0)')
  assert.notEqual(output.style.visibility,'hidden')
  assert.equal(player.status().active,false)
  output.ctx.isContextLost = () => false
  output.dispatchEvent(new Event('contextrestored'))
  assert.equal(output.style.filter,'brightness(0)')
  assert.equal(player.send(packet),false)
  assert.ok(player.send({...packet,generation:2}))
  assert.equal(output.style.filter,'none')
})

test('each static Send monitors its own screen density even after a move', () => {
  const f = fixture()
  let monitor
  f.view.matchMedia = query => {
    assert.ok(query.includes(f.view.devicePixelRatio+'dppx'))
    return monitor = new EventTarget()
  }
  for (const generation of [1,2,3]) {
    assert.ok(f.player.send({...f.packet,generation,motion:false}))
    f.view.devicePixelRatio++
    monitor.dispatchEvent(new Event('change'))
    assert.equal(f.output.style.filter,'brightness(0)')
    f.black()
  }
})
