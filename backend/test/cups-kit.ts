/**
 * L279 — montage commun des tests de CupsService (cups.service.spec.ts et
 * cups.service.qualifications.spec.ts) : dossier de travail temporaire, module
 * rechargé à chaque test, réponses de 365scores simulées.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { SeasonResetService } from '../src/modules/scheduler/season-reset.service';
import { urlDe } from './fetch-mock';

type CupsModule = typeof import('../src/modules/cups/cups.service');
type BracketModule = typeof import('../src/modules/cups/bracket.service');
export type CupsService = InstanceType<CupsModule['CupsService']>;

export const FIXTURES = /\/web\/games\/fixtures\//;
export const STANDINGS = /\/web\/standings\//;
export const MIN = 60_000;
export const DAY = 86_400_000;
export const recent = new Date(Date.now() - 3 * DAY).toISOString();

/** Match de Coupe de France de l'OL à domicile ; score `null` = pas joué (-1 chez 365scores). */
export function game(
  id: number,
  statusGroup: number,
  startTime: string,
  ol: number | null,
  opp: number | null,
) {
  return {
    id,
    competitionId: 37,
    startTime,
    statusGroup,
    stageNum: 3,
    homeCompetitor: { id: 465, name: 'Lyon', score: ol ?? -1 },
    awayCompetitor: { id: 7, name: 'Autre', score: opp ?? -1 },
  };
}

export const upcomingMatch = {
  id: 2,
  date: new Date(Date.now() + 5 * DAY).toISOString(),
  homeTeam: 'Lyon',
  homeTeamId: 465,
  awayTeam: 'X',
  awayTeamId: 8,
  homeScore: null,
  awayScore: null,
  status: 'SCHEDULED',
  stage: '',
  stageFr: '',
};

export const knownCup = {
  competitionId: 37,
  name: 'Coupe de France',
  currentStageFr: '',
  isEliminated: false,
  matches: [upcomingMatch],
};

export function json(corps: unknown): Response {
  return new Response(JSON.stringify(corps), { status: 200 });
}

/**
 * Remplace `fetch` : `route` reçoit l'URL demandée ; une exception de `route`
 * devient une promesse rejetée, comme d'une fonction `async`.
 */
export function mockFetch(route: (url: string) => Response): void {
  global.fetch = jest.fn((input: RequestInfo | URL) =>
    Promise.resolve().then(() => route(urlDe(input))),
  );
}

/** Résultats `games`, matchs à venir vides. */
export function serve(games: object[]): void {
  mockFetch((url) => json({ games: FIXTURES.test(url) ? [] : games }));
}

/** Résultats lisibles, matchs à venir en échec ; compte les appels aux matchs à venir. */
export function failingUpcoming() {
  const calls = { results: 0, fixtures: 0 };
  mockFetch((url) => {
    if (FIXTURES.test(url)) {
      calls.fixtures++;
      throw new Error('timeout');
    }
    calls.results++;
    return json({ games: [game(1, 4, recent, 2, 0)] });
  });
  return calls;
}

/** Copie en mémoire du dernier résultat connu (champ privé). */
export function interne(svc: CupsService) {
  return svc as unknown as { lastKnown: unknown };
}

/**
 * Pose les crochets du bac à sable (dossier temporaire, `fetch` rendu, modules
 * rechargés) et rend `tmp()` et `load()`.
 */
export function sandboxCups() {
  const realFetch = global.fetch;
  const cwd = process.cwd();
  let tmp = '';

  // Premier chargement (transformation ts-jest et babel des paquets ESM de
  // @nestjs/config et @nestjs/schedule 12) hors du délai de 5 s des tests :
  // le premier test attend déjà ~2,3 s de vraies relances, et à cache Jest
  // froid sous charge il débordait (L251). Les tests rechargent toujours le
  // module (resetModules) : seule la transformation, mise en mémoire, est reprise.
  beforeAll(() => {
    jest.requireActual<CupsModule>('../src/modules/cups/cups.service');
    jest.resetModules();
  });

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cups-'));
    process.chdir(tmp);
  });
  afterEach(() => {
    global.fetch = realFetch;
    process.chdir(cwd);
    fs.rmSync(tmp, { recursive: true, force: true });
    jest.resetModules();
  });

  function load(seasonReset?: SeasonResetService): CupsService {
    const { CupsService } = jest.requireActual<CupsModule>(
      '../src/modules/cups/cups.service',
    );
    const { BracketService } = jest.requireActual<BracketModule>(
      '../src/modules/cups/bracket.service',
    );
    return new CupsService({} as never, new BracketService(), seasonReset);
  }

  return { tmp: () => tmp, load };
}
