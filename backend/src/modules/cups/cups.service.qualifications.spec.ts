import { getCurrentSeason } from '../scheduler/season.util';
import {
  DAY,
  FIXTURES,
  STANDINGS,
  type CupsService,
  game,
  json,
  mockFetch,
  recent,
  sandboxCups,
  serve,
} from '../../../test/cups-kit';

// L279 : séparé de cups.service.spec.ts (tirs au but, qualifications de
// Ligue des champions, phase de ligue de la Ligue Europa).

const day = (n: number) =>
  new Date(getCurrentSeason().startDate.getTime() + n * DAY).toISOString();

interface Manche {
  id: number;
  startTime: string;
  stageName: string;
  legNum: number;
  ol: number;
  opp: number;
  oppQualified?: boolean;
}

/** Manche de qualification : l'OL reçoit à l'aller, se déplace au retour. */
const qualif = (m: Manche) => ({
  id: m.id,
  competitionId: 332,
  startTime: m.startTime,
  statusGroup: 4,
  stageName: m.stageName,
  legNum: m.legNum,
  homeCompetitor: {
    id: m.legNum === 1 ? 465 : 9,
    name: m.legNum === 1 ? 'Lyon' : 'Adversaire',
    score: m.legNum === 1 ? m.ol : m.opp,
    ...(m.legNum === 2 && m.oppQualified ? { isQualified: true } : {}),
  },
  awayCompetitor: {
    id: m.legNum === 1 ? 9 : 465,
    name: m.legNum === 1 ? 'Adversaire' : 'Lyon',
    score: m.legNum === 1 ? m.opp : m.ol,
  },
});

const tour3 = (ol2: number, opp2: number) => [
  qualif({
    id: 11,
    startTime: day(10),
    stageName: '3rd Round',
    legNum: 1,
    ol: 1,
    opp: 0,
  }),
  qualif({
    id: 12,
    startTime: day(17),
    stageName: '3rd Round',
    legNum: 2,
    ol: ol2,
    opp: opp2,
  }),
];
const fourMatches = () => [
  ...tour3(2, 2),
  qualif({
    id: 13,
    startTime: day(24),
    stageName: 'Playoffs',
    legNum: 1,
    ol: 0,
    opp: 1,
  }),
  qualif({
    id: 14,
    startTime: day(31),
    stageName: 'Playoffs',
    legNum: 2,
    ol: 1,
    opp: 1,
    oppQualified: true,
  }),
];
const twoHoursAgo = () => new Date(Date.now() - 2 * 3_600_000).toISOString();

async function cupOf(svc: CupsService, competitionId: number) {
  const cup = (await svc.getCups({ force: true })).find(
    (c) => c.competitionId === competitionId,
  );
  if (!cup) throw new Error(`coupe ${competitionId} absente`);
  return cup;
}

describe('CupsService — tirs au but', () => {
  const { load } = sandboxCups();

  it("lit l'équipe qualifiée de la dernière manche (tirs au but) et la porte sur le match", async () => {
    const svc = load();
    serve([
      {
        id: 1,
        competitionId: 37,
        startTime: recent,
        statusGroup: 4,
        stageNum: 3,
        homeCompetitor: { id: 465, name: 'Lyon', score: 1 },
        awayCompetitor: { id: 7, name: 'Autre', score: 1, isQualified: true },
      },
    ]);
    const cups = await svc.getCups({ force: true });
    expect(cups[0].matches[0].olQualified).toBe(false);
    expect(cups[0].isEliminated).toBe(true);
  });
});

describe('CupsService — qualifications de la Ligue des champions (332), tours et verdicts', () => {
  const { load } = sandboxCups();

  it('les 4 matchs de qualification forment une coupe « Ligue des champions — qualifications », avec tour, manche et score', async () => {
    serve(fourMatches());
    const cup = await cupOf(load(), 332);
    expect(cup.name).toBe('Ligue des champions — qualifications');
    expect(cup.matches).toHaveLength(4);
    expect(cup.matches.map((m) => m.stage)).toEqual([
      '3e tour de qualification · aller',
      '3e tour de qualification · retour',
      'Barrages · aller',
      'Barrages · retour',
    ]);
    expect(cup.matches.map((m) => m.stageFr)).toEqual([
      '3e tour de qualification',
      '3e tour de qualification',
      'Barrages',
      'Barrages',
    ]);
    expect([cup.matches[0].homeScore, cup.matches[0].awayScore]).toEqual([
      1, 0,
    ]);
  });

  it('OL battu aux barrages : éliminé, tour affiché « Barrages » ; coupe placée après la Ligue Europa', async () => {
    const svc = load();
    serve([
      ...fourMatches(),
      { ...game(1, 4, recent, 2, 0), competitionId: 573, stageNum: 1 },
    ]);
    const cups = await svc.getCups({ force: true });
    const cup = cups.find((c) => c.competitionId === 332)!;
    expect(cup.isEliminated).toBe(true);
    expect(cup.currentStageFr).toBe('Barrages');
    expect(cups.map((c) => c.competitionId)).toEqual([573, 332]);
  });

  it('OL vainqueur des barrages : ni éliminé ni « en lice », qualifié pour la phase de ligue', async () => {
    serve([
      ...tour3(2, 2),
      qualif({
        id: 13,
        startTime: day(24),
        stageName: 'Playoffs',
        legNum: 1,
        ol: 2,
        opp: 0,
      }),
      qualif({
        id: 14,
        startTime: day(31),
        stageName: 'Playoffs',
        legNum: 2,
        ol: 1,
        opp: 1,
      }),
    ]);
    const cup = await cupOf(load(), 332);
    expect(cup.isEliminated).toBe(false);
    expect(cup.qualified).toBe(true);
  });

  it('tour sans nom français connu : ni libellé anglais ni tour inventé', async () => {
    serve([
      qualif({
        id: 15,
        startTime: day(5),
        stageName: 'Final Stage',
        legNum: 1,
        ol: 1,
        opp: 0,
      }),
    ]);
    const cup = await cupOf(load(), 332);
    expect(cup.matches[0].stage).toBe('aller');
    expect(cup.matches[0].stageFr).toBe('');
  });
});

