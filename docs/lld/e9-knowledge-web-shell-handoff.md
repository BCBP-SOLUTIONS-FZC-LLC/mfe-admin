# mfe-admin → web-shell: Admin sub-menu entry for E9 Knowledge

| Field | Value |
|---|---|
| **To** | web-shell |
| **From** | mfe-admin |
| **Date** | 2026-12-18 |
| **Needed when** | mfe-admin releases E9 (routes `knowledge`, `knowledge/:collectionId`) |

web-shell `v0.7.1` already carries the permissions (`read:knowledge-collections`, `manage:collection-retention`, `read:collection-grants`). The Admin sub-menu (`useAdminSections` in `App.tsx`) needs one entry:

```ts
{ id: 'knowledge', to: 'knowledge', label: 'app.frame.admin.knowledge', ok: readKnowledgeCollections && manageMembers }
```

| Point | Detail |
|---|---|
| Label | Add `app.frame.admin.knowledge` ("Knowledge") to the shell's catalogue. |
| `ok` | mfe-admin shows E9 to **Tenant Admin and Owner only** (`read:knowledge-collections` **and** `manage:members`). The hand-off's bare `ok: readKnowledgeCollections` would also list it for a Tender Admin, whose page then says "not permitted"; use both permissions. |
| Tender Admin | Uses C16 in mfe-tender for the grants of a restricted tender. If product wants Tender Admin in mfe-admin, change `sections.knowledge` in `useAdminAccess` and this entry together. |
