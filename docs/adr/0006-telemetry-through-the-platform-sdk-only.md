# ADR 0006: Logs, metrics and traces go through the platform SDK only

## Status

Accepted (2026-12-21). Follows the Frontend Architecture Constitution's observability standard and the Enterprise Platform Observability Standard. (`mfe-dashboard` keeps its own ADR 0007 on the same subject.)

## Context

The constitution asks for OpenTelemetry, correlation IDs, structured logging, error boundaries and distributed tracing in every remote. In this platform the SDK (`platform-reactcommon`) owns all of that: the shell starts logging, metrics and tracing, applies redaction and consent, exports over OTLP, and its HTTP client parents request spans and sends `traceparent`. A remote that talked to OpenTelemetry, a Prometheus client or `console` itself would bypass redaction, consent and the metric registry.

Before this ADR only metrics were emitted; the LLD described a logged failed load that did not exist, and no spans were made.

## Decision

- **Metrics:** Tier 3 `iam_admin_*` only, through `getServiceMeter`, defined in `infrastructure/telemetry/metrics.ts` (docs/observability/metrics.md).
- **Traces:** every load and write runs in an SDK span (`withSpan`, `admin.load.<resource>`, `admin.action.<action>`), so the SDK client's request span is its child.
- **Logs:** a load or write that finishes `error` is logged once through `getLogger` with `status`, `errorCode` and `traceId`, never the server's `detail`. A business rejection is not logged as a fault.
- One adapter, `infrastructure/telemetry/observability.ts`, wraps the metrics adapter into the `AdminTelemetry` port. Application and presentation see only the port.
- Enforced: arch-lint bars presentation from the SDK's `/logging`, `/tracing` and `/metrics`, and bars OpenTelemetry, Prometheus and web-vitals everywhere in `src/`; `test/unit/sdk/dependency-rules.test.ts` keeps `withSpan` and `getTracer` in `observability.ts`, `getLogger` in `infrastructure/`, and `console`, hand-made `traceparent` and beacons out of `src/`.
- The remote never starts logging, metrics, tracing or exporting: that is the shell's.

## Consequences

- The built remote consumes `frontend-sdk/tracing` from the shell (the shell shares every SDK subpath).
- Before the shell starts tracing, or with telemetry off, spans and logs are no-ops; the standalone page exports nothing.
- A thrown 4xx is recorded as an error on its span (the SDK's `withSpan`).
- A new metric still needs the inventory page and the registry check; a shared (`platform_*`, `iam_*`) metric still needs governance approval.
