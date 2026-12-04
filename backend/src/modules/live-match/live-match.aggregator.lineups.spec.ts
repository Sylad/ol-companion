import { aggregate } from './live-match.aggregator';
import type { LiveMatchStats } from './live-match.types';
import { Scores365GameDetailResponseSchema } from '../../config/scores365-game.schema';
import { parseExternal } from '../../common/zod-validation.pipe';
import {
  copie,
  competitorOf,
  gameOf,
  lineupsOf,
  membre,
  premierTitulaireDomicile,
  readGameFixture,
} from '../../../test/live-match-fixture';

// L279 : séparé de live-match.aggregator.spec.ts (compositions et faits du match).
const fixture = readGameFixture('365_game_lyon_rennes_live.json');

type Compositions = NonNullable<LiveMatchStats['lineups']>;

function compositions(stats: LiveMatchStats): Compositions {
  if (!stats.lineups) throw new Error('aucune composition');
  return stats.lineups;
}

function joueursDomicile(stats: LiveMatchStats) {
  const home = compositions(stats).home;
  return [...home.starters, ...home.bench];
}

describe('toLineups — compositions des deux équipes depuis le détail live', () => {
  const payload = aggregate(fixture);

  it('expose formation, 11 titulaires triés gardien → attaque, et le banc, pour chaque équipe', () => {
    expect(payload.lineups?.home.formation).toBe('4-2-3-1');
    expect(payload.lineups?.away.formation).toBe('4-4-2');
    for (const side of ['home', 'away'] as const) {
      const l = compositions(payload)[side];
      expect(l.starters).toHaveLength(11);
      expect(l.starters[0].yardLine).toBe(1);
      expect(
        l.starters.every(
          (p, i, a) => i === 0 || a[i - 1].yardLine <= p.yardLine,
        ),
      ).toBe(true);
      expect(l.bench.length).toBeGreaterThan(0);
    }
  });

  it('résout nom, nom court et numéro depuis game.members[]', () => {
    const gk = compositions(payload).home.starters[0];
    expect(gk).toMatchObject({
      id: 844534,
      name: 'Dominik Greif',
      shortName: 'Greif',
      jerseyNumber: 1,
      positionShort: 'GK',
    });
  });

  it("L209 — expose l'athleteId du joueur (celui de /api/players et de la route /player), distinct de l'id de membre", () => {
    const g = copie(fixture);
    const id = premierTitulaireDomicile(gameOf(g));
    membre(gameOf(g), id).athleteId = 133157;
    const p = joueursDomicile(aggregate(g)).find((x) => x.id === id)!;
    expect(p.athleteId).toBe(133157);
    expect(p.id).toBe(id);
  });

  it('exclut absents (status 3) et staff (status 4)', () => {
    const all = joueursDomicile(payload);
    expect(all.length).toBeLessThan(24);
    expect(all.some((p) => p.name === 'Dominik Greif')).toBe(true);
  });

  it("sans lineups dans le payload → undefined, pas d'erreur", () => {
    const stripped = copie(fixture);
    delete competitorOf(gameOf(stripped), 'home').lineups;
    delete competitorOf(gameOf(stripped), 'away').lineups;
    expect(aggregate(stripped).lineups).toBeUndefined();
  });
});

describe('toLineups — match à venir (L129)', () => {
  const clone = () => copie(fixture);

  it('« Confirmé » : composition non probable', () => {
    expect(aggregate(fixture).lineups?.home.probable).toBe(false);
  });

  it('match à venir dont la source ne dit pas « Confirmé » : composition probable', () => {
    const g = clone();
    gameOf(g).statusGroup = 1;
    lineupsOf(gameOf(g), 'home').status = 'Probable';
    delete lineupsOf(gameOf(g), 'away').status;
    const l = compositions(aggregate(g));
    expect(l.home.probable).toBe(true);
    expect(l.away.probable).toBe(true);
  });

  it('match à venir « Confirmé » : pas probable ; match terminé sans statut : pas probable', () => {
    const g = clone();
    gameOf(g).statusGroup = 1;
    expect(compositions(aggregate(g)).home.probable).toBe(false);
    gameOf(g).statusGroup = 4;
    delete lineupsOf(gameOf(g), 'home').status;
    expect(compositions(aggregate(g)).home.probable).toBe(false);
  });

  it('numéro de maillot 0 (valeur de remplissage) : null', () => {
    const g = clone();
    const id = premierTitulaireDomicile(gameOf(g));
    membre(gameOf(g), id).jerseyNumber = 0;
    const p = joueursDomicile(aggregate(g)).find((x) => x.id === id)!;
    expect(p.jerseyNumber).toBeNull();
  });
});

