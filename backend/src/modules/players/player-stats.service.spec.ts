import * as fs from 'fs';
import * as path from 'path';
import { EventBusService } from '../events/event-bus.service';
import type { SeasonMatchesService } from '../season-matches/season-matches.service';
import type { SeasonResetService } from '../scheduler/season-reset.service';
import { PlayerStatsService } from './player-stats.service';
import {
  HOUR,
  buildService,
  down,
  fetcher,
  matchTermine,
  ok,
  withCwd,
} from '../../../test/player-stats-kit';

jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
}));

// Détails de match en échec (L53) et latence à froid (L126) :
// player-stats.service.details.spec.ts (L279).

describe('PlayerStatsService', () => {
  it('rebuilds cache from finished season matches', async () => {
    await withCwd(async () => {
      const { svc } = buildService();
      const all = await svc.getAll();
      // Lyon-Rennes fixture has 11 OL starters who logged minutes.
      expect(all).toHaveLength(11);
      // Sorted by goalContributions desc → first entry should not have negative
      // contributions and array should be sorted.
      for (let i = 1; i < all.length; i++) {
        expect(all[i - 1].goalContributions).toBeGreaterThanOrEqual(
          all[i].goalContributions,
        );
      }
    });
  });

  it('serves a single player by athleteId', async () => {
    await withCwd(async () => {
      const { svc } = buildService();
      const all = await svc.getAll();
      const sample = all[0];
      const one = await svc.getOne(sample.athleteId);
      expect(one).toEqual(sample);
    });
  });

  it('returns null for an unknown athleteId', async () => {
    await withCwd(async () => {
      const { svc } = buildService();
      await svc.getAll();
      const missing = await svc.getOne(999_999);
      expect(missing).toBeNull();
    });
  });

  it('reuses cache on subsequent calls (no extra fetches within TTL)', async () => {
    await withCwd(async () => {
      const { svc, fetch } = buildService();
      await svc.getAll();
      const callsAfterFirst = fetch.mock.calls.length;
      await svc.getAll();
      await svc.getAll();
      expect(fetch.mock.calls.length).toBe(callsAfterFirst);
    });
  });
});

describe('PlayerStatsService — invalidation et copie sur disque', () => {
  it('invalidates cache on season-matches-changed', async () => {
    await withCwd(async () => {
      const { svc, bus, fetch } = buildService();
      svc.onModuleInit();
      await svc.getAll();
      const callsBefore = fetch.mock.calls.length;
      bus.emit('season-matches-changed', { count: 1 });
      // After invalidation, next getAll should refetch.
      await svc.getAll();
      expect(fetch.mock.calls.length).toBeGreaterThan(callsBefore);
      svc.onModuleDestroy();
    });
  });

  it('persists cache to disk and rehydrates on init', async () => {
    await withCwd(async (dir) => {
      const { svc } = buildService();
      await svc.getAll();
      const cacheFile = path.join(dir, 'data', 'player-stats-cache.json');
      expect(fs.existsSync(cacheFile)).toBe(true);

      // Fresh service instance, same cwd → should rehydrate from disk
      // without calling the fetcher.
      const { svc: svc2, fetch: fetcher2 } = buildService();
      svc2.onModuleInit();
      const all = await svc2.getAll();
      expect(all.length).toBeGreaterThan(0);
      expect(fetcher2.mock.calls.length).toBe(0);
      svc2.onModuleDestroy();
    });
  });
});

