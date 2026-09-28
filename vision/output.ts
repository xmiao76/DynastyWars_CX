import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

/** Set in the parent Playwright config and inherited by every worker/reporter. */
export function visionRunId(): string {
  process.env.DW_VISION_RUN_ID ??= `${Date.now()}-${randomUUID().slice(0, 8)}`
  const id = process.env.DW_VISION_RUN_ID
  if (!/^[a-zA-Z0-9-]+$/.test(id)) throw new Error('Invalid vision run ID')
  return id
}
export function visionOutput(spec: 'frames' | 'parity'): string {
  const dir = join('artifacts', 'vision', 'runs', visionRunId(), spec)
  mkdirSync(dir, { recursive: true })
  return dir
}
