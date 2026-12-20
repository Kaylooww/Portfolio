import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../../src/app/App';
import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import EditMode from '../../src/edit-mode/EditMode';
import { STORAGE_KEYS, createGistStorage } from '../../src/storage/storageService';

const FAKE_TOKEN = 'test-token-not-real';
const gistBody = { owner: { login: 'owner' }, files: { 'portfolio.json': { content: JSON.stringify(INITIAL_PORTFOLIO_DATA) } } };
const json = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** GET answers with `get`, PATCH with `patch` (a Response, or 'offline' to throw like fetch does). */
function setup(get: Response | 'offline' = json(200, gistBody), patch: Response | 'offline' = json(200, gistBody)) {
  const fetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const res = init?.method === 'PATCH' ? patch : get;
    if (res === 'offline') throw new TypeError('Failed to fetch');
    return res.clone();
  });
  const service = createGistStorage({ username: 'owner', gistId: 'g1', fetch, storage: localStorage });
  const onClose = vi.fn();
  render(<EditMode live={INITIAL_PORTFOLIO_DATA} onPreview={() => {}} onClose={onClose} service={service} />);
  return { fetch, onClose };
}

async function unlock() {
  fireEvent.change(screen.getByLabelText('Gist ID'), { target: { value: 'g1' } });
  fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: FAKE_TOKEN } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify & Unlock' }));
  await screen.findByRole('toolbar', { name: 'Edit Mode' });
}

async function editTagline(value: string) {
  fireEvent.change(screen.getByLabelText('Tagline (hero headline)'), { target: { value } });
  await screen.findByText('Unsaved Draft');
}

beforeEach(() => localStorage.clear());

describe('auth modal', () => {
  it('rejects a wrong token with the docs/04 toast, saves nothing and clears the field', async () => {
    const { fetch } = setup(json(401));
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Gist ID'), { target: { value: 'g1' } });
  fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: FAKE_TOKEN } });
      fireEvent.click(screen.getByRole('button', { name: 'Verify & Unlock' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('GitHub rejected this token');
    expect(localStorage.getItem(STORAGE_KEYS.pat)).toBeNull();
    expect(screen.getByLabelText('GitHub token')).toHaveValue('');
    expect(fetch.mock.calls.every(([, init]) => init?.method !== 'PATCH')).toBe(true);
  });

  it('traps Tab focus inside the dialog', () => {
    setup();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    cancel.focus();
    fireEvent.keyDown(cancel, { key: 'Tab' });
    expect(screen.getByLabelText('Gist ID')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('Gist ID'), { key: 'Tab', shiftKey: true });
    expect(cancel).toHaveFocus();
  });

  it('uses a password field that the browser will not autofill', () => {
    setup();
    const input = screen.getByLabelText('GitHub token');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'off');
  });

  it('unlocks, stores credentials, and Exit & clear removes them', async () => {
    const { onClose } = setup();
    await unlock();
    expect(localStorage.getItem(STORAGE_KEYS.pat)).toBe(FAKE_TOKEN);
    fireEvent.click(screen.getByRole('button', { name: 'Exit & Lock' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit & clear credentials' }));
    expect(localStorage.getItem(STORAGE_KEYS.pat)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.gistId)).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });

  it('offline preview edits without a token and cannot publish', async () => {
    const { fetch } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Offline Preview Mode' }));
    await editTagline('Offline edit');
    expect(screen.getByRole('button', { name: 'Save & Publish' })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('save & publish', () => {
  it('PATCHes portfolio.json with the draft and confirms', async () => {
    const { fetch } = setup();
    await unlock();
    await editTagline('Published tagline');
    fireEvent.click(screen.getByRole('button', { name: 'Save & Publish' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Published');
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
    const sent = JSON.parse(JSON.parse(patch[1]!.body as string).files['portfolio.json'].content);
    expect(sent.profile.tagline).toBe('Published tagline');
    expect(String(patch[0])).not.toContain(FAKE_TOKEN);
    expect(screen.queryByText('Unsaved Draft')).not.toBeInTheDocument();
  });

  it.each([
    ['401', json(401), 'GitHub rejected this token'],
    ['403', json(403), 'GitHub rejected this token'],
    ['404', json(404), "Gist not found, or this token can't see it."],
    ['rate limit', json(403, {}, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1900000000' }), 'GitHub rate limit hit — try again after'],
    ['409', json(409), 'GitHub refused the update — reload and try again.'],
    ['422', json(422), 'GitHub refused the update — reload and try again.'],
    ['network', 'offline' as const, "You're offline — your draft is saved locally."],
  ])('shows the docs/04 toast on %s and keeps the draft', async (_, patch, text) => {
    setup(json(200, gistBody), patch);
    await unlock();
    await editTagline('Keep me');
    fireEvent.click(screen.getByRole('button', { name: 'Save & Publish' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent(FAKE_TOKEN);
    expect(screen.getByText('Unsaved Draft')).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(STORAGE_KEYS.draft)).toContain('Keep me'));
  });

  it('rejects an invalid import with the first zod issue', async () => {
    setup();
    await unlock();
    const bad = new File([JSON.stringify({ ...INITIAL_PORTFOLIO_DATA, profile: { ...INITIAL_PORTFOLIO_DATA.profile, resumeUrl: 'javascript:alert(1)' } })], 'portfolio.json');
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [bad] } });
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't a valid portfolio.json: profile.resumeUrl");
  });
});

describe('public DOM purity', () => {
  it('renders no admin UI until a trigger fires, then opens the auth modal', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    window.history.replaceState(null, '', '/');
    render(<App />);
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-edit-ui]')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/edit mode/i)).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'E', ctrlKey: true, shiftKey: true });
    expect(await screen.findByRole('dialog', { name: 'Owner Edit Mode' })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