describe('PlayerStatsService — panne de 365scores (L34)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('R1 — TTL expiré et chaque match en échec : la dernière copie reste servie (fiche et liste), pas un cache vide', async () => {
    await withCwd(async () => {
      const { svc } = buildService();
      const all = await svc.getAll();
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now + 2 * HOUR);
      svc.fetcher = fetcher(down);
      expect(await svc.getAll()).toEqual(all);
      expect(await svc.getOne(all[0].athleteId)).toEqual(all[0]);
    });
  });

  it("R2 — saison sans match terminé (liste vide) : la copie est bien remplacée, ce n'est pas une panne", async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      expect(await svc.getAll()).not.toHaveLength(0);
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * HOUR);
      seasonMatches.getMatches.mockResolvedValue([]);
      expect(await svc.getAll()).toEqual([]);
    });
  });

  it("R3 — la liste des matchs qui échoue ne vide pas la copie ; sans copie, l'erreur remonte", async () => {
    await withCwd(async () => {
      const { svc, seasonMatches } = buildService();
      const all = await svc.getAll();
      const now = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(now + 2 * HOUR);
      seasonMatches.getMatches.mockRejectedValue(new Error('503'));
      expect(await svc.getAll()).toEqual(all);
      const { svc: vide, seasonMatches: sm2 } = buildService();
      sm2.getMatches.mockRejectedValue(new Error('503'));
      await expect(vide.getAll()).rejects.toThrow('503');
    });
  });

  it('R4 — invalidation sur season-matches-changed puis panne : la copie est gardée', async () => {
    await withCwd(async () => {
      const { svc, bus } = buildService();
      svc.onModuleInit();
      const all = await svc.getAll();
      svc.fetcher = fetcher(down);
      bus.emit('season-matches-changed', { count: 1 });
      expect(await svc.getAll()).toEqual(all);
      svc.onModuleDestroy();
    });
  });

  it("R5 — après un échec, pas de nouvelle salve d'appels avant le délai de reprise (5 min), puis on réessaie", async () => {
    await withCwd(async () => {
      const { svc } = buildService();
      await svc.getAll();
      const now = Date.now();
      const clock = jest.spyOn(Date, 'now').mockReturnValue(now + 2 * HOUR);
      const enPanne = fetcher(down);
      svc.fetcher = enPanne;
      await svc.getAll();
      const apresEchec = enPanne.mock.calls.length;
      expect(apresEchec).toBeGreaterThan(0);
      clock.mockReturnValue(now + 2 * HOUR + 60_000);
      await svc.getAll();
      expect(enPanne.mock.calls.length).toBe(apresEchec);
      clock.mockReturnValue(now + 2 * HOUR + 6 * 60_000);
      await svc.getAll();
      expect(enPanne.mock.calls.length).toBeGreaterThan(apresEchec);
    });
  });
});

describe('PlayerStatsService — copie gardée pendant une panne (L34)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('R7 — panne partielle : moins de matchs lus que lors de la copie gardée, la copie reste servie et sur disque', async () => {
    await withCwd(async (dir) => {
      const { svc, seasonMatches } = buildService();
      seasonMatches.getMatches.mockResolvedValue([
        matchTermine(),
        matchTermine({ id: 4463861 }),
      ]);
      const all = await svc.getAll();
      const file = path.join(dir, 'data', 'player-stats-cache.json');
      const before = fs.readFileSync(file, 'utf-8');
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * HOUR);
      svc.fetcher = fetcher((url) =>
        url.includes('gameId=4463861') ? ok() : down(),
      );
      expect(await svc.getAll()).toEqual(all);
      expect(fs.readFileSync(file, 'utf-8')).toBe(before);
    });
  });

  it('R8 — remise à zéro de saison du 1er août : la copie de la saison passée est vidée, une reconstruction à moins de matchs la remplace', async () => {
    await withCwd(async () => {
      let reset: () => void = () => undefined;
      const seasonReset = {
        onReset: (l: () => void) => (reset = l),
      } as unknown as SeasonResetService;
      const un = matchTermine();
      const getMatches = jest.fn(() =>
        Promise.resolve([un, { ...un, id: 4463861 }]),
      );
      const svc = new PlayerStatsService(
        new EventBusService(),
        { getMatches } as unknown as SeasonMatchesService,
        seasonReset,
      );
      svc.fetcher = fetcher();
      expect((await svc.getAll())[0].matchesPlayed).toBe(2);
      reset();
      getMatches.mockResolvedValue([un]);
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 100 * 24 * HOUR);
      expect((await svc.getAll())[0].matchesPlayed).toBe(1);
    });
  });

  it("R6 — la copie gardée n'est pas réécrite sur disque (son âge reste celui du dernier succès)", async () => {
    await withCwd(async (dir) => {
      const { svc } = buildService();
      await svc.getAll();
      const file = path.join(dir, 'data', 'player-stats-cache.json');
      const before = fs.readFileSync(file, 'utf-8');
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * HOUR);
      svc.fetcher = fetcher(down);
      await svc.getAll();
      expect(fs.readFileSync(file, 'utf-8')).toBe(before);
    });
  });
});
