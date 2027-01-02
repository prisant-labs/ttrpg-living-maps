import { recover } from '../engine/settlements/guided-recovery-files.mjs'
import { RecoveryHold } from '../engine/settlements/guided-recovery.mjs'

const [root, action, approval, extra] = process.argv.slice(2)
try {
  if (!root || !action || extra !== undefined) {
    throw new RecoveryHold('Use guided-recovery.mjs ROOT ACTION [APPROVAL]')
  }
  const request = approval === undefined ? { action } : { action, approval }
  console.log(JSON.stringify(recover(root, request)))
} catch (error) {
  const message = error instanceof RecoveryHold ? error.message : 'Recovery unavailable'
  console.error(JSON.stringify({ hold: message }))
  process.exitCode = 1
}
