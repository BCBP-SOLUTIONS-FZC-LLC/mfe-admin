// E9 Knowledge collections: the list (P-1). R&G pages by limit and offset and has no filter, so the
// type and status filters narrow the page in hand. A tender's title is not read yet (Tender's batch
// read does not exist), so a tender collection shows its ID with Copy. LLD §7.13.
import { formatDate, formatNumber } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { COLLECTION_STATUSES, COLLECTION_TYPES, DEFAULT_WEIGHTS, type CollectionStatus, type CollectionType, type KnowledgeCollection } from '../../domain/entities/knowledge'
import { APP_ID } from '../../shared/constants/app'
import LoadFailed from '../components/LoadFailed'
import { btnOutline, card, cardHeader, cardTitle, input, table, td, tdMessage, th, tr } from '../components/styles'
import { COLLECTION_PAGE_SIZE, useCollections } from '../features/knowledge/useKnowledge'
import CopyId from './knowledge/CopyId'
import { STATUS_KEYS, TYPE_KEYS } from './knowledge/labels'
import StatusChip from './knowledge/StatusChip'

const WEIGHT = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const

function Weight({ c }: { c: KnowledgeCollection }) {
  const t = useT(APP_ID)
  if (c.weightOverride !== undefined) return <>{formatNumber(c.weightOverride, WEIGHT)}</>
  return <span className="text-aura-muted">{t('knowledge.weight.default', { weight: formatNumber(DEFAULT_WEIGHTS[c.type], WEIGHT) })}</span>
}

export default function KnowledgePage() {
  const t = useT(APP_ID)
  const [offset, setOffset] = useState(0)
  const [type, setType] = useState<CollectionType | ''>('')
  const [status, setStatus] = useState<CollectionStatus | ''>('')
  const list = useCollections(offset)

  const all = list.data?.collections ?? []
  const shown = all.filter((c) => (type === '' || c.type === type) && (status === '' || c.status === status))
  // A full page means there may be more; R&G returns no total.
  const hasNext = all.length === COLLECTION_PAGE_SIZE
  const message = list.isPending ? t('knowledge.loading') : list.isError ? undefined : all.length === 0 ? t('knowledge.empty') : shown.length === 0 ? t('knowledge.emptyFiltered') : undefined

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-aura-text">{t('knowledge.title')}</h1>
        <p className="mt-1 text-sm text-aura-muted">{t('knowledge.intro')}</p>
      </div>

      {list.isError && <LoadFailed message={t('knowledge.failed')} error={list.error} onRetry={() => void list.refetch()} />}

      <div className={`${card} overflow-hidden`}>
        <div className={cardHeader}>
          <h2 className={cardTitle}>{t('knowledge.list.title')}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-aura-muted">
              {t('knowledge.filter.type')}
              <select className={`${input} w-auto`} value={type} onChange={(e) => setType(e.target.value as CollectionType | '')}>
                <option value="">{t('knowledge.filter.any')}</option>
                {COLLECTION_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(TYPE_KEYS[v])}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-aura-muted">
              {t('knowledge.filter.status')}
              <select className={`${input} w-auto`} value={status} onChange={(e) => setStatus(e.target.value as CollectionStatus | '')}>
                <option value="">{t('knowledge.filter.any')}</option>
                {COLLECTION_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {t(STATUS_KEYS[v])}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('knowledge.list.title')}>
          <table className={table} aria-busy={list.isFetching}>
            <thead>
              <tr>
                <th className={th}>{t('knowledge.col.type')}</th>
                <th className={th}>{t('knowledge.col.tender')}</th>
                <th className={th}>{t('knowledge.col.status')}</th>
                <th className={th}>{t('knowledge.col.weight')}</th>
                <th className={th}>{t('knowledge.col.closed')}</th>
                <th className={th}>{t('knowledge.col.updated')}</th>
              </tr>
            </thead>
            <tbody>
              {message && (
                <tr className={tr}>
                  <td colSpan={6} className={tdMessage}>
                    <span role="status">{message}</span>
                  </td>
                </tr>
              )}
              {shown.map((c) => (
                <tr key={c.id} className={tr}>
                  <td className={td}>
                    <Link to={`/admin/knowledge/${c.id}`} className="font-medium text-[color:var(--aura-primary-ink)] underline" aria-label={t('knowledge.open', { type: t(TYPE_KEYS[c.type]) })}>
                      {t(TYPE_KEYS[c.type])}
                    </Link>
                    {c.restricted && <span className="ms-2 rounded-md border border-aura-border px-2 py-0.5 text-xs text-aura-muted">{t('knowledge.restricted')}</span>}
                  </td>
                  <td className={td}>{c.type === 'tender' ? <CopyId id={c.tenderId} /> : <span aria-hidden="true">—</span>}</td>
                  <td className={td}>
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusChip status={c.status} />
                      {c.activeIndexGeneration === undefined && <span className="text-xs text-aura-muted">{t('knowledge.notIndexed')}</span>}
                    </span>
                  </td>
                  <td className={td}>
                    <Weight c={c} />
                  </td>
                  <td className={`${td} text-aura-muted`}>{c.tenderClosedAt ? formatDate(c.tenderClosedAt, { dateStyle: 'medium' }) : c.type === 'tender' ? t('knowledge.notClosed') : <span aria-hidden="true">—</span>}</td>
                  <td className={`${td} text-aura-muted`}>{c.updatedAt ? formatDate(c.updatedAt, { dateStyle: 'medium', timeStyle: 'short' }) : <span aria-hidden="true">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-aura-border px-5 py-3">
          <span role="status" className="text-sm text-aura-muted">{all.length > 0 && t('knowledge.page.range', { from: formatNumber(offset + 1), to: formatNumber(offset + all.length) })}</span>
          <span className="flex gap-2">
            <button type="button" className={btnOutline} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - COLLECTION_PAGE_SIZE))}>
              {t('knowledge.page.prev')}
            </button>
            <button type="button" className={btnOutline} disabled={!hasNext} onClick={() => setOffset(offset + COLLECTION_PAGE_SIZE)}>
              {t('knowledge.page.next')}
            </button>
          </span>
        </div>
      </div>
    </section>
  )
}
