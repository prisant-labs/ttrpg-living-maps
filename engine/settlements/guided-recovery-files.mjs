// One local synthetic rehearsal per directory. No in-place updates, campaign
// lookups, storage adapters or player exports. All filenames are constants.
import { randomUUID } from 'node:crypto'
import { join, resolve } from 'node:path'
import { lstatSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { digest, planRecovery, RecoveryHold, requireRecovery } from './guided-recovery.mjs'

const json = JSON.stringify
const checkpoint = 'checkpoint', successor = 'successor'
const activation = 'simulated-activation', restoration = 'simulated-restore'

function read(root, name, optional = false) {
  let file = join(root, name)
  if (!name.endsWith('.json')) {
    const folder = lstatSync(file, { throwIfNoEntry: false })
    if (optional && !folder) return null
    requireRecovery(folder?.isDirectory(), 'Conflicting rehearsal record')
    file = join(file, 'record.json')
    optional = false
  }
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (optional && !stat) return null
  requireRecovery(stat?.isFile() && stat.size <= 12000000, 'Missing or unsafe rehearsal file')
  const bytes = readFileSync(file)
  const text = bytes.toString('utf8')
  requireRecovery(Buffer.from(text).equals(bytes), 'Invalid UTF-8')
  return text
}

function checkRoot(root) {
  const dir = resolve(root)
  requireRecovery(lstatSync(dir).isDirectory() &&
    json(JSON.parse(read(dir, 'recovery.json'))) === '{"format":"synthetic-recovery/1"}',
    'Choose an isolated synthetic rehearsal')
  return dir
}

function inputs(dir) {
  return { edition: read(dir, 'source.json'), visit: read(dir, 'visit.json', true) }
}

// Stage one complete record in a private directory on the same volume.
// Rename only into an absent location. Concurrent writers cannot replace a
// previously committed nonempty directory. Ignore orphaned .pending-* folders.
function publish(dir, name, text, recheck) {
  const prior = read(dir, name, true)
  if (prior !== null) {
    requireRecovery(prior === text, 'Conflicting rehearsal record')
    return
  }
  const tmp = '.pending-' + randomUUID()
  const path = join(dir, tmp)
  mkdirSync(path, { mode: 0o700 })
  writeFileSync(join(path, 'record.json'), text, { flag: 'wx', mode: 0o600, flush: true })
  for (let attempt=0; ; attempt++) {
    checkRoot(dir)
    requireRecovery(read(dir, tmp) === text, 'Incomplete staged record')
    recheck()
    requireRecovery(read(dir, name, true) === null, 'Conflicting rehearsal record')
    try { return renameSync(path, join(dir, name)) }
    catch (error) {
      if (attempt>=5 || !['EPERM','EBUSY'].includes(error.code)) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20*(attempt+1))
    }
  }
}

function prepare({ edition: source, visit: paused }) {
  const original = { edition: source, visit: paused }
  requireRecovery(paused === null || typeof paused === 'string', 'Invalid checkpoint visit')
  const { report, edition, visit } = planRecovery(original.edition, original.visit)
  const copy = digest(json(['copy/1', report]))
  const saved = json({ original, copy })
  const next = json({ edition, visit })
  const activate = digest(json(['simulate/1', copy, digest(next)]))
  const active = json({ activate, copy })
  const restore = digest(json(['restore/1', digest(active), digest(saved)]))
  return { report, saved, next, active, restored: json({ restore, copy }),
    copy, activate, restore }
}

function verify(dir, file, expected) {
  const text = read(dir, file, true)
  if (text === null) return false
  requireRecovery(text === expected, 'Changed rehearsal record')
  return true
}

// One-way decision log. A restore permanently supersedes the simulated switch.
// Read it independently of the successor so damaged copies cannot prevent rescue.
function state(dir) {
  const saved = read(dir, checkpoint, true)
  const plan = prepare(saved === null ? inputs(dir) : JSON.parse(saved).original)
  requireRecovery(saved === null || saved === plan.saved, 'Checkpoint mismatch')
  const active = verify(dir, activation, plan.active)
  const restored = verify(dir, restoration, plan.restored)
  requireRecovery((!active || (saved !== null && plan.report.replayed)) &&
    (!restored || active), 'Incomplete decision log')
  return { plan, saved, active, restored }
}

