(() => {
  for (const range of document.querySelectorAll('.reveal input')) {
    const update = () => {
      range.parentElement.style.setProperty('--edge',range.value+'%');
      range.setAttribute('aria-valuetext',range.value+' percent of the first still');
    };
    range.addEventListener('input', update);
    update();
  }
  const form = document.querySelector('#filters');
  if (!form) return;
  const dict = JSON.parse(document.querySelector('#lexicon').textContent);
  const fold = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const list = value => value.split(' ');
  const rows = Array.from(document.querySelectorAll('[data-record]'), node => {
    const {tool, status, key} = node.dataset;
    const actions = Array.from(node.querySelectorAll('[data-action]'), a => {
      const {place,format,cap,how} = a.dataset;
      const formats = list(format), caps = list(cap);
      const words = [...formats, ...caps].map(k => dict[k]).join(' ');
      return {a, place, formats, caps, how, terms:fold([key, place, how, a.textContent, words].join(' '))};
    });
    return {node, tool, status, actions, places:node.querySelectorAll('[data-for]'), detail:node.querySelector('details')};
  });
  form.hidden = false;
  const inputs = Array.from(form.elements).filter(el => el.name);
  const count = document.querySelector('#total'), empty = document.querySelector('#empty');
  const query = form.elements.namedItem('q');
  function apply(update) {
    const current = new URL(location.href);
    const params = new URLSearchParams();
    for (const el of inputs) if(el.value) params.set(el.name,el.value);
    const filters = Object.fromEntries(params), terms = fold(filters.q || '').split(' ').filter(Boolean);
    let matches = 0;
    for (const row of rows) {
      const visible = new Set();
      for (const action of row.actions) {
        const ok = (!filters.tool || filters.tool === row.tool) &&
          (!filters.status || filters.status === row.status) &&
          (!filters.place || filters.place === action.place) &&
          (!filters.how || filters.how === action.how) &&
          (!filters.cap || action.caps.includes(filters.cap)) &&
          (!filters.format || action.formats.includes(filters.format)) &&
          terms.every(t => action.terms.includes(t));
        action.a.hidden = !ok;
        if (ok) visible.add(action.place);
      }
      row.node.hidden = !visible.size;
      if (row.node.hidden) continue;
      matches++;
      for (const a of row.places) a.hidden = !visible.has(a.dataset.for);
      if (row.detail) {
        const quick = row.node.querySelector('.quick');
        quick.hidden = params.size > 0;
        const n = row.actions.filter(a => !a.a.hidden).length;
        row.detail.querySelector('summary').textContent = params.size ? n+' matching '+(n === 1 ? 'start' : 'starts') : 'All '+n+' starts';
        row.detail.open = params.size > 0 && n <= 8;
      }
    }
    count.textContent = matches+' '+(matches===1?'example':'examples');
    empty.hidden = matches > 0;
    if(update) {
      if(current.protocol === 'file:') current.hash = params.size ? 'filters='+params : 'filters=';
      else { current.search = params; current.hash = ''; }
      history.replaceState({},'',current);
    }
  }
  function restore() {
    const url = new URL(location.href);
    const params = url.hash.startsWith('#filters=') ? new URLSearchParams(url.hash.slice(9)) : url.searchParams;
    for(const el of inputs) {
      el.value = params.get(el.name) || '';
      if (el.selectedIndex === -1) el.selectedIndex = 0;
    }
    apply(false);
  }
  form.addEventListener('input',()=>apply(true));
  form.addEventListener('submit',e=>{e.preventDefault();apply(true);count.scrollIntoView({block:'center'});});
  form.addEventListener('reset',e=>{
    e.preventDefault();
    for(const el of inputs) el.value='';
    apply(true);
    query.focus();
  });
  empty.querySelector('button').onclick = () => form.reset();
  // Preserve the search origin across document navigations without retaining query text in storage.
  document.addEventListener('click',ev=>{
    const a = ev.target.closest('a');
    if (!a || a.hasAttribute('download') || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const row = a.closest('[data-record]');
    if (!row) return;
    history.replaceState({anchor:row.id, index:Array.from(row.querySelectorAll('a')).indexOf(a), scroll:scrollY},'');
  });
  window.addEventListener('pageshow',ev=>{
    const state = history.state;
    if(ev.persisted || !state || !state.anchor || performance.getEntriesByType('navigation')[0]?.type!=='back_forward') return;
    const row = document.getElementById(state.anchor);
    const a = row?.querySelectorAll('a')[state.index];
    if (!a || row.hidden) return;
    const details = a.closest('details');
    if (details) details.open = true;
    requestAnimationFrame(()=>{scrollTo(0,state.scroll);a.focus({preventScroll:true});});
  });
  restore();
})();
