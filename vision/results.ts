export interface TestAttempt { id: string; title: string; retry: number; status: string; errors: string[] }
export function aggregateResults(expectedIds: string[], attempts: TestAttempt[], findings: unknown[], runErrors: string[]) {
  const missing = expectedIds.filter(id => !attempts.some(a => a.id === id))
  const unsuccessful = attempts.filter(a => a.status !== 'passed')
  const unknown = attempts.filter(a => !expectedIds.includes(a.id))
  const complete = expectedIds.length > 0 && missing.length === 0 && unsuccessful.length === 0 && unknown.length === 0 && !findings.length && !runErrors.length
  return { complete, expected: expectedIds.length, attempts: attempts.length, missing, unsuccessful, unknown, findings, runErrors }
}
