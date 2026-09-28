import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { atomicJson } from '../quality/ui/capture/files'
import { visionRunId } from './output'
import { aggregateResults, type TestAttempt } from './results'

/** One final aggregator; specs can never erase each other's evidence. */
export default class VisionReporter implements Reporter {
  private expected: string[] = []
  private attempts: TestAttempt[] = []
  private errors: string[] = []
  private active = false
  private runId = visionRunId()
  private directory = `artifacts/vision/runs/${this.runId}`
  onBegin(_config: FullConfig, suite: Suite): void {
    this.expected = suite.allTests().filter(test => test.parent.project()?.name === 'vision').map(test => test.id)
    this.active = this.expected.length > 0
    if (!this.active) return
    mkdirSync(join(this.directory, 'attempts'), { recursive: true })
    atomicJson(process.cwd(), `${this.directory}/run.json`, { runId: this.runId, status: 'running', expectedIds: this.expected })
    atomicJson(process.cwd(), 'artifacts/vision/latest-run.json', { runId: this.runId, status: 'running', directory: this.directory })
  }
  onTestEnd(test: TestCase, result: TestResult): void {
    if (test.parent.project()?.name !== 'vision') return
    const attempt: TestAttempt = { id: test.id, title: test.titlePath().join(' / '), retry: result.retry, status: result.status,
      errors: result.errors.map(error => error.message ?? String(error.value)) }
    this.attempts.push(attempt)
    const name = createHash('sha256').update(test.id).digest('hex').slice(0, 16)
    writeFileSync(join(this.directory, 'attempts', `${name}-${result.retry}.json`), JSON.stringify(attempt, null, 2), { flag: 'wx' })
  }
  onError(error: TestError): void { this.errors.push(error.message ?? String(error.value)) }
  onEnd(result: FullResult): void {
    if (!this.active) return
    if (result.status !== 'passed') this.errors.push(`Playwright run status: ${result.status}`)
    const findings: unknown[] = []
    for (const spec of ['frames', 'parity']) {
      const path = join(this.directory, spec, 'findings.jsonl')
      // A selected partial run must not masquerade as the entire visual signal.
      if (!existsSync(path)) { this.errors.push(`Missing spec findings: ${spec}`); continue }
      for (const line of readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean)) {
        try { findings.push({ spec, finding: JSON.parse(line) }) }
        catch { this.errors.push(`Malformed findings in ${spec}`) }
      }
    }
    const summary = { runId: this.runId, ...aggregateResults(this.expected, this.attempts, findings, this.errors) }
    atomicJson(process.cwd(), `${this.directory}/summary.json`, summary)
    atomicJson(process.cwd(), `${this.directory}/run.json`, { runId: this.runId, status: summary.complete ? 'complete' : 'incomplete', expectedIds: this.expected })
    atomicJson(process.cwd(), 'artifacts/vision/latest-run.json', { runId: this.runId, status: summary.complete ? 'complete' : 'incomplete', directory: this.directory })
    // Keep a compatibility signal for the existing producer, including aborts
    // and timeouts; authoritative images/reports always live in this run folder.
    const issues = [...findings, ...summary.unsuccessful.map(attempt => ({ kind: 'test', ...attempt })),
      ...summary.missing.map(id => ({ kind: 'missing-test', id })), ...this.errors.map(detail => ({ kind: 'run', detail }))]
    writeFileSync('artifacts/vision/findings.jsonl', issues.map(issue => JSON.stringify(issue)).join('\n') + (issues.length ? '\n' : ''))
    if (summary.complete) atomicJson(process.cwd(), 'artifacts/vision/last-complete.json', { runId: this.runId, directory: this.directory })
  }
}
