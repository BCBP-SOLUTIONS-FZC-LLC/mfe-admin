// The remote's logs and traces, through the platform SDK only (/logging and /tracing); the metrics are
// ./metrics.ts. This decorates the metrics adapter into the one AdminTelemetry the app uses:
//   - a load or write that finishes `error` (a fault, not a business rejection) is logged once, with the
//     safe members of the problem (status, errorCode, traceId) and never the server's `detail`;
//   - every load and write runs in a span `admin.<kind>.<name>` that the SDK's HTTP client parents its
//     request spans to (and whose trace context it sends to the gateway).
// The SDK redacts sensitive keys in log fields and span attributes, and the shell exports (consent-gated).
// Before the shell starts tracing or logging (standalone page, tests) both are no-ops.
import { getLogger } from '@bcbp-solutions-fzc-llc/frontend-sdk/logging'
import { isProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { withSpan } from '@bcbp-solutions-fzc-llc/frontend-sdk/tracing'
import type { AdminTelemetry, Measurement } from '../../application/ports/telemetry'
import { APP_ID } from '../../shared/constants/app'
import { metricsTelemetry } from './metrics'

/** What of a failure may be logged: a problem's status, code and trace ID; any other error as the SDK serialises it. */
function failureFields(error: unknown): Record<string, unknown> {
  if (isProblemError(error)) return { status: error.status, ...(error.errorCode ? { errorCode: error.errorCode } : {}), ...(error.traceId ? { traceId: error.traceId } : {}) }
  return error === undefined ? {} : { error }
}

function logged<O extends string>(inner: Measurement<O>, log: (error: unknown) => void): Measurement<O> {
  let done = false
  return {
    finish(outcome, error) {
      if (done) return
      done = true
      if (outcome === 'error') log(error)
      inner.finish(outcome, error)
    },
  }
}

/** `base` (the metrics) plus logs of faults and trace spans. */
export function createAdminTelemetry(base: AdminTelemetry = metricsTelemetry): AdminTelemetry {
  const logger = () => getLogger({ mfe: APP_ID })
  return {
    loadStarted: (resource) => logged(base.loadStarted(resource), (error) => logger().warn('admin load failed', { resource, ...failureFields(error) })),
    actionStarted: (action) => logged(base.actionStarted(action), (error) => logger().error('admin write failed', { action, ...failureFields(error) })),
    stepUpRequested: (action) => base.stepUpRequested(action),
    trace: (kind, name, fn) => withSpan(`admin.${kind}.${name}`, () => fn(), { [kind]: name }),
  }
}

export const adminTelemetry: AdminTelemetry = createAdminTelemetry()
