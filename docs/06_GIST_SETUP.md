# 06 — GitHub Gist & token setup (owner, one-time)

## 1. Create the Gist

1. Go to https://gist.github.com while signed in as **Kaylooww**.
2. Filename: `portfolio.json`. Content: export from Edit Mode → Offline Preview → **Export JSON**
   (or copy `INITIAL_PORTFOLIO_DATA` once Phase 1 lands).
3. Choose **Create public gist** (visitors must be able to read it; secret gists are still
   readable by URL, but public is simpler and honest about it — never store private data here).
4. Copy the Gist ID — the hex string at the end of the URL.

## 2. Configure the site

```bash
cp .env.example .env
# set VITE_GIST_ID=<the id>
```

On Vercel: Project → Settings → Environment Variables → add `VITE_GIST_USERNAME` and
`VITE_GIST_ID`, then redeploy. Both are **public** values; they are baked into the bundle.

## 3. Create the owner token

GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token:

- Expiration: 30–90 days (set a calendar reminder to rotate).
- Repository access: **Public repositories (read-only)** — the token needs no repo access. (To approve peer reviews
  in Edit Mode, choose only `portfolio-reviews` with **Issues: Read and write** instead; docs/09.)
- Account permissions → **Gists: Read and write**. Nothing else.

Copy the token. **Do not** put it in `.env`, Vercel, the repo, or chat. It is typed only into the
Edit Mode modal on your own browser.

## 4. Use it

Open the site with `?edit=true` (or `Ctrl+Shift+E`) → paste Gist ID + token → **Verify & Unlock**
→ edit → **Save & Publish**. Visitors see the update after GitHub's raw cache refreshes (≈ up to 5 min).

## 5. If the token leaks

GitHub → Settings → Developer settings → Fine-grained tokens → **Revoke**. Then check the
Gist's **Revisions** tab and restore the last good version.
