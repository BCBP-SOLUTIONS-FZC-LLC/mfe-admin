// E9 Knowledge collections (spec §6 E9; LLD §7.13): the list, the detail tabs, the retention create /
// overwrite flows with `applied: false`, and the diagnostic grants.
import { ProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, rs } from '@rstest/core'
import type { CollectionGrants, KnowledgeCollection, RetentionPolicy } from '../../../src/domain/entities/knowledge'
import type { KnowledgePort } from '../../../src/domain/repositories/KnowledgePort'
import KnowledgeCollectionPage from '../../../src/presentation/pages/KnowledgeCollectionPage'
import KnowledgePage from '../../../src/presentation/pages/KnowledgePage'
import { ADMIN, OWNER, TENDER_ADMIN } from '../../fixtures/platform'
import { renderPage } from '../../fixtures/pages'
import { partial } from '../../fixtures/services'

const problem = (status: number, errorCode: string, extensions: Record<string, unknown> = {}) =>
  new ProblemError({ type: 'about:blank', title: 'T', status, errorCode, traceId: 'trace-1', extensions })

const collection = (o: Partial<KnowledgeCollection> = {}): KnowledgeCollection => ({
  id: 'c-1',
  type: 'tender',
  tenderId: 'tender-1',
  status: 'active',
  restricted: false,
  knowledgeLevel: 'L1',
  activeIndexGeneration: 2,
  weightOverride: undefined,
  tenderClosedAt: undefined,
  recordVersion: 1,
  updatedAt: '2026-12-02T10:00:00Z',
  ...o,
})
const policy = (o: Partial<RetentionPolicy> = {}): RetentionPolicy => ({ collectionId: 'c-1', retainDays: 365, legalHold: false, recordVersion: 1, updatedAt: undefined, applied: false, created: true, ...o })
const grants = (): CollectionGrants => ({
  entries: [{ subjectId: 'u-1', level: 'generate', projectedAt: '2026-12-18T08:00:00Z', expiresAt: undefined, source: 'tender_acl' }],
  asOf: '2026-12-18T08:00:05Z',
  boundSeconds: 60,
  limit: 500,
  offset: 0,
})

const list = async (cs: KnowledgeCollection[]) => ({ collections: cs, limit: 50, offset: 0 })

function listPage(port: Partial<KnowledgePort>, o: Parameters<typeof renderPage>[1] = {}) {
  return renderPage(<KnowledgePage />, { path: '/admin/knowledge', services: { knowledge: partial<KnowledgePort>('knowledge', port) }, ...o })
}
function detailPage(port: Partial<KnowledgePort>, o: Parameters<typeof renderPage>[1] & { tab?: string } = {}) {
  const { tab, services, ...rest } = o
  return renderPage(
    <Routes>
      <Route path="/admin/knowledge/:collectionId" element={<KnowledgeCollectionPage />} />
    </Routes>,
    { path: `/admin/knowledge/c-1${tab ? `?tab=${tab}` : ''}`, ...rest, services: { ...services, knowledge: partial<KnowledgePort>('knowledge', { get: async () => collection(), ...port }) } },
  )
}

