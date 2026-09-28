import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import type { SourceStamp } from './types'

export const sha256 = (bytes: string | Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
export const jsonHash = (value: unknown): string => sha256(JSON.stringify(value))
const forbidden = /(^|\/)(?:\.env[^/]*|secrets|credentials?[^/]*)(\/|$)|\.(?:pem|key|pfx)$/i

/** Constrain reads to explicit repository paths and reject links before opening bytes. */
export function safePath(root: string, path: string): string {
  if (!path || isAbsolute(path) || path.includes('\\') || path.includes(':') || path.split('/').some(p => !p || p === '.' || p === '..') || forbidden.test(path)) {
    throw new Error(`Unsafe repository path: ${path}`)
  }
  const absolute = resolve(root, path)
  const local = relative(realpathSync(root), absolute)
  if (local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local)) throw new Error('Path escapes repository')
  let at = root
  for (const part of path.split('/')) {
    at = resolve(at, part)
    try { if (lstatSync(at).isSymbolicLink()) throw new Error(`Linked path is not allowed: ${path}`) }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  }
  return absolute
}
export function atomicJson(root: string, path: string, value: unknown): void {
  const target = safePath(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(`${target}.tmp`, JSON.stringify(value, null, 2) + '\n')
  renameSync(`${target}.tmp`, target)
}
function walk(root: string, path: string): string[] {
  if (forbidden.test(path)) return []
  const absolute = safePath(root, path)
  const stat = lstatSync(absolute)
  if (stat.isDirectory()) return readdirSync(absolute).sort().flatMap(name => walk(root, `${path}/${name}`))
  return stat.isFile() ? [path] : []
}
/** Conservative content fingerprint. Docs, progress and Git commits alone do not invalidate pixels. */
export function fingerprint(root: string, production = false): SourceStamp {
  const inputs = ['src', 'public', 'quality/ui/capture', 'quality/ui/types.ts', 'quality/ui/contracts.ts',
    'quality/ui/schemas', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json',
    'playwright.config.ts', 'playwright.prodbuild.config.ts', 'vision/output.ts', 'vision/reporter.ts', 'vision/results.ts']
  if (production) inputs.push('dist')
  const files = inputs.flatMap(path => walk(root, path)).sort().map(path => ({ path, sha256: sha256(readFileSync(safePath(root, path))) }))
  return { commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', windowsHide: true }).trim(), sha256: jsonHash(files), files }
}
