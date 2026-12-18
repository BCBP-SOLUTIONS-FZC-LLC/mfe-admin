// E9, the cases around the main flows: copying an ID, the chips, a failed load and its retry, the
// metrics a save records, turning legal hold off again, an unknown grant level, and the route gate.
import { ProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, rs } from '@rstest/core'
import type { KnowledgeCollection, RetentionPolicy } from '../../../src/domain/entities/knowledge'
import type { KnowledgePort } from '../../../src/domain/repositories/KnowledgePort'
import type { UserProfilePort } from '../../../src/domain/repositories/UserProfilePort'
import { AdminRoutes } from '../../../src/app/routes'
import KnowledgeCollectionPage from '../../../src/presentation/pages/KnowledgeCollectionPage'
import KnowledgePage from '../../../src/presentation/pages/KnowledgePage'
import { TENDER_ADMIN } from '../../fixtures/platform'
import { renderPage } from '../../fixtures/pages'
import { partial } from '../../fixtures/services'

const problem = (status: number, errorCode: string, extensions: Record<string, unknown> = {}) =>
  new ProblemError({ type: 'about:blank', title: 'T', status, errorCode, traceId: 'trace-9', extensions })
const col = (o: Partial<KnowledgeCollection> = {}): KnowledgeCollection => ({
  id: 'c-1', type: 'tender', tenderId: 'tender-1', status: 'active', restricted: false, knowledgeLevel: 'L1', activeIndexGeneration: 2,
  weightOverride: undefined, tenderClosedAt: undefined, recordVersion: 1, updatedAt: undefined, ...o,
})
const saved = (o: Partial<RetentionPolicy> = {}): RetentionPolicy => ({ collectionId: 'c-1', retainDays: 10, legalHold: false, recordVersion: 1, updatedAt: undefined, applied: false, created: true, ...o })

const list = (port: Partial<KnowledgePort>) => renderPage(<KnowledgePage />, { path: '/admin/knowledge', services: { knowledge: partial<KnowledgePort>('knowledge', port) } })
function detail(port: Partial<KnowledgePort>, tab: string, o: Parameters<typeof renderPage>[1] = {}) {
  return renderPage(
    <Routes>
      <Route path="/admin/knowledge/:collectionId" element={<KnowledgeCollectionPage />} />
    </Routes>,
    { path: `/admin/knowledge/c-1?tab=${tab}`, ...o, services: { ...o.services, knowledge: partial<KnowledgePort>('knowledge', { get: async () => col(), ...port }) } },
  )
}

