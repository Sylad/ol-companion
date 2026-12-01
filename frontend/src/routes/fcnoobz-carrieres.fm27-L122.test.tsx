import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from '@tanstack/react-router';
import { FcNoobzCarrieresPage } from './fcnoobz-carrieres';
// @ts-expect-error — module JS de l'import local, sans types
import { fusionnerReleves } from '../../scripts/fcnoobz-import.mjs';
import exempleFm26 from '../../scripts/fcnoobz-releve-exemple.json';
import releveFm27 from '../../scripts/fixtures/fcnoobz-releve-fm27-L122.json';

// L122 — « Mes carrières » suit l'édition FM27 : le fichier que produit l'import local (relevé FM26 d'exemple +
// relevé FM27 fabriqué, provenance « sauvegarde ») s'affiche avec FM27 en tête. Aucun fichier de Sylvain.

const publie = fusionnerReleves([exempleFm26, releveFm27], '2026-12-01');

afterEach(() => vi.unstubAllGlobals());

async function renderPage() {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => publie })));
  const router = createRouter({
    routeTree: createRootRoute({ component: FcNoobzCarrieresPage }),
    history: createMemoryHistory({ initialEntries: ['/fcnoobz/carrieres'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return screen.findAllByTestId('edition');
}

describe('L122 — édition Football Manager 27 dans Mes carrières', () => {
  it('L122 — FM27 en tête, avant FM26, titrée « Football Manager 27 »', async () => {
    const editions = await renderPage();
    expect(editions.map((e) => within(e).getByRole('heading', { level: 2 }).textContent)).toEqual(['Football Manager 27', 'Football Manager 26']);
  });

  it('L122 — club FM27 : saisons dans l’ordre, saison en cours marquée, titre et provenance « sauvegarde »', async () => {
    const [fm27] = await renderPage();
    const club = within(fm27).getByTestId('club');
    expect(within(club).getByRole('heading', { level: 3 })).toHaveTextContent("Club d'essai FM27");
    expect(within(club).getByTestId('club-resume')).toHaveTextContent('2 saisons · 1 titre');
    expect(within(club).getAllByTestId('saison-annee').map((s) => s.textContent)).toEqual(['2026-2027', '2027-2028']);
    expect(within(club).getAllByTestId('saison-en-cours')).toHaveLength(1);
    expect(within(club).getAllByTestId('saison-place')[0]).toHaveTextContent('1er');
    expect(screen.getByTestId('provenance')).toHaveTextContent('01/12/2026');
  });
});
