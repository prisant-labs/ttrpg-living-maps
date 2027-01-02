// The host must supply a reviewed player plate. Freeze it before opening a session.
// The output channel gets only an opaque staged raster, never the DM surface or the cue.
export function playerOutput(stage) {
  let current
  function ready() {
    if (!current) return false
    const {popup, doc, canvas} = current
    try {
      if (!popup.closed && popup.document === doc && doc.body.firstElementChild === canvas) return true
    } catch { /* The player navigated to a different origin. */ }
    current = null
    return false
  }

  function black() {
    if (!ready()) return false
    const {ctx} = current
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, stage.width, stage.height)
    return true
  }

  function open(popup) {
    if (!popup || popup.closed) return false
    const doc = popup.document
    popup.opener = null
    doc.title = 'Player display'
    doc.body.style.cssText = 'margin:0;background:black;overflow:hidden'
    const canvas = doc.createElement('canvas')
    canvas.width = stage.width
    canvas.height = stage.height
    canvas.style.cssText = 'display:block;width:100vw;height:100vh;object-fit:contain'
    doc.body.replaceChildren(canvas)
    const ctx = canvas.getContext('2d', {alpha:false})
    current = {popup, doc, canvas, ctx}
    popup.addEventListener('pagehide', () => {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      if (current?.doc === doc) current = null
    }, {once:true})
    return black()
  }

  function send() {
    if (!black()) return false
    current.ctx.drawImage(stage, 0, 0)
    return true
  }

  function close() {
    if (black()) current.popup.close()
    current = null
  }

  return {ready, black, open, send, close}
}

export function brushPoint(x, y, rect, width, height) {
  if (![x,y,rect.left,rect.top,rect.width,rect.height,width,height].every(Number.isFinite) ||
      Math.min(rect.width, rect.height, width, height) <= 0) return null
  const px = (x - rect.left) / rect.width
  const py = (y - rect.top) / rect.height
  if (px < 0 || px > 1 || py < 0 || py > 1) return null
  return [px * width, py * height]
}

// All changes are replayable. Only the newest party pin is visible. Cover erases
// marks as well as terrain. Moving the pin does not resurrect erased marks.
export function replay(history, paint) {
  const pin = history.findLastIndex(stroke => stroke.tool === 'token')
  const start = Math.max(0, history.findLastIndex(stroke => stroke.tool === 'clear'))
  for (let i = start; i < history.length; i++) {
    const stroke = history[i]
    if (stroke.tool === 'clear' || (stroke.tool === 'token' && i !== pin)) continue
    stroke.points.forEach((point, j) => paint(stroke, stroke.points[j - 1] || point, point))
  }
}

