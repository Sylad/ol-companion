import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from '@tanstack/react-router';
import * as page from './jeux-video';
import publie from '../../public/jeux-video-data/football-manager.json';

// Acceptation L122 — fiche jeux-video, règles R8 (dernière sortie), R9 (nouveautés de l'édition sortie,
// mises à jour) et R10 (source de chaque info). Valeurs de test, sauf le dernier bloc qui relit le fichier publié.

const SRC_SORTIE = 'https://www.footballmanager.com/news/sortie';
const SRC_NOUV = 'https://www.footballmanager.com/fm27';
const SRC_MAJ1 = 'https://footballmanager.sega.com/maj-1';
const SRC_MAJ2 = 'https://www.fmscout.com/maj-2';

const DATA = {
  verifieLe: '2026-12-01',
  sources: [SRC_NOUV, SRC_MAJ1, SRC_MAJ2],
  derniereSortie: { nom: 'Football Manager 27', date: '2026-11-10', plateformes: 'PC, Mac, consoles', source: SRC_SORTIE },
  prochaineSortie: null,
  editions: [{ nom: 'Football Manager 26', date: '2025-11-04' }],
  nouveautesEdition: 'Football Manager 27',
  nouveautes: [
    { titre: 'Nouveauté A', description: 'Description A.', source: SRC_NOUV },
    { titre: 'Nouveauté B', description: 'Description B.' },
  ],
  misesAJour: [
    { version: '27.1.0', date: '2026-11-17', description: 'Première mise à jour.', source: SRC_MAJ1 },
    { version: '27.1.1', date: '2026-11-24', description: 'Correctif.', source: SRC_MAJ2 },
  ],
};

afterEach(() => vi.unstubAllGlobals());

