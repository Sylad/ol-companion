// L25 — page « Jeux vidéo » : types, lecture du fichier statique et écriture des dates.
// Source : /jeux-video-data/football-manager.json (public/, relu sur footballmanager.com à la main).
// L122 : l'édition sortie (derniereSortie), ses mises à jour et la source de chaque info (champ `source`).

export interface JeuxVideoEdition {
  nom: string;
  /** AAAA-MM-JJ, ou null tant que la date n'est pas annoncée. */
  date: string | null;
}

/** Adresse de la page où l'info a été lue (L122 : chaque info dit d'où elle vient). */
type Source = { source?: string };

export interface JeuxVideoMiseAJour {
  version: string;
  /** AAAA-MM-JJ */
  date: string;
  description: string;
  source?: string;
}

export interface JeuxVideoData {
  verifieLe: string;
  sources: string[];
  /** L122 — édition sortie la plus récente (Football Manager 27 depuis le 10/11/2026). */
  derniereSortie: (JeuxVideoEdition & { plateformes?: string } & Source) | null;
  prochaineSortie: (JeuxVideoEdition & { plateformes?: string } & Source) | null;
  editions: { nom: string; date: string }[];
  /** Nom de l'édition dont parlent les nouveautés ; si c'est la dernière sortie, elles sont « dans le jeu ». */
  nouveautesEdition: string | null;
  nouveautes: ({ titre: string; description: string } & Source)[];
  /** L122 — mises à jour publiées depuis la dernière sortie, la plus récente en tête. */
  misesAJour: JeuxVideoMiseAJour[];
}

/** R3 — rien à montrer : ni sortie (dernière ou prochaine), ni édition, ni nouveauté, ni mise à jour. */
export function jeuxVideoVide(data: JeuxVideoData): boolean {
  return (
    !data.derniereSortie &&
    !data.prochaineSortie &&
    data.editions.length === 0 &&
    data.nouveautes.length === 0 &&
    data.misesAJour.length === 0
  );
}

/** Vrai quand les nouveautés sont celles de l'édition déjà sortie (et non plus des annonces). */
export function nouveautesSorties(data: Pick<JeuxVideoData, 'derniereSortie' | 'nouveautesEdition'>): boolean {
  return !!data.derniereSortie && data.nouveautesEdition === data.derniereSortie.nom;
}

/** Mises à jour triées de la plus récente à la plus ancienne. */
export function misesAJourTriees(liste: JeuxVideoMiseAJour[]): JeuxVideoMiseAJour[] {
  return [...liste].sort((a, b) => b.date.localeCompare(a.date));
}

export const JEUX_VIDEO_URL = '/jeux-video-data/football-manager.json';
export const DATE_A_CONFIRMER = 'Date à confirmer';

const WEEKDAY_SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** « Mar. 03/11/2026 » : le jour de la semaine est calculé (UTC, sans fuseau), jamais saisi. */
export function formatSortie(iso: string | null | undefined): string {
  const m = iso ? ISO.exec(iso) : null;
  if (!m) return DATE_A_CONFIRMER;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${WEEKDAY_SHORT[d.getUTCDay()]} ${m[3]}/${m[2]}/${m[1]}`;
}

/** « 11/10/2026 » */
export function formatVerifie(iso: string): string {
  const m = ISO.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * L276 — sources d'un bloc regroupées par page, dans l'ordre d'apparition : chaque page avec les libellés des infos
 * qu'elle porte. Une info sans source n'est citée nulle part.
 */
export function sourcesParPage(infos: { libelle?: string; url?: string }[]): { url: string; libelles: string[] }[] {
  const pages = new Map<string, string[]>();
  for (const { libelle, url } of infos) {
    if (!url) continue;
    const libelles = pages.get(url) ?? [];
    if (libelle) libelles.push(libelle);
    pages.set(url, libelles);
  }
  return [...pages].map(([url, libelles]) => ({ url, libelles }));
}

export async function fetchJeuxVideo(signal?: AbortSignal): Promise<JeuxVideoData> {
  const res = await fetch(JEUX_VIDEO_URL, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as Partial<JeuxVideoData> | null;
  if (!body || typeof body !== 'object') throw new Error('Données illisibles');
  return {
    verifieLe: body.verifieLe ?? '',
    sources: body.sources ?? [],
    derniereSortie: body.derniereSortie ?? null,
    prochaineSortie: body.prochaineSortie ?? null,
    editions: body.editions ?? [],
    nouveautesEdition: body.nouveautesEdition ?? null,
    nouveautes: body.nouveautes ?? [],
    misesAJour: body.misesAJour ?? [],
  };
}
