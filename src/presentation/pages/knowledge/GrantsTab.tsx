// E9 Grants (P-3): R&G's last recorded copy of who may use a restricted tender collection. Diagnostic
// only and never editable: the grants are IAM's Tender ACL, changed where the tender's access is set.
import { formatDate } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useMemo } from 'react'
import type { KnowledgeCollection } from '../../../domain/entities/knowledge'
import { APP_ID } from '../../../shared/constants/app'
import LoadFailed from '../../components/LoadFailed'
import UserChip from '../../components/identity/UserChip'
import { card, table, td, tdMessage, th, tr } from '../../components/styles'
import { useUserProfiles } from '../../features/identity/useUserProfiles'
import { useCollectionGrants } from '../../features/knowledge/useKnowledge'
import { GRANT_LEVEL_KEYS } from './labels'

export default function GrantsTab({ collection, canRead }: { collection: KnowledgeCollection; canRead: boolean }) {
  const t = useT(APP_ID)
  // Only a restricted tender collection has grants of its own.
  const applies = collection.restricted && collection.type === 'tender'
  const grants = useCollectionGrants(collection.id, canRead && applies)
  const ids = useMemo(() => (grants.data?.entries ?? []).map((g) => g.subjectId), [grants.data])
  const profiles = useUserProfiles(ids)

  return (
    <section aria-label={t('knowledge.grants.title')} className={`${card} flex flex-col gap-4 p-5`}>
      <div>
        <h2 className="text-lg font-semibold text-aura-text">{t('knowledge.grants.title')}</h2>
        <p className="mt-1 text-sm font-semibold text-aura-text">{t('knowledge.grants.diagnostic')}</p>
        <p className="mt-1 text-sm text-aura-muted">{t('knowledge.grants.where')}</p>
      </div>

      {!canRead && <p role="alert">{t('knowledge.grants.noAccess')}</p>}
      {canRead && !applies && <p className="text-sm text-aura-muted">{t('knowledge.grants.unrestricted')}</p>}
      {grants.isError && <LoadFailed message={t('knowledge.grants.failed')} error={grants.error} onRetry={() => void grants.refetch()} />}

      {canRead && applies && !grants.isError && (
        <>
          {grants.data && (
            <p className="text-sm text-aura-muted">
              {grants.data.asOf ? t('knowledge.grants.asOf', { asOf: formatDate(grants.data.asOf, { dateStyle: 'medium', timeStyle: 'short' }), seconds: grants.data.boundSeconds }) : t('knowledge.grants.neverRecorded')}
            </p>
          )}
          {grants.data && grants.data.entries.length >= grants.data.limit && <p role="status" className="text-sm text-aura-muted">{t('knowledge.grants.truncated', { count: grants.data.limit })}</p>}
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('knowledge.grants.table')}>
            <table className={table} aria-busy={grants.isFetching}>
              <thead>
                <tr>
                  <th className={th}>{t('knowledge.grants.col.user')}</th>
                  <th className={th}>{t('knowledge.grants.col.level')}</th>
                  <th className={th}>{t('knowledge.grants.col.projected')}</th>
                  <th className={th}>{t('knowledge.grants.col.expires')}</th>
                </tr>
              </thead>
              <tbody>
                {grants.isPending && (
                  <tr className={tr}>
                    <td colSpan={4} className={tdMessage}>
                      {t('knowledge.grants.loading')}
                    </td>
                  </tr>
                )}
                {grants.data?.entries.length === 0 && (
                  <tr className={tr}>
                    <td colSpan={4} className={tdMessage}>
                      {t('knowledge.grants.empty')}
                    </td>
                  </tr>
                )}
                {grants.data?.entries.map((g) => (
                  <tr key={`${g.subjectId}-${g.source}`} className={tr}>
                    <td className={td}>
                      <UserChip profile={profiles.of(g.subjectId)} showTitle={false} />
                    </td>
                    <td className={td}>{GRANT_LEVEL_KEYS[g.level] ? t(GRANT_LEVEL_KEYS[g.level]!) : g.level}</td>
                    <td className={`${td} text-aura-muted`}>{formatDate(g.projectedAt, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td className={`${td} text-aura-muted`}>{g.expiresAt ? formatDate(g.expiresAt, { dateStyle: 'medium', timeStyle: 'short' }) : t('knowledge.grants.never')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