describe('CupsService — aller joué seul, retour introuvable (L175)', () => {
  const { load } = sandboxCups();

  it('aller des barrages gagné, retour absent des matchs à venir comme des résultats : « En lice », pas « Qualifié »', async () => {
    serve([
      ...tour3(2, 2),
      qualif({
        id: 13,
        startTime: twoHoursAgo(),
        stageName: 'Playoffs',
        legNum: 1,
        ol: 2,
        opp: 0,
      }),
    ]);
    const cup = await cupOf(load(), 332);
    expect(cup.isEliminated).toBe(false);
    expect(cup.qualified).toBeUndefined();
  });

  it('L175 — aller des barrages perdu seul, retour absent des matchs à venir comme des résultats : pas « Éliminé »', async () => {
    serve([
      ...tour3(2, 2),
      qualif({
        id: 13,
        startTime: twoHoursAgo(),
        stageName: 'Playoffs',
        legNum: 1,
        ol: 0,
        opp: 1,
      }),
    ]);
    const cup = await cupOf(load(), 332);
    expect(cup.isEliminated).toBe(false);
  });

  it('L175 — Ligue Europa : aller à élimination directe perdu seul, rien à venir : pas « Éliminé »', async () => {
    serve([
      {
        ...game(1, 4, recent, 0, 1),
        competitionId: 573,
        stageNum: 3,
        legNum: 1,
      },
    ]);
    const cup = await cupOf(load(), 573);
    expect(cup.isEliminated).toBe(false);
  });
});

const elGame = (id: number, daysAgo: number) => ({
  id,
  competitionId: 573,
  stageNum: 1,
  roundNum: id,
  statusGroup: 4,
  startTime: new Date(Date.now() - daysAgo * DAY).toISOString(),
  homeCompetitor: { id: 465, name: 'Lyon', score: 1 },
  awayCompetitor: { id: 7, name: 'Autre', score: 0 },
});

/** 8 matchs de phase de ligue joués ; classement servi par `standings`, ou en échec. */
function mockEl(standings: (() => Response) | 'fail') {
  mockFetch((url) => {
    if (STANDINGS.test(url)) {
      if (standings === 'fail') throw new Error('timeout');
      return standings();
    }
    if (FIXTURES.test(url)) return json({ games: [] });
    return json({
      games: Array.from({ length: 8 }, (_, i) => elGame(i + 1, 5 + i)),
    });
  });
}

const table = (olRank: number) => () =>
  json({
    standings: [
      {
        isCurrentStage: true,
        rows: Array.from({ length: 36 }, (_, i) => ({
          position: i + 1,
          competitor: { id: i + 1 === olRank ? 465 : 1000 + i },
        })),
      },
    ],
  });

describe('CupsService — Ligue Europa, phase de ligue terminée', () => {
  const { load } = sandboxCups();

  it('classé 28e : éliminé', async () => {
    mockEl(table(28));
    const [cup] = await load().getCups({ force: true });
    expect(cup.isEliminated).toBe(true);
    expect(cup.awaitingDraw).toBeFalsy();
  });

  it('classé 12e : en lice, barrages', async () => {
    mockEl(table(12));
    const [cup] = await load().getCups({ force: true });
    expect(cup.isEliminated).toBe(false);
    expect(cup.currentStageFr).toBe('Barrages');
    expect(cup.awaitingDraw).toBeFalsy();
  });

  it('classé 5e : en lice, huitièmes', async () => {
    mockEl(table(5));
    const [cup] = await load().getCups({ force: true });
    expect(cup.currentStageFr).toBe('1/8 de finale');
  });

  it('classement illisible : ni éliminé ni « en lice » affirmé, en attente du tirage', async () => {
    mockEl('fail');
    const [cup] = await load().getCups({ force: true });
    expect(cup.isEliminated).toBe(false);
    expect(cup.awaitingDraw).toBe(true);
  });
});
