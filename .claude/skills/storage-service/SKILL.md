---
name: storage-service
description: Conventions for the portfolio's persistence layer (src/storage) — GitHub Gist read/write, fallback data, localStorage drafts and credentials, JSON export/import, zod validation and error mapping. Use when adding or changing anything that loads, saves, validates or migrates portfolio.json.
---

# storage-service

`src/storage/` is the only code allowed to touch `fetch`, `localStorage`, `Blob` or `FileReader`.
The UI calls the interface below and never knows GitHub exists (docs/01 §Module boundaries).

## Interface (keep it stable — a new backend implements the same shape)

```ts
interface StorageService {
  loadPublic(): Promise<LoadResult>;            // raw gist URL ?t=Date.now(), fallback on any failure
  loadForOwner(creds: Creds): Promise<LoadResult>; // GET api.github.com/gists/:id (no raw CDN cache)
  publish(data: PortfolioData, creds: Creds): Promise<PublishResult>; // PATCH, sets meta.lastUpdated
  saveDraft(data: PortfolioData): void;         // localStorage.portfolio_draft_data
  loadDraft(): PortfolioData | null;            // validated; corrupt draft → null + cleared
  clearDraft(): void;
  exportJson(data: PortfolioData): Blob;        // pretty JSON, 2-space indent
  importJson(file: File): Promise<PortfolioData>; // throws StorageError('invalid_json', firstZodIssue)
  verifyCredentials(creds: Creds): Promise<VerifyResult>; // 200 + owner.login === VITE_GIST_USERNAME
  saveCredentials(creds: Creds): void;          // gh_owner_pat, gh_gist_id
  loadCredentials(): Creds | null;
  clearCredentials(): void;
}
type LoadResult = { data: PortfolioData; source: 'gist' | 'fallback' | 'draft'; warning?: string };
```

## Rules

1. **Validate at every boundary** with `PortfolioSchema.safeParse` — Gist responses, imports,
   drafts. Invalid → never throw into the UI; return fallback/null plus a human message.
2. **Map errors once** into `StorageError` codes: `unauthorized` (401/403), `not_found` (404),
   `rate_limited` (403 + `x-ratelimit-remaining: 0`, include reset time), `conflict` (409/422),
   `network`, `invalid_json`. Toast copy lives in docs/04 — reuse it.
3. Requests to `api.github.com` send `Accept: application/vnd.github+json`,
   `X-GitHub-Api-Version: 2022-11-28`, `Authorization: Bearer <pat>`. Never send the PAT anywhere else.
4. Gist file name is exactly `portfolio.json`; PATCH body:
   `{ files: { "portfolio.json": { content: JSON.stringify(data, null, 2) } } }`.
5. Never log the PAT, never include it in errors, URLs or exports.
6. Schema changes: bump `meta.schemaVersion`, add a migration in `src/storage/migrate.ts`, test old → new.

## Tests (tests/storage/)

Mock `globalThis.fetch` and `localStorage`; cover: success, each error code, fallback on invalid
JSON, draft round-trip, corrupt draft cleared, import rejects `javascript:` URLs, export → import
round-trip equals input. No real tokens in fixtures.
