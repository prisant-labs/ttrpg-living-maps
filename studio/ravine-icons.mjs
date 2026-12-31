const glyphs={
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.1',
  folder:'M3 19V5h6l3 3h8v3M3 19l3-8h16l-3 8Z',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zm6-2v15m6-12v15',
  orbit:'M3 8l9-5 9 5-9 5zm0 0v9l9 5 9-5V8m-9 5v9',
  walk:'M16 4a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 0 1 16 4M6 13l2-4 5-2 3 5 4 1M13 7l-2 7 5 3 1 5m-6-8-2 4-5 3',
  floor:'M3 3h18v7h-6m6 5v6H3V3m8 0v8H3m8 5v5',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  rotate:'M20 9a8 8 0 1 0-1 8m1-13v6h-6',
  top:'M3 3h18v18H3ZM8 12h8m-4-4v8',
  home:'M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9',
  left:'M11 4l-8 8 8 8m-8-8h18',right:'M13 4l8 8-8 8m8-8H3',up:'M4 11l8-8 8 8m-8-8v18',down:'M4 13l8 8 8-8m-8 8V3',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  rain:'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 1 1 1 7ZM8 17l-2 4m7-4-2 4m7-4-2 4',
  cloud:'M8 8a5 5 0 0 1 10 1M13 1v1M5 4l1 1m15-1-1 1M5 19a3.5 3.5 0 1 1 1-7 5 5 0 0 1 9-1 4 4 0 1 1 1 8Z',
  moon:'M18 16a10 10 0 0 1-10-12 9 9 0 1 0 12 12Z',
  play:'M7 4v16l13-8z',pause:'M8 5v14m8-14v14',
  camera:'M3 7h5l2-3h4l2 3h5v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  undo:'M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3',
  pin:'M14 3l7 7-3 1-4 5v4L4 10h4l5-4zM3 21l6-6',
  close:'M5 5l14 14M5 19 19 5'
}

export function icon(button,name){
  button.querySelector('svg')?.remove()
  button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>')
}
