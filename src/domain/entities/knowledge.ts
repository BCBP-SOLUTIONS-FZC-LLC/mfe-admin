// Knowledge collections (E9), read from Retrieval & Generation (R&G): P-1, P-2, P-3, P-6.

export const COLLECTION_TYPES = ['tender', 'tenant', 'reference'] as const
export type CollectionType = (typeof COLLECTION_TYPES)[number]

export const COLLECTION_STATUSES = ['provisioning', 'active', 'frozen', 'purging', 'migration_failed', 'superseded'] as const
export type CollectionStatus = (typeof COLLECTION_STATUSES)[number]

export interface KnowledgeCollection {
  readonly id: string
  readonly type: CollectionType
  readonly tenderId: string
  readonly status: CollectionStatus
  /** A restricted tender collection is visible only to the people on its Tender ACL. */
  readonly restricted: boolean
  readonly knowledgeLevel: string
  /** Null until Ingestion has built an index: "Not indexed yet". */
  readonly activeIndexGeneration: number | undefined
  /** The weight set for this collection, or undefined for the type's default. */
  readonly weightOverride: number | undefined
  readonly tenderClosedAt: string | undefined
  readonly recordVersion: number
  readonly updatedAt: string | undefined
}

export interface CollectionList {
  readonly collections: readonly KnowledgeCollection[]
  readonly limit: number
  readonly offset: number
}

export interface CollectionListFilter {
  readonly limit: number
  readonly offset: number
}

export type GrantLevel = 'answer' | 'generate'

/** One row of the diagnostic grants overlay (P-3): R&G's last recorded answer, never the source of truth. */
export interface CollectionGrant {
  readonly subjectId: string
  /** The level as the service sent it (`answer`, `generate`): shown as text, an unknown one is not dropped. */
  readonly level: string
  readonly projectedAt: string
  readonly expiresAt: string | undefined
  readonly source: string
}

export interface CollectionGrants {
  readonly entries: readonly CollectionGrant[]
  /** Undefined when R&G has never recorded an overlay answer for this collection. */
  readonly asOf: string | undefined
  readonly boundSeconds: number
  readonly limit: number
  readonly offset: number
}

/** What a retention save sends (P-6). No `recordVersion` creates; one replaces that version. */
export interface RetentionPolicyInput {
  readonly retainDays: number
  readonly legalHold: boolean
  readonly recordVersion?: number
}

export interface RetentionPolicy {
  readonly collectionId: string
  readonly retainDays: number
  readonly legalHold: boolean
  readonly recordVersion: number
  readonly updatedAt: string | undefined
  /** False until R&G's retention sweep exists: the policy is stored but nothing is deleted by it yet. */
  readonly applied: boolean
  /** `201`: the first policy was created. */
  readonly created: boolean
}

/** The weight a collection type carries when it has no override (spec §2.7). */
export const DEFAULT_WEIGHTS: Readonly<Record<CollectionType, number>> = { tender: 1, tenant: 0.85, reference: 0.7 }
