(()=>{
// One dedicated audience canvas. Only the caller can authorize a new snapshot.
// Neither a live source nor a host-selected drawing callback survives a send.
function createMaskedPlayer(canvas) {
  const doc = canvas.ownerDocument
  const view = doc.defaultView
  const ctx = canvas.getContext('2d', { alpha: false })
  const remove = []
  let current = null, generation = 0, disposed = false
  let scale
  function dark() {
    // Keep an independent, opaque CSS backing even when the drawing buffer
    // itself is unavailable. A hidden canvas would expose the page beneath it.
    canvas.style.backgroundColor = '#000'
    canvas.style.filter = 'brightness(0)'
    try {
      if (!ctx || ctx.isContextLost?.()) throw Error()
      if (ctx.reset) ctx.reset()
      else canvas.width = canvas.width
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      return true
    } catch {
      return false
    }
  }
  function blackout() {
    const old = current
    current = null
    dark()
    if (old?.raf != null) view.cancelAnimationFrame(old.raf)
  }
  canvas.style.imageRendering = 'pixelated'
  dark()
  const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)')
  function watchScale() {
    scale?.removeEventListener?.('change', blackout)
    scale = view.matchMedia?.('(resolution: ' + view.devicePixelRatio + 'dppx)')
    scale?.addEventListener?.('change', blackout)
  }
  function listen(target, event, handler = blackout) {
    if (!target?.addEventListener) return
    target.addEventListener(event, handler)
    remove.push(() => target.removeEventListener(event, handler))
  }
  for (const event of ['pagehide','resize','offline']) listen(view, event)
  for (const event of ['contextlost','contextrestored']) listen(canvas, event)
  listen(doc, 'visibilitychange')
  listen(doc, 'freeze')
  listen(view, 'keydown', e => { if (e.key === 'Escape') blackout() })
  listen(reduced, 'change')

  function usable() {
    return !disposed && !view.closed && !doc.hidden && canvas.isConnected &&
      canvas.ownerDocument === doc && ctx && !ctx.isContextLost?.()
  }
  function valid(s) {
    return usable() && s.width === canvas.width && s.height === canvas.height &&
      s.dpr === view.devicePixelRatio && s.cw === canvas.clientWidth &&
      s.ch === canvas.clientHeight && (!s.animated || !reduced?.matches)
  }
  const resized = view.ResizeObserver && new view.ResizeObserver(() => {
    if (current && !valid(current)) blackout()
  })
  resized?.observe(canvas)
  const mutation = view.MutationObserver && new view.MutationObserver(records => {
    if (current && records.length) blackout()
  })
  mutation?.observe(canvas, { attributes: true, attributeFilter: ['width','height'] })

  // Shade only authorized pixels. Never sample a source neighbour, even at a
  // soft edge. The opaque white test is applied before and after every effect.
  function paint(s, time) {
    const { width:w, height:h, base, frame, reveal, weather } = s
    const pixels = frame.data
    pixels.set(base)
    if (s.animated) {
      const rain = weather === 'rain', snow = weather === 'snow'
      if (rain || snow) {
        const length = rain ? 8 : 2
        for (let i = 0; i < Math.ceil(w*h / (rain ? 1150 : 1600)); i++) {
          const y = Math.floor((i*103.27 + time*(rain ? .39 : .036)) % h)
          const x = Math.floor((i*71.74 + time*.008 + w + Math.sin(i+time*.001)*5) % w)
          for (let j = 0; j < length && y+j < h; j++) {
            const p = (y+j)*w + ((x + (rain ? j >> 2 : 0)) % w)
            if (!reveal[p]) continue
            const k = p*4, amount = rain ? 13+j*4 : 54
            pixels[k] += amount*.78
            pixels[k+1] += amount*.9
            pixels[k+2] += amount
          }
        }
      } else {
        // A travelling veil of ambient light for clear air or fog.
        for (let y = 0; y < h; y++) {
          const light = (1 + Math.sin(y*6/h + time*.002)) * (weather === 'fog' ? 7 : 3)
          for (let p = y*w; p < (y+1)*w; p++) {
            if (!reveal[p]) continue
            const k = p*4
            pixels[k] += light
            pixels[k+1] += light
            pixels[k+2] += light
          }
        }
      }
    }
    for (let p = 0; p < reveal.length; p++) {
      const k = p*4
      if (!reveal[p]) pixels[k] = pixels[k+1] = pixels[k+2] = 0
      pixels[k+3] = 255
    }
    ctx.putImageData(frame, 0, 0)
  }

  function schedule(s) {
    s.raf = view.requestAnimationFrame(t => {
      if (current !== s) return
      try {
        if (!valid(s)) return blackout()
        if (t - s.last >= 1000/24) {
          paint(s, t)
          s.last = t
        }
        schedule(s)
      } catch { blackout() }
    })
  }

  function send(packet) {
    if (disposed) return false
    blackout()
    try {
      const id = packet.generation
      if (!Number.isSafeInteger(id) || id <= generation) return false
      generation = id
      const { image, mask, motion = false, weather = 'clear' } = packet
      const { width, height } = canvas
      if (!usable() || !width || !height || width*height > 16777216 ||
          typeof motion !== 'boolean' || !['clear','rain','snow','fog'].includes(weather) ||
          image === mask || [image,mask].some(c => c === canvas ||
            !(c instanceof c.ownerDocument.defaultView.HTMLCanvasElement) ||
            c.width !== width || c.height !== height)) return false
      const read = c => {
        const source = c.getContext('2d')
        if (!source || source.isContextLost?.()) throw Error()
        return source.getImageData(0, 0, width, height).data
      }
      const base = read(image), stencil = read(mask)
      const reveal = new Uint8Array(width*height)
      for (let p = 0; p < reveal.length; p++) {
        const k = p*4
        if (stencil[k] === 255 && stencil[k+1] === 255 &&
            stencil[k+2] === 255 && stencil[k+3] === 255) reveal[p] = 1
        const alpha = reveal[p] ? base[k+3]/255 : 0
        base[k] *= alpha
        base[k+1] *= alpha
        base[k+2] *= alpha
        base[k+3] = 255
      }
      const animated = Boolean(motion && !reduced?.matches &&
        view.requestAnimationFrame && view.cancelAnimationFrame)
      const s = { width, height, base, reveal, weather, animated, last: -Infinity,
        frame: ctx.createImageData(width, height), dpr: view.devicePixelRatio,
        cw: canvas.clientWidth, ch: canvas.clientHeight }
      watchScale()
      mutation?.takeRecords()
      if (generation !== id || !valid(s)) return false
      current = s
      paint(s, 0)
      canvas.style.filter = 'none'
      if (animated) schedule(s)
      return true
    } catch {
      blackout()
      return false
    }
  }
  function status() {
    if (current && !valid(current)) blackout()
    return { active: !!current, animated: !!current?.animated, generation }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    blackout()
    for (const off of remove) off()
    scale?.removeEventListener?.('change', blackout)
    resized?.disconnect()
    mutation?.disconnect()
  }
  return Object.freeze({ send, blackout, dispose, status })
}

window.createMaskedPlayer=createMaskedPlayer
})();