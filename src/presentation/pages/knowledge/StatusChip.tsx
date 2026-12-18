import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../../../shared/constants/app'
import type { CollectionStatus } from '../../../domain/entities/knowledge'
import { Pill } from '../../components/identity/MemberBadges'
import { STATUS_KEYS, STATUS_TONES } from './labels'

export default function StatusChip({ status }: { status: CollectionStatus }) {
  const t = useT(APP_ID)
  const tone = STATUS_TONES[status]
  const text = t(STATUS_KEYS[status])
  return tone ? (
    <Pill tone={tone}>{text}</Pill>
  ) : (
    <span className="inline-flex items-center whitespace-nowrap rounded-full border border-aura-border px-2.5 py-1 text-xs font-medium text-aura-muted">{text}</span>
  )
}
