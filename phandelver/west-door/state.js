/* Phandelver • local recovery, edition 1. No network or file imports. */
(() => {
  'use strict'
  const slug = document.documentElement.dataset.map
  // The four road views share a single continuous journal.
  const scope = ['neverwinter','wilds','ambush','goblin-trail'].includes(slug) ? 'road'
    : slug === 'coast' ? 'atlas' : slug
  const names = {
    road:'Road journal', atlas:'Regional atlas', phandalin:'Phandalin', stonehill:'Stonehill Inn',
    hideout:'Cragmaw Hideout', redbrand:'Redbrand Hideout', conyberry:'Conyberry', agatha:"Agatha’s lair",
    owl:'Old Owl Well', tor:'Wyvern Tor', thundertree:'Thundertree', castle:'Cragmaw Castle',
    wave:'Wave Echo Cave', campaign:'Campaign', encounters:'Encounters'
  }
  if (!Object.hasOwn(names, scope)) return
  const key = 'phandelver:west-door:1.2:' + scope
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
  const check = good => { if (!good) throw Error('Incompatible recovery record. Existing data kept.') }
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const shape = (o,fields) => object(o) && Object.keys(o).length === fields.length &&
    fields.every(k=>Object.hasOwn(o,k))
  const count = n => Number.isSafeInteger(n) && n >= 0
  const label = key => key === 'journey.party' ? 'Party selection' :
    /\/previous$/.test(key) ? 'Road backup' : /^journey\.recovery\./.test(key) ? 'Journal backup' :
    /[./:][AB]$/.test(key) ? 'Party ' + key.at(-1) : scope === 'owl' ? 'Ridge' : 'Layout'
  function checkedName(k) {
    check(typeof k === 'string' && /^[a-zA-Z][\w:./-]{0,149}$/.test(k) && !Object.hasOwn(Object.prototype,k))
  }
  function records(data) {
    check(object(data))
    for (const [k,v] of Object.entries(data)) {
      checkedName(k)
      check(typeof v === 'string')
      if (k === 'journey.party') check(scope === 'campaign' && (v === 'A' || v === 'B'))
      else check(object(JSON.parse(v)))
    }
  }
  function read(raw) {
    if (raw === null) return {v:1,scope,rev:0,data:{},slots:[null,null,null],undo:null}
    const x = JSON.parse(raw)
    check(shape(x,['v','scope','rev','data','slots','undo']) && x.v === 1 &&
      x.scope === scope && count(x.rev) && Array.isArray(x.slots) && x.slots.length === 3)
    records(x.data)
    for (const s of [...x.slots,x.undo]) {
      if (s === null) continue
      check(shape(s,['at','rev','data']) && count(s.rev) && s.rev < x.rev &&
        count(s.at) && Number.isFinite(new Date(s.at).getTime()))
      records(s.data)
    }
    return x
  }
  let baseline, reopening = false, paint = () => {}
  const issue = 'Storage blocked, full or unreadable. Reload after checking this browser’s settings.'
  const stale = 'Another tab changed this map. Reload before saving.'
  function current() {
    const raw = localStorage.getItem(key)
    const state = read(raw)
    if (baseline === undefined) baseline = raw
    if (reopening || baseline !== raw) throw Error(stale)
    return state
  }
  function commit(x) {
    x.rev++
    const next = JSON.stringify(x)
    read(next)
    // Validate the entire record again after the user has answered a dialog.
    if (reopening || localStorage.getItem(key) !== baseline) throw Error(stale)
    localStorage.setItem(key,next)
    if (localStorage.getItem(key) !== next) throw Error(stale)
    baseline = next
  }
  const store = Object.freeze({
    getItem(k) {
      checkedName(k)
      const raw = localStorage.getItem(key)
      const state = read(raw)
      if (baseline === undefined) baseline = raw
      return state.data[k] ?? null
    },
    setItem(k,v) {
      checkedName(k)
      const x = current()
      if (x.data[k] === v) return
      x.data[k] = v
      commit(x)
      paint()
    }
  })
  window.addEventListener('storage', e => {
    if (e.storageArea !== localStorage || (e.key !== key && e.key !== null)) return
    // Original maps understand a null key as a request to recheck their own records.
    window.dispatchEvent(new StorageEvent('phandelver-record', {key:null}))
    paint()
  })
  window.addEventListener('pageshow', () => paint())
  function differences(old,now) {
    const result = []
    for (const k of new Set([...Object.keys(old),...Object.keys(now)])) {
      if (old[k] === now[k]) continue
      const l = label(k)
      if (!(k in now)) result.push(l + ' removed')
      else if (!(k in old)) result.push(l + ' added')
      else if (k === 'journey.party') result.push('Party changed')
      else {
        const a = JSON.parse(old[k]), b = JSON.parse(now[k])
        const fields = [...new Set([...Object.keys(a),...Object.keys(b)])].filter(f=>!same(a[f],b[f]))
        const list = fields.filter(f=>/^[a-zA-Z]{1,20}$/.test(f)).slice(0,4).join(', ')
        result.push(l + (list ? ' · ' + list + (fields.length > 4 ? '…' : '') : ' changed'))
      }
    }
    return result.join(' / ') || 'Current save matches this checkpoint.'
  }
  function mount(host) {
    if (scope === 'encounters') return
    const add = (tag, title, kind) => {
      const el = document.createElement(tag)
      el.className = 'ph-' + kind
      el.textContent = title
      host.append(el)
      return el
    }
    const name = names[scope]
    add('p',name+' · Save on the map first. Checkpoints include both parties and shared edits on this browser.','hint')
    const select = add('select','','slot')
    select.setAttribute('aria-label', 'Checkpoint slot')
    select.style.cssText = 'box-sizing:border-box;max-width:100%;color:inherit;background:inherit;font:inherit;padding:.25em'
    for (let i=1;i<=3;i++) select.add(new Option('Slot '+i, String(i-1)))
    const mark = add('button','Checkpoint','checkpoint')
    const load = add('button','Restore','restore')
    const back = add('button','Undo restore','revert')
    const status = add('p','','status')
    status.setAttribute('role','status')
    const controls = [select,mark,load,back]
    for (const b of [mark,load,back]) b.type = 'button'
    const index = () => select.selectedIndex
    function fail(e) {
      for (const c of controls) c.disabled = true
      status.textContent = reopening ? 'Restored. Reload the map to continue.' : e.message === stale ? stale : issue
    }
    paint = () => {
      try {
        const x = current()
        x.slots.forEach((s,i) => {
          select.options[i].textContent = 'Slot '+(i+1)+(s ? ' · r'+s.rev+' · '+new Date(s.at).toLocaleDateString() : ' · empty')
        })
        const s = x.slots[index()]
        const available = Object.keys(x.data).some(k => k !== 'journey.party')
        mark.disabled = !available || !!s && same(s.data,x.data)
        load.disabled = !s || same(s.data,x.data)
        back.disabled = !x.undo
        status.textContent = 'r'+x.rev+' · '+(s ? differences(s.data,x.data) :
          available ? 'This slot is free.' : 'No saved visit or edit yet.')
      } catch(e) { fail(e) }
    }
    function change(mode) {
      try {
        const x = current(), i = index(), target = mode==='undo' ? x.undo : x.slots[i]
        const snapshot = {rev:x.rev,at:Date.now(),data:x.data}
        if (mode === 'mark') {
          if (target && !confirm('Replace checkpoint '+(i+1)+' for '+name+'?')) return
          x.slots[i] = snapshot
          commit(x)
          paint()
        } else {
          if (!target || !confirm('Restore '+name+' revision '+target.rev+' for both parties and reload? Unsaved changes will be lost. Use Resume if prompted.')) return
          window.dispatchEvent(new Event('phase1:invalidate'))
          x.data = target.data
          x.undo = mode === 'undo' ? null : snapshot
          commit(x)
          reopening = true
          paint()
          location.reload()
        }
      } catch(e) { fail(e) }
    }
    select.onchange = paint
    mark.onclick = () => change('mark')
    load.onclick = () => change('load')
    back.onclick = () => change('undo')
    paint()
  }
  window.phState = Object.freeze({store,mount})
})()
