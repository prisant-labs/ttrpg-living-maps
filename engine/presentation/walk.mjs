// The host resolves a move first. This adapter only presents its accepted poses.
export function ease(t) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

export function turn(from, to, circle = 360) {
  return ((to - from + circle / 2) % circle + circle) % circle - circle / 2
}

// Distance rather than vertex index controls speed around bends.
export function lineAt(points, t) {
  const length = points.slice(1).map(([x, y], i) =>
    Math.hypot(x - points[i][0], y - points[i][1]))
  let d = Math.min(1, Math.max(0, t)) * length.reduce((a, b) => a + b, 0)
  for (const [i, span] of length.entries()) {
    if (span > 0 && d < span) {
      return points[i].map((n, axis) => n + (points[i + 1][axis] - n) * d / span)
    }
    d -= span
  }
  return points.at(-1).slice()
}

// On a road monotone along one axis, include all intervening bends.
// Keep the eye above terrain, even between stops of different heights.
export function roadSampler(from, to, {line, axis, height}) {
  const start = [from.x, from.z], end = [to.x, to.z]
  const low = Math.min(start[axis], end[axis]), high = Math.max(start[axis], end[axis])
  const via = line.filter(p => low < p[axis] && p[axis] < high)
  const direction = Math.sign(end[axis] - start[axis])
  via.sort((a, b) => direction * (a[axis] - b[axis]))
  const path = [start, ...via, end]
  const eye = from.y - height(...start)
  const rise = to.y - height(...end) - eye
  return t => {
    const [x, z] = lineAt(path, t)
    return [x, height(x, z) + eye + rise * t, z]
  }
}

// A change of level or disconnected survey must not suggest an open passage.
export function transition(distance, degrees, maxStep, connected) {
  if (!connected || ![distance, degrees, maxStep].every(Number.isFinite) ||
      distance < 0 || maxStep < 0 || distance > maxStep) return 0
  if (distance < .001 && Math.abs(degrees) < 3) return 0
  return Math.min(1100, 195 + distance * 21 + Math.abs(degrees) * 2)
}

export function installWalk(host = window) {
  if (host.livingWalk) return host.livingWalk
  const media = host.matchMedia('(prefers-reduced-motion: reduce)')
  const targets = new WeakMap()
  const stats = {started:0, frames:0, completed:0, cuts:0, active:false, kind:'idle'}
  let running = null
  let paused = false
  const reduced = () => paused || media.matches || host.document.hidden

  function finish() {
    const task = running
    if (!task) return
    host.cancelAnimationFrame(task.id)
    running = null
    stats.active = false
    stats.completed++
    task.draw(1)
  }
  function animate(ms, draw, kind = 'walk') {
    finish()
    if (reduced() || !Number.isFinite(ms) || ms <= 0) {
      stats.cuts++
      stats.kind = 'cut'
      draw(1)
      return
    }
    const start = host.performance.now()
    const task = {draw}
    running = task
    stats.active = true
    stats.started++
    stats.kind = kind
    function frame(now) {
      if (running !== task) return
      const t = (now - start) / ms
      if (reduced() || t >= 1) return finish()
      draw(ease(t))
      stats.frames++
      if (running === task) task.id = host.requestAnimationFrame(frame)
    }
    frame(start)
  }

  function render(renderer, scene, camera, walk, maxStep, sector, mark, adjacent, guide) {
    finish()
    const prior = targets.get(renderer)
    const target = camera.clone()
    const draw = eye => {
      renderer.render(scene, eye)
      host.phLight?.frame(renderer, scene, eye)
    }
    targets.set(renderer, walk ? {target, sector, mark} : null)
    if (!walk || !prior) return draw(camera)
    const a = prior.target
    const distance = target.position.distanceTo(a.position)
    const degrees = target.quaternion.angleTo(a.quaternion) * 180 / Math.PI
    const connected = prior.sector === sector && (!adjacent || adjacent(prior.mark, mark))
    const ms = transition(distance, degrees, maxStep, connected)
    const sample = guide && ms && roadSampler(a.position, target.position, guide)
    const eye = target.clone()
    animate(ms, t => {
      if (t === 1) return draw(camera)
      if (sample) eye.position.set(...sample(t))
      else eye.position.lerpVectors(a.position, target.position, t)
      eye.quaternion.slerpQuaternions(a.quaternion, target.quaternion, t)
      draw(eye)
    }, distance < .001 ? 'turn' : 'step')
  }

  // Software views accept a [horizontal, depth, bearing] camera instead.
  function software(surface, pose, walk, sector, clear, draw) {
    finish()
    const prior = targets.get(surface)
    const target = pose.slice()
    targets.set(surface, walk ? {target, sector} : null)
    if (!walk || !prior) return draw(target)
    const a = prior.target
    const d = Math.hypot(a[0] - target[0], a[1] - target[1])
    const angle = turn(a[2], target[2])
    const ms = transition(d, angle, 52, prior.sector === sector && clear(a, target))
    animate(ms, t => draw(t === 1 ? target : [
      a[0] + (target[0] - a[0]) * t,
      a[1] + (target[1] - a[1]) * t,
      (a[2] + angle * t + 360) % 360
    ]), 'software')
  }

  // A new input, save or navigation always sees the accepted destination.
  for (const event of ['pointerdown', 'keydown', 'pagehide', 'hashchange']) {
    host.addEventListener(event, finish, true)
  }
  media.addEventListener('change', finish)
  host.document.addEventListener('visibilitychange', finish)
  host.livingWalk = {
    finish, render, animate, software, turn, lineAt, stats,
    reset(surface) { finish(); targets.delete(surface) },
    get paused() { return reduced() },
    pause() { paused = true; finish() },
    play() { paused = false }
  }
  return host.livingWalk
}
