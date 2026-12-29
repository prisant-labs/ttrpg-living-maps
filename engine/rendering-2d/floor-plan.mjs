import { clamp, rng } from '../generation/random.mjs'
import { toLocal } from '../geography/coordinates.mjs'
import { floorWalls } from '../geography/interiors.mjs'
import { floorLevel } from '../geography/travel.mjs'
import { drawCourts } from './skyline.mjs'

const ink = '#382b23', dark = '#183d38', paper = '#fff1ce', gold = '#edba56', muted = '#846039'
const palette = {
  gnomish: { trim: '#236265', cloth: '#af3e21', light: '#f6ba58' },
  elven:   { trim: '#155a55', cloth: '#a62446', light: '#95c6a7' },
  dwarven: { trim: '#8e3528', cloth: '#224e68', light: '#f0b574' },
  human:   { trim: '#245675', cloth: '#ad3826', light: '#f7c982' }
}

// Keep all drawing operations in local feet. The compass and walking
// marker rotate with the landmark, while the lettering stays upright.
export function floorPlan(canvas, b, level = 0, p = null) {
  const W = canvas.width, H = canvas.height
  if (!W || !H) return
  const g = canvas.getContext('2d')
  const { trim, cloth, light } = palette[b.tradition]
  const rand = rng(b.id + '/plan/' + level)
  const { stair, bay } = b
  const a = b.w / 2, c = b.d / 2
  const wing = b.wing && !level
  const back = c + (wing ? 12 : 0)
  const run = stair.foot - stair.head
  const side = Math.sign(stair.x)
  const left = stair.x - stair.width / 2, right = stair.x + stair.width / 2

  const wide = W / H >= 1.27
  const compact = !wide && (canvas.clientWidth || W) < 385
  const top = back + (wide ? 3.5 : compact ? 13 : 9) + (wing ? 3 : 0)
  const bottom = c + 6.6
  const mid = (bottom - top) / 2
  const span = level ? a : b.skyline?.extent ?? a
  const scale = Math.min(W / (span * 2 + (wide ? 26 : 6)), H / (top + bottom))
  const tx = W / 2 + (wide ? 9 * scale : 0)
  const tz = H / 2 - mid * scale
  const [px, pz] = p ? toLocal(b, p.x, p.z) : [Infinity, Infinity]
  const onStair = px >= left && px <= right && pz >= stair.head && pz <= stair.foot
  const inView = Math.abs(px) <= a && pz >= -c && pz <= c + 3.85
  const inWing = b.wing && Math.abs(px) <= 8 && pz < -c && pz >= -c - 12.5
  const inCourt = b.skyline?.courts?.some(q => Math.abs(px-q.x) <= q.w/2 && Math.abs(pz-q.z) <= q.d/2)
  const near = (inView || inWing || inCourt) && p.eye < b.base + 20
  const here = near && (onStair || floorLevel(b, p) === level)
  const type = Math.max(1.16, Math.min(1.52, 10 / scale))

  function finish(fill, edge, width) {
    if (fill) {
      g.fillStyle = fill
      g.fill()
    }
    if (edge) {
      g.lineWidth = width
      g.strokeStyle = edge
      g.stroke()
    }
  }
  function rect(x, z, w, d, fill, edge, width = .1) {
    g.beginPath()
    g.rect(x, z, w, d)
    finish(fill, edge, width)
  }
  function shape(points, fill, edge, width = .1) {
    g.beginPath()
    g.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i])
    if (fill) g.closePath()
    finish(fill, edge, width)
  }
  function line(x, z, u, v, color, width = .1) {
    shape([[x, z], [u, v]], null, color, width)
  }
  function dot(x, z, r, fill, edge, width = .1) {
    g.beginPath()
    g.arc(x, z, r, 0, Math.PI * 2)
    finish(fill, edge, width)
  }
  function diamond(x, z, r, fill, edge, width) {
    shape([[x-r, z], [x, z-r], [x+r, z], [x, z+r]], fill, edge, width)
  }
  function label(x, z, text, size, color, font = 'DM', max = 40) {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '700 ' + size + 'px ' + font + ',' + (font === 'EB' ? 'serif' : 'sans-serif')
    g.fillStyle = color
    g.fillText(text, x, z, max)
  }
  function badge(x, z, text, w = 6.7) {
    rect(x-w/2, z-1.08, w, 2.16, dark, paper)
    label(x, z+.05, text, type, paper, 'DM', w-.62)
  }

  function parchment() {
    const west = -tx / scale, north = -tz / scale
    const east = (W-tx) / scale, south = (H-tz) / scale
    const wash = g.createLinearGradient(west, north, east, south)
    wash.addColorStop(0, '#ecd7a7')
    wash.addColorStop(.45, '#fff3d5')
    wash.addColorStop(1, '#ebcd94')
    rect(west, north, east-west, south-north, wash)
    for (let x = Math.ceil(west/5)*5; x < east; x += 5) {
      for (let z = Math.ceil(north/5)*5; z < south; z += 5) {
        line(x-.24, z, x+.24, z, '#82602c42', .065)
        line(x, z-.24, x, z+.24, '#82602c42', .065)
      }
    }
    for (let i = 0; i < 1450; i++) {
      g.fillStyle = i%3 ? '#77492121' : '#fffbef80'
      g.fillRect(rand.range(west,east), rand.range(north,south), rand.range(.04,.35), .044)
    }
    for (const t of [.42,.66]) rect(west+t, north+t, east-west-2*t, south-north-2*t, null, '#85623994', .062)
    for (const x of [west+.65, east-.65]) {
      for (const z of [north+.65, south-.65]) diamond(x, z, .31, trim, muted, .075)
    }
  }

  function deck(half, start, end) {
    rect(-half+.14, start+.42, 2*half+.85, end-start+.88, '#52351c40')
    const colors = b.tradition === 'dwarven'
      ? ['#d6b78a', '#e0bf8f', '#d3a876', '#dbb47d']
      : ['#deb16f', '#e5bc7b', '#ddae6c', '#edc78b']
    for (let z = start; z < end; z++) {
      let x = -half
      while (x < half) {
        const w = Math.min(half-x, rand.range(5.6,12))
        rect(x, z, w, 1, rand.pick(colors), '#9b6e41', .055)
        line(x+.08, z+.12, x+w-.09, z+.12, '#fff4c070', .072)
        if (w > 1) for (let j = 0; j < 4; j++) {
          const u = x+rand.range(.1,w-.84), v = z+rand.range(.18,.9)
          line(u, v, u+rand.range(.12,.74), v, '#91623844', .046)
        }
        x += w
      }
    }
  }

  function rug(x, z, w, d) {
    const l = x-w/2, t = z-d/2
    for (const end of [t,t+d]) {
      for (let j = .21; j < w; j += .34) line(l+j, end-.2, l+j, end+.2, paper, .11)
    }
    rect(l, t, w, d, cloth, ink)
    rect(l+.32, t+.32, w-.64, d-.64, null, gold)
    for (const i of [-1,0,1]) {
      const v = z+i*d*.26
      for (const [r,color] of [[1,paper],[.79,trim],[.4,gold]]) {
        const dx = w*.35*r, dz = d*.116*r
        shape([[x-dx,v],[x,v-dz],[x+dx,v],[x,v+dz]], color)
      }
    }
  }

  function furnishings() {
    if (level) {
      rug(0, c-8.28, 7.32, 12.5)
      const end = Math.abs(stair.x) + stair.width/2
      const start = side > 0 ? -2 : -end
      rect(start, -13, end+2, 3.52, trim, ink)
      rect(start+.08, -12.74, end+1.84, 3, null, gold)
      for (let x = 0; x < Math.abs(stair.x); x += 2.66) {
        shape([[side*(x+1.14),-12.06],[side*(x+.21),-11.24],[side*(x+1.14),-10.42]], null, paper, .28)
      }
    } else {
      rug(bay, c-4.08, 4.6, 7.11)
      if (wing) rug(0, -c-6, 4.75, 10)
      for (let j = 0; j < 3; j++) {
        const z = c-3.72+j*.78, x = stair.x
        shape([[x-.9,z],[x,z-.63],[x+.9,z]], gold, muted, .09)
      }
    }
    const center = level ? 0 : -.8*side
    rect(center-6.5, 2.42, 13, 3.23, trim, ink, .12)
    rect(center-6.32, 2.6, 12.64, 2.87, null, gold, .088)
    for (const s of [-1,1]) diamond(center+s*5.75, 4.03, .26, light)
    label(center, 4.14, level ? 'Bedchamber' : 'Common room', Math.max(1.59,type*1.26), paper, 'EB', 10.25)
    for (const f of b.furniture) if (f.level === level) fixture(f)
  }

  function fixture({x,z,w,d,kind}) {
    const l = x-w/2, t = z-d/2
    rect(l+.17, t+.2, w, d, '#4c2d1e50')
    rect(l, t, w, d, '#a96537', ink, .18)
    rect(l+.23, t+.23, w-.46, d-.46, '#c18948', ink, .07)
    if (kind === 'hearth') {
      rect(l, t, w, d, '#644431', ink, .16)
      const brick = side === 1 ? l : l+w-1.2
      for (let i = 0; i < 7; i++) rect(brick, t+i, 1.2, .97, rand.pick(['#b59572','#ac825e','#d1b489']), ink, .09)
      for (const u of [t,t+d-1]) rect(l, u, w, 1, '#b89c77', ink)
      for (let i = -1; i <= 1; i++) {
        dot(x+.49*side, z+1.14*i, .76, '#ed5c21')
        diamond(x+.5*side, z+1.14*i, .5, '#ffda69')
        dot(x+.6*side, z+1.14*i, .18, '#fff2a8')
      }
    } else if (kind === 'table') {
      for (let i = 1; i < 5; i++) line(l+.26, t+i*d/5, l+w-.26, t+i*d/5, '#874720', .08)
      rect(x-.63, t+.1, 1.26, d-.2, cloth, ink)
      for (const col of [-1,1]) for (const row of [-1,1]) {
        dot(x+col*1.49, z+1.69*row, .66, paper, ink)
        dot(x+col*1.49, z+1.69*row, .4, '#dda25f', muted, .068)
        dot(x+col*1.49, z+2.63*row, .26, ink, gold)
      }
      dot(x, z, .56, '#713b27', gold)
      for (let i = 0; i < 3; i++) dot(x+.26*Math.cos(2.09*i), z+.26*Math.sin(2.09*i), .22, i ? '#e39b26' : '#bc4230')
    } else if (kind === 'counter') {
      rect(l+.21, t+.22, w-.42, .88, '#684123')
      for (let j = -2; j <= 2; j++) {
        dot(x+j*.98, z-.78, .24, j%3 ? gold : trim, ink, .07)
        if (j !== 1) dot(x+j*.98, z+.86, .36, paper, ink)
      }
    } else if (kind === 'bed') {
      rect(l+.31, t+.35, w-.62, d-.7, paper, ink)
      for (const s of [-1,1]) rect(x+s*1.26-1.06, t+.67, 2.12, 1.55, '#fff7df', '#ad814f', .08)
      rect(l+.34, t+2.54, w-.68, d-2.9, cloth, ink, .08)
      rect(l+.34, t+2.54, w-.68, .68, light, ink, .08)
      for (let i = -1; i <= 1; i++) diamond(x+1.42*i, z+1.17, .63, i ? light : gold)
      line(l+.4, t+d-.87, l+w-.4, t+d-.87, gold, .12)
    } else if (kind === 'desk') {
      rect(x-1.68, z-1.12, 3.36, 2.24, paper, muted, .09)
      shape(Array.from({length:12}, (_,j) => [x-1.42+j*.26,z+.48*Math.sin(j*.71)]), null, trim, .11)
      rect(x-2.7, z-.89, 1.06, 1.78, cloth, ink, .08)
      dot(x+2.09, z, .41, ink, gold, .11)
      shape([[x+2.09,z],[x+2.68,z-.95],[x+2.61,z-.32]], paper, ink, .07)
    } else if (kind === 'chest') {
      for (const s of [-1,1]) rect(x+s*w*.28-.18, t, .36, d, ink)
      rect(x-.4, z-.38, .8, .76, gold, ink, .11)
      dot(x, z, .12, ink)
    }
  }

  function drawStair() {
    const x = stair.x
    rect(left, stair.head, stair.width, run, ink)
    for (let i = 0; i < stair.count; i++) {
      const z = stair.head+i*run/stair.count
      rect(left+.23, z, stair.width-.46, run/stair.count, '#dba869', ink, .08)
      rect(x-1.45, z, 2.9, run/stair.count, cloth)
      rect(left+.23, z, stair.width-.46, run/stair.count, 'rgba(45,24,16,'+(.58*i/stair.count)+')')
      line(left+.24, z+.13, right-.24, z+.13, '#f6d298', .096)
    }
    for (const u of [left,right]) {
      line(u, stair.foot, u, stair.head, ink, .39)
      line(u-.06, stair.foot, u-.06, stair.head, gold)
      for (const z of [stair.foot,stair.head]) rect(u-.31, z-.31, .62, .62, gold, ink, .17)
    }
    const stop = level ? stair.foot : stair.head
    line(left, stop, right, stop, ink, .3)
    const tip = level ? stair.foot-1 : stair.head+1, sign = level ? 1 : -1
    const arrow = [[x-1.05,tip-1.62*sign],[x,tip],[x+1.05,tip-1.62*sign]]
    for (const [color,width] of [[ink,.57],[paper,.26]]) {
      line(x, tip, x, level ? stair.head+1 : stair.foot-1, color, width)
      shape(arrow, null, color, width)
    }
    badge(x, (stair.foot+stair.head)/2, level ? 'DOWN' : 'UP', 4)
  }

  function sash(x, z, w, vertical = false) {
    const pane = (u,v,d,h,color,edge) => vertical
      ? rect(x+v, z+u, h, d, color, edge)
      : rect(x+u, z+v, d, h, color, edge)
    pane(-w/2, -.38, w, .76, '#f6cd7d', ink)
    pane(-w/2+.09, -.12, w-.18, .22, paper)
    pane(-.08, -.44, .16, .88, ink)
  }

  function structure() {
    for (const [x,z,u,v] of floorWalls(b, level)) {
      line(x,z,u,v, ink, 1.03)
      line(x,z,u,v, '#79502d', .62)
      line(x-.12,z-.12,u-.12,v-.12, '#e6bc75', .115)
    }
    for (const s of [-1,1]) {
      sash(s*(a-5), -c, 3.5)
      sash(a*s, -c+5, 3.5, true)
      if (level || b.skyline?.gate?.side !== s) sash(a*s, c-5, 3.5, true)
      if (wing) sash(8*s, -c-6, 3.5, true)
      for (const z of [-c,c]) {
        rect(a*s-.66, z-.66, 1.32, 1.32, trim, ink, .14)
        diamond(a*s, z, .44, gold, ink)
      }
    }
    if (level) {
      rect(-5, c-.38, 10, .76, '#92d7d7', ink, .11)
      for (let x = -5; x <= 5; x += 2.5) line(x, c-.48, x, c+.48, ink, .14)
      for (const x of [-9,9]) sash(x, c, 3.3)
      badge(0, c+2.5, 'WINDOW', 7.4)
      return
    }
    const gate = b.skyline?.gate
    if (gate) {
      const { x, z, width, side } = gate
      rect(x-.55,z-width/2+.34,1.1,width-.68,'#d39445',muted)
      for (const s of [-1,1]) rect(x-.63,z+s*width/2-.4,1.26,.8,gold,ink,.15)
      for (const [col,t] of [[paper,.6],[trim,.29]]) {
        line(x+2.66*side,z,x-1.52*side,z,col,t)
        shape([[x+.98*side,z-1],[x+2.66*side,z],[x+.98*side,z+1]], null, col, t)
      }
    }
    for (const u of [-7,0,7]) if (u !== bay) sash(u, c, 3.6)
    rect(bay-5, c+.5, 10, 3, '#c29462', muted, .15)
    for (let i = 1; i <= 4; i++) line(bay-4.96, c+.5+i*.6, bay+4.96, c+.5+i*.6, '#805134', .07)
    for (const x of [bay-3,bay+3]) rect(x-.4, c-.63, .8, 1.26, gold, ink, .15)
    const atDoor = here && Math.abs(px-bay) < 5.2 && pz > c-.65
    if (!here || Math.abs(px-bay) > 2.6 || pz < c-4.5) {
      for (const [col,t] of [[paper,.64],[trim,.32]]) {
        line(bay, c+1.33, bay, c-2.65, col, t)
        shape([[bay-1,c-1.32],[bay,c-2.65],[bay+1,c-1.32]], null, col, t)
      }
    }
    badge(bay, atDoor ? (pz > c+1 ? c-2 : c+4.05) : c+2.48, 'ENTRY')
    if (wing) {
      for (const z of [-c,-back]) for (const x of [-3,3]) rect(x-.4, z-.63, .8, 1.26, gold, ink, .15)
      if (!here || Math.abs(px) > 2.6 || pz > -back+4.5) {
        for (const [color,width] of [[paper,.64],[trim,.32]]) {
          line(0, -back+2.5, 0, -back-.96, color, width)
          shape([[-.96,-back+.35],[0,-back-.96],[.96,-back+.35]], null, color, width)
        }
      }
      badge(0, -back-2.92, 'REAR EXIT', 9.2)
    }
  }

  function compass() {
    rect(-a,c+2.9,5,.46,ink,ink,.095)
    rect(-a,c+2.9,2.5,.46,paper,ink,.095)
    label(-a+2.5,c+2,'5 ft',type,dark)
    const x = a-1.68, z = c+3.79
    label(x-1.94*Math.sin(b.turn), z-1.94*Math.cos(b.turn), 'N', type, dark)
    g.save()
    g.translate(x,z)
    g.rotate(-b.turn)
    shape([[0,-1.25],[-.91,1.18],[0,.75],[.91,1.18]], trim, ink, .11)
    shape([[0,-1.16],[0,.68],[.77,1.05]], paper)
    g.restore()
  }

  function key() {
    const place = b.tradition.toUpperCase()
    const cut = level ? 'LOFT' : 'GROUND FLOOR'
    if (!wide) {
      const topText = -back - (wing ? 3 : 0)
      label(0, topText-5.96, b.name, 2.55, dark, 'EB', b.w)
      label(0, topText-3.05, place+'  ·  '+cut, type, trim, 'DM', b.w)
      return
    }
    g.save()
    g.translate(-span-11.2, mid)
    line(9,-14.24,9,15.98,'#986537',.08)
    for (const z of [-14.24,15.98]) diamond(9,z,.32,trim)
    label(0,-13,place,1.09,trim)
    label(0,-10.43,b.name,2.47,dark,'EB',15.63)
    line(-6,-8.6,6,-8.6,muted,.065)
    diamond(0,-8.6,.38,gold,muted,.075)
    rect(-6.7,-7.42,13.4,2.54,trim)
    label(0,-6,cut,1.17,paper,'DM',12)
    label(0,-3.07,level ? 'Cross the landing' : 'As you enter, turn',1.11,dark)
    label(0,-1.51,level ? 'to the front window.' : (side > 0 ? 'right' : 'left')+' for the stair.',1.11,dark)
    const k = 14.2/(run+8), x0 = -run*k/2, z0 = 8.4
    const high = z0-stair.rise*k
    line(x0-4*k,z0,x0,z0,trim,.29)
    line(x0+run*k,high,x0+(run+4)*k,high,trim,.29)
    const pts = [[x0,z0]]
    for (let i = 0; i < stair.count; i++) {
      const x = x0+i*run*k/stair.count, z = z0-(i+1)*stair.rise*k/stair.count
      pts.push([x,z],[x+run*k/stair.count,z])
    }
    shape([...pts,[x0+run*k,z0]],'#ac7f484f')
    shape(pts,null,ink,.12)
    if (near) {
      const t = clamp((p.eye-b.base-5.5)/stair.rise)
      const x = x0+(onStair ? t*run : t<.5 ? -2 : run+2)*k, z = z0-k*t*stair.rise
      line(x,z,x,z-.9,'#aa2e23',.14)
      dot(x,z-1.13,.39,'#ad241d',paper,.11)
    }
    label(0,10.41,stair.count+' treads · '+stair.rise+' ft rise',1.08,dark)
    const exits = b.skyline?.gate ? (wing ? 'Three exits' : 'Two exits') : wing ? 'Two exits' : '6 ft entrance'
    const info = here ? 'Your position' : near ? 'On the other floor' : level ? 'Front window' : exits
    label(0,14.25,info,1.19,trim)
    g.restore()
  }

  g.save()
  g.setTransform(scale,0,0,scale,tx,tz)
  g.lineCap = g.lineJoin = 'round'
  parchment()
  if (!level && b.skyline) drawCourts(g, b)
  if (wing) deck(8,-back,-c)
  deck(a,-c,c)
  furnishings()
  drawStair()
  structure()
  compass()
  key()
  if (here) {
    g.save()
    g.translate(px,pz)
    g.rotate((p.yaw || 0)-b.turn)
    const marker = [[0,-1.71],[1.11,1.06],[0,.61],[-1.11,1.06]]
    shape(marker,'#b6241c',ink,.51)
    shape(marker,'#c51f19','#fffdf0',.29)
    g.restore()
  }
  g.restore()
}
