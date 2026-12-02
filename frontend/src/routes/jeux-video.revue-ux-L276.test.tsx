import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from '@tanstack/react-router';
import { JeuxVideoPage } from './jeux-video';
import publie from '../../public/jeux-video-data/football-manager.json';
import extrait from '../test/fixtures/fm27-plateformes-source-L276.json';

// L276 — suite de la revue UX de L122 (constats m1 à m4), fiche jeux-video R4, R8 et R10.

const SRC_SORTIE = 'https://www.footballmanager.com/news/sortie';
const SRC_NOUV = 'https://www.footballmanager.com/fm27';
const SRC_MAJ1 = 'https://footballmanager.sega.com/maj-1';
const SRC_MAJ2 = 'https://www.fmscout.com/maj-2';
const MELANGE = {
  ...publie,
  derniereSortie: { ...publie.derniereSortie, source: SRC_SORTIE },
  nouveautes: [
    { titre: 'Nouveauté A', description: 'A.', source: SRC_NOUV },
    { titre: 'Nouveauté B', description: 'B.' },
    { titre: 'Nouveauté C', description: 'C.', source: SRC_NOUV },
  ],
  misesAJour: [
    { version: '27.1.0', date: '2026-11-17', description: 'Première.', source: SRC_MAJ1 },
    { version: '27.1.1', date: '2026-11-24', description: 'Correctif.', source: SRC_MAJ2 },
  ],
};

afterEach(() => vi.unstubAllGlobals());

async function renderAvec(data: unknown) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) })));
  const router = createRouter({
    routeTree: createRootRoute({ component: JeuxVideoPage }),
    history: createMemoryHistory({ initialEntries: ['/fcnoobz/jeux-video'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByTestId('source-verification');
}
const BLOCS = ['derniere-sortie', 'mises-a-jour', 'nouveautes-annoncees'];

describe('R4 — Mises à jour sous Dernière sortie (m1)', () => {
  it('R4 — colonne de gauche : Dernière sortie, Mises à jour, Prochaine sortie, Éditions', async () => {
    await renderAvec(publie);
    const gauche = screen.getByTestId('derniere-sortie').parentElement!;
    expect([...gauche.children].map((e) => e.getAttribute('data-testid'))).toEqual(['derniere-sortie', 'mises-a-jour', 'prochaine-sortie', 'editions']);
    const droite = screen.getByTestId('nouveautes-annoncees').parentElement!;
    expect([...droite.children].map((e) => e.getAttribute('data-testid'))).toEqual(['nouveautes-annoncees', 'serie']);
  });
});

describe('R10 — une ligne Source par bloc (m2)', () => {
  it('R10 — un seul élément Source par bloc', async () => {
    await renderAvec(publie);
    for (const id of BLOCS) expect(within(screen.getByTestId(id)).getAllByTestId('info-source'), id).toHaveLength(1);
    expect(screen.getAllByTestId('info-source')).toHaveLength(3);
    // Les huit nouveautés viennent de la même page : un seul lien, au pied du bloc.
    const nouv = within(screen.getByTestId('nouveautes-annoncees')).getByTestId('info-source');
    expect(nouv).toHaveTextContent(/^Source : footballmanager\.com$/);
    expect(within(nouv).getAllByRole('link')).toHaveLength(1);
    expect(screen.getByTestId('nouveautes-annoncees').lastElementChild).toBe(nouv);
    for (const l of screen.getAllByTestId('nouveaute-ligne')) expect(within(l).queryByTestId('info-source')).toBeNull();
  });

  it('R10 — pages différentes : chaque page avec ses infos, toujours en une ligne', async () => {
    await renderAvec(MELANGE);
    for (const id of BLOCS) expect(within(screen.getByTestId(id)).getAllByTestId('info-source'), id).toHaveLength(1);
    const maj = within(screen.getByTestId('mises-a-jour')).getByTestId('info-source');
    expect(maj).toHaveTextContent('Sources : 27.1.1 : fmscout.com · 27.1.0 : footballmanager.sega.com');
    expect(within(maj).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([SRC_MAJ2, SRC_MAJ1]);
    // A et C partagent une page ; L278 (revue de code de L276, m1) : Nouveauté B, sans source, ne paraît plus
    // sourcée par « Source : footballmanager.com », la ligne dit qu'elle n'a pas de source relevée.
    const nouv = within(screen.getByTestId('nouveautes-annoncees')).getByTestId('info-source');
    expect(nouv).toHaveTextContent(/^Sources : Nouveauté A, Nouveauté C : footballmanager\.com · Nouveauté B : source non relevée$/);
    expect(within(nouv).getByRole('link')).toHaveAttribute('href', SRC_NOUV);
  });

  // L278 (revue de code de L276, m1) : « une info sans source le dit » — le bloc n'est plus muet.
  it('R10 — bloc dont aucune info n’a de source : « Source non relevée », sans lien', async () => {
    await renderAvec({ ...MELANGE, nouveautes: [{ titre: 'Sans', description: 'Rien.' }] });
    const ligne = within(screen.getByTestId('nouveautes-annoncees')).getByTestId('info-source');
    expect(ligne).toHaveTextContent(/^Source non relevée$/);
    expect(within(ligne).queryByRole('link')).toBeNull();
  });
});

describe('R10 — nouvel onglet annoncé (m4)', () => {
  it('R10 — chaque lien target=_blank annonce le nouvel onglet', async () => {
    await renderAvec(MELANGE);
    const liens = [...document.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')];
    expect(liens.length).toBeGreaterThanOrEqual(8);
    for (const a of liens) {
      const site = a.textContent.trim();
      // Nom accessible = texte visible, puis la mention (WCAG 2.5.3 : le nom commence par ce qu'on lit).
      expect(screen.getAllByRole('link', { name: `${site} (s’ouvre dans un nouvel onglet)` })).toContain(a);
      expect(a.getAttribute('aria-label')).toBe(`${site} (s’ouvre dans un nouvel onglet)`);
      expect(a).toHaveAttribute('rel', expect.stringContaining('noopener'));
      expect(a.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    }
  });
});

describe('R8 — plateformes de la page citée (m3)', () => {
  it('R8 — plateformes égales à celles de la page citée', () => {
    expect(publie.derniereSortie.source).toBe(extrait.url);
    // Chaque nom retenu figure mot pour mot dans un passage relevé sur la page.
    for (const p of extrait.plateformes) expect(extrait.passages.some((t) => t.includes(p)), p).toBe(true);
    // « PC/Mac : Steam, Epic Games · Console : Xbox, PS5 » → les noms, dans l'ordre.
    const noms = publie.derniereSortie.plateformes.split(' · ').flatMap((groupe) => {
      const [tete, liste] = groupe.split(' : ');
      return [tete, ...liste.split(', ')];
    });
    expect(new Set(noms)).toEqual(new Set(extrait.plateformes));
    expect(noms).toHaveLength(extrait.plateformes.length);
    expect(publie.derniereSortie.plateformes).not.toMatch(/Series|Epic Games Store/);
  });

  it('R8 — la page affiche ces plateformes', async () => {
    await renderAvec(publie);
    expect(screen.getByTestId('derniere-sortie-plateformes')).toHaveTextContent(publie.derniereSortie.plateformes);
  });
});
