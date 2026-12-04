/**
 * L279 — montage commun des tests de PlayerStatsService
 * (player-stats.service.spec.ts et player-stats.service.details.spec.ts) :
 * dossier de travail temporaire, liste des matchs simulée, réponses HTTP simulées.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Logger } from '@nestjs/common';
import { EventBusService } from '../src/modules/events/event-bus.service';
import { PlayerStatsService } from '../src/modules/players/player-stats.service';
import type {
  SeasonMatch,
  SeasonMatchesService,
} from '../src/modules/season-matches/season-matches.service';
import type { SeasonResetService } from '../src/modules/scheduler/season-reset.service';
import { urlDe } from './fetch-mock';
import { readGameFixture } from './live-match-fixture';

export const fixture = readGameFixture('365_game_lyon_rennes_live.json');
export const HOUR = 60 * 60 * 1000;

/** Lance `fn` dans un dossier temporaire (cache `data/` compris), rendu ensuite. */
export function withCwd<T>(fn: (dir: string) => Promise<T> | T): Promise<T> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'player-stats-'));
  const original = process.cwd();
  process.chdir(tmp);
  return Promise.resolve(fn(tmp)).finally(() => {
    process.chdir(original);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
}

/** Réponse HTTP simulée (seuls `ok`, `status` et `json` sont lus). */
export function reponse(
  ok: boolean,
  status: number,
  corps: unknown = fixture,
): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(corps),
  } as unknown as Response;
}

export const ok = (): Response => reponse(true, 200);
export const down = (): Response => reponse(false, 503);

/** Match terminé de Ligue 1, l'OL à domicile (identifiant football-data 523). */
export function matchTermine(champs: Partial<SeasonMatch> = {}): SeasonMatch {
  return {
    id: 4463860,
    date: '2026-05-03T20:45:00+02:00',
    homeTeam: 'Lyon',
    homeTeamId: 523, // OL canonical id (already remapped from 365 465)
    awayTeam: 'Rennes',
    awayTeamId: 477,
    homeScore: 0,
    awayScore: 1,
    competition: 'Ligue 1',
    competitionCode: 'L1',
    competitionId: 35,
    status: 'FINISHED',
    matchday: null,
    ...champs,
  } as SeasonMatch;
}

export type GetMatches = jest.Mock<Promise<SeasonMatch[]>, []>;
export type FetcherMock = jest.Mock<
  Promise<Response>,
  [RequestInfo | URL, RequestInit?]
>;

/**
 * Fetcher simulé ; `repondre` reçoit l'URL demandée. Une exception de
 * `repondre` devient une promesse rejetée, comme d'une fonction `async`.
 */
export function fetcher(
  repondre: (url: string) => Response | Promise<Response> = ok,
): FetcherMock {
  return jest.fn((input: RequestInfo | URL) =>
    Promise.resolve().then(() => repondre(urlDe(input))),
  );
}

/** Identifiant du match d'une URL de détail (`gameId=…`). */
export function gameIdDe(url: string): string {
  const trouve = /gameId=(\d+)/.exec(url);
  if (!trouve) throw new Error(`URL sans gameId : ${url}`);
  return trouve[1];
}

export function buildService(seasonReset?: SeasonResetService) {
  const bus = new EventBusService();
  const getMatches: GetMatches = jest.fn(() =>
    Promise.resolve([matchTermine()]),
  );
  const seasonMatches = { getMatches };
  const svc = new PlayerStatsService(
    bus,
    seasonMatches as unknown as SeasonMatchesService,
    seasonReset,
  );
  const fetch = fetcher();
  svc.fetcher = fetch;
  return { svc, bus, seasonMatches, fetch };
}

/** Fetcher courant du service, tel que posé par le test. */
export function fetcherDe(svc: PlayerStatsService): FetcherMock {
  return svc.fetcher as FetcherMock;
}

/** Espion sur le journal du service (alertes). */
export function espionWarn(svc: PlayerStatsService) {
  return jest.spyOn((svc as unknown as { logger: Logger }).logger, 'warn');
}

export const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
