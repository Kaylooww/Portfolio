// Shared by the functions in this folder. The leading underscore stops Vercel from publishing it as one.
// REVIEWS_GITHUB_TOKEN can only touch issues in the owner's private repo. It lives in Vercel and never reaches the browser.

export const json = (/** @type {number} */ status, /** @type {unknown} */ body, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export const failed = () => json(502, { error: 'The inbox is unavailable right now. Please try again later.' });

export const configured = () => !!process.env.VITE_REVIEWS_REPO && !!process.env.REVIEWS_GITHUB_TOKEN;

/** Returns the issues API's JSON, or null when GitHub can't be reached or refuses. */
export async function issues(query = '', /** @type {RequestInit} */ init = {}) {
  try {
    const res = await fetch(`https://api.github.com/repos/${process.env.VITE_REVIEWS_REPO}/issues${query}`, {
      ...init,
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'portfolio-reviews',
        Authorization: `Bearer ${process.env.REVIEWS_GITHUB_TOKEN}`,
      },
    });
    if (res.ok) return await res.json();
    console.error(`GitHub issues API returned ${res.status}`);
  } catch (e) {
    console.error('GitHub issues API unreachable:', e instanceof Error ? e.name : 'unknown');
  }
  return null;
}

/** Reads a form post. Returns the parsed body, or the Response to send when it must stop here. */
export async function readPost(/** @type {Request} */ request, /** @type {number} */ maxLength) {
  // Requiring JSON makes browsers preflight cross-site requests, which then fail: only this site's forms can post.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json(415, { error: 'Send JSON.' });
  const text = await request.text();
  if (text.length > maxLength) return json(413, { error: 'That is too large to send.' });
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'Send JSON.' });
  }
  return body?.website ? json(201, { ok: true }) : body; // hidden field: only bots fill it, so drop it quietly
}