describe('toLineups — charge réelle « NotConfirmed » (L129)', () => {
  it('charge réelle 365scores (Lyon – Crystal Palace, 15/10, gameId 4828743, composition « NotConfirmed »)', () => {
    const real = readGameFixture(
      '365_game_lyon_crystal_palace_upcoming_not_confirmed.json',
    );
    // Les deux compositions sont annoncées « NotConfirmed » alors que le match est à venir (statusGroup 2).
    expect(lineupsOf(gameOf(real), 'home').status).toBe('NotConfirmed');
    expect(lineupsOf(gameOf(real), 'away').status).toBe('NotConfirmed');
    const lineups = compositions(aggregate(real));
    expect(lineups.home.probable).toBe(true);
    expect(lineups.away.probable).toBe(true);

    // Dans cette charge, 7 des titulaires/remplaçants (1 Lyon, 6 Crystal Palace) ont le numéro de remplissage 0.
    const players = [lineups.home, lineups.away].flatMap((t) => [
      ...t.starters,
      ...t.bench,
    ]);
    expect(players.length).toBeGreaterThan(40);
    expect(players.filter((p) => p.jerseyNumber === 0)).toEqual([]);
    expect(
      players.every((p) => p.jerseyNumber === null || p.jerseyNumber > 0),
    ).toBe(true);
    const unnumbered = [
      4941908, 50752231, 75420191, 79316114, 1287557, 79291971, 64741566,
    ];
    for (const id of unnumbered)
      expect(players.find((p) => p.id === id)!.jerseyNumber).toBeNull();
    // Les numéros réels, eux, restent affichés (Šulc, n° 10).
    expect(players.find((p) => p.id === 42213317)!.jerseyNumber).toBe(10);
  });
});

describe('faits du match — types 365scores réels (L9 t1)', () => {
  const raw = readGameFixture(
    '365_game_anderlecht_lyon_ended_member_without_id.json',
  );
  const events = () =>
    aggregate(parseExternal(Scores365GameDetailResponseSchema, raw, 'test'))
      .events;

  it('type 1000 « Substitution » → substitution : entrant = playerId, sortant = extraPlayers[0], avec noms courts', () => {
    const sub = events().find(
      (e) => e.type === 'substitution' && e.playerId === 32455478,
    )!;
    expect(sub).toMatchObject({
      playerShortName: 'Kana',
      extraPlayerId: 65082004,
      extraPlayerName: 'Amane Romeo',
      extraPlayerShortName: 'Romeo',
    });
  });

  it('type 12 « Woodwork » → woodwork', () => {
    expect(
      events().some(
        (e) => e.type === 'woodwork' && e.gameTimeDisplay === "52'",
      ),
    ).toBe(true);
  });

  it('type 11 « But annulé — Var » → goal_cancelled', () => {
    expect(
      events().some(
        (e) => e.type === 'goal_cancelled' && e.gameTimeDisplay === "53'",
      ),
    ).toBe(true);
  });

  it("type 3 « Carton rouge » → red_card, et non plus substitution (Udol 84', Lens – Lyon)", () => {
    const g = copie(raw);
    const game = gameOf(g);
    game.events = [
      ...(game.events ?? []),
      {
        competitorId: 465,
        gameTime: 84,
        gameTimeDisplay: "84'",
        playerId: 32455478,
        isMajor: true,
        eventType: { id: 3, name: 'Carton rouge', subTypeId: -1 },
      },
    ];
    const out = aggregate(
      parseExternal(Scores365GameDetailResponseSchema, g, 'test'),
    ).events;
    const red = out.find((e) => e.gameTimeDisplay === "84'")!;
    expect(red.type).toBe('red_card');
  });
});
