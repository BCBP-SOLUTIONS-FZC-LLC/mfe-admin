// E9 Knowledge collection detail: Overview (P-2), Retention (P-6) and Grants (P-3, diagnostic only).
// The tab is in the URL (`?tab=`), so a reload or a shared link lands on the same one. LLD §7.13.
import { formatDate, formatNumber } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { DEFAULT_WEIGHTS, type KnowledgeCollection } from '../../domain/entities/knowledge'
import { APP_ID } from '../../shared/constants/app'
import LoadFailed from '../components/LoadFailed'
import { card } from '../components/styles'
import { useAdminAccess } from '../features/access/useAdminAccess'
import { useCollection } from '../features/knowledge/useKnowledge'
import CopyId from './knowledge/CopyId'
import GrantsTab from './knowledge/GrantsTab'
import { TYPE_KEYS } from './knowledge/labels'
import RetentionTab from './knowledge/RetentionTab'
import StatusChip from './knowledge/StatusChip'

const WEIGHT = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const

type Tab = 'overview' | 'retention' | 'grants'
const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'overview', label: 'knowledge.tab.overview' },
  { id: 'retention', label: 'knowledge.tab.retention' },
  { id: 'grants', label: 'knowledge.tab.grants' },
]

const tabClass = (on: boolean) => `rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${on ? 'bg-aura-surface text-aura-text shadow-dash' : 'text-aura-muted hover:text-aura-text'}`

function Overview({ c }: { c: KnowledgeCollection }) {
  const t = useT(APP_ID)
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold uppercase tracking-wide text-aura-muted">{label}</dt>
      <dd className="text-sm text-aura-text">{value}</dd>
    </div>
  )
  return (
    <section aria-label={t('knowledge.tab.overview')} className={`${card} p-5`}>
      <dl className="grid gap-4 md:grid-cols-2">
        {row(t('knowledge.col.type'), t(TYPE_KEYS[c.type]))}
        {row(t('knowledge.col.status'), <StatusChip status={c.status} />)}
        {row(t('knowledge.overview.id'), <CopyId id={c.id} />)}
        {c.type === 'tender' && row(t('knowledge.overview.tenderId'), <CopyId id={c.tenderId} />)}
        {row(t('knowledge.overview.level'), c.knowledgeLevel)}
        {row(t('knowledge.overview.index'), c.activeIndexGeneration === undefined ? t('knowledge.notIndexed') : t('knowledge.overview.indexGeneration', { generation: formatNumber(c.activeIndexGeneration) }))}
        {row(t('knowledge.col.weight'), c.weightOverride === undefined ? t('knowledge.weight.default', { weight: formatNumber(DEFAULT_WEIGHTS[c.type], WEIGHT) }) : formatNumber(c.weightOverride, WEIGHT))}
        {row(t('knowledge.col.closed'), c.tenderClosedAt ? formatDate(c.tenderClosedAt, { dateStyle: 'medium' }) : '—')}
        {row(t('knowledge.col.updated'), c.updatedAt ? formatDate(c.updatedAt, { dateStyle: 'medium', timeStyle: 'short' }) : '—')}
        {row(t('knowledge.overview.version'), formatNumber(c.recordVersion))}
      </dl>
    </section>
  )
}

export default function KnowledgeCollectionPage() {
  const t = useT(APP_ID)
  const { collectionId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const access = useAdminAccess()
  const collection = useCollection(collectionId)
  const requested = params.get('tab')
  const tab: Tab = TABS.some((x) => x.id === requested) ? (requested as Tab) : 'overview'

  return (
    <section className="flex flex-col gap-4">
      <Link to="/admin/knowledge" className="w-fit text-sm font-medium text-[color:var(--aura-primary-ink)] underline">
        {t('knowledge.detail.back')}
      </Link>
      <h1 className="text-xl font-semibold text-aura-text">{collection.data ? t(TYPE_KEYS[collection.data.type]) : t('knowledge.title')}</h1>

      {collection.isPending && <p role="status">{t('knowledge.loading')}</p>}
      {collection.isError && <LoadFailed message={t('knowledge.detail.failed')} error={collection.error} onRetry={() => void collection.refetch()} />}

      {collection.data && (
        <>
          <div role="tablist" aria-label={t('knowledge.detail.tabs')} className="flex w-fit gap-1 rounded-full bg-aura-canvas p-1 ring-1 ring-aura-border">
            {TABS.map((x) => (
              <button key={x.id} role="tab" type="button" aria-selected={tab === x.id} className={tabClass(tab === x.id)} onClick={() => setParams(x.id === 'overview' ? {} : { tab: x.id }, { replace: true })}>
                {t(x.label)}
              </button>
            ))}
          </div>
          {tab === 'overview' && <Overview c={collection.data} />}
          {tab === 'retention' && <RetentionTab key={collection.data.id} collection={collection.data} access={access} onStale={() => void collection.refetch()} />}
          {tab === 'grants' && <GrantsTab key={collection.data.id} collection={collection.data} canRead={access.canReadGrants} />}
        </>
      )}
    </section>
  )
}
