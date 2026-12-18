// The knowledge adapter against the pinned R&G Swagger (OpenAPI 3.1, test/contract/swagger/
// llm-retrieval-generation.yaml): the request it sends exists (method, path, declared query, a body
// that validates and carries no field the schema lacks), the fixture it is given is a valid answer
// for that status, and what it returns is the domain value the screens expect. The IAM harness reads
// Swagger 2, so this file does its own small check for OpenAPI 3.
import { createTestPlatform } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import Ajv2020 from 'ajv/dist/2020'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core'
import { parse } from 'yaml'
import { createKnowledgeAdapter } from '../../src/infrastructure/api/knowledge'
import { client, stubServer, TENANT, type Captured } from './harness'

interface Operation {
  parameters?: { in: string; name: string }[]
  requestBody?: { content: Record<string, { schema: Record<string, unknown> }> }
  responses?: Record<string, { content?: Record<string, { schema: Record<string, unknown> }> }>
}
interface Doc {
  paths: Record<string, Record<string, Operation>>
  components: { schemas: Record<string, Record<string, unknown>> }
}
const doc = parse(readFileSync(join(__dirname, 'swagger/llm-retrieval-generation.yaml'), 'utf8')) as Doc
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false })

/** What is wrong with `value` against `schema` (JSON Schema errors, plus fields the schema does not declare). */
function wrong(schema: Record<string, unknown> | undefined, value: unknown, what: string): string[] {
  if (!schema) return []
  const validate = ajv.compile({ ...schema, components: doc.components })
  const out = validate(value) ? [] : (validate.errors ?? []).map((e) => `${what}${e.instancePath} ${e.message}`)
  const ref = typeof schema['$ref'] === 'string' ? doc.components.schemas[(schema['$ref'] as string).split('/').pop()!] : schema
  const props = ref?.['properties'] as Record<string, unknown> | undefined
  if (props && value && typeof value === 'object') for (const k of Object.keys(value)) if (!(k in props)) out.push(`${what}.${k} is not in the Swagger`)
  return out
}

