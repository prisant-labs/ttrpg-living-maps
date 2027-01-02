import { createEngine, readFile } from '../../engine/ravine/survey.mjs'
import * as streets from '../../engine/ravine/district/index.mjs'
import * as rooms from '../../engine/ravine/rooms/index.mjs'

const district = createEngine(streets, rooms)
export default [{
  id: 'quench-cut-workshop',
  requires: 'Quench Cut v1 with a complete survey matching its generation inputs.',
  adoption: 'preview-copy',
  blocked: 'Keep Riverlands in its original editor. Check the district version and survey integrity.',
  rollback: 'Discard the preview and reopen the original district save in its original viewer.',
  test: 'tests/ravine-compatibility.test.mjs',
  accepts(text) {
    const file = readFile(text)
    if (file.legacy) return false
    district.open(file)
    return true
  }
}]
