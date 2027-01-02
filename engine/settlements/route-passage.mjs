import {readPassage as endpoints} from './passage.mjs'
import {openingState} from './opening.mjs'
// A passage joins local frames by an explicit cut. Never project a camera or
// infer an entrance from a footprint. Hosts retain their own visit formats.
const requireValid = ok => {
  if (!ok) throw new Error('Invalid or stale passage. Keep the saved visits.')
}
const exact = (value, keys) => requireValid(value && typeof value === 'object' &&
  !Array.isArray(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key)))
const id = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(value)
const coordinate = n => Number.isFinite(n) && Math.abs(n) <= 1e7
const digest = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
const token = value => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value)

function checkEnd({portal: p, route, stair}) {
  exact(p, ['id','site','edition','floor','x','y','bearing','units','scale',
    'visibility','to','target','targetEdition','reverse'])
  requireValid(coordinate(p.x) && coordinate(p.y))
  // Route triples are [east, rise from the arrival floor, south].
  requireValid(Array.isArray(route) && route.length >= 2 && route.length <= 1024 &&
    route.every(point => Array.isArray(point) && point.length === 3 && point.every(coordinate)))
  let onRoute = false
  let climbed = false
  for (let i = 1; i < route.length; i++) {
    const [x,h,y] = route[i-1], [u,k,v] = route[i]
    const dx = u-x, dy = v-y, length2 = dx*dx + dy*dy
    requireValid(length2 > 0)
    if (h !== k) {
      requireValid(!climbed)
      exact(stair, ['from','to','segment','steps','rise'])
      requireValid(stair.from === p.floor && id(stair.to) && stair.to !== p.floor &&
        stair.segment === i-1 && Number.isSafeInteger(stair.steps) && stair.steps > 0 &&
        h === 0 && stair.rise === k)
      climbed = true
    } else if (h === 0) {
      const t = Math.max(0, Math.min(1, ((p.x-x)*dx + (p.y-y)*dy)/length2))
      if (Math.hypot(x+t*dx-p.x, y+t*dy-p.y) <= 1e-6) onRoute = true
    }
  }
  requireValid(onRoute && route[0][1] === 0 && (climbed || stair === null))
}

// Structural eligibility only. Pin reviewed source bytes independently.
// Keep the exact descriptor in receipts so a changed edition cannot resume.
export function readPassage(text) {
  requireValid(typeof text === 'string' && text.length <= 131072)
  const pair = JSON.parse(text)
  exact(pair, ['version','id','ends'])
  requireValid(pair.version === 1 && id(pair.id) && Array.isArray(pair.ends) && pair.ends.length === 2)
  for (const end of pair.ends) exact(end, ['portal','route','stair'])
  endpoints(...pair.ends.map(end=>end.portal))
  // Compare body dimensions only in the same unit at both measured doors.
  requireValid(pair.ends.every(({portal})=>portal.scale==='measured' &&
    portal.units===pair.ends[0].portal.units))
  pair.ends.forEach(checkEnd)
  return pair
}

// One record per party. The caller supplies opaque fingerprints of validated
// native saves, a fresh random nonce for each departure, and serialized writes.
// Only pending events may be redeemed. Never put the receipt in a URL.
export function readPassageVisit(pair, party, raw) {
  const contract = JSON.stringify(readPassage(JSON.stringify(pair)))
  requireValid(id(party))
  if (raw === null) return {version:1, contract, party, revision:0, phase:'home',
    visit:null, event:null, outside:null, inside:null}
  requireValid(typeof raw === 'string' && raw.length <= 280000)
  const r = JSON.parse(raw)
  exact(r, ['version','contract','party','revision','phase','visit','event','outside','inside'])
  requireValid(r.version === 1 && r.contract === contract && r.party === party &&
    Number.isSafeInteger(r.revision) && r.revision > 0 &&
    r.phase === ['home','entering','inside','leaving'][r.revision % 4] &&
    token(r.visit) && digest(r.outside) && digest(r.inside))
  if (r.phase === 'entering') requireValid(r.event === r.visit)
  else if (r.phase === 'leaving') requireValid(token(r.event) && r.event !== r.visit)
  else requireValid(r.event === null)
  return r
}

// The host must serialize writes and use the current endpoint observations.
// Visibility, position and clearance are checked on both legs, even on receive.
export function guardedPassage(pair, raw, action, observations) {
  requireValid(observations?.authorized === true && observations.routeClear === true)
  requireValid(observations.party===action.party && observations.revision===action.revision &&
    Array.isArray(observations.ends) && observations.ends.length===2)
  const [from,to]=observations.ends.map(e=>e.door)
  requireValid(from?.radius===to?.radius && from?.bodyHeight===to?.bodyHeight)
  const contract = readPassage(JSON.stringify(pair))
  for (const {portal:p} of contract.ends) {
    const end = observations.ends?.find(e=>e.site===p.site)
    requireValid(observations.ends.length===2 && end?.anchor === p.id &&
      end.floor===p.floor && end.edition===p.edition && end.units===p.units &&
      end.door?.atDoor === true && end.door.radius>0 && end.door.bodyHeight>0 &&
      openingState(end.door).canCross)
  }
  return advancePassage(contract,raw,action)
}

// Pure receipt reducer. It confers no authority to traverse.
export function advancePassage(pair, raw, action) {
  exact(action, ['party','revision','site','type','event','outside','inside'])
  const {party,revision,site,type,event,outside,inside} = action
  const state = readPassageVisit(pair, party, raw)
  const [home, away] = pair.ends.map(end => end.portal.site)
  requireValid(revision === state.revision && Number.isSafeInteger(revision+1) &&
    token(event) && digest(outside) && digest(inside))
  const next = {...state, revision:revision+1}
  if (type === 'enter') {
    requireValid(site === home && state.phase === 'home' && event !== state.visit)
    return {...next, phase:'entering', visit:event, event, outside, inside}
  }
  requireValid(state.outside === outside)
  if (type === 'leave') {
    requireValid(site === away && state.phase === 'inside' && event !== state.visit)
    return {...next, phase:'leaving', event, inside}
  }
  requireValid(type === 'receive' && state.event === event && state.inside === inside)
  if (state.phase === 'entering' && site === away) return {...next, phase:'inside', event:null}
  requireValid(state.phase === 'leaving' && site === home)
  return {...next, phase:'home', event:null}
}
