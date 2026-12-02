import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from '@tanstack/react-router';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { JeuxVideoPage } from './jeux-video';
import publie from '../../public/jeux-video-data/football-manager.json';
import extrait from '../test/fixtures/fm27-plateformes-source-L276.json';

// L278 — suite de L276 (revues du 02-12), fiche jeux-video R8 et R10 :
// m1 de la revue de code (une info sans source ne paraît pas sourcée), m3 (fixture qui cite un test absent),
// m2 de la revue UX (espace fine insécable devant « : », « 27.1.0 : » jamais détaché de son lien).

const SRC_NOUV = 'https://www.footballmanager.com/fm27';
const SRC_MAJ1 = 'https://footballmanager.sega.com/maj-1';
const SRC_MAJ2 = 'https://www.fmscout.com/maj-2';
const FINE = '\u202f';
const MELANGE = {
  ...publie,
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
const ligneDe = (bloc: string) => within(screen.getByTestId(bloc)).getByTestId('info-source');
/** Texte brut, espaces comprises (toHaveTextContent ramène U+202F à une espace ordinaire). */
const brut = (el: Element) => el.textContent ?? '';

describe('R10 — une info sans source le dit (revue de code L276, m1)', () => {
  it('bloc à une page avec une info sans source : la ligne ne dit pas « Source : site », elle nomme l’info sans source', async () => {
    await renderAvec(MELANGE);
    const ligne = ligneDe('nouveautes-annoncees');
    expect(brut(ligne)).not.toMatch(/^Source\s*:/);
    expect(brut(ligne)).toBe(`Sources${FINE}: Nouveauté A, Nouveauté C${FINE}:\u00a0footballmanager.com · Nouveauté B${FINE}: source non relevée`);
    // L'info sans source n'est dans le segment d'aucun lien ; A et C sont dans celui de leur page.
    const sans = within(ligne).getByTestId('info-source-sans');
    expect(sans).toHaveTextContent('Nouveauté B : source non relevée');
    expect(within(sans).queryByRole('link')).toBeNull();
    const pages = within(ligne).getAllByTestId('info-source-page');
    expect(pages).toHaveLength(1);
    expect(pages[0]).not.toHaveTextContent('Nouveauté B');
    expect(within(pages[0]).getByRole('link')).toHaveAttribute('href', SRC_NOUV);
  });

  it('toutes les infos sourcées sur une page : « Source : site », rien de dit « non relevé »', async () => {
    await renderAvec(publie);
    expect(brut(ligneDe('nouveautes-annoncees'))).toBe(`Source${FINE}:\u00a0footballmanager.com`);
    expect(within(ligneDe('nouveautes-annoncees')).queryByTestId('info-source-sans')).toBeNull();
    for (const l of screen.getAllByTestId('info-source')) expect(l).not.toHaveTextContent('non relevée');
  });

  it('bloc dont aucune info n’a de source : « Source non relevée », sans lien', async () => {
    await renderAvec({ ...MELANGE, nouveautes: [{ titre: 'Sans', description: 'Rien.' }, { titre: 'Sans 2', description: 'Rien.' }] });
    const ligne = ligneDe('nouveautes-annoncees');
    expect(brut(ligne)).toBe('Source non relevée');
    expect(within(ligne).queryByRole('link')).toBeNull();
  });

  it('dernière sortie sans source : son bloc le dit aussi', async () => {
    await renderAvec({ ...MELANGE, derniereSortie: { ...publie.derniereSortie, source: undefined } });
    expect(brut(ligneDe('derniere-sortie'))).toBe('Source non relevée');
  });

  it('pages différentes et une info sans source : chaque page avec ses infos, puis l’info sans source', async () => {
    await renderAvec({ ...MELANGE, misesAJour: [...MELANGE.misesAJour, { version: '27.2.0', date: '2026-11-30', description: 'X.' }] });
    const ligne = ligneDe('mises-a-jour');
    expect(brut(ligne)).toBe(
      `Sources${FINE}: 27.1.1${FINE}:\u00a0fmscout.com · 27.1.0${FINE}:\u00a0footballmanager.sega.com · 27.2.0${FINE}: source non relevée`,
    );
  });

  it('bloc sans aucune info (aucune mise à jour) : pas de ligne Source', async () => {
    await renderAvec({ ...MELANGE, misesAJour: [] });
    expect(within(screen.getByTestId('mises-a-jour')).queryByTestId('info-source')).toBeNull();
  });
});

describe('R10 — « 27.1.0 : » ne se détache pas de son lien (revue UX L276, m2)', () => {
  it('libellé, deux-points et lien dans un même morceau insécable', async () => {
    await renderAvec(MELANGE);
    const ligne = ligneDe('mises-a-jour');
    for (const a of within(ligne).getAllByRole('link')) {
      const morceau = a.closest('.whitespace-nowrap');
      expect(morceau, a.textContent ?? '').not.toBeNull();
      expect(ligne.contains(morceau)).toBe(true);
      expect(brut(morceau!)).toMatch(new RegExp(`^(27\\.1\\.[01]|Source)${FINE}:\u00a0`));
    }
  });
});

describe('Typographie française : espace fine insécable devant « : » (revue UX L276, m2)', () => {
  it('« Touch : Apple Arcade » s’écrit avec U+202F, et aucun texte de la page n’a d’espace ordinaire devant : ; ! ?', async () => {
    await renderAvec(publie);
    expect(brut(screen.getByTestId('derniere-sortie-plateformes'))).toContain(`Touch${FINE}: Apple Arcade`);
    for (const d of screen.getAllByTestId('mise-a-jour-description')) expect(brut(d)).toMatch(new RegExp(`${FINE}:`));
    const page = screen.getByTestId('titre-page').closest('div.-mx-5')!;
    expect(brut(page)).not.toMatch(/[ \u00a0][:;!?»]/);
    expect(brut(page)).not.toMatch(/«[ \u00a0]/);
  });
});

describe('R8 — la fixture des plateformes cite un test qui existe (revue de code L276, m3)', () => {
  it('chaque fichier de test nommé dans la note existe', () => {
    // Chemins relatifs au dossier frontend/ (dossier courant de Vitest).
    const cites = extrait._note.match(/[\w./-]+\.test\.tsx?/g) ?? [];
    expect(cites.length).toBeGreaterThan(0);
    for (const f of cites) expect(existsSync(resolve(process.cwd(), f)), f).toBe(true);
  });
});
