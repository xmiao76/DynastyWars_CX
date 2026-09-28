import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { build, createServer, preview } from 'vite'
import { chromium } from '@playwright/test'
import { catalogErrors, expandCatalog } from '../contracts'
import type { Catalog } from '../types'
import { atomicJson, fingerprint, jsonHash, safePath, sha256 } from './files'
import { captureStatus, reviewDraft, validateCapture } from './manifest'
import { captureCase, selectCases, type CaptureSessions } from './recipes'
import { EvidenceWriter, writeIndex } from './evidence'
import type { CaptureManifest, CaptureOptions } from './types'

const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
const args = process.argv.slice(2)
const command = args.shift() ?? 'capture'
const values = new Map<string, string[]>(); let runPath: string | undefined
while (args.length) {
  const key = args.shift()!
  if (!key.startsWith('--')) { if (runPath) throw new Error('Unexpected argument'); runPath = key; continue }
  if (!['--scope', '--mode', '--case', '--preset'].includes(key) || !args[0] || args[0].startsWith('--')) throw new Error(`Unknown/missing option ${key}`)
  values.set(key, [...(values.get(key) ?? []), args.shift()!])
}
const catalogPath = safePath(root, 'quality/ui/catalog.json')
const catalog: Catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
const errors = catalogErrors(catalog)
if (errors.length) throw new Error(errors.join('\n'))
const reportOnly = (validation: ReturnType<typeof validateCapture>) => ({ ...validation, context: undefined })