function brush(ctx, pattern, {tool, size, color}, [ax, ay], [bx, by]) {
  ctx.save()
  if (tool === 'token') {
    ctx.beginPath()
    ctx.arc(bx, by, 13, 0, Math.PI * 2)
    ctx.fillStyle = '#dba039'
    ctx.fill()
    ctx.strokeStyle = '#231b17'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(bx, by, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff6db'
    ctx.fill()
  } else {
    if (tool === 'cover') ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = ctx.strokeStyle = tool === 'unfog' ? pattern : color
    ctx.beginPath()
    if (ax === bx && ay === by) {
      ctx.arc(ax, ay, size / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.lineWidth = size
      ctx.lineCap = 'round'
      ctx.stroke()
    }
  }
  ctx.restore()
}

function raster(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

let endActive
export function openDisplay({image, title}) {
  const w = image?.naturalWidth ?? image?.width
  const h = image?.naturalHeight ?? image?.height
  if (!(image instanceof HTMLImageElement || image instanceof HTMLCanvasElement) || !w || !h) {
    throw new Error('Load a player plate before opening DM mode.')
  }
  const scale = Math.min(1, 1920 / Math.max(w,h))
  const width = Math.max(1, Math.round(w * scale))
  const height = Math.max(1, Math.round(h * scale))
  const plate = raster(width, height)
  const source = plate.getContext('2d')
  source.drawImage(image, 0, 0, width, height)
  source.getImageData(0, 0, 1, 1) // Reject a tainted image before creating an audience.

  endActive?.()
  const host = document.createElement('lm-display')
  const root = host.attachShadow({mode:'open'})
  root.innerHTML = markup
  const get = id => root.getElementById(id)
  const dialog = get('table')
  get('place').textContent = title || 'Map'
  const dm = get('dmArt')
  const stage = get('nextFrame')
  for (const canvas of [dm, stage]) {
    canvas.width = width
    canvas.height = height
  }
  const preview = stage.getContext('2d', {alpha:false})
  const desk = dm.getContext('2d', {alpha:false})
  const layer = raster(width, height)
  const ink = layer.getContext('2d')
  const pattern = ink.createPattern(plate, 'no-repeat')
  const output = playerOutput(stage)
  const history = []
  const tools = ['unfog', 'cover', 'ink', 'token']
  let tool = 'unfog'
  let point = [width / 2, height / 2]
  let pointer = null
  let revision = 0
  let sent = null
  let ended = false
  let blocked = false
  const size = () => tool === 'ink' ? Math.max(2, get('radius').valueAsNumber / 12) :
    tool === 'token' ? 26 : get('radius').valueAsNumber
  function status() {
    const connected = output.ready()
    get('sendFrame').disabled = get('blackout').disabled = !connected
    get('audience').disabled = connected
    const text = !connected ? (blocked ? 'Allow popups, then open again.' : 'Player window closed') :
      sent === null ? 'Blackout · preview is private' :
        sent === revision ? 'Live · staged image sent' : 'Live · new edits staged'
    if (get('onAir').textContent !== text) get('onAir').textContent = text
  }
  function black() {
    output.black()
    sent = null
    status()
  }
  get('audience').onclick = () => {
    blocked = !output.open(window.open('', '_blank', 'popup,width=1080,height=760'))
    sent = null
    status()
  }
  get('sendFrame').onclick = () => {
    if (output.send()) sent = revision
    status()
  }
  get('blackout').onclick = black
  get('saveFrame').onclick = () => {
    const link = document.createElement('a')
    link.download = 'player-map.png'
    link.href = stage.toDataURL('image/png')
    link.click()
  }

  // The ghosted guide and the brush ring live exclusively on the DM side.
  function aim() {
    desk.fillStyle = '#0d201f'
    desk.fillRect(0, 0, width, height)
    desk.globalAlpha = .47
    desk.drawImage(plate, 0, 0)
    desk.globalAlpha = 1
    desk.drawImage(layer, 0, 0)
    desk.beginPath()
    desk.arc(...point, size() / 2, 0, Math.PI * 2)
    for (const [line, color] of [[4, '#15201f'], [2, '#fff6c0']]) {
      desk.lineWidth = line
      desk.strokeStyle = color
      desk.stroke()
    }
  }
  function stageEdit() {
    preview.fillStyle = '#000'
    preview.fillRect(0, 0, width, height)
    preview.drawImage(layer, 0, 0)
    get('backStroke').disabled = !history.length
    revision++
    status()
    aim()
  }
  const segment = (...args) => brush(ink, pattern, ...args)
  function refresh() {
    ink.clearRect(0, 0, width, height)
    replay(history, segment)
    stageEdit()
  }
  function begin() {
    const stroke = {tool, size:size(), color:get('inkColor').value, points:[point]}
    history.push(stroke)
    if (tool === 'token') refresh()
    else {
      segment(stroke, point, point)
      stageEdit()
    }
  }
  function paintPointer(e) {
    const next = brushPoint(e.clientX, e.clientY, dm.getBoundingClientRect(), width, height)
    if (!next) {
      pointer = null // Avoid joining across a gap after leaving the map.
      return
    }
    point = next
    if (pointer === null) return aim()
    const stroke = history.at(-1)
    if (stroke.tool === 'token') {
      stroke.points[0] = point
      refresh()
    } else {
      segment(stroke, stroke.points.at(-1), point)
      stroke.points.push(point)
      stageEdit()
    }
  }
  dm.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary || pointer !== null) return
    const start = brushPoint(e.clientX, e.clientY, dm.getBoundingClientRect(), width, height)
    if (!start) return
    dm.focus({preventScroll:true})
    point = start
    dm.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    begin()
  }
  dm.onpointermove = e => {
    if (e.isPrimary && (pointer === null || pointer === e.pointerId)) paintPointer(e)
  }
  dm.onpointerup = dm.onpointercancel = dm.onlostpointercapture = e => {
    if (pointer === e.pointerId) pointer = null
  }
  get('radius').oninput = aim
  get('inkColor').oninput = () => get('ink').click()
  for (const id of tools) get(id).onclick = () => {
    tool = id
    for (const choice of tools) get(choice).setAttribute('aria-pressed', choice === tool)
    aim()
  }
  get('backStroke').onclick = () => { pointer = null; history.pop(); refresh() }
  get('clearStrokes').onclick = () => { pointer = null; history.push({tool:'clear'}); refresh() }
  const directions = {ArrowDown:[0,1], ArrowUp:[0,-1], ArrowLeft:[-1,0], ArrowRight:[1,0]}
  dialog.onkeydown = e => {
    e.stopPropagation()
    if ((e.key === 'Enter' && e.ctrlKey) || (e.target !== get('cueNote') && e.key.toLowerCase() === 'b')) {
      e.preventDefault()
      black()
    } else if (e.target === dm && pointer === null) {
      if (Object.hasOwn(directions, e.key)) {
        e.preventDefault()
        const step = e.shiftKey ? 1 : Math.ceil(size() / 3)
        point = point.map((p, i) => Math.min(i ? height : width, Math.max(0, p + directions[e.key][i] * step)))
        aim()
      } else if (e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) begin()
      }
    }
  }
  dialog.onkeyup = dialog.onkeypress = e => e.stopPropagation()
  const watch = setInterval(status, 500)
  function end() {
    if (ended) return
    ended = true
    clearInterval(watch)
    output.close()
    window.removeEventListener('pagehide', end)
    history.length = 0
    get('cueNote').value = ''
    dialog.close()
    host.remove()
    endActive = null
  }
  window.addEventListener('pagehide', end)
  endActive = dialog.onclose = get('endShow').onclick = end
  dialog.oncancel = e => { e.preventDefault(); end() }
  document.body.append(host)
  stageEdit()
  dialog.showModal()
  return end
}

