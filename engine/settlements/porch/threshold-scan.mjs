// Read-only trial for one reviewed, bundled prop. The caller owns the existing
// authored stone. A refusal leaves it in place and creates no scene objects.
const digest = '39985f7eb83871875d6ccf48d2ebed5fade6ca4ab7ecd5e2ecdd3918237807b4'
// Keep the authored and scanned variants at one pivot outside the complete
// swing, including the ironwork projecting past the hinge of the 2 m leaf.
export const stonePosition = Object.freeze([-1.48, 0, .63])
const bounds = [[-.23183699, 0, -.12064995], [.23183699, .1636145, .12064995]]
const triple = a => Array.isArray(a) && a.length === 3 && [0, 1, 2].every(i => Number.isFinite(a[i]))
const held = reason => ({ eligible: false, reason, fallback: 'retain-authored' })

// freeBox is an independently cleared, ground-supported box in door-local
// metres. Keep the entire door sweep, other props and all routes outside it.
export function assessThresholdScan(socket, entry, rights) {
  if (rights?.id !== 'moon-rock-01' || rights.revision !== 1 ||
      rights.source !== 'https://polyhaven.com/a/moon_rock_01' ||
      rights.method !== 'https://blog.polyhaven.com/moon/' ||
      rights.license !== 'CC0-1.0' || rights.evidence !== 'https://polyhaven.com/license' ||
      rights.geometry !== digest ||
      !['webPreview', 'offlineBundle', 'sourceArt', 'redistribution'].every(k => rights[k] === true))
    return held('Review source and distribution permissions')
  if (entry?.sha256 !== digest || entry.file !== 'stone.glb' || entry.bytes !== 13116 ||
      entry.triangles !== 320 || !Array.isArray(entry.slots) || entry.slots.length !== 1 ||
      entry.slots[0] !== 'stone' || !triple(entry.pivot) || !entry.pivot.every(n => n === 0) ||
      !Array.isArray(entry.bounds) || entry.bounds.length !== 2 ||
      !bounds.every((v, i) => triple(entry.bounds[i]) &&
        v.every((x, j) => Math.abs(x - entry.bounds[i][j]) < 1e-7)))
    return held('Restore the pinned scan manifest')
  if (socket?.revision !== 1 || socket.unit !== 'm' || socket.up !== '+Y' ||
      socket.exterior !== '+Z' || !Number.isFinite(socket.width) || socket.width <= 0 || socket.width > 2 ||
      !Array.isArray(socket.freeBox) || socket.freeBox.length !== 2 ||
      !triple(socket.freeBox[0]) || !triple(socket.freeBox[1]) || socket.freeBox[0][1] !== 0)
    return held('Supply a measured door and a cleared side space')
  const [lo, hi] = entry.bounds.map(row => row.map((v, i) => v + stonePosition[i]))
  if (hi[0] >= -socket.width / 2 || lo.some((n, i) =>
    n < socket.freeBox[0][i] || hi[i] > socket.freeBox[1][i]))
    return held('Keep the stone outside the walk and inside the cleared space')
  return { eligible: true, adoption: 'preview-copy', position: [...stonePosition],
    bounds: [lo, hi], jambGap: -socket.width / 2 - hi[0], fallback: 'retain-authored' }
}

// Pass the existing GLB gate as verifyModule. Return only the verified copy.
// Never replace or release the original until parsing and attachment succeed.
export async function prepareThresholdScan(socket, entry, rights, bytes, verifyModule) {
  const fit = assessThresholdScan(socket, entry, rights)
  if (!fit.eligible) return fit
  if (!(bytes instanceof Uint8Array) || bytes.length !== entry.bytes)
    return held('Missing or incomplete scan')
  const copy = Uint8Array.from(bytes)
  try {
    if (await verifyModule(copy, structuredClone(entry)) === true)
      return { ...fit, bytes: copy }
  } catch {
    // Do not leak file paths or validator input into a player-facing report.
  }
  return held('Scan verification failed')
}
