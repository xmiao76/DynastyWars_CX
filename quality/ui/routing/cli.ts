import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import type { Calibration, CalibrationContext, Catalog, Findings, Review, State } from '../types'
import { loadCalibrations } from '../calibration'
import { atomicJson, fingerprint, safePath, sha256 } from '../capture/files'
import { parseQueue } from './queue'
import { decideRoute } from './routing'
import { submitErrors, validateIteration, type LoopPhase, type LoopResult } from './validate'

const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
const [command, ...args] = process.argv.slice(2)

function flag(name: string): string | undefined {
  const at = args.indexOf('--' + name)
  return at >= 0 ? args[at + 1] : undefined
}
function flags(name: string): string[] {
  const out: string[] = []
  args.forEach((entry, index) => { if (entry === '--' + name && args[index + 1]) out.push(args[index + 1]!) })
  return out
}
function readText(path: string): string {
  return readFileSync(safePath(root, path), 'utf8')
}
function readJson<T>(path: string): T {
  return JSON.parse(readText(path)) as T
}
function readOptional<T>(path: string): T | null {
  try {
    return readJson<T>(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}
function loadReviews(): { fileId: string; report: Review }[] {
  let files: string[]
  try {
    files = readdirSync(safePath(root, 'quality/ui/reviews')).filter(f => /^[A-Za-z0-9_.-]+\.json$/.test(f)).sort()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  return files.map(f => ({ fileId: f.replace(/\.json$/, ''), report: readJson<Review>('quality/ui/reviews/' + f) }))
}
function loadCalibrationInputs(): {
  calibrations: Calibration[]
  calibrationContexts: Map<string, CalibrationContext>
} {
  const loaded = loadCalibrations(root)
  return {
    calibrations: loaded.map(item => item.record),
    calibrationContexts: new Map(loaded.map(item => [item.record.id, item.context])),
  }
}
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

try {
  if (command === 'decide') {
    const format = flag('format') ?? 'text'
    if (format !== 'json' && format !== 'text') throw new Error('Use --format json|text')
    const catalog = readJson<Catalog>('quality/ui/catalog.json')
    const catalogSha256 = sha256(readText('quality/ui/catalog.json'))
    const calibrationInputs = loadCalibrationInputs()
    let sourceSha256: string | null = null
    try {
      sourceSha256 = fingerprint(root).sha256
    } catch (error) {
      console.error('Source fingerprint unavailable; drift checks skipped: ' + message(error))
    }
    let signalsConfigured = false
    try {
      const project = readText('PROJECT.md')
      signalsConfigured = project.includes('npm run signal') && project.includes('npm run vision')
    } catch {
      signalsConfigured = false
    }
    const decision = decideRoute({ queue: parseQueue(readText('TASKS.md')), progressMd: readText('PROGRESS.md'),
      state: readOptional<State>('quality/ui/state.json'), findings: readOptional<Findings>('quality/ui/findings.json'),
      catalog, reviews: loadReviews(), sourceSha256, catalogSha256, signalsConfigured, ...calibrationInputs })
    if (format === 'json') {
      console.log(JSON.stringify(decision, null, 2))
    } else {
      console.log('phase: ' + decision.phase)
      if (decision.taskId) console.log('task: ' + decision.taskId + (decision.attempt ? ' (attempt ' + decision.attempt + ')' : ''))
      if (decision.captureRun) console.log('run: artifacts/ui-review/' + decision.captureRun)
      if (decision.slice.length) console.log('slice: ' + decision.slice.length + ' cases\n- ' + decision.slice.join('\n- '))
      if (decision.mustBlock) console.log('mustBlock: mark BLOCKED, do not implement')
      console.log('reasons:\n- ' + decision.reasons.join('\n- '))
    }
  } else if (command === 'submit') {
    const taskId = flag('task')
    const run = flag('run')
    const cases = [...new Set(flags('case'))]
    const note = flag('note') ?? ''
    if (!taskId || !run || !cases.length) throw new Error('Use submit --task <id> --run <run-id> --case <id>... [--note <text>]')
    const state = readOptional<State>('quality/ui/state.json')
    if (!state) throw new Error('Routing state not initialized')
    const problems = submitErrors({ root, state, queue: parseQueue(readText('TASKS.md')),
      catalog: readJson<Catalog>('quality/ui/catalog.json'), taskId, run, cases })
    if (problems.length) throw new Error(problems.join('; '))
    state.pendingReview.push({ taskId, captureRun: run, caseIds: cases, submittedAt: new Date().toISOString(), note })
    atomicJson(root, 'quality/ui/state.json', state)
    console.log('Submitted ' + taskId + ' for review (' + cases.length + ' cases from run ' + run + ')')
  } else if (command === 'check') {
    const phase = flag('phase')
    const result = flag('result')
    if (!phase || !['review', 'consumer', 'producer-audit', 'producer'].includes(phase)) {
      throw new Error('Use check --phase review|consumer|producer-audit|producer --result COMPLETED|IN_PROGRESS|IDLE|BLOCKED|REGRESSION')
    }
    if (!result || !['COMPLETED', 'IN_PROGRESS', 'IDLE', 'BLOCKED', 'REGRESSION'].includes(result)) {
      throw new Error('Use check --phase review|consumer|producer-audit|producer --result COMPLETED|IN_PROGRESS|IDLE|BLOCKED|REGRESSION')
    }
    const catalog = readJson<Catalog>('quality/ui/catalog.json')
    const state = readOptional<State>('quality/ui/state.json')
    const findings = readOptional<Findings>('quality/ui/findings.json')
    const catalogSha256 = sha256(readText('quality/ui/catalog.json'))
    const calibrationInputs = loadCalibrationInputs()
    let sourceSha256: string | null = null
    try {
      sourceSha256 = fingerprint(root).sha256
    } catch (error) {
      console.error('Source fingerprint unavailable; drift checks skipped: ' + message(error))
    }
    const errors = validateIteration({ root, queue: parseQueue(readText('TASKS.md')), progressMd: readText('PROGRESS.md'),
      state, findings, catalog, reviews: loadReviews(), sourceSha256, catalogSha256,
      phase: phase as LoopPhase, result: result as LoopResult, ...calibrationInputs })
    if (errors.length) {
      for (const error of errors) console.error('INVALID: ' + error)
      process.exitCode = 1
    } else {
      console.log('VALID ' + phase + ' ' + result + (state ? '' : ' (legacy: no routing state)'))
    }
  } else {
    throw new Error('Use decide, submit or check')
  }
} catch (error) {
  console.error(message(error))
  process.exitCode = 1
}