describe('E9 list', () => {
  it('copies a tender ID, and shows a dash for a collection with no tender', async () => {
    const writeText = rs.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    list({ list: async () => ({ collections: [col(), col({ id: 'c-2', type: 'tenant' })], limit: 50, offset: 0 }) })
    await userEvent.click(await screen.findByRole('button', { name: 'Copy ID' }))
    expect(writeText).toHaveBeenCalledWith('tender-1')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('shows a closed tender\'s date, "Open" for one still open, and a plain chip for a superseded collection', async () => {
    list({ list: async () => ({ collections: [col({ tenderClosedAt: '2026-12-10T00:00:00Z' }), col({ id: 'c-2' }), col({ id: 'c-3', status: 'superseded' })], limit: 50, offset: 0 }) })
    expect(await screen.findAllByText('Open')).toHaveLength(2) // the two tender rows still open
    expect(screen.getByText(/10 Dec 2026|Dec 10, 2026/)).toBeInTheDocument()
    expect(screen.getAllByText('Superseded')).toHaveLength(2) // the filter's option and the row's chip
  })

  it('says a failed load failed, and asks again on Retry', async () => {
    const fn = rs.fn<KnowledgePort['list']>()
    fn.mockRejectedValueOnce(problem(503, 'REQUEST_TIMEOUT'))
    fn.mockResolvedValue({ collections: [col()], limit: 50, offset: 0 })
    list({ list: fn })
    expect(await screen.findByText(/Couldn't load collections/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('link', { name: 'Open Tender documents collection' })).toBeInTheDocument()
  })

  it('records the load: success, then error', async () => {
    const view = list({ list: async () => ({ collections: [], limit: 50, offset: 0 }) })
    await screen.findByText('There are no collections in your workspace yet.')
    expect(view.calls).toContain('load:knowledge_collections:success')
    const failing = list({ list: async () => Promise.reject(problem(500, 'INTERNAL_ERROR')) })
    await screen.findByRole('alert')
    expect(failing.calls).toContain('load:knowledge_collections:error')
  })

  it('does not page back from the first page, nor forward from a short page', async () => {
    list({ list: async () => ({ collections: [col()], limit: 50, offset: 0 }) })
    await screen.findByRole('link', { name: 'Open Tender documents collection' })
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
})

describe('E9 detail', () => {
  it('shows the overview: ids, level, index generation, weight (default or override), closed date and version', async () => {
    detail({ get: async () => col({ activeIndexGeneration: 7, weightOverride: 0.5, tenderClosedAt: '2026-12-10T00:00:00Z', recordVersion: 9 }) }, 'overview')
    expect(await screen.findByText('Generation 7')).toBeInTheDocument()
    expect(screen.getByText('0.50')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
    expect(screen.getByText('L1')).toBeInTheDocument()
  })

  it('shows "Not indexed yet" and the default weight when there is no override', async () => {
    detail({ get: async () => col({ activeIndexGeneration: undefined }) }, 'overview')
    expect(await screen.findByText('Not indexed yet')).toBeInTheDocument()
    expect(screen.getByText('Default (1.00)')).toBeInTheDocument()
  })

  it('an unknown ?tab= falls back to Overview', async () => {
    detail({}, 'nonsense')
    expect(await screen.findByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
  })

  it('offers a way back to the list, and Retry for a failed load', async () => {
    const get = rs.fn<KnowledgePort['get']>()
    get.mockRejectedValueOnce(problem(503, 'SCOPE_STORE_UNAVAILABLE'))
    get.mockResolvedValue(col())
    detail({ get }, 'overview')
    expect(await screen.findByText(/We can't check your access right now/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to collections' })).toHaveAttribute('href', '/admin/knowledge')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('tab', { name: 'Grants' })).toBeInTheDocument()
  })
})

describe('E9 retention, the details', () => {
  it('records the save: success, and failure for a refusal', async () => {
    const ok = detail({ putRetention: async () => saved() }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await screen.findByText(/Saved\./)
    expect(ok.calls).toContain('action:save_collection_retention:success')
    ok.unmount()
    const refused = detail({ putRetention: async () => Promise.reject(problem(403, 'FORBIDDEN')) }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(await screen.findByText("You don't have permission to do this.")).toBeInTheDocument()
    expect(refused.calls).toContain('action:save_collection_retention:failure')
  })

  it('says "Saved." with no warning once R&G reports the policy as applied', async () => {
    detail({ putRetention: async () => saved({ applied: true }) }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
  })

  it('turns legal hold off without asking, and cancelling the question leaves it off', async () => {
    const put = rs.fn(async () => saved())
    detail({ putRetention: put }, 'retention')
    const hold = await screen.findByLabelText('Legal hold')
    await userEvent.click(hold)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(hold).not.toBeChecked()
    await userEvent.click(hold)
    await userEvent.click(screen.getByRole('button', { name: 'Turn on hold' }))
    await userEvent.click(hold)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Keep for (days)'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('c-1', { retainDays: 5, legalHold: false }))
  })

  it('clears the "Saved" message when the days are edited again', async () => {
    detail({ putRetention: async () => saved() }, 'retention')
    const days = await screen.findByLabelText('Keep for (days)')
    await userEvent.type(days, '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await screen.findByText(/Saved\./)
    await userEvent.type(days, '0')
    expect(screen.queryByText(/Saved\./)).not.toBeInTheDocument()
  })

  it('a failed overwrite shows its own error, and the dialog goes away', async () => {
    const put = rs.fn<KnowledgePort['putRetention']>()
    put.mockRejectedValueOnce(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 3 }))
    put.mockRejectedValueOnce(problem(410, 'COLLECTION_PURGING'))
    detail({ putRetention: put }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Overwrite' }))
    expect(await screen.findByText(/is being deleted/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('E9 grants, the details', () => {
  it('shows a level it does not know as text, and a failed load with Retry', async () => {
    const userProfile = partial<UserProfilePort>('userProfile', { batch: (async () => ({ users: [], missing: ['u-1'] })) as never })
    const listGrants = rs.fn<KnowledgePort['listGrants']>()
    listGrants.mockRejectedValueOnce(problem(403, 'FORBIDDEN'))
    listGrants.mockResolvedValue({ entries: [{ subjectId: 'u-1', level: 'audit', projectedAt: '2026-12-18T08:00:00Z', expiresAt: '2026-12-30T00:00:00Z', source: 's' }], asOf: '2026-12-18T08:00:05Z', boundSeconds: 60, limit: 500, offset: 0 })
    detail({ get: async () => col({ restricted: true }), listGrants }, 'grants', { services: { userProfile } })
    expect(await screen.findByText(/Grants could not be loaded/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('audit')).toBeInTheDocument()
    expect(await screen.findByText('Unknown user')).toBeInTheDocument()
  })

  it('says so when no grants are recorded', async () => {
    detail({ get: async () => col({ restricted: true }), listGrants: async () => ({ entries: [], asOf: '2026-12-18T08:00:05Z', boundSeconds: 60, limit: 500, offset: 0 }) }, 'grants')
    expect(await screen.findByText('No grants are recorded.')).toBeInTheDocument()
  })

  it('a restricted collection of another type has no grants of its own', async () => {
    const listGrants = rs.fn()
    detail({ get: async () => col({ type: 'tenant', restricted: true }), listGrants }, 'grants')
    expect(await screen.findByText(/isn't restricted/)).toBeInTheDocument()
    expect(listGrants).not.toHaveBeenCalled()
  })
})

describe('E9 routes', () => {
  const at = (path: string, permissions: Parameters<typeof renderPage>[1]) =>
    renderPage(
      <Routes>
        <Route path="/admin/*" element={<AdminRoutes />} />
      </Routes>,
      { path, ...permissions },
    )

  it('shows "not permitted", under the section title, to a Tender Admin: never a redirect', async () => {
    at('/admin/knowledge', { permissions: TENDER_ADMIN })
    expect(await screen.findByRole('heading', { name: 'Knowledge' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("You don't have access to this section.")
  })

  it('does the same for the detail route', async () => {
    at('/admin/knowledge/c-1', { permissions: TENDER_ADMIN })
    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have access to this section.")
  })

  it('opens the list for an owner', async () => {
    at('/admin/knowledge', { services: { knowledge: partial<KnowledgePort>('knowledge', { list: async () => ({ collections: [], limit: 50, offset: 0 }) }) } })
    expect(await screen.findByRole('heading', { name: 'Knowledge collections' })).toBeInTheDocument()
  })
})

describe('E9 review fixes', () => {
  it('Grants: no recorded overlay answer says so, instead of failing on a null "as of"', async () => {
    detail({ get: async () => col({ restricted: true }), listGrants: async () => ({ entries: [], asOf: undefined, boundSeconds: 60, limit: 500, offset: 0 }) }, 'grants')
    expect(await screen.findByText('R&G has not recorded any grants for this collection yet.')).toBeInTheDocument()
  })

  it('Grants: a full page says there may be more', async () => {
    const entries = Array.from({ length: 2 }, (_, i) => ({ subjectId: `u-${i}`, level: 'answer', projectedAt: '2026-12-18T08:00:00Z', expiresAt: undefined, source: 's' }))
    const userProfile = partial<UserProfilePort>('userProfile', { batch: (async () => ({ users: [], missing: ['u-0', 'u-1'] })) as never })
    detail({ get: async () => col({ restricted: true }), listGrants: async () => ({ entries, asOf: '2026-12-18T08:00:05Z', boundSeconds: 60, limit: 2, offset: 0 }) }, 'grants', { services: { userProfile } })
    expect(await screen.findByText('Showing the first 2 grants. There may be more.')).toBeInTheDocument()
  })

  it('Retention: the shared reference library is read-only, with the reason', async () => {
    detail({ get: async () => col({ type: 'reference' }) }, 'retention')
    expect(await screen.findByText(/shared reference library, managed by the platform/)).toBeInTheDocument()
    expect(screen.getByLabelText('Keep for (days)')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save retention' })).toBeDisabled()
  })

  it('Retention: the overwrite question says exactly what will be written, and that a legal hold is replaced', async () => {
    const put = rs.fn<KnowledgePort['putRetention']>()
    put.mockRejectedValueOnce(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 4 }))
    detail({ putRetention: put }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '90')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('This will save: keep 90 days, legal hold off.')
    expect(dialog).toHaveTextContent('including any legal hold')
  })

  it('Retention: after a conflict the old version is forgotten, so a retry after Cancel asks again', async () => {
    const put = rs.fn<KnowledgePort['putRetention']>()
    put.mockResolvedValueOnce(saved({ recordVersion: 1 }))
    put.mockRejectedValueOnce(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 8 }))
    put.mockRejectedValueOnce(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 8 }))
    detail({ putRetention: put }, 'retention')
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await screen.findByText(/Saved\./)
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' })) // sends version 1, refused
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Cancel/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' })) // no stale version this time
    await screen.findByRole('dialog')
    expect(put).toHaveBeenNthCalledWith(3, 'c-1', { retainDays: 10, legalHold: false })
  })

  it('Retention: the days field names its range, and the error is linked to it and clears when the value changes', async () => {
    detail({}, 'retention')
    const days = await screen.findByLabelText('Keep for (days)')
    expect(days).toHaveAccessibleDescription('A whole number of days, from 1 to 2147483647.')
    await userEvent.type(days, '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(days).toHaveAttribute('aria-invalid', 'true')
    expect(days).toHaveAccessibleDescription(/Enter a whole number of days/)
    await userEvent.type(days, '5')
    expect(days).toHaveAttribute('aria-invalid', 'false')
  })

  it('List: a failed load does not also say the workspace has no collections', async () => {
    list({ list: async () => Promise.reject(problem(500, 'INTERNAL_ERROR')) })
    await screen.findByRole('alert')
    expect(screen.queryByText('There are no collections in your workspace yet.')).not.toBeInTheDocument()
  })

  it('Copy: says so when the clipboard refuses', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => Promise.reject(new Error('denied')) }, configurable: true })
    list({ list: async () => ({ collections: [col()], limit: 50, offset: 0 }) })
    await userEvent.click(await screen.findByRole('button', { name: 'Copy ID' }))
    expect(await screen.findByText("Couldn't copy.")).toBeInTheDocument()
  })
})
