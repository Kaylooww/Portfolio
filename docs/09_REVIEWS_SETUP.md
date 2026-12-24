# 09 — Peer reviews and contact messages (owner setup, one time)

Car 07 shows peer reviews you approved. Until step 3 is done it says "Reviews open soon" and shows no form.

How it works: a visitor submits the form → `api/reviews.js` (a Vercel function) files it as an issue in your
**private** repo → you add the label `approved` → the review appears on the site within a few minutes.

## Contact messages (Car 06, "Page the conductor")

The contact form uses the same private repo and token, so it needs no setup of its own. `api/messages.js` files each
message as an issue titled **Message from …**, with the sender's email if they gave one. Read it on GitHub, reply by email,
then close the issue. Messages never appear on the site, even with the `approved` label. At 30 open messages the form asks
people to email you instead, so close the ones you have read. For an email alert on each message, do step 4.

## Inviting people

- The front page has a **Leave me a review** button (hidden while reviews are closed).
- Send teammates `https://kylecastro.vercel.app/#review`: it opens the form directly.

## 1. Create the private repo (done 2026-12-23: `Kaylooww/portfolio-reviews`)

GitHub → New repository → name it `portfolio-reviews`, **Private**, with a README. Then Issues → Labels →
New label → `approved` (exact spelling, lowercase).

## 2. Create the server token

GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token:

[Pre-filled link](https://github.com/settings/personal-access-tokens/new?name=portfolio-reviews-server&description=Peer+reviews+on+my+portfolio&target_name=Kaylooww&expires_in=366&issues=write)
(you still pick the repository yourself):

- Repository access: **Only select repositories** → `portfolio-reviews`.
- Repository permissions → **Issues: Read and write**. Nothing else.
- Expiration: up to 1 year. When it expires the form shows an error, so set a reminder.

This is **not** your Edit Mode token. It can only touch issues in that one repo.

## 3. Add two settings in Vercel, then redeploy

Project → Settings → Environment Variables:

| Name | Value |
|---|---|
| `VITE_REVIEWS_REPO` | `Kaylooww/portfolio-reviews` (public value, baked into the page) |
| `REVIEWS_GITHUB_TOKEN` | the token from step 2, marked **Sensitive** |

Never add `VITE_` to the token's name: that would publish it in the page. Never paste it in `.env`, the repo or chat.

## 4. Get an email for each review and message (optional)

The token belongs to you, so GitHub treats new reviews and messages as your own activity and stays silent. To get emails:
GitHub → Settings → Notifications → Customize email updates → tick **Your own updates**, and watch the repo.

## 5. Approve

- **On GitHub (works right away, phone too):** open the issue, add the label `approved`. Only the label
  matters: closing the issue keeps the review on the site, and removing the label takes it down. GitHub can't show the reviewer's photo; Edit Mode can.
- **In Edit Mode → Reviews:** Approve, Hide or Reject, with the photo visible. This needs the Gist set up (docs/06) and
  your own Edit Mode token to also have `portfolio-reviews` selected with **Issues: Read and write**.

## Limits and safety

- Name 60 characters, role and organization 80, review 480. Photos are cropped to 160×160 and re-encoded in the
  reviewer's browser, which removes hidden data such as location. Only JPEG data is accepted.
- Bots: a hidden trap field, JSON-only posts (blocks other sites' forms), and at most 30 pending reviews at once. If
  spam still gets through, add a rate-limit rule for `/api/reviews` in Vercel → Firewall.
- Shows the 100 newest approved reviews.