const markup = `
<style>
:host{all:initial}
*{box-sizing:border-box}
dialog{width:min(1450px,97vw);max-width:none;max-height:96vh;max-height:96dvh;overscroll-behavior:contain;
 padding:0;border:1px solid #a19372;border-radius:13px;background:#faf5e7;color:#223e38;
 font:15px/1.4 system-ui,sans-serif;box-shadow:0 25px 85px #03151399;color-scheme:light}
dialog::backdrop{background:#061716b5}
header,nav,.line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{background:#103d35;color:#fff6dc;padding:13px 19px;position:sticky;z-index:1;top:0}
h2{font:26px/1.2 Georgia,serif;margin:0;overflow-wrap:anywhere}
.place{flex:1;min-width:120px}
small{display:block;text-transform:uppercase;letter-spacing:.12em;font-size:11px;font-weight:700}
header small{color:#edbf78}
button,textarea{font:inherit;color:inherit;border:1px solid #b2a890;border-radius:6px;background:#fffdf5}
button{cursor:pointer;font-weight:600;min-height:40px;padding:7px 12px;line-height:1.2}
button:disabled{opacity:.55;cursor:default}
button:hover:enabled{box-shadow:inset 0 0 0 2px #bd8538}
button[aria-pressed=true],#sendFrame{background:#155345;border-color:#155345;color:white}
#endShow{background:transparent;border-color:#85a19b}
#blackout{background:#060b0c;color:#fff;border-color:#d1b77c}
:focus-visible{outline:3px solid #ec952d;outline-offset:2px}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(295px,26%);gap:20px;padding:18px}
nav{margin-bottom:12px}
label{display:flex;align-items:center;gap:7px}
input[type=range]{width:min(28vw,120px);accent-color:#155345}
input[type=color]{border:1px solid #948a73;width:39px;height:39px;background:#fffcf0;cursor:pointer;border-radius:6px}
.frame{display:grid;grid-template-columns:minmax(0,1fr);place-items:center;background:#1d2f2a;border-radius:8px;padding:7px}
canvas{display:block;max-width:100%;height:auto;max-height:58vh}
#dmArt{cursor:crosshair;touch-action:none;user-select:none}
#nextFrame{max-height:28vh}
aside{display:flex;flex-direction:column;gap:10px}
aside small{color:#75401a}
aside .frame{background:#000}
aside button{flex:1 0 auto}
#onAir{color:#814016;font-weight:bold}
p{font-size:14px;margin:4px 0}
section p{margin-top:10px}
textarea{width:100%;resize:vertical;padding:9px}
#cue{margin-top:3px;border-top:1px solid #d6cba9;padding-top:12px}
@media(max-width:820px){
 dialog{width:98vw;max-height:97dvh}
 main{display:flex;flex-direction:column;padding:10px;gap:12px}
 header{padding:9px 11px}
 h2{font-size:20px}
 nav,header{gap:5px}
 button{padding:8px;font-size:14px}
 #dmArt{max-height:50dvh}
 #nextFrame{max-height:25dvh}
}
@media(max-width:480px){.place{flex-basis:100%}header button{flex:1}}
@media(max-height:520px){header{position:static}}
</style>
<dialog id="table" aria-labelledby="place">
  <header>
    <div class="place"><small>Private · DM mode</small><h2 id="place"></h2></div>
    <button id="blackout" disabled aria-keyshortcuts="B Control+Enter" title="B, or Ctrl + Enter while typing">Blackout</button>
    <button id="endShow" title="Close the display and discard the session">End session</button>
  </header>
  <main>
    <section>
      <nav aria-label="Brushes and marks">
        <button id="unfog" aria-pressed="true" autofocus>Reveal</button>
        <button id="cover" aria-pressed="false">Cover</button>
        <button id="ink" aria-pressed="false">Ink</button>
        <input type="color" id="inkColor" value="#ff6639" aria-label="Ink color">
        <button id="token" aria-pressed="false">Party pin</button>
        <label>Brush <input type="range" min="10" max="300" value="105" id="radius"></label>
        <button id="backStroke">Undo</button>
        <button id="clearStrokes">Cover all</button>
      </nav>
      <div class="frame"><canvas id="dmArt" tabindex="0" aria-label="Private guide map" aria-describedby="help"></canvas></div>
      <p id="help">Drag to paint, or use arrow keys and Space. Dim areas stay covered.
      Ink and the party pin can mark even covered areas. Cover also erases marks.</p>
    </section>
    <aside>
      <small>Staged for players</small>
      <div class="frame"><canvas id="nextFrame" aria-label="Preview of next player image"></canvas></div>
      <div id="onAir" role="status"></div>
      <button id="audience">Open player window</button>
      <div class="line">
        <button id="sendFrame" disabled>Show to players</button>
        <button id="saveFrame">Save staged PNG</button>
      </div>
      <p>Share only the player window. Check the preview before sending. Changes wait for <b>Show to players</b>.</p>
      <label id="cue" for="cueNote"><small>Private cue</small></label>
      <textarea id="cueNote" rows="2" maxlength="800" autocomplete="off" placeholder="When the party reaches the crossing…"></textarea>
      <p>Blackout with B or Ctrl + Enter while typing. Ending clears the cue and all marks.</p>
    </aside>
  </main>
</dialog>`
