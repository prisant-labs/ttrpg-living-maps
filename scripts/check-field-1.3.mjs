// Read-only content check for the opt-in Field visit.
import { readFileSync, lstatSync, readdirSync } from 'node:fs'
import { resolve, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const { files } = JSON.parse(readFileSync(new URL('../docs/field-1.3.0.json', import.meta.url)))
assert(process.argv[2], 'Supply the extracted stream-cave folder')
const root = resolve(process.argv[2])
const paths = []
function visit(dir) {
  for (const name of readdirSync(dir)) {
    const path = resolve(dir, name)
    const stat = lstatSync(path)
    if (stat.isDirectory()) visit(path)
    else {
      assert(stat.isFile(), 'Expected regular files only')
      const key = relative(root, path).split(sep).join('/')
      assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), files[key], key)
      paths.push(key)
    }
  }
}
visit(root)
assert.deepEqual(paths.sort(), Object.keys(files).sort())
console.log('Field 1.3.0 visit matches all', paths.length, 'files')
