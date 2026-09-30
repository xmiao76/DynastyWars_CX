/** Parse the Markdown queue and progress log the same way the loop prompts read them. */

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE'
export interface QueueTask { id: string; status: TaskStatus }

const heading = /^### ([A-Za-z0-9][A-Za-z0-9-]*) - .+$/
const statusLine = /^- Status: (TODO|IN_PROGRESS|BLOCKED|DONE)\s*$/

/** Every task block must declare a valid status; an unreadable queue fails closed. */
export function parseQueue(tasksMd: string): QueueTask[] {
  const tasks: QueueTask[] = []
  let current: string | null = null
  let status: TaskStatus | null = null
  const flush = (): void => {
    if (current === null) return
    if (status === null) throw new Error('Task ' + current + ' has no "- Status: ..." line')
    tasks.push({ id: current, status })
  }
  for (const line of tasksMd.split(/\r?\n/)) {
    const head = heading.exec(line)
    if (head) { flush(); current = head[1]!; status = null; continue }
    if (current !== null && status === null) {
      const match = statusLine.exec(line)
      if (match) status = match[1] as TaskStatus
    }
  }
  flush()
  const ids = tasks.map(t => t.id)
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate task IDs in TASKS.md')
  return tasks
}

const progressHeader = /^### \d{4}-\d{2}-\d{2} \d{2}:\d{2} - (\S+?)(?:\s+\(attempt (\d+)\))?\s*$/
const ownerRequeueHeader = /^### \d{4}-\d{2}-\d{2} \d{2}:\d{2} - OWNER REQUEUE\s*$/

/**
 * Consecutive repair attempts on a task, newest-first. Producer passes, planning
 * notes and REVIEW entries are transparent; another task's attempt ends the run.
 * Review rounds never consume the repair budget.
 */
export function repairAttempts(progressMd: string, taskId: string): number {
  let count = 0
  const lines = progressMd.split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    if (ownerRequeueHeader.test(line)) {
      const body: string[] = []
      while (index + 1 < lines.length && !lines[index + 1]!.startsWith('### ')) body.push(lines[++index]!)
      if (body.join('\n').includes(taskId)) break
      continue
    }
    const match = progressHeader.exec(line)
    if (!match) continue
    if (match[2] === undefined) continue
    if (match[1] !== taskId) break
    count++
  }
  return count
}
