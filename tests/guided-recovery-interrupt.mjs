// Child process only. Simulate termination at the last instruction before the
// directory rename, leaving real staged bytes for the next process to encounter.
import fs from 'node:fs'
import { basename } from 'node:path'
import { syncBuiltinESMExports } from 'node:module'
import { recover } from '../engine/settlements/guided-recovery-files.mjs'

const [dir, action, approval, stopAt] = process.argv.slice(2)
const rename = fs.renameSync
fs.renameSync = (from, to) => {
  if (basename(to) === stopAt) process.exit(77)
  return rename(from, to)
}
syncBuiltinESMExports()
recover(dir, { action, approval })