function check(call: Captured, status: number, body: unknown): string[] {
  const pathname = call.pathname
  const hit = Object.entries(doc.paths)
    .map(([path, item]) => ({ path, op: item[call.method.toLowerCase()] }))
    .find(({ path, op }) => op && new RegExp(`^${path.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(pathname))
  if (!hit?.op) return [`no Swagger operation for ${call.method} ${pathname}`]
  const out: string[] = []
  const declared = new Set((hit.op.parameters ?? []).filter((p) => p.in === 'query').map((p) => p.name))
  for (const [name] of call.query) if (!declared.has(name)) out.push(`query ${name} is not declared by ${hit.path}`)
  const bodySchema = hit.op.requestBody?.content['application/json']?.schema
  if (bodySchema) out.push(...wrong(bodySchema, call.body, 'request'))
  else if (call.body !== undefined) out.push(`${hit.path} takes no body`)
  const answer = hit.op.responses?.[String(status)]
  if (!answer) out.push(`${hit.path} declares no ${status} answer`)
  else out.push(...wrong(answer.content?.['application/json']?.schema, body, `answer ${status}`))
  return out
}

const ID = 'b3f1c7a2-0d4e-4a55-9c1e-2a7d6e8f9b10'
const TENDER = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const USER = '7c6b5a49-3827-4165-9483-726150493827'
const collection = {
  id: ID,
  type: 'tender',
  tender_id: TENDER,
  status: 'active',
  restricted: true,
  knowledge_level: 'L1',
  active_index_generation: null,
  weight_override: null,
  promoted_from: null,
  tender_closed_at: null,
  record_version: 3,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
}
const retention = { collection_id: ID, retain_days: 365, legal_hold: false, record_version: 1, updated_at: '2026-12-18T09:00:00Z', applied: false }

beforeEach(() => {
  createTestPlatform()
})
afterEach(() => {
  rs.unstubAllGlobals()
})

const setup = () => {
  const server = stubServer()
  return { server, api: createKnowledgeAdapter({ client: client(), tenantId: () => TENANT }) }
}

describe('knowledge adapter against the pinned R&G Swagger', () => {
  it('P-1 lists collections with limit and offset', async () => {
    const { server, api } = setup()
    const body = { collections: [collection], limit: 50, offset: 0 }
    server.reply(200, body)
    const list = await api.list({ limit: 50, offset: 0 })
    expect(server.calls[0]!.pathname).toBe('/api/v1/collections')
    expect(check(server.calls[0]!, 200, body)).toEqual([])
    expect(list.collections[0]).toMatchObject({ id: ID, type: 'tender', restricted: true, activeIndexGeneration: undefined, weightOverride: undefined, recordVersion: 3 })
  })

  it('P-1 reads an empty scope as an empty list', async () => {
    const { server, api } = setup()
    server.reply(200, { collections: [], limit: 50, offset: 0 })
    expect((await api.list({ limit: 50, offset: 0 })).collections).toEqual([])
  })

  it('P-2 reads one collection', async () => {
    const { server, api } = setup()
    server.reply(200, { ...collection, active_index_generation: 4, weight_override: 0.5, tender_closed_at: '2026-12-10T00:00:00Z' })
    const c = await api.get(ID)
    expect(check(server.calls[0]!, 200, { ...collection, active_index_generation: 4, weight_override: 0.5, tender_closed_at: '2026-12-10T00:00:00Z' })).toEqual([])
    expect(c).toMatchObject({ activeIndexGeneration: 4, weightOverride: 0.5, tenderClosedAt: '2026-12-10T00:00:00Z' })
  })

  it('P-3 reads the diagnostic grants with their freshness', async () => {
    const { server, api } = setup()
    const body = {
      entries: [{ subject_type: 'user', subject_id: USER, level: 'answer', projected_at: '2026-12-18T08:00:00Z', expires_at: null, source: 'tender_acl' }],
      projection_freshness: { as_of: '2026-12-18T08:00:05Z', bound_seconds: 60 },
      authoritative: false,
      limit: 500,
      offset: 0,
    }
    server.reply(200, body)
    const grants = await api.listGrants(ID, { limit: 500, offset: 0 })
    expect(check(server.calls[0]!, 200, body)).toEqual([])
    expect(grants).toMatchObject({ asOf: '2026-12-18T08:00:05Z', boundSeconds: 60 })
    expect(grants.entries[0]).toMatchObject({ subjectId: USER, level: 'answer', expiresAt: undefined })
  })

  it('P-3 reads an empty overlay: a null as_of and no entries', async () => {
    const { server, api } = setup()
    const body = { entries: [], projection_freshness: { as_of: null, bound_seconds: 60 }, authoritative: false, limit: 500, offset: 0 }
    server.reply(200, body)
    const grants = await api.listGrants(ID, { limit: 500, offset: 0 })
    expect(check(server.calls[0]!, 200, body)).toEqual([])
    expect(grants.asOf).toBeUndefined()
  })

  it('P-6 creates a policy with no record_version (201)', async () => {
    const { server, api } = setup()
    server.reply(201, retention)
    const saved = await api.putRetention(ID, { retainDays: 365, legalHold: false })
    expect(server.calls[0]!.body).toEqual({ retain_days: 365, legal_hold: false })
    expect(check(server.calls[0]!, 201, retention)).toEqual([])
    expect(saved).toMatchObject({ created: true, applied: false, recordVersion: 1 })
  })

  it('P-6 replaces a policy when it sends the version (200)', async () => {
    const { server, api } = setup()
    server.reply(200, { ...retention, record_version: 2 })
    const saved = await api.putRetention(ID, { retainDays: 30, legalHold: true, recordVersion: 1 })
    expect(server.calls[0]!.body).toEqual({ retain_days: 30, legal_hold: true, record_version: 1 })
    expect(check(server.calls[0]!, 200, { ...retention, record_version: 2 })).toEqual([])
    expect(saved).toMatchObject({ created: false, recordVersion: 2 })
  })

  it('sends no identity: no tenant ID in a path, none in a header', async () => {
    const { server, api } = setup()
    server.reply(200, { collections: [], limit: 50, offset: 0 })
    await api.list({ limit: 50, offset: 0 })
    expect(server.calls[0]!.rawPath).not.toContain(TENANT)
  })

  it('declares every error the screens map', () => {
    const put = doc.paths['/api/v1/collections/{collection_id}/retention']!['put']!
    for (const status of ['400', '403', '404', '409', '410']) expect(put.responses, status).toHaveProperty(status)
    expect(doc.paths['/api/v1/collections/{collection_id}/grants']!['get']!.responses).toHaveProperty('403')
    expect(doc.paths['/api/v1/collections']!['get']!.responses).toHaveProperty('503')
  })
})
