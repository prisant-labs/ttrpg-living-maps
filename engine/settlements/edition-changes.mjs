import {validate, edit, save} from './model.mjs'

// Editions are detached working copies. Receipts contain the complete private
// input and prove consistency only. They are neither signatures nor player data.
function check(ok, message) {
  if (!ok) throw new TypeError(message)
}
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const revision = n => Number.isSafeInteger(n) && n >= 1
const copy = value => JSON.parse(JSON.stringify(value))

// Keep the historical lexical sort even for integer-like extension keys.
// Inspect descriptors before reading values so accessors cannot affect a replay.
function canonical(value, seen = new Set()) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string' ||
      (Number.isFinite(value) && !Object.is(value,-0))) return JSON.stringify(value)
  check(typeof value === 'object' && !seen.has(value) && seen.size < 96,'Expected portable JSON')
  const array = Array.isArray(value), proto = Object.getPrototypeOf(value)
  const keys = Object.keys(value)
  check((array ? proto === Array.prototype : proto === Object.prototype || proto === null) &&
    Reflect.ownKeys(value).length === keys.length + Number(array) &&
    (!array || keys.length === value.length),'Expected portable JSON')
  seen.add(value)
  const fields = (array ? keys : keys.sort()).map((name,i) => {
    const d = Object.getOwnPropertyDescriptor(value,name)
    check(Object.hasOwn(d,'value') && (!array || name === String(i)),'Expected portable JSON')
    return (array ? '' : JSON.stringify(name)+':') + canonical(d.value,seen)
  })
  seen.delete(value)
  return array ? '['+fields.join(',')+']' : '{'+fields.join(',')+'}'
}

export function edition(world, number = 1) {
  canonical(world)
  save(world)
  check(revision(number),'Invalid edition revision')
  return {revision:number, world:copy(world)}
}

function checked(current) {
  const source = canonical(current)
  check(object(current) && Object.keys(current).length === 2 && revision(current.revision),
    'Invalid edition')
  save(current.world)
  return source
}

function change(current, site, after) {
  check(revision(current.revision+1),'Revision exhausted')
  return {revision:current.revision+1,world:edit(current.world,site,{roof:after})}
}

export function proposeRoof(current, site, after) {
  const source = checked(current)
  const before = current.world.sites.find(s=>s.id===site)?.roof
  check(before && before !== after,'Unknown site or unchanged roof')
  const result = canonical(change(current,site,after))
  return {kind:'settlement-roof/v1',key:current.world.id,site,revision:current.revision,
    before,after,source,result}
}

function replay(current, receipt, reverse) {
  const source = checked(current), proof = canonical(receipt)
  check(object(receipt) && receipt.kind === 'settlement-roof/v1' &&
    receipt.key === current.world.id && revision(receipt.revision) &&
    receipt.revision + Number(reverse) === current.revision,'Wrong settlement or stale revision')
  check((reverse ? receipt.result : receipt.source) === source,'Stale source or edited result')
  const base = reverse ? {revision:receipt.revision,
    world:edit(current.world,receipt.site,{roof:receipt.before})} : current
  check(canonical(proposeRoof(base,receipt.site,receipt.after)) === proof,'Malformed receipt')
  return reverse ? base : change(base,receipt.site,receipt.after)
}

export const applyRoof = (current, receipt) => replay(current,receipt,false)
export const undoRoof = (current, receipt) => replay(current,receipt,true)

function rename(row, from, to) {
  check(object(row) && Object.hasOwn(row,from) && !Object.hasOwn(row,to),
    'Missing '+from+' or conflicting '+to)
  return Object.fromEntries(Object.entries(row).map(([key,v])=>[key===from ? to : key,v]))
}

// Supply the existing projection reader. Its first-revision gate stays intact.
// Keep extension fields on the raw source, separate from the editable model.
export function portEditions(fromPort) {
  check(typeof fromPort === 'function','Expected a port reader')
  function admit(city) {
    canonical(city)
    check(city.revision === 1 && (!Object.hasOwn(city,'formatVersion') || city.formatVersion === 2),
      'Expected a first-revision survey')
    const survey = validate(fromPort(copy(city)))
    check(survey.id === city.key && survey.sites.length === city.sites.length &&
      city.sites.every(s=>['verdigris','clay'].includes(s.roof) &&
        survey.sites.some(t=>t.id===s.id && t.roof===s.roof)),'Incompatible port survey')
    return survey
  }
  function legacy(city) {
    admit(city)
    // No marker in this old format can remember an explicit current marker.
    check(!Object.hasOwn(city,'formatVersion'),'Downgrade would discard format marker')
    const old = rename(copy(city),'route','walk')
    old.sites = old.sites.map(s=>rename(s,'roof','roofMaterial'))
    old.formatVersion = 1
    return old
  }
  function previewMigration(old) {
    canonical(old)
    check(object(old) && old.formatVersion === 1 && Array.isArray(old.sites),
      'Expected a legacy port')
    const city = rename(copy(old),'walk','route')
    delete city.formatVersion
    city.sites = city.sites.map(s=>rename(s,'roofMaterial','roof'))
    admit(city)
    return {from:1,to:2,changes:['walk → route',city.sites.length+' × roofMaterial → roof'],city}
  }
  function migrate(old) { return previewMigration(old).city }
  function rejectMigration(old) { previewMigration(old); return copy(old) }
  function rollbackMigration(current,old) {
    check(canonical(current) === canonical(migrate(old)),'Migration result changed')
    return copy(old)
  }

  // Replay historical receipts against one admitted source. Later revisions
  // are archival copies only. They cannot enter the projection reader.
  function open(source) {
    admit(source)
    const initial = copy(source), id = initial.door.site
    const inn = city => city.sites.find(site=>site.id===id)
    const original = inn(initial).roof
    const alternate = original === 'clay' ? 'verdigris' : 'clay'
    function verify(city) {
      const body = canonical(city)
      check(revision(city.revision),'Invalid port revision')
      const expected = copy(initial)
      expected.revision = city.revision
      inn(expected).roof = city.revision%2 ? original : alternate
      check(body === canonical(expected),'Stale source or changed port')
      return body
    }
    function propose(city,after) {
      const source = verify(city), before = inn(city).roof
      check(revision(city.revision+1) && [original,alternate].includes(after) &&
        before !== after,'Invalid port roof change')
      return {kind:'inn-roof/v1',key:city.key,site:id,revision:city.revision,before,after,source}
    }
    function replay(city,receipt,reverse) {
      verify(city)
      const proof = canonical(receipt)
      check(object(receipt) && revision(receipt.revision) &&
        receipt.revision + Number(reverse) === city.revision,'Stale revision')
      const next = copy(city)
      if (reverse) {
        next.revision--
        inn(next).roof = receipt.before
      }
      check(proof === canonical(propose(next,receipt.after)),'Invalid port receipt')
      if (!reverse) {
        next.revision++
        inn(next).roof = receipt.after
      }
      return next
    }
    return {propose,apply:(city,r)=>replay(city,r,false),undo:(city,r)=>replay(city,r,true)}
  }
  return {legacy,previewMigration,migrate,rejectMigration,rollbackMigration,open}
}