if (command === 'check' || command === 'index') {
  if (!runPath || !/^artifacts\/ui-review\/[a-zA-Z0-9-]+$/.test(runPath)) throw new Error('Supply a repository-relative artifacts/ui-review/<run-id> directory')
  const manifest: CaptureManifest = JSON.parse(readFileSync(safePath(root, `${runPath}/manifest.json`), 'utf8'))
  const validation = validateCapture(root, manifest, catalog)
  if (command === 'index') {
    // Existing sheets are preserved; rebuilding navigation must not duplicate artifacts.
    await writeIndex(new EvidenceWriter(root, manifest), false)
  }
  const report = reportOnly(validation)
  atomicJson(root, `${runPath}/validation.json`, report)
  console.log(JSON.stringify(report, null, 2))
  process.exitCode = validation.complete ? 0 : 1
} else if (command === 'capture') {
  if (runPath) throw new Error('Capture output directories are unique and generated automatically')
  const scope = values.get('--scope')?.[0] ?? 'smoke', mode = values.get('--mode')?.[0] ?? 'dev'
  if (!['smoke', 'full', 'task'].includes(scope) || !['dev', 'production'].includes(mode)) throw new Error('Invalid scope or mode')
  const all = expandCatalog(catalog)
  const preset = values.get('--preset')?.[0]
  if (preset && (scope !== 'task' || preset !== 'cast')) throw new Error('Use --scope task --preset cast for the cast/pose/facing matrix')
  const selected = selectCases(catalog, all, scope as CaptureOptions['scope'], preset ? all.filter(c => c.mode === 'gameplay-frame').map(c => c.id) : values.get('--case') ?? [])
  const config: CaptureOptions = { scope: scope as CaptureOptions['scope'], mode: mode as CaptureOptions['mode'], caseIds: selected.map(c => c.id), seed: 42, recipeVersion: 1 }
  const runId = `${new Date().toISOString().replace(/[^0-9]/g, '')}-${randomUUID().slice(0, 8)}`
  const directory = `artifacts/ui-review/${runId}`
  mkdirSync(safePath(root, directory), { recursive: true })
  const manifest: CaptureManifest = { schemaVersion: 1, runId, createdAt: new Date().toISOString(), status: 'running',
    source: fingerprint(root), catalogSha256: sha256(readFileSync(catalogPath)), configSha256: jsonHash(config), config,
    browserVersion: 'not-started', devices: catalog.devices.map(d => ({ ...d, deviceScaleFactor: 1, emulated: d.touch })),
    commands: [{ name: 'capture', exitCode: null }], results: [], artifacts: [], errors: [] }
  atomicJson(root, `${directory}/manifest.json`, manifest)
  atomicJson(root, 'artifacts/ui-review/latest-run.json', { runId, status: 'running', complete: false })
  console.log(`Capture run: ${directory} (${selected.length} requested cases)`)
  let closeServer: (() => Promise<void>) | undefined
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  const writer = new EvidenceWriter(root, manifest)
  try {
    if (mode === 'production') {
      await build({ root, envDir: false })
      const server = await preview({ root, envDir: false, preview: { host: '127.0.0.1', port: 4320, strictPort: true } })
      closeServer = () => new Promise<void>((resolve, reject) => { server.httpServer.close(error => error ? reject(error) : resolve()); if ('closeAllConnections' in server.httpServer) server.httpServer.closeAllConnections() })
    } else {
      const server = await createServer({ root, envDir: false, optimizeDeps: { entries: ['index.html'] },
        server: { host: '127.0.0.1', port: 5175, strictPort: true, watch: { ignored: ['**/artifacts/**', '**/.env*', '**/secrets/**'] } } })
      try { await server.listen() } catch (error) { await server.close(); throw error }
      closeServer = () => server.close()
    }
    manifest.source = fingerprint(root, mode === 'production')
    browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
    manifest.browserVersion = browser.version()
    const sessions: CaptureSessions = new Map()
    for (const [index, c] of selected.entries()) {
      const result = await captureCase(browser, writer, c, catalog, `http://127.0.0.1:${mode === 'production' ? 4320 : 5175}`, sessions)
      manifest.results.push(result)
      atomicJson(root, `${directory}/manifest.json`, manifest)
      console.log(`${index + 1}/${selected.length} ${result.status}: ${c.id}${result.reason ? ` — ${result.reason}` : ''}`)
    }
    if (fingerprint(root, mode === 'production').sha256 !== manifest.source.sha256) throw new Error('Source changed during capture')
    manifest.commands[0]!.exitCode = manifest.results.every(r => r.status === 'captured') ? 0 : 1
  } catch (error) {
    manifest.errors.push(error instanceof Error ? error.message : String(error))
    manifest.commands[0]!.exitCode = 1
  } finally {
    await browser?.close()
    await closeServer?.()
    manifest.status = captureStatus(config.caseIds, manifest.results, manifest.errors)
    await writeIndex(writer)
    atomicJson(root, `${directory}/manifest.json`, manifest)
    atomicJson(root, `${directory}/review-draft.json`, reviewDraft(manifest, catalog))
    let validation = validateCapture(root, manifest, catalog)
    for (const record of manifest.results) {
      const issues = validation.caseErrors[record.caseId]
      if (issues && record.status === 'captured') { record.status = 'failed'; record.reason = issues.join('; ') }
    }
    if (Object.keys(validation.caseErrors).length) {
      manifest.commands[0]!.exitCode = 1
      manifest.status = captureStatus(config.caseIds, manifest.results, manifest.errors)
      atomicJson(root, `${directory}/manifest.json`, manifest)
      atomicJson(root, `${directory}/review-draft.json`, reviewDraft(manifest, catalog))
      await writeIndex(writer, false)
      validation = validateCapture(root, manifest, catalog)
    }
    if (manifest.status === 'complete' && !validation.complete) {
      manifest.errors.push(...validation.errors)
      manifest.status = 'failed'
      manifest.commands[0]!.exitCode = 1
      atomicJson(root, `${directory}/manifest.json`, manifest)
      await writeIndex(writer, false)
      validation = validateCapture(root, manifest, catalog)
    }
    const report = reportOnly(validation)
    atomicJson(root, `${directory}/validation.json`, report)
    atomicJson(root, 'artifacts/ui-review/latest-run.json', { runId, status: manifest.status, complete: validation.complete })
    if (validation.complete) atomicJson(root, `artifacts/ui-review/last-complete-${config.scope}-${config.mode}.json`, { runId, sourceSha256: manifest.source.sha256, catalogSha256: manifest.catalogSha256 })
    console.log(JSON.stringify(report, null, 2))
    console.log(`Evidence index: ${directory}/index.html`)
    process.exitCode = validation.complete ? 0 : 1
  }
} else throw new Error('Use capture, check or index')
