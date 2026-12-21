// The logs and traces of the admin remote go through the SDK's /logging and /tracing only: what the
// adapter hands them, and that a business rejection is not logged as a fault. (The SDK's own redaction,
// export and sampling are its tests' concern.)
import { ProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { beforeEach, describe, expect, it, rs } from '@rstest/core'
import type { AdminTelemetry } from '../../../src/application/ports/telemetry'

const warn = rs.fn()
const error = rs.fn()
const withSpan = rs.fn(async (_name: string, fn: () => unknown, ...rest: unknown[]) => (rest, fn()))

rs.mock('@bcbp-solutions-fzc-llc/frontend-sdk/logging', () => ({ getLogger: () => ({ warn, error }) }))
rs.mock('@bcbp-solutions-fzc-llc/frontend-sdk/tracing', () => ({ withSpan }))

const { createAdminTelemetry } = await import('../../../src/infrastructure/telemetry/observability')

const finishes: string[] = []
const base: AdminTelemetry = {
  loadStarted: (r) => ({ finish: (o) => void finishes.push(`load:${r}:${o}`) }),
  actionStarted: (a) => ({ finish: (o) => void finishes.push(`action:${a}:${o}`) }),
  stepUpRequested: (a) => void finishes.push(`stepUp:${a}`),
  trace: (_k, _n, fn) => fn(),
}
const problem = new ProblemError({ type: 'about:blank', title: 'T', status: 503, errorCode: 'DB_UNAVAILABLE', traceId: 'abc123', detail: 'secret server text', extensions: {} })

beforeEach(() => {
  warn.mockClear()
  error.mockClear()
  withSpan.mockClear()
  finishes.length = 0
})

describe('createAdminTelemetry', () => {
  it('logs a failed load once at warn with the status, code and trace ID, never the server detail', () => {
    const load = createAdminTelemetry(base).loadStarted('members')
    load.finish('error', problem)
    load.finish('error', problem)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('admin load failed', { resource: 'members', status: 503, errorCode: 'DB_UNAVAILABLE', traceId: 'abc123' })
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret server text')
    expect(finishes).toEqual(['load:members:error'])
  })

  it('logs a failed write at error, and any other error as the SDK serialises it', () => {
    const boom = new TypeError('boom')
    createAdminTelemetry(base).actionStarted('invite').finish('error', boom)
    expect(error).toHaveBeenCalledWith('admin write failed', { action: 'invite', error: boom })
    expect(finishes).toEqual(['action:invite:error'])
  })

  it('logs nothing for a success or a business rejection, and still records the metric', () => {
    const t = createAdminTelemetry(base)
    t.actionStarted('invite').finish('failure', problem)
    t.loadStarted('members').finish('success')
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(finishes).toEqual(['action:invite:failure', 'load:members:success'])
  })

  it('runs a load or write in a span named admin.<kind>.<name> and returns its result', async () => {
    const t = createAdminTelemetry(base)
    await expect(t.trace('load', 'members', async () => 7)).resolves.toBe(7)
    await t.trace('action', 'invite', async () => 1)
    expect(withSpan.mock.calls.map((c) => [c[0], c[2]])).toEqual([
      ['admin.load.members', { load: 'members' }],
      ['admin.action.invite', { action: 'invite' }],
    ])
  })

  it('passes a failed call through the span untouched (the SDK records it on the span)', async () => {
    withSpan.mockImplementationOnce(async (_n, fn) => fn())
    await expect(createAdminTelemetry(base).trace('load', 'members', async () => { throw problem })).rejects.toBe(problem)
  })

  it('forwards step-up to the metrics', () => {
    createAdminTelemetry(base).stepUpRequested('reset_mfa')
    expect(finishes).toEqual(['stepUp:reset_mfa'])
  })
})
