import { readFileSync } from 'node:fs'
import { readRecords, validateRecord } from './acceptance.mjs'
import { policiesFor, assess } from './eligibility.mjs'

if (process.argv.length !== 3) throw new Error('Supply one saved map JSON file')
const records = readRecords()
Object.values(records).forEach(r => validateRecord(r))
const policies = await policiesFor(records)
console.log(JSON.stringify(assess(policies, readFileSync(process.argv[2], 'utf8')), null, 2))
