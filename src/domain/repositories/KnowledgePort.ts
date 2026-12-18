import type { CollectionGrants, CollectionList, CollectionListFilter, KnowledgeCollection, RetentionPolicy, RetentionPolicyInput } from '../entities/knowledge'

/** Knowledge collections (Retrieval & Generation): P-1, P-2, P-3 and P-6. The caller's own token decides what is visible. */
export interface KnowledgePort {
  /** P-1: the collections in the caller's scope; an empty scope is an empty list. */
  list(page: CollectionListFilter, signal?: AbortSignal): Promise<CollectionList>
  /** P-2: `404 COLLECTION_NOT_FOUND` for an absent and an ungranted collection alike. */
  get(collectionId: string, signal?: AbortSignal): Promise<KnowledgeCollection>
  /** P-3: the diagnostic grants overlay of a restricted collection (`authoritative` is always false). */
  listGrants(collectionId: string, page: CollectionListFilter, signal?: AbortSignal): Promise<CollectionGrants>
  /** P-6: create (no `recordVersion`, `201`) or replace (`200`); there is no route that reads the policy. */
  putRetention(collectionId: string, policy: RetentionPolicyInput, signal?: AbortSignal): Promise<RetentionPolicy>
}
