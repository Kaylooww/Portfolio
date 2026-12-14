---
name: edit-mode-security
description: Security checklist for the owner-only Edit Mode — GitHub PAT handling, entry triggers, auth verification, public-DOM purity, CSP and XSS guards. Use before writing or reviewing any code in src/edit-mode, any credential handling, link/URL rendering from portfolio data, or vercel.json headers.
---

# edit-mode-security

Full model: `docs/04_EDIT_MODE_SECURITY.md`. GitHub, not our code, decides who the owner is.

## Hard rules (reject the change if any fails)

- [ ] No password/PIN/secret comparison anywhere in client code.
- [ ] PAT only in `localStorage.gh_owner_pat`, only sent to `https://api.github.com` as `Authorization: Bearer`.
- [ ] PAT never in `.env*`, source, tests, fixtures, logs, toasts, URLs, exported JSON, or `console.*`.
- [ ] Token input is `type="password"` with `autocomplete="off"`; the field is cleared after verify.
- [ ] Verify = `GET /gists/:id` 200 **and** `owner.login === import.meta.env.VITE_GIST_USERNAME`.
- [ ] "Exit & Lock" and "Lock / Clear Credentials" remove `gh_owner_pat` and `gh_gist_id`.
- [ ] `edit-mode/` is loaded with `React.lazy` after a trigger; with Edit Mode off the DOM has
      zero admin elements (a test asserts this).
- [ ] Portfolio text is rendered as text — no `dangerouslySetInnerHTML`.
- [ ] Every `href`/`src` from data passed the schema's safe-URL check (`http(s):`, `mailto:`).
- [ ] No third-party `<script>`, analytics, or font CDN (they would break the CSP and could read the token).
- [ ] External links use `rel="noopener noreferrer"`.

## Entry triggers

`Ctrl/Cmd+Shift+E`, `?edit=true`, triple-click footer year → open the auth modal only. The
modal also offers **Offline Preview Mode** (no token, publish disabled).

## Review prompts

- Could anything in this diff make the token visible to a script that isn't ours?
- If GitHub returns 401/403/404/rate-limit, does the user see the docs/04 toast and keep their draft?
- Would a visitor (no trigger) download or render any of this code?
