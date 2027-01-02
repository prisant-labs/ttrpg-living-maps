// Loaded only in a checkout that includes the table presentation acceptance record.
import { validateMap } from '../../engine/presentation/contract.mjs'

export default [{
  id: 'table-presentation',
  requires: 'A compatible map descriptor with every display and motion feature and player sheet metadata. Review the sheets and verify the full edition separately.',
  adoption: 'gm-review',
  blocked: 'Keep the current table edition. Check the map adapter, version, features and sheet inventory.',
  rollback: 'Reopen the prior table edition and its pinned visit without distributing the preview.',
  test: 'tests/presentation.test.mjs',
  accepts(text) {
    validateMap(JSON.parse(text))
    return true
  }
}, {
  id: 'field-styles',
  requires: 'A reviewed Field host, verified script inventory, matching player artwork and a new storage namespace.',
  adoption: 'gm-review',
  blocked: 'Check the entire installed edition. A map descriptor alone does not verify the renderer.',
  rollback: 'Reopen the original unchanged host with its existing saves.',
  test: 'tests/styles.test.mjs',
  accepts(text) {
    const {map,reviewedHost} = JSON.parse(text)
    validateMap(map)
    return reviewedHost === true
  }
}]
