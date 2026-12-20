import { INITIAL_PORTFOLIO_DATA } from '../data/defaultData';
import { PortfolioSchema, firstIssue, type PortfolioData } from '../data/schema';

// The only module allowed to touch fetch / localStorage / Blob (docs/01, skill: storage-service).

export type Creds = { pat: string; gistId: string };
export type LoadResult = { data: PortfolioData; source: 'gist' | 'fallback' | 'draft'; warning?: string };
export type PublishResult = { data: PortfolioData };
export type VerifyResult = { login: string };

export type StorageErrorCode =
  | 'unauthorized'
  | 'not_found'
  | 'rate_limited'
  | 'conflict'
  | 'network'
  | 'invalid_json'
  | 'local_storage'
  | 'unknown';

/** Error with a code for logic and a message that is safe to show in a toast (never contains the token). */
export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export interface StorageService {
  loadPublic(): Promise<LoadResult>;
  loadForOwner(creds: Creds): Promise<LoadResult>;
  publish(data: PortfolioData, creds: Creds): Promise<PublishResult>;
  saveDraft(data: PortfolioData): void;
  loadDraft(): PortfolioData | null;
  clearDraft(): void;
  exportJson(data: PortfolioData): Blob;
  importJson(file: Blob): Promise<PortfolioData>;
  verifyCredentials(creds: Creds): Promise<VerifyResult>;
  saveCredentials(creds: Creds): void;
  loadCredentials(): Creds | null;
  clearCredentials(): void;
}

export const GIST_FILE = 'portfolio.json';
export const STORAGE_KEYS = {
  draft: 'portfolio_draft_data',
  pat: 'gh_owner_pat',
  gistId: 'gh_gist_id',
} as const;

const API = 'https://api.github.com';

type GistResponse = {
  owner?: { login?: string } | null;
  files?: Record<string, { content?: string } | null>;
};

type Parsed = { ok: true; data: PortfolioData } | { ok: false; message: string };

function parseText(text: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: 'not valid JSON' };
  }
  const result = PortfolioSchema.safeParse(raw);
  return result.success ? { ok: true, data: result.data } : { ok: false, message: firstIssue(result.error) };
}

function httpError(res: Response): StorageError {
  if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const when = reset
      ? new Date(reset * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'a few minutes';
    return new StorageError('rate_limited', `GitHub rate limit hit — try again after ${when}.`);
  }
  switch (res.status) {
    case 401:
    case 403:
      return new StorageError(
        'unauthorized',
        'GitHub rejected this token — it may be expired or missing Gists write access.',
      );
    case 404:
      return new StorageError('not_found', "Gist not found, or this token can't see it.");
    case 409:
    case 422:
      return new StorageError('conflict', 'GitHub refused the update — reload and try again.');
    default:
      return new StorageError('unknown', `GitHub returned an unexpected error (${res.status}).`);
  }
}

type Deps = {
  username: string;
  gistId: string;
  fetch?: typeof fetch;
  storage?: Storage;
  now?: () => Date;
};

