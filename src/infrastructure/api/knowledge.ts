// Knowledge collections from Retrieval & Generation (R&G): P-1, P-2, P-3, P-6. The caller's own token
// decides what is visible, so no tenant ID is in these paths and no identity in a header or a body.
// R&G's Swagger paths start with /api/v1: the client's /api prefix makes the same URL.
import {
  COLLECTION_STATUSES,
  COLLECTION_TYPES,
  type CollectionGrants,
  type CollectionList,
  type KnowledgeCollection,
  type RetentionPolicy,
  type RetentionPolicyInput,
} from '../../domain/entities/knowledge'
import type { KnowledgePort } from '../../domain/repositories/KnowledgePort'
import { array, boolean, integer, object, oneOf, optInteger, optString, string, MappingError, type Json } from './readers'
import { withSignal, type ApiScope } from './scope'

/** A number that may be null (a weight override that is not set). */
function optNumber(o: Json, key: string): number | undefined {
  const v = o[key]
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

export function toCollection(raw: unknown, path = 'collection'): KnowledgeCollection {
  const o = object(raw, path)
  return {
    id: string(o, 'id', path),
    type: oneOf(o, 'type', COLLECTION_TYPES, path),
    tenderId: string(o, 'tender_id', path),
    status: oneOf(o, 'status', COLLECTION_STATUSES, path),
    restricted: boolean(o, 'restricted', path),
    knowledgeLevel: string(o, 'knowledge_level', path),
    activeIndexGeneration: optInteger(o, 'active_index_generation'),
    weightOverride: optNumber(o, 'weight_override'),
    tenderClosedAt: optString(o, 'tender_closed_at'),
    recordVersion: integer(o, 'record_version', path),
    updatedAt: optString(o, 'updated_at'),
  }
}

export function toCollectionList(raw: unknown): CollectionList {
  const o = object(raw, 'collections')
  return {
    collections: array(o['collections'], 'collections.collections').map((c, i) => toCollection(c, `collections.collections[${i}]`)),
    limit: integer(o, 'limit', 'collections'),
    offset: integer(o, 'offset', 'collections'),
  }
}

export function toCollectionGrants(raw: unknown): CollectionGrants {
  const o = object(raw, 'grants')
  const fresh = object(o['projection_freshness'], 'grants.projection_freshness')
  return {
    entries: array(o['entries'], 'grants.entries').map((e, i) => {
      const path = `grants.entries[${i}]`
      const g = object(e, path)
      return {
        subjectId: string(g, 'subject_id', path),
        level: string(g, 'level', path),
        projectedAt: string(g, 'projected_at', path),
        expiresAt: optString(g, 'expires_at'),
        source: string(g, 'source', path),
      }
    }),
    asOf: optString(fresh, 'as_of'),
    boundSeconds: integer(fresh, 'bound_seconds', 'grants.projection_freshness'),
    limit: integer(o, 'limit', 'grants'),
    offset: integer(o, 'offset', 'grants'),
  }
}

export function toRetentionBody(p: RetentionPolicyInput): Record<string, unknown> {
  return {
    retain_days: p.retainDays,
    legal_hold: p.legalHold,
    ...(p.recordVersion !== undefined ? { record_version: p.recordVersion } : {}),
  }
}

export function toRetentionPolicy(raw: unknown, status: number): RetentionPolicy {
  const o = object(raw, 'retention')
  const applied = o['applied']
  if (applied !== undefined && typeof applied !== 'boolean') throw new MappingError('retention.applied', 'a boolean')
  return {
    collectionId: string(o, 'collection_id', 'retention'),
    retainDays: integer(o, 'retain_days', 'retention'),
    legalHold: boolean(o, 'legal_hold', 'retention'),
    recordVersion: integer(o, 'record_version', 'retention'),
    updatedAt: optString(o, 'updated_at'),
    // Absent means not applied: the sweep does not exist yet (R&G rev 2.67).
    applied: applied ?? false,
    created: status === 201,
  }
}

export function createKnowledgeAdapter(scope: ApiScope): KnowledgePort {
  const { client } = scope
  const sig = withSignal
  return {
    async list(page, signal) {
      const res = await client.get('/v1/collections', { query: { limit: page.limit, offset: page.offset }, ...sig(signal) })
      return toCollectionList(res.data)
    },
    async get(collectionId, signal) {
      const res = await client.get('/v1/collections/:collectionId', { params: { collectionId }, ...sig(signal) })
      return toCollection(res.data)
    },
    async listGrants(collectionId, page, signal) {
      const res = await client.get('/v1/collections/:collectionId/grants', {
        params: { collectionId },
        query: { limit: page.limit, offset: page.offset },
        ...sig(signal),
      })
      return toCollectionGrants(res.data)
    },
    async putRetention(collectionId, policy, signal) {
      const res = await client.put('/v1/collections/:collectionId/retention', {
        params: { collectionId },
        body: toRetentionBody(policy),
        ...sig(signal),
      })
      return toRetentionPolicy(res.data, res.status)
    },
  }
}
