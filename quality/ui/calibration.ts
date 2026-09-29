import { readdirSync, readFileSync } from 'node:fs'
import type { Calibration, CalibrationContext } from './types'
import { safePath, sha256 } from './capture/files'

export interface LoadedCalibration {
  fileId: string
  record: Calibration
  context: CalibrationContext
}

/** Load tracked calibration records and independently verify every evidence byte. */
export function loadCalibrations(root: string): LoadedCalibration[] {
  let files: string[]
  try {
    files = readdirSync(safePath(root, 'quality/ui/calibrations'))
      .filter(file => /^[A-Za-z0-9_.-]+\.json$/.test(file))
      .sort()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  return files.map(file => {
    const record = JSON.parse(readFileSync(safePath(root, 'quality/ui/calibrations/' + file), 'utf8')) as Calibration
    const verifiedEvidence = new Map<string, string>()
    for (const item of record.evidence) {
      try {
        verifiedEvidence.set(item.id, sha256(readFileSync(safePath(root, item.path))))
      } catch {
        // Leave the item absent so the contract reports it as unverified.
      }
    }
    return {
      fileId: file.replace(/\.json$/, ''),
      record,
      context: {
        catalogSha256: record.catalogSha256,
        sourceSha256: record.sourceSha256,
        verifiedEvidence,
      },
    }
  })
}

export function calibrationById(records: LoadedCalibration[]): Map<string, LoadedCalibration> {
  return new Map(records.map(record => [record.record.id, record]))
}