describe('E9 list', () => {
  it('shows type, status, default and overridden weights, and "Not indexed yet"', async () => {
    listPage({
      list: rs.fn(() =>
        list([
          collection({ id: 'a', tenderId: 'tender-a', activeIndexGeneration: undefined, restricted: true }),
          collection({ id: 'b', type: 'tenant', weightOverride: 0.5 }),
          collection({ id: 'c', type: 'reference', status: 'frozen' }),
        ]),
      ),
    })
    expect(await screen.findByRole('link', { name: 'Open Company history collection' })).toHaveAttribute('href', '/admin/knowledge/b')
    expect(screen.getByRole('link', { name: 'Open Tender documents collection' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open Reference library collection' })).toBeInTheDocument()
    expect(screen.getByText('Not indexed yet')).toBeInTheDocument()
    expect(screen.getByText('Restricted')).toBeInTheDocument()
    expect(screen.getByText('0.50')).toBeInTheDocument()
    expect(screen.getByText('Default (1.00)')).toBeInTheDocument()
    expect(screen.getByText('Default (0.70)')).toBeInTheDocument()
    expect(screen.getAllByText('Frozen')).toHaveLength(2) // the filter's option and the row's chip
    expect(screen.getByText('tender-a')).toBeInTheDocument()
  })

  it('narrows the page by type and by status', async () => {
    listPage({ list: rs.fn(() => list([collection({ id: 'a' }), collection({ id: 'b', type: 'tenant', status: 'frozen' })])) })
    await screen.findByRole('link', { name: 'Open Company history collection' })
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'tenant')
    expect(screen.queryByRole('link', { name: 'Open Tender documents collection' })).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'active')
    expect(screen.getByText('No collection on this page matches the filters.')).toBeInTheDocument()
  })

  it('says so when the scope is empty (a 200 with no rows, not an error)', async () => {
    listPage({ list: rs.fn(() => list([])) })
    expect(await screen.findByText('There are no collections in your workspace yet.')).toBeInTheDocument()
  })

  it('pages by offset', async () => {
    const full = Array.from({ length: 50 }, (_, i) => collection({ id: `c-${i}` }))
    const listFn = rs.fn(async (page: { limit: number; offset: number }) => ({ collections: page.offset === 0 ? full : [], limit: 50, offset: page.offset }))
    listPage({ list: listFn })
    await screen.findByText('Showing 1 to 50')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(listFn).toHaveBeenLastCalledWith({ limit: 50, offset: 50 }, expect.anything()))
  })

  it('never treats an unavailable scope store as "no access"', async () => {
    listPage({ list: rs.fn(async () => Promise.reject(problem(503, 'SCOPE_STORE_UNAVAILABLE'))) })
    expect(await screen.findByText(/We can't check your access right now/)).toBeInTheDocument()
    expect(screen.queryByText('You don\'t have access to this section.')).not.toBeInTheDocument()
  })

  it('is not permitted for a Tender Admin (no manage:members)', async () => {
    // The route's Section does the gating; the access hint is what it reads.
    const { useAdminAccess } = await import('../../../src/presentation/features/access/useAdminAccess')
    let sections: Record<string, boolean> = {}
    function Probe() {
      sections = useAdminAccess().sections
      return null
    }
    renderPage(<Probe />, { permissions: TENDER_ADMIN })
    expect(sections['knowledge']).toBe(false)
    renderPage(<Probe />, { permissions: ADMIN })
    expect(sections['knowledge']).toBe(true)
  })
})

describe('E9 detail and retention', () => {
  it('starts the retention form empty and says the policy has not been read', async () => {
    detailPage({}, { tab: 'retention' })
    expect(await screen.findByText("Retention for this collection hasn't been read; saving sets it.")).toBeInTheDocument()
    expect(screen.getByLabelText('Keep for (days)')).toHaveValue('')
  })

  it('creates with no version, keeps the returned version, and says retention is not applied yet', async () => {
    const put = rs.fn(async () => policy())
    detailPage({ putRetention: put }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '365')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(await screen.findByText(/Saved\. Retention isn't applied yet/)).toBeInTheDocument()
    expect(put).toHaveBeenCalledWith('c-1', { retainDays: 365, legalHold: false })
    expect(screen.getByText('Retention policy (version 1) saved in this session.')).toBeInTheDocument()
    // The next save in this session replaces that version.
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await waitFor(() => expect(put).toHaveBeenLastCalledWith('c-1', { retainDays: 365, legalHold: false, recordVersion: 1 }))
  })

  it('on 409 asks to overwrite, and resends with the version the service named', async () => {
    const put = rs.fn<KnowledgePort['putRetention']>()
    put.mockRejectedValueOnce(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 4 }))
    put.mockResolvedValueOnce(policy({ recordVersion: 5, created: false }))
    detailPage({ putRetention: put }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('A retention policy already exists (version 4). Overwrite it?')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Overwrite' }))
    expect(await screen.findByText(/Saved\./)).toBeInTheDocument()
    expect(put).toHaveBeenLastCalledWith('c-1', { retainDays: 30, legalHold: false, recordVersion: 4 })
  })

  it('Cancel on the overwrite question sends nothing more', async () => {
    const put = rs.fn(async () => Promise.reject(problem(409, 'OPTIMISTIC_LOCK_CONFLICT', { recordVersion: 4 })))
    detailPage({ putRetention: put }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Cancel/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(put).toHaveBeenCalledTimes(1)
  })

  it('a conflict that names no version is shown as an error, never overwritten blindly', async () => {
    detailPage({ putRetention: rs.fn(async () => Promise.reject(problem(409, 'OPTIMISTIC_LOCK_CONFLICT'))) }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(await screen.findByText(/Someone else changed this/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('refuses days that are not a whole number in range, without calling R&G', async () => {
    const put = rs.fn()
    detailPage({ putRetention: put }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(screen.getByText('Enter a whole number of days, from 1 to 2147483647.')).toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()
  })

  it('asks before turning legal hold on, and sends it', async () => {
    const put = rs.fn(async () => policy({ legalHold: true }))
    detailPage({ putRetention: put }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByLabelText('Legal hold'))
    expect(screen.getByText('While on hold, nothing in this collection is deleted by retention.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Turn on hold' }))
    expect(screen.getByLabelText('Legal hold')).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('c-1', { retainDays: 10, legalHold: true }))
  })

  it.each([
    ['frozen', 'This collection is frozen, so retention can\'t be changed.'],
    ['purging', 'This collection is being deleted, so retention can\'t be changed.'],
  ] as const)('is read-only with the reason when the collection is %s', async (status, reason) => {
    detailPage({ get: async () => collection({ status }) }, { tab: 'retention' })
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(screen.getByLabelText('Keep for (days)')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save retention' })).toBeDisabled()
  })

  it('reads the collection again when a save is refused as frozen', async () => {
    const get = rs.fn(async () => collection())
    detailPage({ get, putRetention: rs.fn(async () => Promise.reject(problem(409, 'COLLECTION_FROZEN'))) }, { tab: 'retention' })
    await userEvent.type(await screen.findByLabelText('Keep for (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Save retention' }))
    expect(await screen.findByText('This collection is frozen, so its retention can\'t be changed.')).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  })

  it('shows no Save to someone without manage:collection-retention, and disables it in a read-only workspace', async () => {
    detailPage({}, { tab: 'retention', permissions: ['read:members', 'manage:members', 'read:knowledge-collections'] })
    expect(await screen.findByText('Only a Tenant Admin or Owner can change retention.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save retention' })).not.toBeInTheDocument()
  })

  it('disables the form in a read-only workspace', async () => {
    detailPage({}, { tab: 'retention', permissions: OWNER, readOnly: true })
    expect(await screen.findByText('This workspace is read-only (subscription ended).')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save retention' })).toBeDisabled()
  })

  it('moves between tabs through the URL', async () => {
    detailPage({})
    await userEvent.click(await screen.findByRole('tab', { name: 'Retention' }))
    expect(screen.getByRole('tab', { name: 'Retention' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Keep for (days)')).toBeInTheDocument()
  })

  it('says a missing collection is not available to the user', async () => {
    detailPage({ get: async () => Promise.reject(problem(404, 'COLLECTION_NOT_FOUND')) })
    expect(await screen.findByText(/This collection isn't available to you/)).toBeInTheDocument()
  })
})

describe('E9 grants', () => {
  it('shows the diagnostic label, freshness and a row per user, with no edit controls', async () => {
    const userProfile = partial<import('../../../src/domain/repositories/UserProfilePort').UserProfilePort>('userProfile', {
      batch: rs.fn(async () => ({ users: [{ userId: 'u-1', displayName: 'Dana Roe', email: 'dana@acme.test' }], missing: [] })) as never,
    })
    const listGrants = rs.fn(async () => grants())
    detailPage({ get: async () => collection({ restricted: true }), listGrants }, { tab: 'grants', services: { userProfile } })
    expect(await screen.findByText('Diagnostic — not the source of truth')).toBeInTheDocument()
    expect(await screen.findByText(/refreshed within 60 s/)).toBeInTheDocument()
    expect(await screen.findByText('Generate')).toBeInTheDocument()
    expect(screen.getByText('Never')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /add|remove|edit|revoke/i })).not.toBeInTheDocument()
    expect(listGrants).toHaveBeenCalledWith('c-1', { limit: 500, offset: 0 }, expect.anything())
  })

  it('does not ask for the grants of an unrestricted collection', async () => {
    const listGrants = rs.fn(async () => grants())
    detailPage({ listGrants }, { tab: 'grants' })
    expect(await screen.findByText("This collection isn't restricted, so it has no grants of its own.")).toBeInTheDocument()
    expect(listGrants).not.toHaveBeenCalled()
  })

  it('does not ask without read:collection-grants', async () => {
    const listGrants = rs.fn(async () => grants())
    detailPage({ get: async () => collection({ restricted: true }), listGrants }, { tab: 'grants', permissions: ['read:members', 'manage:members', 'read:knowledge-collections'] })
    expect(await screen.findByText("You don't have permission to see grants.")).toBeInTheDocument()
    expect(listGrants).not.toHaveBeenCalled()
  })
})
