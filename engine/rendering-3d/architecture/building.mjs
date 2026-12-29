import { Frame, pen } from '../kit.mjs'
import { crown } from './roof.mjs'
import { lamp, floors, furnish } from './rooms.mjs'
import { porch, balcony, trim, interior } from './details.mjs'
import { courtyard } from './courtyard.mjs'

const palettes = {
  gnomish: {
    gnome: true, frame: '#4d2930', dark: '#232135', wall: '#ffd785', metal: '#f9b442',
    light: '#fff2b9', accent: '#137074', cloth: '#b63725', floor: '#ad592b',
  },
  elven: {
    elf: true, frame: '#67342f', dark: '#351f2d', wall: '#f5d598', metal: '#ffc259',
    light: '#fff1bf', accent: '#0d6760', cloth: '#ae1f41', floor: '#ac5b32',
  },
  dwarven: {
    dwarf: true, frame: '#39303c', dark: '#1b2631', wall: '#b0947c', metal: '#ff9f45',
    light: '#ffe5ae', accent: '#963824', cloth: '#1c4f68', floor: '#915342',
  },
  human: {
    port: true, frame: '#573126', dark: '#2e2739', wall: '#ffedcb', metal: '#e8ab47',
    light: '#fff6d9', accent: '#245675', cloth: '#b83728', floor: '#b66a3e',
  },
}

// Horizontal dimensions are relative to the wall frame. Both the outer trim
// and the interior view use the actual openings left in the wall courses.
function window(t, p, x, y, width, height) {
  const { box, face, line } = t
  const edge = width / 2
  const top = y + height
  box(x, y - .28, 0, width + .88, .28, .96, p.frame)
  box(x, y - .12, 0, width + .94, .085, 1, p.metal)
  box(x, top, 0, width + .68, .26, .8, p.frame)
  for (const s of [-1, 1]) {
    box(x + s * (edge + .09), y, 0, .24, height, .69, p.frame)
    if (p.elf) {
      const elbow = [x + s * edge * .69, y + height * .76, 0]
      line([x + s * edge, y + height * .45, 0], elbow, .15, p.accent)
      line(elbow, [x, top, 0], .15, p.accent)
    } else if (p.dwarf) {
      line([x + s * edge, top - 1.68, 0], [x, top, 0], .22, p.metal)
    }
  }
  box(x, y, 0, .15, height, .19, p.frame)
  for (const tier of p.port ? [.34, .67] : [.48]) {
    box(x, y + tier * height, 0, width, .14, .21, p.frame)
  }
  face([[x-edge,y,0], [x+edge,y,0], [x+edge,top,0], [x-edge,top,0]], '#ffc770', 1.12, 'glass')
}

function passage(t, p, x) {
  const { box } = t
  box(x, 8.02, 0, 6.38, .56, .87, p.frame)
  box(x, 8.23, 0, 6.3, .12, .98, p.metal)
  for (const s of [-1, 1]) {
    const jamb = x + s * 3.31
    box(jamb, 0, 0, .6, 8.72, .86, p.frame)
    for (const side of [-.46, .46]) box(jamb, .22, side, .13, 8.2, .1, p.metal)
    for (const y of [.21, .66, 7.4, 7.94]) box(jamb, y, 0, .62, .18, 1.02, p.metal)
  }
  box(x, .08, 0, 6.4, .12, .65, p.metal)
}

// Subtract ordered, disjoint openings. Running the courses only between holes
// keeps panes, thresholds and sight lines clear on both sides of each wall.
function storey(t, p, span, floor, openings) {
  const { box } = t
  const panel = (left, right, low, high) => {
    if (right > left && high > low) box((left+right)/2, low, 0, right-left, high-low, .46, p.wall)
  }
  let cursor = -span / 2
  const ceiling = floor + 10
  for (const { x, width, start, height, kind } of openings) {
    const left = x - width / 2, right = x + width / 2
    const sill = floor + start
    panel(cursor, left, floor, ceiling)
    panel(left, right, floor, sill)
    panel(left, right, sill + height, ceiling)
    if (kind === 'passage') passage(t, p, x)
    if (kind === 'pane') window(t, p, x, sill, width, height)
    cursor = right
  }
  panel(cursor, span / 2, floor, ceiling)
  box(0, floor + 9.5, 0, span + .44, .5, .78, p.frame)
  box(0, floor + 9.83, 0, span + .52, .12, .81, p.metal)
  for (const side of [-1, 1]) box(side * (span/2 - .34), floor, 0, .64, 10, .69, p.frame)
}