function unchanged(dir, plan) {
  requireRecovery(prepare(inputs(dir)).saved === plan.saved, 'Stale rehearsal inputs')
}

function ready(dir, plan) {
  requireRecovery(verify(dir, checkpoint, plan.saved) && verify(dir, successor, plan.next),
    'Complete and reopen the copy first')
  // Reopen the actual persisted pair through the target readers.
  const { edition, visit } = JSON.parse(read(dir, successor))
  const again = planRecovery(edition, visit)
  requireRecovery(json({ edition: again.edition, visit: again.visit }) === plan.next,
    'Successor failed replay')
}

function status(dir) {
  const { plan, saved, active, restored } = state(dir)
  const selected = restored ? 'restored' : active ? 'simulated-successor' : 'original'
  let copyState = 'missing'
  try {
    if (verify(dir, successor, plan.next)) copyState = saved ? 'verified' : 'invalid'
    else if (saved) copyState = 'incomplete'
  } catch {
    copyState = 'invalid'
  }
  return { selected, copyState, report: plan.report,
    ...(active && !restored ? { restoreApproval: plan.restore } : {}) }
}

function execute(dir, request) {
  const { action, approval } = request
  const write = ['copy','activate','restore'].includes(action)
  requireRecovery(Object.getPrototypeOf(request) === Object.prototype &&
    Object.hasOwn(request, 'action') && Object.keys(request).length === (write ? 2 : 1) &&
    (write ? Object.hasOwn(request, 'approval') : ['diff','replay','status'].includes(action)),
    'Unsupported request or missing approval')
  if (action === 'status') return status(dir)
  if (action === 'diff') {
    const plan = prepare(inputs(dir))
    return { report: plan.report, copyApproval: plan.copy }
  }

  const { plan, active, restored } = state(dir)
  if (write) requireRecovery(approval === plan[action], 'Missing or stale approval')
  if (action === 'restore') {
    requireRecovery(active, 'No simulated switch to restore')
    publish(dir, restoration, plan.restored, () => {
      requireRecovery(state(dir).active && verify(dir, checkpoint, plan.saved), 'Changed checkpoint')
    })
    return status(dir)
  }
  unchanged(dir, plan)
  if (action === 'copy') {
    requireRecovery(!active, 'Rehearsal already switched')
    verify(dir, successor, plan.next)
    publish(dir, checkpoint, plan.saved, () => unchanged(dir, plan))
    publish(dir, successor, plan.next, () => {
      unchanged(dir, plan)
      requireRecovery(verify(dir, checkpoint, plan.saved), 'Missing checkpoint')
    })
    ready(dir, plan)
    return status(dir)
  }

  ready(dir, plan)
  requireRecovery(plan.report.replayed && !restored, 'A matching guided visit is required before switching')
  if (action === 'replay') {
    return { report: plan.report, ...(!active ? { activateApproval: plan.activate } : {}) }
  }
  publish(dir, activation, plan.active, () => {
    ready(dir, plan)
    unchanged(dir, plan)
    requireRecovery(read(dir, restoration, true) === null, 'Already restored')
  })
  return status(dir)
}

function guarded(operation) {
  try {
    return operation()
  } catch (error) {
    if (error instanceof RecoveryHold) throw error
    throw new RecoveryHold('Unable to verify local rehearsal files')
  }
}

export function recover(root, request) {
  return guarded(() => execute(checkRoot(root), request))
}

// Engine-only. Never forward these bytes to an agent report or player.
export function openRecovery(root) {
  return guarded(() => {
    const dir = checkRoot(root)
    const { plan, active, restored } = state(dir)
    if (active && !restored) {
      ready(dir, plan)
      return JSON.parse(plan.next)
    }
    return JSON.parse(plan.saved).original
  })
}
