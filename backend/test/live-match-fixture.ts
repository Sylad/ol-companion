/**
 * L279 — charges réelles de 365scores (`test/fixtures/`) typées pour les tests
 * de l'agrégation du direct. Le JSON est rendu tel quel, sans validation : les
 * tests d'agrégation lisent la charge brute, comme avant.
 */
import * as fs from 'fs';
import * as path from 'path';
import type {
  Scores365Competitor,
  Scores365GameDetailed,
  Scores365GameDetailResponse,
} from '../src/config/scores365-game.schema';

type Membre = NonNullable<Scores365GameDetailed['members']>[number];

/** Lit `test/fixtures/<nom>` sans le valider. */
export function readGameFixture(nom: string): Scores365GameDetailResponse {
  const texte = fs.readFileSync(
    path.resolve(__dirname, 'fixtures', nom),
    'utf-8',
  );
  return JSON.parse(texte) as Scores365GameDetailResponse;
}

/** Copie profonde d'une charge JSON (à modifier sans toucher l'original). */
export function copie<T>(valeur: T): T {
  return JSON.parse(JSON.stringify(valeur)) as T;
}

export function gameOf(
  reponse: Scores365GameDetailResponse,
): Scores365GameDetailed {
  if (!reponse.game) throw new Error('charge sans game');
  return reponse.game;
}

export function competitorOf(
  game: Scores365GameDetailed,
  cote: 'home' | 'away',
): Scores365Competitor {
  const competitor =
    cote === 'home' ? game.homeCompetitor : game.awayCompetitor;
  if (!competitor) throw new Error(`charge sans ${cote}Competitor`);
  return competitor;
}

export function lineupsOf(game: Scores365GameDetailed, cote: 'home' | 'away') {
  const lineups = competitorOf(game, cote).lineups;
  if (!lineups) throw new Error(`charge sans composition ${cote}`);
  return lineups;
}

/** Identifiant du premier titulaire (status 1) de la composition à domicile. */
export function premierTitulaireDomicile(game: Scores365GameDetailed): number {
  const titulaire = lineupsOf(game, 'home').members?.find(
    (m) => m.status === 1,
  );
  if (!titulaire) throw new Error('aucun titulaire à domicile');
  return titulaire.id;
}

/** Membre de `game.members[]` par identifiant. */
export function membre(game: Scores365GameDetailed, id: number): Membre {
  const trouve = game.members?.find((m) => m.id === id);
  if (!trouve) throw new Error(`membre ${id} absent`);
  return trouve;
}
