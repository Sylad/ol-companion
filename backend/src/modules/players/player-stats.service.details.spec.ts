import {
  HOUR,
  attendre,
  buildService,
  espionWarn,
  fetcher,
  fetcherDe,
  gameIdDe,
  matchTermine,
  ok,
  reponse,
  withCwd,
} from '../../../test/player-stats-kit';

jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
}));

// L279 : séparé de player-stats.service.spec.ts (détails de match en échec, latence à froid).

const timeout = () => new DOMException('timeout', 'TimeoutError');

function serviceADeuxMatchs(second: (n: number) => Response) {
  const { svc, seasonMatches } = buildService();
  seasonMatches.getMatches.mockResolvedValue([
    matchTermine(),
    matchTermine({ id: 4463861 }),
  ]);
  let appelsSecond = 0;
  svc.fetcher = fetcher((url) =>
    url.includes('gameId=4463861') ? second(++appelsSecond) : ok(),
  );
  return svc;
}

describe('PlayerStatsService — détail de match en échec (L53)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('R1 — un détail en timeout est relu une fois avant de renoncer : le match rattrapé est dans les stats', async () => {
    await withCwd(async () => {
      const svc = serviceADeuxMatchs((n) => {
        if (n === 1) throw timeout();
        return ok();
      });
      const all = await svc.getAll();
      expect(all[0].matchesPlayed).toBe(2);
    });
  });

  it('R2 — un match resté illisible après la relecture : stats bâties sur les autres, mais reprise sous 5 min (pas 1 h) et alerte nommant le match', async () => {
    await withCwd(async () => {
      const svc = serviceADeuxMatchs(() => {
        throw timeout();
      });
      const warn = espionWarn(svc);
      expect((await svc.getAll())[0].matchesPlayed).toBe(1);
      expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toContain(
        'détails de match illisibles (4463861)',
      );
      const apres = fetcherDe(svc).mock.calls.length;
      const now = Date.now();
      const clock = jest.spyOn(Date, 'now').mockReturnValue(now + 60_000);
      await svc.getAll();
      expect(fetcherDe(svc).mock.calls.length).toBe(apres);
      // 6 min plus tard : le match manquant est réessayé, et, rattrapé, la copie est complète.
      const fetcher2 = fetcher();
      svc.fetcher = fetcher2;
      clock.mockReturnValue(now + 6 * 60_000);
      expect((await svc.getAll())[0].matchesPlayed).toBe(2);
      clock.mockReturnValue(now + 6 * 60_000 + HOUR / 2);
      const n2 = fetcher2.mock.calls.length;
      await svc.getAll();
      expect(fetcher2.mock.calls.length).toBe(n2);
    });
  });

  it('R3 — un HTTP non-2xx est traité comme un timeout (relu, puis reprise courte)', async () => {
    await withCwd(async () => {
      const svc = serviceADeuxMatchs((n) =>
        n === 1 ? reponse(false, 503) : ok(),
      );
      expect((await svc.getAll())[0].matchesPlayed).toBe(2);
    });
  });
});

describe('PlayerStatsService — détail de match en échec persistant (L53)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('R3b — un HTTP non-2xx persistant : stats partielles, reprise sous 5 min et non 1 h', async () => {
    await withCwd(async () => {
      const svc = serviceADeuxMatchs(() => reponse(false, 503));
      expect((await svc.getAll())[0].matchesPlayed).toBe(1);
      const apres = fetcherDe(svc).mock.calls.length;
      const now = Date.now();
      const clock = jest.spyOn(Date, 'now').mockReturnValue(now + 60_000);
      await svc.getAll();
      expect(fetcherDe(svc).mock.calls.length).toBe(apres);
      svc.fetcher = fetcher();
      clock.mockReturnValue(now + 6 * 60_000);
      expect((await svc.getAll())[0].matchesPlayed).toBe(2);
    });
  });

  it('R6 — aucun détail lisible à la première passe : pas de seconde passe', async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      seasonMatches.getMatches.mockResolvedValue([
        matchTermine(),
        matchTermine({ id: 4463861 }),
      ]);
      svc.fetcher = fetcher(() => {
        throw timeout();
      });
      await svc.getAll();
      expect(fetcherDe(svc).mock.calls.length).toBe(2);
    });
  });

  it("R4 — tous les matchs lus : TTL normal d'une heure, aucune alerte", async () => {
    await withCwd(async () => {
      const svc = serviceADeuxMatchs(() => ok());
      const warn = espionWarn(svc);
      await svc.getAll();
      const n = fetcherDe(svc).mock.calls.length;
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 30 * 60_000);
      await svc.getAll();
      expect(fetcherDe(svc).mock.calls.length).toBe(n);
      expect(warn).not.toHaveBeenCalled();
    });
  });
});