const opening = x => ({ kind: 'passage', x, width: 6, start: 0, height: 8 })
const pane = (x, width = 3.5) => ({ kind: 'pane', x, width, start: 3, height: 4.36 })

function front(t, p, b) {
  const lower = [-7, 0, 7].map(x => x === b.bay ? opening(x) : pane(x, 3.6))
  const upper = [-9, 9].map(x => ({ ...pane(x, 3.3), start: 2, height: 5.82 }))
  const lookout = { x: 0, width: 10, height: 7, start: 2, kind: 'lookout' }
  storey(t, p, b.w, 0, lower)
  storey(t, p, b.w, 10, [upper[0], lookout, upper[1]])
  for (const s of [-1, 1]) {
    t.box(s * 5.26, 10, 0, .5, 9.8, .84, p.frame)
    t.box(s * 5.26, 10, 0, .12, 9.8, .92, p.metal)
  }
  t.box(0, 19.07, 0, 10.4, .52, .96, p.frame)
  t.box(0, 11.63, 0, 11.5, .33, 1.18, p.frame)
  t.box(0, 11.86, 0, 11.83, .1, 1.24, p.metal)
  porch(t, p, b)
  balcony(t, p)
  trim(t, p, b)
}

function flank(t, p, length, wingOpening, gate) {
  const panes = [pane(5 - length/2), pane(length/2 - 5)]
  for (const y of [0, 10]) {
    if (!y && gate) {
      // The local x axis points toward the rear on the right-hand flank.
      const door = opening(-gate.side*gate.z)
      const window = panes[gate.side > 0 ? 1 : 0]
      storey(t, p, length, 0, [door,window].sort((a,b) => a.x-b.x))
      continue
    }
    const holes = !y && wingOpening ? [panes[0], opening(0), panes[1]] : panes
    storey(t, p, length, y, holes)
    for (const side of [-1, 1]) {
      const post = side * 4.6
      t.box(post, y, 0, .52, 10, .78, p.frame)
      t.line([post, y + 6.8, 0], [post + side*2.65, y + 9.68, 0], .45, p.frame)
      if (!y && !wingOpening) {
        t.line([side*.1, .6, .26], [post, 8.9, .26], .32, p.frame)
      }
    }
  }
}

function rearWing(k, F, b, p) {
  const back = -b.d / 2
  const wing = F.at(0, back - 6)
  const end = pen(k, wing.at(0, -6, Math.PI))
  storey(end, p, 16, 0, [opening(0)])
  for (const side of [-1, 1]) {
    const t = pen(k, wing.at(8 * side, 0, -side * Math.PI/2))
    storey(t, p, 12, 0, [pane(0)])
    end.box(5.5 * side, 0, 0, .58, 10, .83, p.frame)
    end.box(3.91 * side, 6.8, .73, .08, 2.92, .08, p.dark)
    lamp(end, p, 3.91 * side, 6.45, .73, .58)
  }
  const { face, line, box } = pen(k, wing)
  box(0, 9.64, 0, 16, .35, 12, p.frame)
  const high = 10 + (p.elf ? 5 : p.port ? 4.3 : 2.7)
  for (const side of [-1, 1]) {
    for (const z of [-6, 6]) {
      face([[0,10,z], [side*8,10,z], [0,high,z]], p.wall)
    }
    const point = (i, z) => [side*i, high - i*(high-10)/8, z]
    for (let i = 0; i < 9; i++) {
      face([point(i,6), point(i+1,6), point(i+1,-7.5), point(i,-7.5)], b.roof, i%2 ? .85 : 1.07)
    }
    for (const z of [-7.5, -4, 0, 4]) line(point(0,z), point(9,z), .23, p.metal)
    line(point(9,-7.5), point(9,6), .45, p.frame)
  }
}

/** Append a furnished landmark to the scene's existing wood and glass batches.
 * Frame is the only local-to-world transform. Every opening is cut in geometry.
 */
export function buildLandmark(k, b) {
  const p = palettes[b.tradition]
  const frame = new Frame(b.origin[0], b.base, b.origin[1], b.turn)
  const t = pen(k, frame)
  front(pen(k, frame.at(0, b.d/2)), p, b)
  flank(pen(k, frame.at(0, -b.d/2, Math.PI)), p, b.w, b.wing)
  for (const s of [-1, 1]) {
    const gate = b.skyline?.gate
    flank(pen(k, frame.at(s*b.w/2, 0, -s*Math.PI/2)), p, b.d, false, gate?.side === s && gate)
  }
  if (b.wing) rearWing(k, frame, b, p)
  if (b.skyline) courtyard(t, p, b)
  crown(t, b, p)
  floors(t, b, p)
  furnish(t, b, p)
  interior(t, p, b)
}
