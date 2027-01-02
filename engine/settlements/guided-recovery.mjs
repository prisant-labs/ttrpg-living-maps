// Node-only, local rehearsal. No campaign, player or presentation file reader.
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { open, route } from './model.mjs'
import { fromDistrict } from './district.mjs'
import { checkStudy, fitsStudy, preview, runtime } from './detail-edition.mjs'
import { length, sample } from './walk.mjs'

export const digest = text => createHash('sha256').update(text).digest('hex')
const json = JSON.stringify
const v1 = 'guided-visit/1'
const v2 = 'guided-visit/2'

// Only these fixed messages cross the host boundary. Reader errors may quote input.
export class RecoveryHold extends Error {}
export function requireRecovery(ok, reason) {
  if (!ok) throw new RecoveryHold(reason)
}

function parse(text, limit) {
  requireRecovery(typeof text === 'string' && Buffer.byteLength(text) <= limit &&
    text.isWellFormed(), 'Invalid or oversized input')
  return JSON.parse(text)
}

function exact(record, keys) {
  return record && Object.getPrototypeOf(record) === Object.prototype &&
    Object.keys(record).length === keys.length && keys.every(k => Object.hasOwn(record, k))
}

function readEdition(text) {
  const data = parse(text, 4000000)
  let family, study, losses = null
  if (Object.hasOwn(data, 'runtime')) {
    family = 'study'
    study = checkStudy(data)
  } else if (data.units === 'relative') {
    family = 'district'
    // fromDistrict intentionally tolerates drawing annotations. Never accept a
    // versioned envelope, a player export or an embedded visit as a drawing.
    const fields = ['units','width','height','name','revision','places','roads','cottages','fields','hills','groves']
    requireRecovery(exact(data, fields) || (exact(data, [...fields, 'notes']) &&
      typeof data.notes === 'string'), 'Unsupported drawing envelope')
    const allowed = ['id','name','kind','x','y','w','d','angle','label','roof','locked']
    requireRecovery(Array.isArray(data.places) && data.places.every(place =>
      Object.keys(place).every(key => allowed.includes(key))), 'Unsupported drawing annotations')
    const { world, report } = fromDistrict(data)
    const { omitted, roofApproximations } = report
    losses = { ...omitted, landmarks: omitted.landmarks.length,
      approximateRoofs: roofApproximations.length, notes: Object.hasOwn(data, 'notes'),
      omittedLocks: data.places.filter(p => p.locked && omitted.landmarks.includes(p.id)).length,
      terrain: 'flat', interiors: 'none', scale: 'illustrative' }
    study = preview(data)
    requireRecovery(isDeepStrictEqual(study.world, world), 'Projection changed')
  } else {
    family = 'settlement'
    study = preview(open(text))
  }
  requireRecovery(fitsStudy(study.world), 'Outside study budget')
  return { study, summary: { family, source: digest(text), runtime, losses,
    revision: family === 'district' ? data.revision : null } }
}

function uniqueSubset(ids, rows) {
  const valid = new Set(rows.map(row => row.id))
  return Array.isArray(ids) && ids.length <= rows.length &&
    new Set(ids).size === ids.length && ids.every(id => valid.has(id))
}

// Guided travel only. A closure that changes the chosen path, an unavailable
// destination or progress beyond the route must never silently move a party.
function replay(world, edition, text) {
  const record = parse(text, 512000)
  const shared = ['format','edition','party','known','blackout']
  const steps = ['target','closed','path','metres']
  const old = record.format === v1
  requireRecovery(old ? exact(record, [...shared, ...steps]) :
    record.format === v2 && exact(record, [...shared, 'journey','pose']) &&
    exact(record.journey, steps), 'Unsupported visit')
  requireRecovery(record.edition === edition, 'Stale visit edition')
  const { party, known, blackout } = record
  requireRecovery(typeof party === 'string' && /^[a-z0-9_-]{1,64}$/.test(party) &&
    typeof blackout === 'boolean' && uniqueSubset(known, world.nodes), 'Invalid party or disclosure')
  const { target, closed, path, metres } = old ? record : record.journey
  requireRecovery(world.targets.includes(target) && uniqueSubset(closed, world.edges),
    'Unknown destination or closure')
  const nodes = route(world, target, closed)
  requireRecovery(nodes.length >= 2 && isDeepStrictEqual(path, nodes.map(n => n.id)), 'Unresolved route')
  requireRecovery(Number.isFinite(metres) && metres >= 0 && metres <= length(nodes), 'Invalid progress')
  const pose = sample(nodes, metres)
  requireRecovery(old || isDeepStrictEqual(record.pose, pose), 'Stale saved position')
  return { format: v2, edition, party, known, blackout, journey: { target, closed, path, metres }, pose }
}

// Both passes use the owning readers. Reapplying to the output preserves its
// exact bytes, including whitespace on already current studies and visits.
export function planRecovery(sourceText, visitText = null) {
  try {
    const { study, summary } = readEdition(sourceText)
    const edition = summary.family === 'study' ? sourceText : json(study)
    const reopened = checkStudy(parse(edition, 4000000))
    requireRecovery(isDeepStrictEqual(study, reopened), 'Study changed on reopen')
    const target = digest(edition)
    let visit = null, replayed = false, before = null
    if (visitText !== null) {
      requireRecovery(summary.family !== 'district', 'Footprints cannot transfer visits')
      const state = replay(study.world, summary.source, visitText)
      before = JSON.parse(visitText).format
      const upgraded = { ...state, edition: target }
      visit = before === v2 && summary.source === target ? visitText : json(upgraded)
      requireRecovery(isDeepStrictEqual(replay(reopened.world, target, visit), upgraded),
        'Visit changed on replay')
      replayed = true
    }
    const report = { ...summary, target, visitSource: replayed ? digest(visitText) : null,
      visitTarget: replayed ? digest(visit) : null,
      diff: {
        edition: { from: summary.family, to: runtime, changed: summary.source !== target },
        geography: summary.losses ? 'footprints-only' : 'unchanged',
        retainedLocks: reopened.world.sites.filter(s => s.locked).length,
        visit: replayed ? { from: before, to: v2, changed: visit !== visitText,
          route: 'unchanged', pose: 'unchanged', disclosure: 'unchanged' } : null
      }, replayed, fallback: 'Retain the original edition and visit together.' }
    return { report, edition, visit }
  } catch (error) {
    if (error instanceof RecoveryHold) throw error
    throw new RecoveryHold('Unsupported or invalid recovery input')
  }
}

export function inspectEdition(text) {
  return planRecovery(text).report
}

// The eligibility registry accepts a single text input. Use an explicit
// synthetic pair so eligibility never assumes a visit from a survey alone.
export function inspectVisit(text) {
  try {
    const pair = parse(text, 12000000)
    requireRecovery(exact(pair, ['edition','visit']) && typeof pair.visit === 'string',
      'Expected an isolated guided visit pair')
    return planRecovery(pair.edition, pair.visit).report
  } catch (error) {
    if (error instanceof RecoveryHold) throw error
    throw new RecoveryHold('Invalid visit pair')
  }
}
