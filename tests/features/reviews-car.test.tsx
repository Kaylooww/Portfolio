import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { ReviewsCar } from '../../src/features/cabin/ReviewsCar';
import { ReviewModeration } from '../../src/edit-mode/ReviewModeration';
import type { Review, ReviewsService } from '../../src/storage/reviewsService';

const review = (id: number, name: string, approved: boolean): Review => ({
  id, name, approved, role: 'Teammate', organization: 'CIT-U', message: `Note from ${name}`, photo: '', date: '2026-12-20',
});
const fake = (over: Partial<ReviewsService> = {}): ReviewsService => ({
  open: true,
  loadApproved: vi.fn(async () => []),
  submit: vi.fn(async () => {}),
  loadAll: vi.fn(async () => []),
  moderate: vi.fn(async () => {}),
  ...over,
});
const fill = () => {
  for (const [label, value] of [[/Your name/, 'Alex Santos'], [/Position/, 'Lead'], [/Organization/, 'CIT-U'], [/Review \/ experience/, 'Reliable.']] as const)
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

it('shows approved reviews with initials when there is no photo', async () => {
  const { container } = render(<ReviewsCar owner="Kyle Castro" service={fake({ loadApproved: async () => [review(1, 'Alex Santos', true)] })} />);
  expect(await screen.findByText('“Note from Alex Santos”')).toBeInTheDocument();
  expect(screen.getByText('AS')).toBeInTheDocument();
  expect((await axe.run(container, { rules: { region: { enabled: false } } })).violations).toEqual([]);
});

it('sends a review and says it waits for approval instead of showing it', async () => {
  const service = fake();
  const { container } = render(<ReviewsCar owner="Kyle Castro" service={service} />);
  fireEvent.click(await screen.findByRole('button', { name: /Be the first/ }));
  expect((await axe.run(container, { rules: { region: { enabled: false } } })).violations).toEqual([]);
  fill();
  expect(screen.getByText('9 / 480')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Submit review for approval' }));
  expect(await screen.findByText(/once Kyle approves it/, { selector: '[role=status]' })).toBeInTheDocument();
  expect(service.submit).toHaveBeenCalledWith({ name: 'Alex Santos', role: 'Lead', organization: 'CIT-U', message: 'Reliable.', photo: '', website: '' });
  expect(screen.queryByText('Reliable.')).toBeNull();
});

it('keeps the typed review when sending fails, and Esc never leaves the train', async () => {
  const onWindowKey = vi.fn();
  window.addEventListener('keydown', onWindowKey);
  render(<ReviewsCar owner="Kyle Castro" service={fake({ submit: async () => Promise.reject(new Error('Inbox is full.')) })} />);
  fireEvent.click(await screen.findByRole('button', { name: /Be the first/ }));
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit review for approval' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Inbox is full.');
  expect(screen.getByLabelText(/Review \/ experience/)).toHaveValue('Reliable.');
  fireEvent.keyDown(screen.getByRole('button', { name: /View reviews/ }), { key: 'Escape' });
  expect(onWindowKey).not.toHaveBeenCalled();
  window.removeEventListener('keydown', onWindowKey);
});

it('shows no form until reviews are set up', () => {
  render(<ReviewsCar owner="Kyle Castro" service={fake({ open: false })} />);
  expect(screen.getByText(/Reviews open soon/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

it('lets the owner approve, hide and reject in Edit Mode', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const service = fake({ loadAll: async () => [review(2, 'Bea Cruz', false), review(1, 'Alex Santos', true)] });
  const creds = { pat: 'test-token-not-real', gistId: 'g' };
  render(<ReviewModeration creds={creds} service={service} />);
  const bea = within(await screen.findByRole('article', { name: 'Review from Bea Cruz' }));
  fireEvent.click(bea.getByRole('button', { name: 'Approve' }));
  expect(await bea.findByText('Live')).toBeInTheDocument();
  expect(service.moderate).toHaveBeenCalledWith(creds, 2, 'approve');
  const alex = within(screen.getByRole('article', { name: 'Review from Alex Santos' }));
  await waitFor(() => expect(alex.getByRole('button', { name: 'Reject' })).toBeEnabled());
  fireEvent.click(alex.getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(screen.queryByRole('article', { name: 'Review from Alex Santos' })).toBeNull());
});

it('opens straight on the form from the shared #review link, but only while reviews are open', () => {
  window.history.replaceState(null, '', '/#review');
  const { unmount } = render(<ReviewsCar owner="Kyle Castro" service={fake()} />);
  expect(screen.getByLabelText(/Your name/)).toBeInTheDocument();
  unmount();
  render(<ReviewsCar owner="Kyle Castro" service={fake({ open: false })} />);
  expect(screen.queryByLabelText(/Your name/)).toBeNull();
  window.history.replaceState(null, '', '/');
});
