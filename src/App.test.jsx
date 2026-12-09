import { vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import App from './App';
import useTradingFeed from './hooks/useTradingFeed';

vi.mock('./components/Navigation', () => ({ default: () => <nav>globe navigation</nav> }));
vi.mock('./components/SkyBackground', () => ({ default: () => null }));
vi.mock('./hooks/useTradingFeed');

beforeEach(() => {
  useTradingFeed.mockReturnValue({ snapshot: null, trades: [], history: [], runs: [], loading: false, error: null });
});

afterEach(() => {
  window.history.pushState({}, '', '/');
});

test('the home page shows the globe navigation', () => {
  render(<App />);
  expect(screen.getByText('globe navigation')).toBeInTheDocument();
});

test('/trading lazy-loads the trading page with the site menu', async () => {
  window.history.pushState({}, '', '/trading');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Trading Agent' })).toBeInTheDocument();
  const trading = within(screen.getByRole('navigation', { name: 'Site', hidden: true })).getByRole('link', { name: 'Trading', hidden: true });
  expect(trading).toHaveAttribute('href', '/trading');
  expect(trading).toHaveAttribute('aria-current', 'page');
  expect(screen.queryByText('globe navigation')).not.toBeInTheDocument();
});

test('unknown paths redirect home', () => {
  window.history.pushState({}, '', '/no-such-page');
  render(<App />);
  expect(screen.getByText('globe navigation')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/');
});

test('the home page credits the sky imagery without the page footer', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'NASA/GSFC SVS' })).toHaveAttribute('href', 'https://svs.gsfc.nasa.gov/3895');
  expect(screen.queryByText(/All Rights Reserved/)).not.toBeInTheDocument();
});

test('inner pages show the footer with the full sky credit', async () => {
  window.history.pushState({}, '', '/trading');
  render(<App />);
  expect(await screen.findByText(/All Rights Reserved/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Free Art License' })).toHaveAttribute('href', 'https://artlibre.org/licence/lal/en/');
});
