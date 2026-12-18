// An ID shown as text with a Copy button (a tender's title is not read yet, so its ID stands in).
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useState } from 'react'
import { APP_ID } from '../../../shared/constants/app'

export default function CopyId({ id }: { id: string }) {
  const t = useT(APP_ID)
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <span className="inline-flex items-center gap-2">
      <code className="text-xs text-aura-muted">{id}</code>
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        onClick={() => {
          void navigator.clipboard?.writeText(id).then(() => setCopied(true), () => setFailed(true))
        }}
      >
        {copied ? t('knowledge.copied') : t('knowledge.copyId')}
      </button>
      {failed && <span role="alert" className="text-xs text-red-600 dark:text-red-300">{t('knowledge.copyFailed')}</span>}
    </span>
  )
}
