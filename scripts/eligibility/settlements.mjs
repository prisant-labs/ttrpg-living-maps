import { open } from '../../engine/settlements/model.mjs'
import { fromDistrict } from '../../engine/settlements/district.mjs'

export default [{
  id: 'settlement-survey',
  requires: 'Settlement v1 with validated terrain, sites and route data. Walking requires a surveyed route.',
  adoption: 'preview-copy',
  blocked: 'Check the settlement version and geometry. A drawing needs a separate projection.',
  rollback: 'Close the preview and reopen the saved survey in the previous studio.',
  test: 'tests/settlements.test.mjs',
  accepts(text) {
    open(text)
    return true
  }
}, {
  id: 'district-footprints',
  requires: 'An unversioned 1080 by 640 relative district with a revision, validated drawing layers and a building.',
  adoption: 'author-review',
  blocked: 'Keep the original drawing and request the complete relative district source.',
  rollback: 'Discard the approximate shells and return to the original drawing, including its notes.',
  test: 'tests/settlement-district.test.mjs',
  accepts(text) {
    const drawing = JSON.parse(text)
    if (Object.hasOwn(drawing, 'version') || Object.hasOwn(drawing, 'format')) return false
    fromDistrict(drawing)
    return true
  }
}]
