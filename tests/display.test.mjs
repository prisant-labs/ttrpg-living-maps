import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brushPoint, playerOutput, replay } from '../engine/presentation/display.mjs'

function makePopup() {
  const frames = []
  const ctx = {
    fillRect(...args) { frames.push([this.fillStyle, ...args]) },
    drawImage(...args) { frames.push(['paint', ...args]) }
  }
  const doc = {
    body: {
      style: {},
      replaceChildren(canvas) { this.firstElementChild = canvas }
    },
    createElement(type) {
      assert.equal(type, 'canvas')
      return {style:{}, getContext:() => ctx}
    }
  }
  return {
    frames, document:doc, closed:false, opener:'private',
    close() { this.closed = true },
    addEventListener(name, callback) { this[name] = callback }
  }
}

test('opening is black, edits wait for send and ending blanks before closing', () => {
  const stage = {width:1100, height:850}
  const out = playerOutput(stage)
  const popup = makePopup()
  assert.equal(out.open(null), false)
  assert.equal(out.send(), false)
  assert.ok(out.open(popup))
  const black = ['#000',0,0,1100,850]
  assert.deepEqual(popup.frames, [black])
  assert.equal(popup.opener, null)
  assert.equal(popup.document.title, 'Player display')
  assert.ok(out.send())
  assert.deepEqual(popup.frames, [black,black,['paint',stage,0,0]])
  assert.ok(out.black())
  assert.deepEqual(popup.frames.at(-1), black)
  assert.ok(out.send())
  out.close()
  assert.deepEqual(popup.frames.at(-1), black)
  assert.ok(popup.closed)
  assert.equal(out.ready(), false)
  assert.equal(out.send(), false)
})

test('a navigated, inaccessible or closed player window receives no more images', () => {
  for (const mutate of [
    p => { p.document = makePopup().document },
    p => { p.document.body.firstElementChild = {} },
    p => { p.closed = true },
    p => Object.defineProperty(p, 'document', {get(){ throw Error('inaccessible') }})
  ]) {
    const out = playerOutput({width:310, height:90})
    const popup = makePopup()
    out.open(popup)
    mutate(popup)
    assert.equal(out.send(), false)
    out.close()
    assert.deepEqual(popup.frames, [['#000',0,0,310,90]])
  }
})

test('a hidden player page loses its frame and cannot resume without a new audience', () => {
  const stage = {width:320, height:240}
  const out = playerOutput(stage)
  const popup = makePopup()
  out.open(popup)
  out.send()
  popup.pagehide()
  assert.deepEqual(popup.frames.at(-1), ['#000',0,0,320,240])
  assert.equal(out.ready(), false)
  assert.ok(out.open(makePopup()))
})

test('the brush uses local map pixels and rejects an excursion or collapsed layout', () => {
  const r = {left:25, top:60, width:200, height:100}
  assert.deepEqual(brushPoint(75,110,r,800,400), [200,200])
  assert.deepEqual(brushPoint(225,160,r,800,400), [800,400])
  assert.equal(brushPoint(23,110,r,800,400), null)
  assert.equal(brushPoint(225,Infinity,r,800,400), null)
  assert.equal(brushPoint(25,65,{...r,width:0},800,400), null)
})

test('undo reveals the preceding drawing and only its most recent party pin', () => {
  const history = [
    {tool:'unfog',points:[[50,10],[56,12]]},
    {tool:'token',points:[[50,10]]},
    {tool:'ink',points:[[51,10]]},
    {tool:'token',points:[[52,10]]},
    {tool:'cover',points:[[52,10]]},
    {tool:'clear'}
  ]
  const render = () => {
    const steps = []
    replay(history, (stroke, start, end) => steps.push([stroke.tool, start, end]))
    return steps
  }
  assert.deepEqual(render(), [])
  history.pop()
  const drawn = render()
  assert.deepEqual(drawn.map(step => step[0]), ['unfog','unfog','ink','token','cover'])
  assert.deepEqual(drawn[1], ['unfog',[50,10],[56,12]])
  assert.deepEqual(drawn[3][2], [52,10])
  history.splice(-2)
  assert.deepEqual(render()[2][2], [50,10])
})
