# 04 — Edit Mode & security model

## Principle

Anyone can open the Edit Mode UI — it is just JavaScript in their browser. **Only writes signed
with the owner's GitHub token succeed**, because GitHub itself rejects `PATCH /gists/:id` from
anyone else (401/403/404). The frontend never decides who is the owner.

**Never** add a password/PIN check in client code (`if (pin === "1234")`). It is visible in the
bundle and protects nothing. Reviews must reject it.

## Entry triggers (all just open the auth modal)

- `Ctrl+Shift+E` / `Cmd+Shift+E`
- `?edit=true` in the URL
- Triple-click on the footer copyright year

## Auth modal

| Field | Notes |
|---|---|
| Gist ID | pre-filled from `VITE_GIST_ID` |
| GitHub token | `type="password"`, `autocomplete="off"` |
| **Verify & Unlock** | `GET https://api.github.com/gists/:id` with `Authorization: Bearer <PAT>`; success requires 200 **and** `owner.login === VITE_GIST_USERNAME` |
| **Offline Preview Mode** | no token; edits + export/import work, Save & Publish disabled |

## Token rules

- **Fine-grained token**, only **Account permissions → Gists: Read and write**, with an expiry
  (≤ 90 days). No repo access, except **Issues: Read and write** on the private reviews repo if you approve
  peer reviews in Edit Mode. Setup: docs/06, docs/09.
- Stored only in the owner's browser: `localStorage.gh_owner_pat`, `localStorage.gh_gist_id`.
- **Exit & Lock** offers "also clear credentials"; **Lock / Clear Credentials** wipes both keys.
- The token is sent **only** to `https://api.github.com`. Never logged, never put in a URL,
  never included in exported JSON or error toasts.

## Why localStorage is acceptable here — and its cost

localStorage is readable by any script running on the page. The mitigation is to make sure no
foreign script ever runs (Phase 6 ships these as Vercel headers):

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' https: data:; font-src 'self';
  connect-src 'self' https://api.github.com https://gist.githubusercontent.com;
  frame-ancestors 'none'; base-uri 'self'; form-action 'none'
```

- No third-party scripts, analytics or font CDNs.
- No `dangerouslySetInnerHTML` with portfolio content; all text rendered as text.
- URLs from JSON are validated to `http(s):`/`mailto:` (docs/02) before becoming `href`/`src`.
- Imported JSON and drafts go through the same zod schema as Gist data.

Residual risk (accepted): a compromised dependency could read the token. Keep dependencies
minimal, keep the token's scope to Gists only, and rotate it if in doubt.

## The server token for peer reviews

`REVIEWS_GITHUB_TOKEN` is a second, separate token: Issues on one private repo only. It lives in Vercel's environment and
is read only by the functions in `api/`; it never gets a `VITE_` prefix, and errors never include it. The owner's PAT is never sent
to our server: Edit Mode moderates by calling `api.github.com` directly. A review is public only if its issue has the
`approved` label, which the public form cannot set.

## Toolbar (visible only in Edit Mode)

Status `EDIT MODE ACTIVE` + `Unsaved Draft` badge · **Save & Publish** (spinner + toast) ·
**Discard Draft** (revert to last fetched live JSON, confirm) · **Export JSON** · **Import JSON** ·
**Exit & Lock**.

## Error handling (never silent)

| Case | Toast |
|---|---|
| 401 / 403 | "GitHub rejected this token — it may be expired or missing Gists write access." |
| 404 | "Gist not found, or this token can't see it." |
| 403 + `x-ratelimit-remaining: 0` | "GitHub rate limit hit — try again after HH:MM." |
| 409/422 | "GitHub refused the update — reload and try again." |
| network | "You're offline — your draft is saved locally." |
| invalid JSON (import/gist) | "That file isn't a valid portfolio.json: <first zod issue>." |
