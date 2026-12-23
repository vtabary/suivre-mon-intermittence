import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/query-client';
import { setThemePreference } from '@/lib/theme';
import { routes } from '@/routes';

const healthy = { status: 'ok', database: 'ok' };
const broken = { status: 'error', database: 'error' };

function renderApp(path = '/') {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(Response.json(healthy)));
  vi.stubGlobal('fetch', fetchMock);
});

describe('server status', () => {
  it('shows a working server', async () => {
    renderApp();
    expect(screen.getByText('Vérification…')).toBeDefined();
    expect(await screen.findByText('En service')).toBeDefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/health');
  });

  it('shows a database failure, reported with a 503', async () => {
    fetchMock.mockResolvedValue(Response.json(broken, { status: 503 }));
    renderApp();
    expect(await screen.findByText('En panne')).toBeDefined();
  });

  it('shows an unreachable server, then recovers on retry', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderApp();
    expect(await screen.findByText('Injoignable')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('En service')).toBeDefined();
  });

  it('treats an unexpected answer as an unreachable server', async () => {
    fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }));
    renderApp();
    expect(await screen.findByText('Injoignable')).toBeDefined();
  });
});

describe('navigation', () => {
  it('opens a page and marks its link as current', async () => {
    renderApp();
    await userEvent.click(screen.getByRole('link', { name: 'Réglages' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Réglages' })).toBeDefined();
    const link = screen.getByRole('link', { name: 'Réglages' });
    expect(link.getAttribute('aria-current')).toBe('page');
    await waitFor(() => {
      expect(document.title).toBe('Réglages · Suivre mon intermittence');
    });
  });

  it('explains that an address is unknown', async () => {
    renderApp('/inconnue');
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeDefined();
  });
});

describe('theme', () => {
  beforeEach(() => {
    setThemePreference('system');
  });

  it('applies the chosen theme and remembers it', async () => {
    renderApp('/reglages');
    await userEvent.click(await screen.findByRole('radio', { name: 'Sombre' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('smi-theme')).toBe('dark');

    await userEvent.click(screen.getByRole('radio', { name: 'Clair' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('smi-theme')).toBe('light');
  });
});
