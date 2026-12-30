import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { setSession } from '@/lib/session';
import { MenuPage } from '@/pages/menu-page';

// Lasts an instant when signing out from this page, before the home page replaces it.
it('shows nothing once signed out', () => {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  setSession(client, { status: 'signed-out' });
  const { container } = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MenuPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(container.innerHTML).toBe('');
});
