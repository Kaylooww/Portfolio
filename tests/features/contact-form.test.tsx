import { fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { ContactForm } from '../../src/features/cabin/ContactForm';

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('sends an anonymous message, then clears the form and says so', async () => {
  const send = vi.fn(async () => {});
  const { container } = render(<ContactForm send={send} />);
  expect((await axe.run(container, { rules: { region: { enabled: false }, 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  expect(screen.getByLabelText(/Name/)).not.toBeRequired();
  expect(screen.getByLabelText(/Email/)).not.toBeRequired();
  type(/Message/, 'Hello there');
  expect(screen.getByText('11 / 2000')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Send intercom' }));
  expect(await screen.findByRole('status')).toHaveTextContent(/Message sent/);
  expect(send).toHaveBeenCalledWith({ name: '', email: '', message: 'Hello there', website: '' });
  expect(screen.getByLabelText(/Message/)).toHaveValue('');
});

it('keeps what was typed when sending fails', async () => {
  render(<ContactForm send={vi.fn().mockRejectedValue(new Error('The inbox is full right now.'))} />);
  type(/Message/, 'Hello there');
  fireEvent.click(screen.getByRole('button', { name: 'Send intercom' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The inbox is full right now.');
  expect(screen.getByLabelText(/Message/)).toHaveValue('Hello there');
  expect(screen.getByRole('button', { name: 'Send intercom' })).toBeEnabled();
});

it('keeps arrow keys and Esc inside the form, away from the train controls', () => {
  const onKey = vi.fn();
  window.addEventListener('keydown', onKey);
  render(<ContactForm send={vi.fn()} />);
  for (const key of ['ArrowRight', 'Escape']) fireEvent.keyDown(screen.getByLabelText(/Message/), { key });
  window.removeEventListener('keydown', onKey);
  expect(onKey).not.toHaveBeenCalled();
});
