// The catalogue keys for the closed sets E9 shows. Literal keys, so the catalogue check sees each one.
import type { CollectionStatus, CollectionType } from '../../../domain/entities/knowledge'
import type { Tone } from '../../components/identity/MemberBadges'

export const TYPE_KEYS: Readonly<Record<CollectionType, string>> = {
  tender: 'knowledge.type.tender',
  tenant: 'knowledge.type.tenant',
  reference: 'knowledge.type.reference',
}

export const STATUS_KEYS: Readonly<Record<CollectionStatus, string>> = {
  provisioning: 'knowledge.status.provisioning',
  active: 'knowledge.status.active',
  frozen: 'knowledge.status.frozen',
  purging: 'knowledge.status.purging',
  migration_failed: 'knowledge.status.migration_failed',
  superseded: 'knowledge.status.superseded',
}

/** Undefined: no state worth colouring (not yet active, or replaced). */
export const STATUS_TONES: Readonly<Record<CollectionStatus, Tone | undefined>> = {
  provisioning: undefined,
  active: 'success',
  frozen: 'warning',
  purging: 'danger',
  migration_failed: 'danger',
  superseded: undefined,
}

export const GRANT_LEVEL_KEYS: Readonly<Record<string, string>> = {
  answer: 'knowledge.grants.level.answer',
  generate: 'knowledge.grants.level.generate',
}
