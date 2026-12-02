import { useEffect } from 'react';
import { Link } from '@tanstack/react-router';
import { ExternalLink } from 'lucide-react';
import { FcNoobzEtatChargement } from '@/components/fcnoobz-etat-chargement';
import { useJeuxVideo } from '@/hooks/use-jeux-video';
import {
  espacesFines,
  formatSortie,
  formatVerifie,
  jeuxVideoVide,
  misesAJourTriees,
  nouveautesSorties,
  siteName,
  sourcesDuBloc,
  type JeuxVideoData,
} from '@/lib/jeux-video';

const BLUE = '#3aa0ff';
const GREEN = '#84cc16';

export function JeuxVideoPage() {
  useEffect(() => {
    document.body.classList.add('theme-fcnoobz');
    return () => document.body.classList.remove('theme-fcnoobz');
  }, []);

  const { data, isPending, isError, isFetching, fetchStatus, refetch } = useJeuxVideo();
  // Même lecture que la page Équipe de France : hors ligne (requête en pause) le chargement reste affiché.
  const paused = fetchStatus === 'paused';
  const loading = isPending || (isError && (isFetching || paused));
  const failed = isError && !isFetching && !paused;
  const empty = !!data && !isError && jeuxVideoVide(data);
  const full = !!data && !isError && !empty;

  return (
    <div
      className="-mx-5 -my-6 min-h-[calc(100vh-2rem)] space-y-8 px-5 py-6 lg:-mx-8 lg:-my-10 lg:px-8 lg:py-10"
      style={{
        background:
          'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(29, 78, 216, 0.18) 0%, transparent 65%), linear-gradient(180deg, #03040a 0%, #060814 60%, #03040a 100%)',
      }}
    >
      <div>
        <Link
          to="/fcnoobz"
          data-testid="lien-retour"
          className="mb-4 inline-flex min-h-[44px] items-center text-dense underline"
          style={{ color: GREEN }}
        >
          ← FC Noobz
        </Link>
        <header className="border-b pb-6" style={{ borderColor: 'rgba(132, 204, 22, 0.4)' }}>
          <div data-testid="surtitre-page" className="eyebrow" style={{ color: GREEN }}>
            FC Noobz
          </div>
          <h1 data-testid="titre-page" className="mt-1.5 font-display text-2xl font-extrabold leading-tight lg:text-4xl" style={{ color: BLUE }}>
            Jeux vidéo
          </h1>
          <p data-testid="sous-titre-page" className="mt-2 max-w-[60ch] text-sm text-fg-muted">
            {espacesFines('Football Manager : la dernière édition, ses mises à jour et la suite de la série')}
          </p>
        </header>
      </div>

      {(loading || failed) && (
        <FcNoobzEtatChargement
          loading={loading}
          messageChargement="Chargement de Football Manager…"
          messageErreur="Impossible de charger les infos Football Manager."
          onRetry={() => void refetch()}
        />
      )}

      {empty && (
        <>
          <p data-testid="message-vide" className="py-8 text-center text-sm text-fg-muted">
            Aucune info Football Manager pour le moment.
          </p>
          <div className="max-w-[720px]">
            <SeriePanel />
          </div>
        </>
      )}

      {full && <Contenu data={data} />}
    </div>
  );
}

