# Handoff: A Browser Contract Test for the Real `mfe-admin` in web-shell (mfe-admin LLD §15 #10)

| Field | Value |
|---|---|
| Date | 15 December 2026 |
| From | `mfe-admin` |
| To | `web-shell` owners |
| Purpose | Add `admin.spec.ts` to web-shell's real-browser suite so the shell's production build is tested loading a real `mfe-admin` build, as it already is for `mfe-dashboard` and `mfe-me`; and cover the seat hand-off to the `billing` remote |
| Status | **Open.** Nothing in `web-shell` is changed from `mfe-admin` |
| Related | [mfe-admin-lld.md](mfe-admin-lld.md) §15 #10; [shared-components-and-navigation-handoff.md](shared-components-and-navigation-handoff.md); web-shell `test/browser/README.md`; the Commercial spec §4.3, §5.4 |

## 1. Why

web-shell's e2e and integration tests mount a **stub** `admin` remote (`test/e2e/shell.test.tsx` `OTHER_REMOTES`). Nothing loads the real build. A container global, share scope, SDK subpath, integrity, CSS, CSP, Trusted Types or router mismatch between the two builds is therefore found only after release. `me.spec.ts` and `dashboard.spec.ts` close that gap for their remotes; `admin` has no spec.

## 2. What `mfe-admin` provides

| Item | Value |
|---|---|
| Build | `npm ci && npm run build` writes `dist/` and `dist/remote-manifest-entry.json` (`admin`, version, `sha384` integrity, `ownerDomain: iam`) |
| Container | `__platform_mfe_admin`, exposes `./App`, no props |
| Mount | `/t/<slug>/admin/*`; the first screen is `/admin/users` (any other path redirects to it) |
| SDK | `1.0.0-alpha.10` (shared, never bundled); the shell must not be older |
| First-screen calls | session context (from the shell), `GET /v1/tenants/:id/members`, `GET /v1/tenants/:id/seat-usage`, `POST /v1/users:batch`, `GET /v1/tenants/:id/departments` |
| Seat hand-off (new) | "Upgrade plan" on the seat meter and the "No free seats" prompt call SDK `navigate('billing', '/t/<slug>/billing/seats?buy=<n>')`, `n = active + invited + 1 − licensed`, at least 1 |

## 3. What web-shell must do

### 3.1 `test/browser/server.ts`

| Change | Detail |
|---|---|
| `ADMIN_REMOTE`/`ADMIN_DIST` | `export const ADMIN = 'admin'`; `const adminBuild = () => builtRemote('ADMIN_DIST', ADMIN)`, as `accountBuild` does for `ME_DIST`. Without `ADMIN_DIST` the manifest lists no `admin` and the spec skips |
| Manifest | List `admin` (`ownerDomain: iam`, the build's integrity) next to `dashboard` and `me`, and serve its files under `/remotes/admin/<version>/` |
| Fake IAM, owner with a **full** workspace | P-27 answers `{ active_users: 8, pending_invitations: 2, licensed_seats: 10 }` for this case (a switch in `/__test/…`, or a second tenant); the default stays 3 / 0 / 10 so the banner cases are unchanged |
| Fake IAM, members | `GET /api/v1/tenants/<id>/members` answers one page: `{ items: [<member>], next_cursor: null }`, in the shape of `test/contract/swagger/iam-org-membership.yaml` in `mfe-admin` (`GET …/members`); `POST /api/v1/users:batch` answers `{ users: [] }` or the matching profiles; `GET …/departments` answers an empty list |
| Role map | The session's `roles` already include `tenant_owner`, so the shell's own map gives `manage:members` and the Admin entry |

Check the member and batch response shapes against the pinned Swagger before wiring; the remote reads a missing required field as an error screen, which a contract test must not mistake for a mount failure.

### 3.2 `test/browser/admin.spec.ts` (new; skips without `ADMIN_DIST`)

```bash
(cd ../mfe-admin && npm ci && npm run build)
ADMIN_DIST=../mfe-admin/dist npm run test-contract -- --project=chromium
```

| Case | Locks |
|---|---|
| Load | Sign in, click **Admin**, "Users" heading visible; the real remote loads (integrity, share scope, its CSS applied); no failed `/remotes/` request; no CSP violation (the standard `afterEach`) |
| Sub-menu | The Admin sub-menu (Users, Departments, Group mappings, Settings, Audit log) opens each page under the shell's router with no reload; the URL stays `/t/acme/admin/<section>`; a reload on `/t/acme/admin/departments` returns to it |
| Seat hand-off | With the full-workspace P-27, the "Seat usage" card shows **Upgrade plan**; clicking it changes the URL to `/t/acme/billing/seats?buy=1` without a reload (the shell's navigator), and the shell mounts its `billing` route. No `billing` remote is in the manifest, so assert the URL and the shell's remote-load failure state, not billing content |
| Read-only | With P-35 `read_only: true`, the Users screen's controls are disabled and nothing reaches the network as a write |

### 3.3 CI

Add an `Admin contract` job beside `Dashboard contract`: check out `BCBP-SOLUTIONS-FZC-LLC/mfe-admin` at `vars.ADMIN_REF` (default `main`), `npm ci` with a `read:packages` token (its `.npmrc` uses GitHub Packages), `npm run build`, then run `test-contract` with `ADMIN_DIST`. Informational like the other contract jobs. `CI_REPO_READ_TOKEN` needs read access to `mfe-admin`.

### 3.4 Docs

Add an "Admin contract (`admin.spec.ts`)" section to `test/browser/README.md` (the table above) and mention `ADMIN_DIST` where `REMOTE_DIST` and `ME_DIST` are listed.

## 4. Not in scope

- The `billing` remote (`mfe-billing`): the Commercial spec's screens and the `/billing/seats?buy=<n>` page. Until it exists the hand-off ends at the shell's load-failure state.
- IAM data flows of the admin screens: tested in `mfe-admin` (`test/e2e` against its fake IAM).
- Shell items WS-COM-* beyond what the shell already ships (`BILLING_REMOTE`, `/billing/*`, the Billing sidebar entry).

## 5. What `mfe-admin` does in return

| Item | Status |
|---|---|
| Keep `npm run build` writing `remote-manifest-entry.json` | Done |
| Seat hand-off path `/billing/seats?buy=<n>` | Done (unreleased) |
| Keep the accessible names the spec uses (Users, Seat usage, Upgrade plan, Admin sub-menu labels) | Held by `mfe-admin`'s existing tests |
| Flip LLD §15 #10 to resolved | When `admin.spec.ts` is green in web-shell CI |
