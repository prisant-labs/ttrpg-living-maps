// Local Claude Code adapter. The caller supplies an isolated rehearsal directory.
// Keep all writes separate and forward only the engine's redacted result.
export { recover as run } from '../../engine/settlements/guided-recovery-files.mjs'
