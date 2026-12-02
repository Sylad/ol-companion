import { describe, expect, it } from 'vitest';
import { espacesFines, sourcesDuBloc } from './jeux-video';

// L278 (revues de L276 du 02-12) — ligne Source d'un bloc et typographie française de la page Jeux vidéo.

const A = 'https://www.footballmanager.com/fm27';
const B = 'https://www.fmscout.com/maj';

describe('sourcesDuBloc — une info sans source le dit (revue de code L276, m1)', () => {
  it('toutes les infos d’une même page : une page, aucune info sans source', () => {
    expect(sourcesDuBloc([{ libelle: 'X', url: A }, { libelle: 'Y', url: A }])).toEqual({
      pages: [{ url: A, libelles: ['X', 'Y'] }],
      sansSource: [],
    });
  });

  it('une info sans source dans un bloc à une page : elle est rangée à part, jamais avec la page', () => {
    const r = sourcesDuBloc([{ libelle: 'X', url: A }, { libelle: 'Y' }, { libelle: 'Z', url: A }]);
    expect(r.pages).toEqual([{ url: A, libelles: ['X', 'Z'] }]);
    expect(r.sansSource).toEqual(['Y']);
  });

  it('deux pages, dans l’ordre d’apparition', () => {
    expect(sourcesDuBloc([{ libelle: '2', url: B }, { libelle: '1', url: A }]).pages.map((p) => p.url)).toEqual([B, A]);
  });

  it('aucune info sourcée : aucune page, toutes les infos sans source', () => {
    expect(sourcesDuBloc([{ libelle: 'X' }, { libelle: 'Y', url: '' }])).toEqual({ pages: [], sansSource: ['X', 'Y'] });
  });

  it('info sans libellé (bloc d’une seule info) : comptée sans source quand même', () => {
    expect(sourcesDuBloc([{}]).sansSource).toEqual(['']);
    expect(sourcesDuBloc([]).sansSource).toEqual([]);
  });
});

describe('espacesFines — espace fine insécable devant « : » (revue UX L276, m2)', () => {
  it('remplace l’espace ordinaire devant : ; ! ? et », et après «', () => {
    expect(espacesFines('Touch : Apple Arcade')).toBe('Touch\u202f: Apple Arcade');
    expect(espacesFines('Correctif : vite ; oui ! non ? « Tweaks »')).toBe(
      'Correctif\u202f: vite\u202f; oui\u202f! non\u202f? «\u202fTweaks\u202f»',
    );
  });

  it('laisse intact un deux-points sans espace avant (heure, adresse) et un texte sans ponctuation haute', () => {
    expect(espacesFines('20:00 https://a.b')).toBe('20:00 https://a.b');
    expect(espacesFines('PC/Mac')).toBe('PC/Mac');
  });

  it('une espace insécable déjà là devient l’espace fine, jamais deux espaces', () => {
    expect(espacesFines('A\u00a0: B')).toBe('A\u202f: B');
    expect(espacesFines('A\u202f: B')).toBe('A\u202f: B');
  });
});
