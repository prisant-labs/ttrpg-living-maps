const modes = ['preview-copy', 'convert-copy', 'author-review', 'gm-review']

export async function policiesFor(records, load = async name =>
  (await import('./eligibility/' + name + '.mjs')).default) {
  const policies = new Map()
  for (const [path, record] of Object.entries(records)) {
    const name = /^docs\/acceptance\/([a-z0-9-]+)\.json$/.exec(path)?.[1]
    if (!name) throw new Error('Invalid acceptance path ' + path)
    const entries = await load(name)
    if (!Array.isArray(entries) || !entries.length) throw new Error(path + ' needs an eligibility policy')
    for (const p of entries) {
      if (typeof p?.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(p.id) || policies.has(p.id))
        throw new Error(path + ' needs a unique capability id')
      for (const field of ['requires', 'blocked', 'rollback']) {
        if (typeof p[field] !== 'string' || !p[field].trim()) throw new Error(p.id + ' needs ' + field)
      }
      if (!modes.includes(p.adoption)) throw new Error(p.id + ' needs explicit adoption')
      if (!record.tests.includes(p.test)) throw new Error(p.id + ' needs a matching compatibility test')
      if (typeof p.accepts !== 'function') throw new Error(p.id + ' needs a read-only check')
      policies.set(p.id, p)
    }
  }
  return policies
}

// Readers get immutable text. Never return the input, a generated map or private parser errors.
export function assess(policies, text) {
  return Array.from(policies.values(), p => {
    let eligible = false
    try {
      eligible = typeof text === 'string' && p.accepts(text) === true
    } catch {
      // The existing map readers throw on unsupported or inconsistent data.
    }
    return { id: p.id, eligible, requires: p.requires, next: eligible ? p.adoption : 'keep-original',
      reason: eligible ? 'Eligible for review only.' : p.blocked, rollback: p.rollback }
  })
}
