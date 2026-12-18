// E9 Retention (P-6). R&G has no route that reads the policy (LLD §15 / LLM-FE-Q11), so the form starts
// empty and a save sets it: no `record_version` creates (201). When a policy already exists the answer
// is `409 OPTIMISTIC_LOCK_CONFLICT` with its version, and the admin chooses to overwrite it (resend with
// that version) or cancel. The version a save returns is kept for the next save in this session.
// There is no Reload here (ConflictDialog): overwriting is the point of this 409.
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useId, useState } from 'react'
import type { KnowledgeCollection, RetentionPolicy } from '../../../domain/entities/knowledge'
import { planRetentionDays } from '../../../domain/rules/admin-rules'
import { APP_ID } from '../../../shared/constants/app'
import ConfirmDialog from '../../components/ConfirmDialog'
import ProblemDetails from '../../components/ProblemDetails'
import { btnPrimary, card, input } from '../../components/styles'
import type { AdminAccess } from '../../features/access/useAdminAccess'
import { usePutRetention } from '../../features/knowledge/useKnowledge'
import { useAdminServices } from '../../features/services'
import { useProblemText } from '../../features/useProblemText'
import { Field, SectionHeader, Switch } from '../settings/Field'

export default function RetentionTab({ collection, access, onStale }: { collection: KnowledgeCollection; access: AdminAccess; onStale: () => void }) {
  const t = useT(APP_ID)
  const id = useId()
  const { problems } = useAdminServices()
  const problemText = useProblemText()
  const put = usePutRetention(collection.id)
  const [days, setDays] = useState('')
  const [hold, setHold] = useState(false)
  const [holdAsk, setHoldAsk] = useState(false)
  const [invalid, setInvalid] = useState(false)
  // The version the last save returned (this session): the next save replaces it.
  const [version, setVersion] = useState<number | undefined>()
  const [saved, setSaved] = useState<RetentionPolicy | undefined>()
  // A policy already exists: the version to overwrite, awaiting the admin's yes.
  const [overwrite, setOverwrite] = useState<number | undefined>()

  const frozen = collection.status === 'frozen'
  const purging = collection.status === 'purging'
  const manager = access.hasManageRetention
  // The shared reference library belongs to the platform, not the tenant: R&G refuses a tenant's change (403).
  const shared = collection.type === 'reference'
  const editable = access.canManageRetention && !frozen && !purging && !shared

  const send = (recordVersion: number | undefined, retainDays: number) => {
    setSaved(undefined)
    // mutateAsync with both handlers: this tab may unmount while the collection is read again.
    void put.mutateAsync({ retainDays, legalHold: hold, ...(recordVersion !== undefined ? { recordVersion } : {}) }).then(
      (policy) => {
        setVersion(policy.recordVersion)
        setSaved(policy)
        setOverwrite(undefined)
      },
      (error: unknown) => {
        if (problems.isConflict(error)) {
          // A policy exists that this session has not seen: forget any version it holds, so a retry asks again.
          setVersion(undefined)
          setOverwrite(problems.currentRecordVersion(error))
        }
        // A frozen or purging answer means the status changed under us: read it again.
        else onStale()
      },
    )
  }

  const submit = () => {
    const plan = planRetentionDays(days)
    setInvalid(!plan.ok)
    if (plan.ok) send(version, plan.value)
  }

  const conflict = put.isError && problems.isConflict(put.error)
  const reason = shared ? t('knowledge.retention.reference') : frozen ? t('knowledge.retention.frozen') : purging ? t('knowledge.retention.purging') : access.readOnly ? t('knowledge.retention.readOnly') : undefined

  return (
    <section aria-labelledby={`${id}-title`} className={`${card} flex flex-col gap-5 p-5`}>
      <SectionHeader id={`${id}-title`} title={t('knowledge.retention.title')} intro={t('knowledge.retention.intro')} />
      {!manager && <p className="rounded-lg bg-aura-secondary-soft px-3 py-2 text-sm text-aura-text">{t('knowledge.retention.managerOnly')}</p>}
      {manager && reason && <p role="status" className="rounded-lg bg-aura-secondary-soft px-3 py-2 text-sm text-aura-text">{reason}</p>}
      <p className="text-sm text-aura-muted">{version === undefined ? t('knowledge.retention.unread') : t('knowledge.retention.current', { version })}</p>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label={t('knowledge.retention.days')} htmlFor={`${id}-days`} hintId={`${id}-days-hint`} hint={t('knowledge.retention.hint')}>
          <input id={`${id}-days`} type="text" inputMode="numeric" className={input} value={days} disabled={!editable} aria-invalid={invalid} aria-describedby={`${id}-days-hint${invalid ? ` ${id}-days-error` : ''}`} onChange={(e) => (setSaved(undefined), setInvalid(false), setDays(e.target.value))} />
        </Field>
        <div className="flex items-center gap-3">
          <Switch id={`${id}-hold`} checked={hold} disabled={!editable} describedBy={`${id}-hold-label`} onChange={(on) => (on ? setHoldAsk(true) : setHold(false))} />
          <label id={`${id}-hold-label`} htmlFor={`${id}-hold`} className="text-sm font-medium text-aura-text">
            {t('knowledge.retention.legalHold')}
          </label>
        </div>
      </div>

      {invalid && (
        <p id={`${id}-days-error`} role="alert" className="text-sm font-medium text-red-600 dark:text-red-300">
          {t('knowledge.retention.error.days')}
        </p>
      )}
      {put.isError && !conflict && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm font-medium text-red-600 dark:text-red-300">
          <span>{problemText(put.error)}</span>
          <ProblemDetails error={put.error} />
        </div>
      )}
      {saved && (
        <p role="status" className="rounded-lg bg-emerald-500/12 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          {saved.applied ? t('knowledge.retention.savedApplied') : t('knowledge.retention.saved')}
        </p>
      )}
      {put.isPending && <p role="status" className="text-sm text-aura-muted">{t('knowledge.retention.saving')}</p>}
      {manager && (
        <button type="button" className={`${btnPrimary} self-start`} disabled={!editable || put.isPending} onClick={submit}>
          {t('knowledge.retention.save')}
        </button>
      )}

      {holdAsk && (
        <ConfirmDialog title={t('knowledge.retention.holdTitle')} confirmLabel={t('knowledge.retention.holdConfirm')} onCancel={() => setHoldAsk(false)} onConfirm={() => (setHold(true), setHoldAsk(false))}>
          <p>{t('knowledge.retention.holdBody')}</p>
        </ConfirmDialog>
      )}
      {conflict && overwrite !== undefined && (
        <ConfirmDialog
          title={t('knowledge.retention.overwriteTitle')}
          confirmLabel={t('knowledge.retention.overwriteConfirm')}
          busy={put.isPending}
          onCancel={() => (setOverwrite(undefined), put.reset())}
          onConfirm={() => {
            const plan = planRetentionDays(days)
            if (plan.ok) send(overwrite, plan.value)
          }}
        >
          <p>{t('knowledge.retention.overwrite', { version: overwrite })}</p>
          <p className="font-medium">{t('knowledge.retention.willSave', { days, hold: hold ? t('knowledge.retention.holdOn') : t('knowledge.retention.holdOff') })}</p>
          <p className="text-sm">{t('knowledge.retention.overwriteWarning')}</p>
        </ConfirmDialog>
      )}
      {/* A conflict that names no version cannot be overwritten blindly: say so, never retry. */}
      {conflict && overwrite === undefined && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm font-medium text-red-600 dark:text-red-300">
          <span>{problemText(put.error)}</span>
          <ProblemDetails error={put.error} />
        </div>
      )}
    </section>
  )
}