async function renderAvec(data: unknown) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) })));
  const Comp = Object.values(page).find((v) => typeof v === 'function') as () => JSX.Element;
  const router = createRouter({
    routeTree: createRootRoute({ component: Comp }),
    history: createMemoryHistory({ initialEntries: ['/fcnoobz/jeux-video'] }),
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByTestId('source-verification');
}
const tid = (id: string) => screen.getByTestId(id);

describe('R8 — dernière sortie', () => {
  beforeEach(() => renderAvec(DATA));
  it('R8 — édition sortie : bloc « Dernière sortie » avec nom, date et plateformes', async () => {
    await screen.findByTestId('derniere-sortie');
    expect(tid('surtitre-derniere-sortie')).toHaveTextContent('Sorti');
    expect(tid('titre-derniere-sortie')).toHaveTextContent('Dernière sortie');
    expect(tid('derniere-sortie-nom')).toHaveTextContent('Football Manager 27');
    expect(tid('derniere-sortie-date')).toHaveTextContent('Sorti le Mar. 10/11/2026');
    expect(tid('derniere-sortie-plateformes')).toHaveTextContent('PC, Mac, consoles');
    // En tête de la colonne de gauche, avant « Prochaine sortie ».
    const ordre = tid('derniere-sortie').compareDocumentPosition(tid('prochaine-sortie'));
    expect(ordre & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("R8 — l'édition sortie n'est plus « à venir »", async () => {
    await screen.findByTestId('derniere-sortie');
    expect(within(tid('prochaine-sortie')).getByTestId('prochaine-sortie-vide')).toHaveTextContent('Aucune sortie annoncée pour le moment.');
    expect(tid('prochaine-sortie')).not.toHaveTextContent('Football Manager 27');
  });
});

describe('R8 — sans dernière sortie', () => {
  it('R8 — sans dernière sortie, pas de bloc', async () => {
    await renderAvec({ ...DATA, derniereSortie: null, prochaineSortie: { nom: 'Football Manager 28', date: null } });
    expect(screen.queryByTestId('derniere-sortie')).toBeNull();
    expect(screen.queryByTestId('mises-a-jour')).toBeNull();
    expect(tid('sortie-nom')).toHaveTextContent('Football Manager 28');
    expect(tid('titre-nouveautes')).toHaveTextContent('Nouveautés annoncées');
    expect(tid('surtitre-nouveautes')).toHaveTextContent('Annoncé');
  });
});

describe('R9 — nouveautés et mises à jour', () => {
  it('R9 — nouveautés de l\'édition sortie : « Nouveautés de Football Manager 27 »', async () => {
    await renderAvec(DATA);
    expect(tid('surtitre-nouveautes')).toHaveTextContent('Dans le jeu');
    expect(tid('titre-nouveautes')).toHaveTextContent('Nouveautés de Football Manager 27');
    expect(tid('titre-nouveautes')).not.toHaveTextContent('annoncées');
  });
  it('R9 — mises à jour, la plus récente en tête, avec version, date et contenu', async () => {
    await renderAvec(DATA);
    expect(tid('surtitre-mises-a-jour')).toHaveTextContent('Depuis la sortie');
    expect(tid('titre-mises-a-jour')).toHaveTextContent('Mises à jour');
    const lignes = screen.getAllByTestId('mise-a-jour-ligne');
    expect(lignes).toHaveLength(2);
    expect(within(lignes[0]).getByTestId('mise-a-jour-version')).toHaveTextContent('Mise à jour 27.1.1');
    expect(within(lignes[0]).getByTestId('mise-a-jour-date')).toHaveTextContent('Mar. 24/11/2026');
    expect(within(lignes[0]).getByTestId('mise-a-jour-description')).toHaveTextContent('Correctif.');
    expect(within(lignes[1]).getByTestId('mise-a-jour-version')).toHaveTextContent('Mise à jour 27.1.0');
    expect(within(lignes[1]).getByTestId('mise-a-jour-date')).toHaveTextContent('Mar. 17/11/2026');
    expect(screen.queryByTestId('mises-a-jour-vide')).toBeNull();
  });
  it('R9 — aucune mise à jour : le bloc le dit', async () => {
    await renderAvec({ ...DATA, misesAJour: [] });
    expect(within(tid('mises-a-jour')).getByTestId('mises-a-jour-vide')).toHaveTextContent('Aucune mise à jour publiée depuis la sortie.');
    expect(screen.queryAllByTestId('mise-a-jour-ligne')).toHaveLength(0);
  });
});

describe('R10 — source de chaque info', () => {
  // L276 (revue UX de L122, m2) : une seule ligne Source au pied de chaque bloc, qui cite chaque page lue.
  it("R10 — chaque info renvoie à la page où elle a été lue", async () => {
    await renderAvec(DATA);
    const ligne = (id: string) => within(tid(id)).getByTestId('info-source');
    const liens = (id: string) => within(ligne(id)).getAllByRole('link');
    expect(liens('derniere-sortie').map((a) => a.getAttribute('href'))).toEqual([SRC_SORTIE]);
    expect(liens('derniere-sortie')[0]).toHaveTextContent('footballmanager.com');
    expect(liens('nouveautes-annoncees').map((a) => a.getAttribute('href'))).toEqual([SRC_NOUV]);
    expect(liens('mises-a-jour').map((a) => a.getAttribute('href'))).toEqual([SRC_MAJ2, SRC_MAJ1]);
    expect(ligne('mises-a-jour')).toHaveTextContent('27.1.1 : fmscout.com');
    expect(ligne('mises-a-jour')).toHaveTextContent('27.1.0 : footballmanager.sega.com');
    for (const a of screen.getAllByTestId('info-source').flatMap((p) => within(p).getAllByRole('link'))) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', expect.stringContaining('noopener'));
    }
    expect(tid('source-verification')).toHaveTextContent('footballmanager.com, footballmanager.sega.com, fmscout.com');
  });
  // L278 (revue de code de L276, m1 et m2) : depuis L276 aucune ligne d'info ne porte de Source, l'ancienne assertion
  // ne pouvait plus échouer. Une info sans source n'est attribuée à aucune page : la ligne du bloc le dit.
  it("R10 — une info sans source n'est attribuée à aucune page", async () => {
    await renderAvec(DATA);
    const ligne = within(tid('nouveautes-annoncees')).getByTestId('info-source');
    expect(ligne).not.toHaveTextContent(/^Source : /);
    expect(ligne).toHaveTextContent(/Nouveauté A : footballmanager\.com/);
    expect(ligne).toHaveTextContent(/Nouveauté B : source non relevée/);
    expect(ligne).not.toHaveTextContent(/Nouveauté B[^·]*footballmanager\.com/);
    expect(within(ligne).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([SRC_NOUV]);
  });
});

describe('Fichier publié (L122)', () => {
  it('FM27 est sorti le 10/11/2026, rien n’est annoncé « à venir » à sa place', () => {
    expect(publie.derniereSortie).toMatchObject({ nom: 'Football Manager 27', date: '2026-11-10' });
    expect(publie.prochaineSortie).toBeNull();
    expect(publie.nouveautesEdition).toBe('Football Manager 27');
    expect(publie.verifieLe >= '2026-11-10').toBe(true);
  });
  it('chaque info datée ou annoncée porte sa source, citée aussi dans la liste des sources', () => {
    const infos = [publie.derniereSortie, ...publie.nouveautes, ...publie.misesAJour];
    for (const i of infos) {
      expect(i.source).toMatch(/^https:\/\//);
      expect(publie.sources).toContain(i.source);
    }
    for (const m of publie.misesAJour) expect(m.date >= publie.derniereSortie.date && m.date <= publie.verifieLe).toBe(true);
  });
});
