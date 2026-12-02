// L278 — page Jeux vidéo (/fcnoobz/jeux-video) mesurée dans Chromium avec le fichier publié, suite des revues de L276 :
// - revue UX m1 : à 1280 px la colonne droite finissait 221 px avant la gauche (vide sous « La série »). Exigé dès
//   1024 px : les deux colonnes finissent au même bas (à 1 px), et le bloc étiré pour y arriver n'a pas plus de
//   VIDE_MAX_PX de vide sous son contenu ;
// - revue UX m2 : un « : » ne commence jamais une ligne (espace fine insécable), et « 27.1.0 : » reste sur la ligne
//   de son lien ; aucun défilement horizontal, 320 px compris.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { readFileSync } from 'node:fs';

const CAPTURES = process.env.CAPTURES_DIR;
const DONNEES = JSON.parse(readFileSync(new URL('../public/jeux-video-data/football-manager.json', import.meta.url), 'utf8'));
const VIDE_MAX_PX = 60;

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

/** Bas de chaque colonne et, pour son dernier bloc, le vide entre son contenu et son bord bas (moins le padding). */
const colonnes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="colonne"]')].map((col) => {
      const dernier = col.lastElementChild as HTMLElement;
      const r = dernier.getBoundingClientRect();
      const fin = dernier.lastElementChild!.getBoundingClientRect().bottom;
      const pad = parseFloat(getComputedStyle(dernier).paddingBottom);
      return { gauche: Math.round(col.getBoundingClientRect().left), bas: r.bottom, bloc: dernier.dataset.testid, vide: Math.round(r.bottom - pad - fin) };
    }),
  );

/** Chaque « : » de la ligne Sources, des plateformes et des mises à jour est sur la ligne du caractère visible qui le
 *  précède ; s'il précède un lien (« 27.1.0 : fmscout.com »), le lien commence sur la même ligne. Lu sur tout le texte
 *  de la zone, quels que soient ses nœuds (React coupe « 27.1.0 », « : » et le lien). Rend la liste des écarts. */
const deuxPointsDetaches = (page: Page) =>
  page.evaluate(() => {
    const ecarts: string[] = [];
    const zones = document.querySelectorAll('[data-testid="info-source"], [data-testid="derniere-sortie-plateformes"], [data-testid="mise-a-jour-description"], [data-testid="source-verification"]');
    for (const zone of zones) {
      const cars: { c: string; top: number; lien: boolean }[] = [];
      const marcheur = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
      for (let n = marcheur.nextNode() as Text | null; n; n = marcheur.nextNode() as Text | null) {
        for (let i = 0; i < n.data.length; i++) {
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + 1);
          cars.push({ c: n.data[i], top: r.getClientRects()[0]?.top ?? NaN, lien: !!n.parentElement?.closest('a') });
        }
      }
      const visible = (k: number) => !/\s/.test(cars[k].c) && !Number.isNaN(cars[k].top);
      const texte = cars.map((x) => x.c).join('');
      cars.forEach((x, k) => {
        if (x.c === ',' && k > 0 && Math.abs(cars[k - 1].top - x.top) > 2) ecarts.push(`« ${texte.slice(k, k + 14)} » : la virgule commence une ligne`);
        if (x.c !== ':') return;
        const extrait = texte.slice(Math.max(0, k - 12), k + 1).replace(/\s+/g, ' ');
        let j = k - 1;
        while (j >= 0 && !visible(j)) j--;
        if (j >= 0 && Math.abs(cars[j].top - x.top) > 2) ecarts.push(`« ${extrait} » : le deux-points commence une ligne`);
        let s = k + 1;
        while (s < cars.length && !visible(s)) s++;
        if (s < cars.length && cars[s].lien && Math.abs(cars[s].top - x.top) > 2) ecarts.push(`« ${extrait} » détaché de son lien`);
      });
    }
    return ecarts;
  });

describe.each([[1024, 800], [1280, 900], [1440, 900], [1920, 1080]])('L278 — deux colonnes de /fcnoobz/jeux-video à %s px', (largeur, hauteur) => {
  it(`les deux colonnes finissent ensemble, ≤ ${VIDE_MAX_PX} px de vide dans le bloc étiré`, async () => {
    const page = await ouvrir(largeur, hauteur);
    try {
      expect(await deuxPointsDetaches(page)).toEqual([]);
      const [g, d] = await colonnes(page);
      expect(d.gauche, 'deux colonnes côte à côte').toBeGreaterThan(g.gauche);
      expect(Math.abs(g.bas - d.bas), 'bas des deux colonnes').toBeLessThanOrEqual(1);
      expect(g.vide, `vide sous ${g.bloc}`).toBeLessThanOrEqual(VIDE_MAX_PX);
      expect(d.vide, `vide sous ${d.bloc}`).toBeLessThanOrEqual(VIDE_MAX_PX);
      if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/jeux-video-L278-${largeur}.png`, fullPage: true });
    } finally {
      await page.close();
    }
  });
});

describe.each([[320, 800], [390, 844]])('L278 — /fcnoobz/jeux-video au téléphone (%s px)', (largeur, hauteur) => {
  it('une colonne, aucun défilement horizontal, aucun « : » détaché', async () => {
    const page = await ouvrir(largeur, hauteur);
    try {
      const [g, d] = await colonnes(page);
      expect(d.gauche, 'colonnes empilées').toBe(g.gauche);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const debordes = await page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="info-source"] *')]
          .filter((e) => e.getBoundingClientRect().right > (e.closest('section') as HTMLElement).getBoundingClientRect().right - 1)
          .map((e) => e.textContent),
      );
      expect(debordes, 'ligne Source hors de son bloc').toEqual([]);
      expect(await deuxPointsDetaches(page)).toEqual([]);
      if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/jeux-video-L278-${largeur}.png`, fullPage: true });
    } finally {
      await page.close();
    }
  });
});
