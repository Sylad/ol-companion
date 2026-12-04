import * as fs from 'fs';
import * as path from 'path';
import { SeasonResetService } from '../scheduler/season-reset.service';
import {
  FIXTURES,
  MIN,
  failingUpcoming,
  game,
  interne,
  json,
  knownCup,
  mockFetch,
  recent,
  sandboxCups,
  serve,
} from '../../../test/cups-kit';

// Tirs au but, qualifications de Ligue des champions et phase de ligue de la
// Ligue Europa : cups.service.qualifications.spec.ts (L279).

describe('CupsService — appel des matchs à venir en échec', () => {
  const { load } = sandboxCups();

  it('matchs à venir en échec : le verdict « Éliminé » du dernier résultat connu est conservé', async () => {
    const svc = load();
    interne(svc).lastKnown = [
      {
        competitionId: 37,
        name: 'Coupe de France',
        currentStageFr: '32ème de finale',
        isEliminated: true,
        matches: [],
      },
    ];
    mockFetch((url) => {
      if (FIXTURES.test(url)) throw new Error('timeout');
      return json({ games: [game(1, 4, recent, 0, 2)] });
    });

    const cups = await svc.getCups({ force: true });

    expect(cups[0].isEliminated).toBe(true);
  });

  it('réessaie, puis ne conclut pas « Éliminé » et ne perd pas le dernier match à venir connu', async () => {
    const svc = load();
    interne(svc).lastKnown = [knownCup];
    const calls = failingUpcoming();

    const cups = await svc.getCups({ force: true });

    expect(calls.fixtures).toBe(3);
    expect(cups[0].matches.map((m) => m.id)).toContain(2);
    expect(cups[0].isEliminated).toBe(false);
  });

  it('défaite en coupe, matchs à venir connus et vides = éliminé', async () => {
    const svc = load();
    serve([game(1, 4, recent, 0, 1)]);
    const cups = await svc.getCups({ force: true });
    expect(cups[0].isEliminated).toBe(true);
  });
});

describe('CupsService — mode dégradé, durée du cache', () => {
  const { load } = sandboxCups();
  afterEach(() => jest.restoreAllMocks());

  it('cache écrit sans les matchs à venir : repris pendant 5 min, puis refait', async () => {
    const svc = load();
    const calls = failingUpcoming();
    const t0 = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(t0);
    await svc.getCups({ force: true });
    const afterFirst = calls.results;

    now.mockReturnValue(t0 + 4 * MIN);
    await svc.getCups();
    expect(calls.results).toBe(afterFirst);

    now.mockReturnValue(t0 + 6 * MIN);
    await svc.getCups();
    expect(calls.results).toBeGreaterThan(afterFirst);
  });

  it('cache complet : toujours valable 2 h', async () => {
    const svc = load();
    let results = 0;
    mockFetch((url) => {
      if (!FIXTURES.test(url)) results++;
      return json({
        games: FIXTURES.test(url) ? [] : [game(1, 4, recent, 2, 0)],
      });
    });
    const t0 = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(t0);
    await svc.getCups({ force: true });
    const afterFirst = results;
    now.mockReturnValue(t0 + 100 * MIN);
    await svc.getCups();
    expect(results).toBe(afterFirst);
    now.mockReturnValue(t0 + 121 * MIN);
    await svc.getCups();
    expect(results).toBeGreaterThan(afterFirst);
  });
});

describe('CupsService — mode dégradé, dernier résultat connu', () => {
  const { tmp, load } = sandboxCups();
  const cacheFile = () => path.join(tmp(), 'data', 'cups-cache.json');
  afterEach(() => jest.restoreAllMocks());

  it("lastKnown n'est pas écrasé par un résultat sans matchs à venir", async () => {
    const svc = load();
    interne(svc).lastKnown = [knownCup];
    failingUpcoming();
    await svc.getCups({ force: true });
    expect(interne(svc).lastKnown).toEqual([knownCup]);
  });

  it('lastKnown est mis à jour quand les matchs à venir répondent', async () => {
    const svc = load();
    interne(svc).lastKnown = [knownCup];
    serve([game(1, 4, recent, 2, 0)]);
    await svc.getCups({ force: true });
    const lastKnown = interne(svc).lastKnown as
      { matches: { id: number }[] }[] | null;
    expect(lastKnown?.[0].matches).toHaveLength(1);
    expect(lastKnown?.[0].matches[0].id).toBe(1);
  });

  it('au démarrage : le cache périmé est repris dans lastKnown puis supprimé', () => {
    fs.mkdirSync(path.join(tmp(), 'data'));
    fs.writeFileSync(
      cacheFile(),
      JSON.stringify({ ts: Date.now() - 48 * 3_600_000, data: [knownCup] }),
    );
    const svc = load();
    const refresh = jest.spyOn(svc, 'getCups').mockResolvedValue([]);

    svc.onModuleInit();

    expect(interne(svc).lastKnown).toEqual([knownCup]);
    expect(fs.existsSync(cacheFile())).toBe(false);
    expect(refresh).toHaveBeenCalledWith({ force: true });
  });

  it('au démarrage sans cache : lastKnown reste vide', () => {
    const svc = load();
    jest.spyOn(svc, 'getCups').mockResolvedValue([]);
    svc.onModuleInit();
    expect(interne(svc).lastKnown).toBeNull();
  });
});

describe('CupsService — remise à zéro de saison', () => {
  const { tmp, load } = sandboxCups();

  it('vide lastKnown comme le cache : le match à venir de la saison passée ne revient pas', async () => {
    const reset = new SeasonResetService(path.join(tmp(), 'data'));
    const svc = load(reset);
    interne(svc).lastKnown = [knownCup];

    await reset.resetSeason(new Date('2026-08-01T03:00:00'));

    expect(interne(svc).lastKnown).toBeNull();
    failingUpcoming();
    const cups = await svc.getCups({ force: true });
    expect(cups[0].matches.map((m) => m.id)).toEqual([1]);
  });
});