const matchN = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    matchTermine({
      id: 5000 + i,
      date: `2026-0${(i % 9) + 1}-10T20:00:00+02:00`,
      awayTeam: `Adv ${i}`,
      awayTeamId: 1000 + i,
      homeScore: 1,
      awayScore: 0,
    }),
  );

describe('PlayerStatsService — latence à froid (L126), lectures en parallèle', () => {
  afterEach(() => jest.restoreAllMocks());

  it("R1 — la reconstruction lit plusieurs détails en même temps, jamais plus de 6, et plus vite que l'un après l'autre", async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      seasonMatches.getMatches.mockResolvedValue(matchN(18));
      let enVol = 0;
      let maxEnVol = 0;
      svc.fetcher = fetcher(async () => {
        enVol++;
        maxEnVol = Math.max(maxEnVol, enVol);
        await attendre(30);
        enVol--;
        return ok();
      });
      const t0 = Date.now();
      await svc.getAll();
      const duree = Date.now() - t0;
      expect(maxEnVol).toBeGreaterThan(1);
      expect(maxEnVol).toBeLessThanOrEqual(6);
      // 18 × 30 ms = 540 ms l'un après l'autre ; 3 vagues de 6 ≈ 90 ms.
      expect(duree).toBeLessThan(300);
      expect(svc.fetcher).toHaveBeenCalledTimes(18);
    });
  });

  it("R2 — le résultat ne dépend pas de l'ordre d'arrivée des détails", async () => {
    await withCwd(async () => {
      const matches = matchN(8);
      const run = (retardDe: (i: number) => number) => {
        const { svc, seasonMatches } = buildService();
        seasonMatches.getMatches.mockResolvedValue(matches);
        svc.fetcher = fetcher(async (url) => {
          const i = Number(gameIdDe(url)) - 5000;
          await attendre(retardDe(i));
          return ok();
        });
        return svc.getAll();
      };
      const croissant = await run((i) => i * 5);
      const decroissant = await run((i) => (7 - i) * 5);
      expect(decroissant).toEqual(croissant);
    });
  });

  it("R3 — un détail en échec parmi les parallèles est relu une fois et nommé s'il manque encore, les autres sont gardés", async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      seasonMatches.getMatches.mockResolvedValue(matchN(8));
      const appels: Record<string, number> = {};
      svc.fetcher = fetcher((url) => {
        const id = gameIdDe(url);
        appels[id] = (appels[id] ?? 0) + 1;
        return id === '5003' ? reponse(false, 503) : ok();
      });
      expect(await svc.getAll()).not.toHaveLength(0);
      expect(appels['5003']).toBe(2);
      expect(appels['5000']).toBe(1);
    });
  });
});

describe('PlayerStatsService — latence à froid (L126), préchauffage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('R4 — au démarrage, une copie absente est préchauffée en arrière-plan : la première lecture ne relit rien', async () => {
    await withCwd(async () => {
      const { svc, fetch } = buildService();
      svc.onModuleInit();
      svc.onApplicationBootstrap();
      await attendre(50);
      const apresPrechauffage = fetch.mock.calls.length;
      expect(apresPrechauffage).toBeGreaterThan(0);
      expect(await svc.getAll()).toHaveLength(11);
      expect(fetch.mock.calls.length).toBe(apresPrechauffage);
      svc.onModuleDestroy();
    });
  });

  it('R5 — copie fraîche lue sur le disque : aucun préchauffage', async () => {
    await withCwd(async () => {
      const { svc: premier } = buildService();
      await premier.getAll();
      const { svc, seasonMatches, fetch } = buildService();
      svc.onModuleInit();
      svc.onApplicationBootstrap();
      await attendre(20);
      expect(fetch).not.toHaveBeenCalled();
      expect(seasonMatches.getMatches).not.toHaveBeenCalled();
      svc.onModuleDestroy();
    });
  });

  it('R5 — liste des matchs en échec au préchauffage : journalisé, pas de rejet', async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      seasonMatches.getMatches.mockRejectedValue(new Error('503'));
      const warn = espionWarn(svc);
      const rejets: unknown[] = [];
      const ecouteur = (e: unknown) => rejets.push(e);
      process.on('unhandledRejection', ecouteur);
      svc.onApplicationBootstrap();
      await attendre(20);
      process.off('unhandledRejection', ecouteur);
      expect(rejets).toEqual([]);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('préchauffage impossible'),
      );
    });
  });

  it('R6 — season-matches-changed préchauffe la copie invalidée sans attendre une lecture', async () => {
    await withCwd(async () => {
      const { svc, bus, fetch } = buildService();
      svc.onModuleInit();
      await svc.getAll();
      const avant = fetch.mock.calls.length;
      bus.emit('season-matches-changed', { count: 1 });
      await attendre(50);
      expect(fetch.mock.calls.length).toBeGreaterThan(avant);
      svc.onModuleDestroy();
    });
  });
});
