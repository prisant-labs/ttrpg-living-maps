import { acceptsFlight } from '../../engine/animation/flight.mjs'

export default [{
  id: 'articulated-flight',
  requires: 'An outdoor flight/1 volume in feet with a scene clock, bounded flock and 22 ft above the highest roof.',
  adoption: 'preview-copy',
  blocked: 'Keep the existing sky. Check the height datum, outdoor frame, clock and flock size.',
  rollback: 'Dispose of the optional flock and reopen the retained viewer with its original visit.',
  test: 'tests/flight.test.mjs',
  accepts: text => acceptsFlight(JSON.parse(text))
}]
