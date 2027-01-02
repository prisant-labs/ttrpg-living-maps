// A passage joins two local frames by identity. Coordinates never cross a frame.
const id = s => typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(s)
function requireValue(ok) {
  if (!ok) throw Error('Invalid or stale passage. Keep the current visit.')
}
function endpoint(p, other) {
  requireValue(p && other && [p.site, p.id, p.edition, p.floor].every(id) &&
    p.reverse === 'both' && p.visibility === 'arrival' && p.site !== other.site &&
    p.target === other.id && p.to === other.site && p.targetEdition === other.edition &&
    [p.x,p.y,p.bearing].every(Number.isFinite) && p.bearing >= 0 && p.bearing < 360 &&
    ['ft','m'].includes(p.units) && ['reference','proposal','measured'].includes(p.scale))
  const {site,id:anchor,edition,floor,x,y,bearing,units,scale} = p
  return Object.freeze({site,id:anchor,edition,floor,x,y,bearing,units,scale})
}

const reviewed=new WeakSet()
export function readPassage(a,b) {
  const pair=Object.freeze([endpoint(a,b),endpoint(b,a)])
  reviewed.add(pair)
  return pair
}

// Revisions are the host's opaque, immutable save identities. Never put a
// visit, room key, note, player image or arbitrary extension into a ticket.
export function passageTicket(pair, {from,party,nonce,sourceRevision,targetRevision,atDoor,closed,blocked}) {
  requireValue(reviewed.has(pair) && [from,party,nonce,sourceRevision,targetRevision].every(id) &&
    atDoor === true && closed === false && blocked === false)
  const start=pair.find(p=>p.site===from), end=pair.find(p=>p.site!==from)
  requireValue(start && end)
  return Object.freeze({version:1,party,nonce,start,end,sourceRevision,targetRevision})
}

export function receivePassage(pair,ticket,{to,party,nonce,sourceRevision,targetRevision,pending}) {
  requireValue(pending === true && ticket?.version === 1 && ticket.end?.site === to)
  const expected=passageTicket(pair,{from:ticket.start?.site,party,nonce,sourceRevision,targetRevision,
    atDoor:true,closed:false,blocked:false})
  requireValue(JSON.stringify(expected) === JSON.stringify(ticket))
  return expected.end
}
