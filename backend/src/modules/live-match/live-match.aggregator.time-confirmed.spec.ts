import { aggregate, summarize } from './live-match.aggregator';
import type { Scores365GameDetailed } from '../../config/scores365-game.schema';
import { gameOf, readGameFixture } from '../../../test/live-match-fixture';

// L279 : séparé de live-match.aggregator.spec.ts (heure fixée de la réponse stats).
const fixture = readGameFixture('365_game_lyon_rennes_live.json');
const NOW = new Date('2026-10-17T12:00:00Z');
const DAY = 24 * 3600_000;

describe('R7/R11 (L168) — timeConfirmed de la réponse stats, même règle que /api/france', () => {
  // La fixture est un match de Ligue Europa (suivie, donc fixée : L172) : les Bleus ne le sont pas.
  const startIn = (ms: number): Scores365GameDetailed => ({
    ...gameOf(fixture),
    competitionId: 5930,
    startTime: new Date(NOW.getTime() + ms).toISOString(),
  });

  it('R11 — un match à plus de 14 jours : timeConfirmed est faux (heure de remplissage de 365scores)', () => {
    expect(summarize(startIn(14 * DAY + 1), NOW).timeConfirmed).toBe(false);
  });

  it('R11 — un match à 14 jours pile ou moins : timeConfirmed est vrai (borne comprise)', () => {
    expect(summarize(startIn(14 * DAY), NOW).timeConfirmed).toBe(true);
    expect(summarize(startIn(2 * DAY), NOW).timeConfirmed).toBe(true);
  });

  it('R7 — un match en cours ou terminé : timeConfirmed est vrai', () => {
    expect(summarize(startIn(-2 * 3600_000), NOW).timeConfirmed).toBe(true);
  });

  it('R7 — aggregate() sert le champ dans la réponse stats', () => {
    expect(aggregate({ game: startIn(30 * DAY) }).timeConfirmed).toBeDefined();
  });
});

describe('L170 — timeConfirmed d’un match de Ligue 1 à venir : football-data décide, comme /api/season-matches', () => {
  const upcomingL1 = (
    ms: number,
    extra: Partial<Scores365GameDetailed> = {},
  ): Scores365GameDetailed => ({
    ...gameOf(fixture),
    statusGroup: 2,
    competitionId: 35,
    roundNum: 32,
    startTime: new Date(NOW.getTime() + ms).toISOString(),
    ...extra,
  });
  const said = (matchday: number, timeConfirmed: boolean) => [
    { competition: 'Ligue 1', matchday, timeConfirmed },
  ];

  it('L170/R1 — football-data date la journée de façon ferme : vrai même au-delà de 14 jours (Lyon – Angers à J+14,3)', () => {
    expect(
      summarize(upcomingL1(14.3 * DAY), NOW, said(32, true)).timeConfirmed,
    ).toBe(true);
  });

  it('L170/R2 — football-data dit « à confirmer » : faux même dans les 14 jours', () => {
    expect(
      summarize(upcomingL1(2 * DAY), NOW, said(32, false)).timeConfirmed,
    ).toBe(false);
  });

  it('L170/R3 — football-data ne parle pas de cette journée : la règle des 14 jours s’applique', () => {
    expect(
      summarize(upcomingL1(14.3 * DAY), NOW, said(31, true)).timeConfirmed,
    ).toBe(false);
    expect(
      summarize(upcomingL1(2 * DAY), NOW, said(31, false)).timeConfirmed,
    ).toBe(true);
    expect(
      summarize(
        upcomingL1(14.3 * DAY, { roundNum: undefined }),
        NOW,
        said(32, true),
      ).timeConfirmed,
    ).toBe(false);
  });

  it('L170/R4 — un match commencé : football-data n’est pas consulté', () => {
    const live = { ...upcomingL1(-3600_000), statusGroup: 3 };
    expect(summarize(live, NOW, said(32, false)).timeConfirmed).toBe(true);
  });

  it('L46 — football-data fixe l’heure à un autre instant que 365scores : faux, l’heure de 365scores n’est pas la bonne', () => {
    const game = upcomingL1(3 * DAY);
    const sameInstant = [{ ...said(32, true)[0], date: game.startTime }];
    const otherInstant = [
      {
        ...said(32, true)[0],
        date: new Date(NOW.getTime() + 3 * DAY + 5400_000).toISOString(),
      },
    ];
    expect(summarize(game, NOW, sameInstant).timeConfirmed).toBe(true);
    expect(summarize(game, NOW, otherInstant).timeConfirmed).toBe(false);
  });

  it('L170/R5 — aggregate() transmet ce que dit football-data à la réponse stats', () => {
    const raw = { game: upcomingL1(14.3 * DAY) };
    expect(aggregate(raw, NOW, said(32, true)).timeConfirmed).toBe(true);
  });
});

describe('L172 — timeConfirmed d’un match à venir d’une compétition suivie : même valeur que /api/season-matches', () => {
  const upcoming = (
    competitionId: number,
    ms: number,
  ): Scores365GameDetailed => ({
    ...gameOf(fixture),
    statusGroup: 2,
    competitionId,
    startTime: new Date(NOW.getTime() + ms).toISOString(),
  });

  it('L172/R1 — Ligue Europa, Coupe de France, Ligue des champions (et qualifications) à plus de 14 jours : vrai (Lyon – Lillestrom)', () => {
    for (const id of [573, 37, 572, 332]) {
      expect(summarize(upcoming(id, 20 * DAY), NOW).timeConfirmed).toBe(true);
    }
  });

  it('L172/R2 — une compétition non suivie (Bleus, amical) à plus de 14 jours : faux, règle des 14 jours de /api/france', () => {
    expect(summarize(upcoming(5930, 20 * DAY), NOW).timeConfirmed).toBe(false);
    expect(summarize(upcoming(5930, 2 * DAY), NOW).timeConfirmed).toBe(true);
  });

  it('L172/R3 — un match de coupe est aligné sur season-matches quelle que soit la réponse de football-data', () => {
    const fd = [{ competition: 'Ligue 1', matchday: 32, timeConfirmed: false }];
    expect(
      summarize({ ...upcoming(573, 20 * DAY), roundNum: 32 }, NOW, fd)
        .timeConfirmed,
    ).toBe(true);
  });
});