function Contenu({ data }: { data: JeuxVideoData }) {
  const { derniereSortie: sortie, prochaineSortie: prochaine } = data;
  const dansLeJeu = nouveautesSorties(data);
  const misesAJour = misesAJourTriees(data.misesAJour);
  return (
    <>
      {/* L278 (revue UX de L276, m1) : à 1280 px la colonne droite finissait 221 px avant la gauche. Proportions 6/5
          (3/2 dès 1536 px) pour des colonnes de hauteurs voisines, et le dernier bloc de chaque colonne s'étire
          jusqu'au bas commun : les deux colonnes finissent ensemble (tests-navigateur/jeux-video-L278.test.ts). */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div data-testid="colonne" className="flex flex-col gap-6 [&>:last-child]:grow">
          {sortie && (
            <Panel testId="derniere-sortie" eyebrow={['surtitre-derniere-sortie', 'Sorti']} title={['titre-derniere-sortie', 'Dernière sortie']}>
              <p data-testid="derniere-sortie-nom" className="mb-2 font-semibold text-fg-bright">
                {espacesFines(sortie.nom)}
              </p>
              <p data-testid="derniere-sortie-date" className="text-dense text-fg-muted">
                {sortie.date ? (
                  <>
                    Sorti le <span className="num text-2xl font-bold text-fg-bright">{formatSortie(sortie.date)}</span>
                  </>
                ) : (
                  'Date de sortie non relevée'
                )}
              </p>
              {sortie.plateformes && (
                <p data-testid="derniere-sortie-plateformes" className="mt-2.5 text-dense text-fg-muted">
                  {espacesFines(sortie.plateformes)}
                </p>
              )}
              <SourcesBloc infos={[{ url: sortie.source }]} />
            </Panel>
          )}
          {sortie && (
            <Panel testId="mises-a-jour" eyebrow={['surtitre-mises-a-jour', 'Depuis la sortie']} title={['titre-mises-a-jour', 'Mises à jour']}>
              {misesAJour.length === 0 ? (
                <VideMessage testId="mises-a-jour-vide">Aucune mise à jour publiée depuis la sortie.</VideMessage>
              ) : (
                <ul>
                  {misesAJour.map((m) => (
                    <li key={m.version} data-testid="mise-a-jour-ligne" className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span data-testid="mise-a-jour-version" className="text-sm font-semibold text-fg-bright">
                          Mise à jour {m.version}
                        </span>
                        <span data-testid="mise-a-jour-date" className="num whitespace-nowrap text-dense text-fg-muted">
                          {formatSortie(m.date)}
                        </span>
                      </div>
                      <div data-testid="mise-a-jour-description" className="mt-0.5 text-dense leading-snug text-fg-muted">
                        {espacesFines(m.description)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <SourcesBloc infos={misesAJour.map((m) => ({ libelle: m.version, url: m.source }))} />
            </Panel>
          )}
          <Panel testId="prochaine-sortie" eyebrow={['surtitre-prochaine-sortie', 'À venir']} title={['titre-prochaine-sortie', 'Prochaine sortie']}>
            {prochaine ? (
              <>
              <p data-testid="sortie-nom" className="mb-2 font-semibold text-fg-bright">
                {espacesFines(prochaine.nom)}
              </p>
              <p
                data-testid="sortie-date"
                className={prochaine.date ? 'num text-2xl font-bold text-fg-bright' : 'num text-lg font-bold text-fg-muted'}
              >
                {formatSortie(prochaine.date)}
              </p>
              {prochaine.plateformes && (
                <p data-testid="sortie-plateformes" className="mt-2.5 text-dense text-fg-muted">
                  {espacesFines(prochaine.plateformes)}
                </p>
              )}
              <SourcesBloc infos={[{ url: prochaine.source }]} />
              </>
            ) : (
              <VideMessage testId="prochaine-sortie-vide">Aucune sortie annoncée pour le moment.</VideMessage>
            )}
          </Panel>
          <Panel testId="editions" eyebrow={['surtitre-editions', 'Déjà sorties']} title={['titre-editions', 'Éditions précédentes']}>
            {data.editions.length === 0 ? (
              <VideMessage testId="editions-vide">Aucune édition précédente.</VideMessage>
            ) : (
            <ul>
              {data.editions.map((e) => (
                <li key={e.nom} data-testid="edition-ligne" className="flex justify-between gap-3 border-t border-border py-2.5 text-sm first:border-t-0 first:pt-0">
                  <span data-testid="edition-nom" className="text-fg-bright">
                    {espacesFines(e.nom)}
                  </span>
                  <span data-testid="edition-date" className="num whitespace-nowrap text-right text-fg-muted">
                    {formatSortie(e.date)}
                  </span>
                </li>
              ))}
            </ul>
            )}
          </Panel>
        </div>
        <div data-testid="colonne" className="flex flex-col gap-6 [&>:last-child]:grow">
          <Panel
            testId="nouveautes-annoncees"
            eyebrow={['surtitre-nouveautes', dansLeJeu ? 'Dans le jeu' : 'Annoncé']}
            title={['titre-nouveautes', dansLeJeu ? `Nouveautés de ${data.nouveautesEdition}` : 'Nouveautés annoncées']}
          >
            {data.nouveautes.length === 0 ? (
              <VideMessage testId="nouveautes-vide">Aucune nouveauté annoncée pour le moment.</VideMessage>
            ) : (
            <ul>
              {data.nouveautes.map((n) => (
                <li key={n.titre} data-testid="nouveaute-ligne" className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
                  <div data-testid="nouveaute-titre" className="text-sm font-semibold text-fg-bright">
                    {espacesFines(n.titre)}
                  </div>
                  <div data-testid="nouveaute-description" className="mt-0.5 text-dense leading-snug text-fg-muted">
                    {espacesFines(n.description)}
                  </div>
                </li>
              ))}
            </ul>
            )}
            <SourcesBloc infos={data.nouveautes.map((n) => ({ libelle: n.titre, url: n.source }))} />
          </Panel>
          <SeriePanel />
        </div>
      </div>
      <p data-testid="source-verification" className="text-xs text-fg-dim">
        Infos vérifiées le {formatVerifie(data.verifieLe)}
        {data.sources.length > 0 && (
          <>
            {' '}
            sur{' '}
            {premiereAdresseParSite(data.sources).map((s, i, tous) => (
              // L278 : la virgule reste collée à son lien (à 390 px, « , fmscout.com » commençait une ligne).
              <span key={s}>
                {i > 0 && ' '}
                <span className="whitespace-nowrap">
                  <LienExterne url={s} />
                  {i < tous.length - 1 && ','}
                </span>
              </span>
            ))}
          </>
        )}
        . Les dates peuvent changer.
      </p>
    </>
  );
}

/** Espace fine insécable devant « : » (typographie française, L278) ; insécable après, vers le lien. */
const DEUX_POINTS = '\u202f:\u00a0';

/**
 * L276 (revue UX de L122, m2) — une seule ligne Source au pied d'un bloc : « Source : site » si toutes ses infos
 * viennent de la même page, sinon « Sources : 27.1.1 : site · 27.1.0 : site » (chaque page avec les infos qu'elle porte).
 * L278 (revue de code de L276, m1) : une info sans source le dit (« Nouveauté B : source non relevée », à la fin),
 * et ne laisse jamais croire qu'elle vient de la page citée ; aucune info sourcée : « Source non relevée ».
 * Rien si le bloc n'a aucune info. Chaque « libellé : site » reste sur une ligne (revue UX de L276, m2).
 */
function SourcesBloc({ infos }: { infos: { libelle?: string; url?: string }[] }) {
  const { pages, sansSource } = sourcesDuBloc(infos);
  if (pages.length === 0 && sansSource.length === 0) return null;
  let contenu: React.ReactNode;
  if (pages.length === 0) {
    contenu = 'Source non relevée';
  } else if (pages.length === 1 && sansSource.length === 0) {
    contenu = (
      <span className="whitespace-nowrap">
        Source{DEUX_POINTS}
        <LienExterne url={pages[0].url} />
      </span>
    );
  } else {
    const sans = sansSource.filter(Boolean);
    contenu = (
      <>
        Sources{'\u202f: '}
        {pages.map((p, i) => (
          <span key={p.url} data-testid="info-source-page">
            {i > 0 && ' · '}
            <LibellesEtLien libelles={p.libelles}>
              <LienExterne url={p.url} />
            </LibellesEtLien>
          </span>
        ))}
        {sansSource.length > 0 && (
          <span data-testid="info-source-sans">
            {' · '}
            {sans.length > 0 ? sans.join(', ') : 'autres infos'}
            {'\u202f: source non relevée'}
          </span>
        )}
      </>
    );
  }
  return (
    <p data-testid="info-source" className="mt-3 border-t border-border pt-2.5 text-petite text-fg-dim">
      {contenu}
    </p>
  );
}

/** « 27.1.1, 27.1.0 : lien » : seul le dernier libellé reste collé au deux-points et au lien (jamais seul à la ligne). */
function LibellesEtLien({ libelles, children }: { libelles: string[]; children: React.ReactNode }) {
  if (libelles.length === 0) return <span className="whitespace-nowrap">{children}</span>;
  const tete = libelles.slice(0, -1);
  return (
    <>
      {tete.length > 0 && `${tete.join(', ')}, `}
      <span className="whitespace-nowrap">
        {libelles[libelles.length - 1]}
        {DEUX_POINTS}
        {children}
      </span>
    </>
  );
}

/** L276 (m4) — lien vers une page lue, ouvert dans un nouvel onglet, qui le dit (nom accessible et icône). */
function LienExterne({ url }: { url: string }) {
  const site = siteName(url);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${site} (s’ouvre dans un nouvel onglet)`}
      title="S’ouvre dans un nouvel onglet"
      className="inline-flex items-baseline gap-0.5 underline"
      style={{ color: GREEN }}
    >
      {site}
      <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0 self-center" />
    </a>
  );
}

function premiereAdresseParSite(sources: string[]): string[] {
  const parSite = new Map<string, string>();
  for (const u of sources) if (!parSite.has(siteName(u))) parSite.set(siteName(u), u);
  return [...parSite.values()];
}

function VideMessage({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <p data-testid={testId} className="text-sm text-fg-muted">
      {children}
    </p>
  );
}

function SeriePanel() {
  return (
    <Panel testId="serie" eyebrow={['surtitre-serie', 'La série']} title={['titre-serie', 'Football Manager']}>
      <p data-testid="serie-presentation" className="text-sm leading-relaxed text-fg-muted">
        {espacesFines(
          'Série de simulation de gestion de football : on dirige un club, de la composition d’équipe au mercato, saison après saison. C’est le jeu dans lequel est né le FC Noobz.',
        )}
      </p>
    </Panel>
  );
}

function Panel({ testId, eyebrow, title, children }: { testId: string; eyebrow: [string, string]; title: [string, string]; children: React.ReactNode }) {
  return (
    <section
      data-testid={testId}
      className="rounded-md p-5"
      style={{ background: 'linear-gradient(180deg, rgba(5, 7, 20, 0.85), rgba(3, 4, 10, 0.9))', border: '1px solid rgba(132, 204, 22, 0.4)' }}
    >
      <div data-testid={eyebrow[0]} className="eyebrow" style={{ color: GREEN }}>
        {eyebrow[1]}
      </div>
      <h2 data-testid={title[0]} className="mb-3 mt-1.5 font-display text-xl font-bold" style={{ color: BLUE }}>
        {title[1]}
      </h2>
      {children}
    </section>
  );
}
