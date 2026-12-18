// E9's data: the collections (P-1, P-2), the diagnostic grants (P-3) and the retention write (P-6).
// Pages are offset-based (R&G pages by `limit`/`offset`, not by cursor).
import type { RetentionPolicyInput } from '../../../domain/entities/knowledge'
import { useAdminUseCases } from '../services'
import { useTrackedMutation, useTrackedQuery } from '../tracked'
import { useAdminKeys } from '../workspace'

/** A page of 50 collections. */
export const COLLECTION_PAGE_SIZE = 50

export function useCollections(offset: number) {
  const useCases = useAdminUseCases()
  const { keys } = useAdminKeys()
  return useTrackedQuery({
    resource: 'knowledge_collections',
    queryKey: keys.collections({ limit: COLLECTION_PAGE_SIZE, offset }),
    queryFn: (signal) => useCases.listCollections.execute({ limit: COLLECTION_PAGE_SIZE, offset }, signal),
  })
}

export function useCollection(collectionId: string) {
  const useCases = useAdminUseCases()
  const { keys } = useAdminKeys()
  return useTrackedQuery({
    resource: 'knowledge_collections',
    queryKey: keys.collection(collectionId),
    queryFn: (signal) => useCases.getCollection.execute(collectionId, signal),
  })
}

/** Only a restricted collection has grants, and only a user with read:collection-grants asks. */
export function useCollectionGrants(collectionId: string, enabled: boolean) {
  const useCases = useAdminUseCases()
  const { keys } = useAdminKeys()
  return useTrackedQuery({
    resource: 'collection_grants',
    queryKey: keys.collectionGrants(collectionId),
    enabled,
    queryFn: (signal) => useCases.listCollectionGrants.execute(collectionId, { limit: 500, offset: 0 }, signal),
  })
}

/** P-6. A save is never retried; the collection is read again so its status (frozen, purging) is current. */
export function usePutRetention(collectionId: string) {
  const useCases = useAdminUseCases()
  return useTrackedMutation({
    action: 'save_collection_retention',
    mutationFn: (policy: RetentionPolicyInput) => useCases.putCollectionRetention.execute(collectionId, policy),
    invalidate: (keys) => [keys.collection(collectionId)],
  })
}