export function createGistStorage({
  username,
  gistId,
  fetch: doFetch = (input, init) => globalThis.fetch(input, init),
  storage,
  now = () => new Date(),
}: Deps): StorageService {
  // Resolved lazily: some privacy modes throw on localStorage access at load time.
  const store = () => storage ?? globalThis.localStorage;
  const fallback = (warning: string): LoadResult => ({ data: INITIAL_PORTFOLIO_DATA, source: 'fallback', warning });

  async function api(creds: Creds, method: 'GET' | 'PATCH', body?: unknown): Promise<GistResponse> {
    let res: Response;
    try {
      res = await doFetch(`${API}/gists/${encodeURIComponent(creds.gistId.trim())}`, {
        method,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          Authorization: `Bearer ${creds.pat.trim()}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new StorageError('network', "You're offline — your draft is saved locally.");
    }
    if (!res.ok) throw httpError(res);
    return (await res.json()) as GistResponse;
  }

  function invalid(message: string): StorageError {
    return new StorageError('invalid_json', `That file isn't a valid portfolio.json: ${message}.`);
  }

  return {
    async loadPublic() {
      if (!username || !gistId) return fallback('No Gist configured — showing built-in content.');
      let res: Response;
      try {
        res = await doFetch(
          `https://gist.githubusercontent.com/${encodeURIComponent(username)}/${encodeURIComponent(gistId)}/raw/${GIST_FILE}?t=${now().getTime()}`,
          { cache: 'no-store' },
        );
      } catch {
        return fallback("Couldn't reach GitHub — showing built-in content.");
      }
      if (!res.ok) return fallback(`GitHub returned ${res.status} — showing built-in content.`);
      const parsed = parseText(await res.text());
      return parsed.ok
        ? { data: parsed.data, source: 'gist' }
        : fallback(`Published portfolio.json is invalid (${parsed.message}) — showing built-in content.`);
    },

    async loadForOwner(creds) {
      const gist = await api(creds, 'GET');
      const content = gist.files?.[GIST_FILE]?.content;
      if (!content) throw new StorageError('invalid_json', `This Gist has no ${GIST_FILE} file.`);
      const parsed = parseText(content);
      if (!parsed.ok) throw invalid(parsed.message);
      return { data: parsed.data, source: 'gist' };
    },

    async publish(data, creds) {
      // Never publish something the public site would reject.
      const result = PortfolioSchema.safeParse({ ...data, meta: { ...data.meta, lastUpdated: now().toISOString() } });
      if (!result.success) throw invalid(firstIssue(result.error));
      await api(creds, 'PATCH', { files: { [GIST_FILE]: { content: JSON.stringify(result.data, null, 2) } } });
      return { data: result.data };
    },

    saveDraft(data) {
      try {
        store().setItem(STORAGE_KEYS.draft, JSON.stringify(data));
      } catch {
        throw new StorageError(
          'local_storage',
          "Couldn't save your draft in this browser — export your JSON to keep your changes.",
        );
      }
    },

    loadDraft() {
      const raw = store().getItem(STORAGE_KEYS.draft);
      if (raw === null) return null;
      const parsed = parseText(raw);
      if (parsed.ok) return parsed.data;
      store().removeItem(STORAGE_KEYS.draft); // corrupt or outdated draft would block the editor forever
      return null;
    },

    clearDraft() {
      store().removeItem(STORAGE_KEYS.draft);
    },

    exportJson(data) {
      return new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
    },

    async importJson(file) {
      const parsed = parseText(await file.text());
      if (!parsed.ok) throw invalid(parsed.message);
      return parsed.data;
    },

    async verifyCredentials(creds) {
      if (!creds.pat.trim() || !creds.gistId.trim()) {
        throw new StorageError('unauthorized', 'Enter both a Gist ID and a GitHub token.');
      }
      if (!username) throw new StorageError('unauthorized', 'VITE_GIST_USERNAME is not configured for this site.');
      // shortcut: a valid token without Gists write access still passes GET; publish() surfaces that as 403.
      const gist = await api(creds, 'GET');
      const login = gist.owner?.login ?? '';
      if (login.toLowerCase() !== username.toLowerCase()) {
        throw new StorageError('unauthorized', `This Gist belongs to ${login || 'someone else'}, not ${username}.`);
      }
      return { login };
    },

    saveCredentials(creds) {
      store().setItem(STORAGE_KEYS.pat, creds.pat.trim());
      store().setItem(STORAGE_KEYS.gistId, creds.gistId.trim());
    },

    loadCredentials() {
      const pat = store().getItem(STORAGE_KEYS.pat);
      const id = store().getItem(STORAGE_KEYS.gistId);
      return pat && id ? { pat, gistId: id } : null;
    },

    clearCredentials() {
      store().removeItem(STORAGE_KEYS.pat);
      store().removeItem(STORAGE_KEYS.gistId);
    },
  };
}

export const storageService = createGistStorage({
  username: import.meta.env.VITE_GIST_USERNAME ?? '',
  gistId: import.meta.env.VITE_GIST_ID ?? '',
});

/** Hand a Blob (e.g. exportJson) to the browser as a file download. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
