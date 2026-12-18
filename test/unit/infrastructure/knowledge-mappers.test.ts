// The R&G readers (E9): what they accept, and that a missing or mistyped field is a MappingError that
// names it, never an `undefined` that reaches the screen.
import { describe, expect, it } from '@rstest/core'
import { toCollection, toCollectionGrants, toCollectionList, toRetentionBody, toRetentionPolicy } from '../../../src/infrastructure/api/knowledge'
import { MappingError } from '../../../src/infrastructure/api/readers'

const raw = (o: Record<string, unknown> = {}) => ({
  id: 'c-1', type: 'tender', tender_id: 't-1', status: 'active', restricted: false, knowledge_level: 'L1', active_index_generation: 2,
  weight_override: null, promoted_from: null, tender_closed_at: null, record_version: 4, created_at: null, updated_at: null, ...o,
})
const bad = (fn: () => unknown, path: string) => {
  try {
    fn()
  } catch (e) {
    expect(e).toBeInstanceOf(MappingError)
    expect((e as MappingError).path).toBe(path)
    return
  }
  throw new Error('expected a MappingError')
}

describe('toCollection', () => {
  it('reads null as "not set": no index yet, no weight override, not closed, never updated', () => {
    expect(toCollection(raw())).toMatchObject({ weightOverride: undefined, tenderClosedAt: undefined, updatedAt: undefined, activeIndexGeneration: 2 })
    expect(toCollection(raw({ active_index_generation: null }))).toMatchObject({ activeIndexGeneration: undefined })
  })
  it('keeps a weight override of zero (a real value, not "unset")', () => {
    expect(toCollection(raw({ weight_override: 0 })).weightOverride).toBe(0)
  })
  it('ignores a field it does not know (a service may add one)', () => {
    expect(toCollection(raw({ future_field: 1 }))).not.toHaveProperty('future_field')
  })
  it.each([
    ['an unknown type', { type: 'shared' }, 'collection.type'],
    ['an unknown status', { status: 'archived' }, 'collection.status'],
    ['no id', { id: undefined }, 'collection.id'],
    ['restricted that is not a boolean', { restricted: 'yes' }, 'collection.restricted'],
    ['a record_version that is not an integer', { record_version: 1.5 }, 'collection.record_version'],
  ])('refuses %s', (_name, change, path) => bad(() => toCollection(raw(change)), path))
  it('refuses an answer that is not an object', () => bad(() => toCollection('x'), 'collection'))
})

describe('toCollectionList', () => {
  it('reads the rows with their paging', () => {
    expect(toCollectionList({ collections: [raw()], limit: 50, offset: 100 })).toMatchObject({ limit: 50, offset: 100, collections: [{ id: 'c-1' }] })
  })
  it('names the row that is wrong', () => bad(() => toCollectionList({ collections: [raw(), raw({ type: 'x' })], limit: 50, offset: 0 }), 'collections.collections[1].type'))
  it('refuses a body with no rows array', () => bad(() => toCollectionList({ limit: 50, offset: 0 }), 'collections.collections'))
})

describe('toCollectionGrants', () => {
  const body = (o: Record<string, unknown> = {}) => ({
    entries: [{ subject_type: 'user', subject_id: 'u-1', level: 'answer', projected_at: '2026-12-18T08:00:00Z', expires_at: '2026-12-30T00:00:00Z', source: 'tender_acl' }],
    projection_freshness: { as_of: '2026-12-18T08:00:05Z', bound_seconds: 60 }, authoritative: false, limit: 500, offset: 0, ...o,
  })
  it('reads each grant and the freshness', () => {
    expect(toCollectionGrants(body())).toMatchObject({ asOf: '2026-12-18T08:00:05Z', boundSeconds: 60, entries: [{ subjectId: 'u-1', level: 'answer', expiresAt: '2026-12-30T00:00:00Z', source: 'tender_acl' }] })
  })
  it('keeps a level it does not know as text', () => {
    expect(toCollectionGrants(body({ entries: [{ subject_id: 'u-1', level: 'audit', projected_at: 'x', expires_at: null, source: 's' }] })).entries[0]!.level).toBe('audit')
  })
  it('reads a null `as_of` (no overlay answer recorded yet) as "no time", not an error', () => {
    expect(toCollectionGrants(body({ entries: [], projection_freshness: { as_of: null, bound_seconds: 60 } }))).toMatchObject({ asOf: undefined, boundSeconds: 60, entries: [] })
  })
  it('refuses a body with no freshness: a diagnostic with no "as of" must not look current', () => bad(() => toCollectionGrants(body({ projection_freshness: undefined })), 'grants.projection_freshness'))
  it('names a grant with no subject', () => bad(() => toCollectionGrants(body({ entries: [{ level: 'answer' }] })), 'grants.entries[0].subject_id'))
})

describe('retention', () => {
  it('sends no record_version to create, and the version to replace', () => {
    expect(toRetentionBody({ retainDays: 30, legalHold: false })).toEqual({ retain_days: 30, legal_hold: false })
    expect(toRetentionBody({ retainDays: 30, legalHold: true, recordVersion: 2 })).toEqual({ retain_days: 30, legal_hold: true, record_version: 2 })
  })
  const answer = { collection_id: 'c-1', retain_days: 30, legal_hold: false, record_version: 1, updated_at: null, applied: false }
  it('reads created from the status, and applied as false', () => {
    expect(toRetentionPolicy(answer, 201)).toMatchObject({ created: true, applied: false, updatedAt: undefined })
    expect(toRetentionPolicy(answer, 200).created).toBe(false)
  })
  it('treats a missing `applied` as not applied, and refuses one that is not a boolean', () => {
    expect(toRetentionPolicy({ ...answer, applied: undefined }, 200).applied).toBe(false)
    bad(() => toRetentionPolicy({ ...answer, applied: 'no' }, 200), 'retention.applied')
  })
  it('reads applied: true when the sweep exists', () => expect(toRetentionPolicy({ ...answer, applied: true }, 200).applied).toBe(true))
  it('refuses an answer with no version', () => bad(() => toRetentionPolicy({ ...answer, record_version: undefined }, 200), 'retention.record_version'))
})
