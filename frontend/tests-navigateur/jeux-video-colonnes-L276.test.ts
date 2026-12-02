// L276 — page Jeux vidéo (/fcnoobz/jeux-video) mesurée dans Chromium, avec le fichier publié
// (public/jeux-video-data/football-manager.json) : revue UX de L122, constat m1. « Mises à jour » était à droite,
// sous les 8 nouveautés : la colonne de gauche s'arrêtait ~700 px plus haut que la droite, un trou avant la ligne
// de vérification. Exigé à 1280 et 1440 px : aucun vide de plus de 200 px entre deux blocs de la colonne gauche,
// ni entre son dernier bloc et la ligne de vérification qui suit les deux colonnes.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { readFileSync } from 'node:fs';

const CAPTURES = process.env.CAPTURES_DIR;
const DONNEES = JSON.parse(readFileSync(new URL('../public/jeux-video-data/football-manager.json', import.meta.url), 'utf8'));
const VIDE_MAX_PX = 200;

let serveur: ViteDevServer;
let navigateur: Browser;
let url: string;

beforeAll(async () => {
  serveur = await createServer({ configFile: new URL('../vite.config.ts', import.meta.url).pathname, server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  await serveur.listen();
  url = `http://127.0.0.1:${(serveur.httpServer!.address() as { port: number }).port}`;
  navigateur = await chromium.launch();
});
afterAll(async () => {
  await navigateur?.close();
  await serveur?.close();
});

async function ouvrir(largeur: number, hauteur: number): Promise<Page> {
  const page = await navigateur.newPage({ viewport: { width: largeur, height: hauteur }, locale: 'fr-FR' });
  await page.route('**/api/**', (route) => route.fulfill({ status: 404, json: {} }));
  await page.route('**/jeux-video-data/football-manager.json', (route) => route.fulfill({ status: 200, json: DONNEES }));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto(`${url}/fcnoobz/jeux-video`);
  await page.getByTestId('source-verification').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  return page;
}

/** Blocs de la colonne gauche (de haut en bas), puis vides entre eux et jusqu'à la ligne de vérification. */
const vides = (page: Page) =>
  page.evaluate(() => {
    const gauche = document.querySelector('[data-testid="derniere-sortie"]')!.parentElement!;
    const blocs = [...gauche.children].map((e) => ({ id: e.getAttribute('data-testid'), r: e.getBoundingClientRect() }));
    blocs.sort((a, b) => a.r.top - b.r.top);
    const suite = document.querySelector('[data-testid="source-verification"]')!.getBoundingClientRect();
    const mesures: { entre: string; px: number }[] = [];
    for (let i = 1; i < blocs.length; i++) mesures.push({ entre: `${blocs[i - 1].id} → ${blocs[i].id}`, px: Math.round(blocs[i].r.top - blocs[i - 1].r.bottom) });
    const dernier = blocs[blocs.length - 1];
    mesures.push({ entre: `${dernier.id} → source-verification`, px: Math.round(suite.top - dernier.r.bottom) });
    return { ordre: blocs.map((b) => b.id), mesures };
  });

describe.each([[1280, 900], [1440, 900]])('L276 — colonne gauche de /fcnoobz/jeux-video à %s px', (largeur, hauteur) => {
  it(`aucun vide de plus de ${VIDE_MAX_PX} px entre deux blocs de la colonne gauche`, async () => {
    const page = await ouvrir(largeur, hauteur);
    try {
      const { ordre, mesures } = await vides(page);
      console.log(`[L276 ${largeur}] ${ordre.join(', ')} — ${mesures.map((m) => `${m.entre} : ${m.px} px`).join(' ; ')}`);
      expect(ordre.slice(0, 2)).toEqual(['derniere-sortie', 'mises-a-jour']);
      for (const m of mesures) expect(m.px, m.entre).toBeLessThanOrEqual(VIDE_MAX_PX);
      if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/jeux-video-L276-${largeur}.png`, fullPage: true });
    } finally {
      await page.close();
    }
  });
});
