// Edition inputs must declare every capability, including a deliberate paper-only fallback.
export const edition = '1.1.0'
export const features = Object.freeze(['player-window','staged-reveal','ink','blackout','ambient','pause','guided-motion'])
export function validateMap(map) {
  if (!map || map.version !== edition || !/^[a-z][a-z0-9-]*$/.test(map.id || '') ||
    !['outdoor','woodland','river','atlas','inn','cave'].includes(map.profile) ||
    !['scene','relief','software'].includes(map.view) ||
    !Array.isArray(map.features) || !features.every(k=>map.features.includes(k)) ||
    !Array.isArray(map.sheets) || !map.sheets.length ||
    map.sheets.some(s=>!s || typeof s.title!=='string' || !s.title.trim() || !/^[a-z0-9-]+$/.test(s.key)))
    throw new Error('Missing map support, incompatible edition or invalid player sheet')
  return map
}
export function checkEdition(manifest, required) {
  if (!Array.isArray(required) || !required.length || !Array.isArray(manifest) ||
      required.length!==manifest.length || new Set(required).size!==required.length)
    throw new Error('An edition needs a complete, unique map inventory')
  const ids = new Set(manifest.map(map=>validateMap(map).id))
  if (!required.every(k=>ids.has(k))) throw new Error('An expected map is missing')
}
