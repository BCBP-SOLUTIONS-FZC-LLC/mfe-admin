// The port the use cases and feature hooks record through. The adapter (infrastructure/telemetry)
// turns these into the Tier 3 iam_admin_* metrics, the logs of faults and the trace spans, all through
// the platform SDK; presentation and application never import the SDK's metrics, logging or tracing.
import type { ActionOutcome, AdminAction, LoadOutcome, LoadResource, StepUpAction } from '../../domain/events/admin-events'

/** A started measurement: finish it once, with its outcome. A second call is ignored. */
export interface Measurement<O> {
  /** `error` is the failure behind an `error` outcome: it is logged (never its server `detail`). */
  finish(outcome: O, error?: unknown): void
}

export interface AdminTelemetry {
  /** A data load starts; finish with `success` or `error`. Superseded loads are never finished. */
  loadStarted(resource: LoadResource): Measurement<LoadOutcome>
  /** An admin write starts; finish with `success`, `failure` (business rejection) or `error` (fault). */
  actionStarted(action: AdminAction): Measurement<ActionOutcome>
  /**
   * Runs `fn` in a trace span named `admin.<kind>.<name>`, so the HTTP request it starts is a child of it.
   * Start the call before the first `await` in `fn`: the browser has no async context propagation.
   */
  trace<T>(kind: 'load' | 'action', name: string, fn: () => Promise<T>): Promise<T>
  /** The user started step-up from an admin action. */
  stepUpRequested(action: StepUpAction): void
}
