# Attendus QA — ol-companion

Ce que l'utilisateur doit trouver sur chaque page de https://ol.sladoire.dev. Lu par l'agent
`qa-reviewer` de cadence après chaque livraison. Chaque compte porte sa date ; une ligne suivie
de « à décider » attend une décision de Sylvain. Les textes se comparent sans tenir compte de la casse
(l'écran met certains libellés en capitales).

## *
- shows: un h1 non vide — le bandeau du club ou le titre propre de la page ; la navigation — barre latérale à 1440, barre du bas à 5 entrées (4 liens + bouton « Plus ») à 390
- shows: le bundle chargé par la page (script[src]) est celui que référence /index.html relu sans cache
- never: « Erreur de chargement », « Too Many Requests », un élément .animate-spin ou .animate-pulse visible — hors la pastille LIVE de la carte du direct (`svg.animate-pulse` dans la pastille rouge « Live » : elle pulse tant que le match est en cours, L92, QA L81 09-10), ou un texte d'état « Chargement… », « Chargement de … », « Chargement du … » ou « Chargement des … » (jamais le mot seul : la prose de /about, « chargement progressif des routes », le titre ou le corps d'une entrée de /nouveautes le contiennent — 7 entrées citent « Chargement… » ou « Chargement de … » dans leur texte, L157), 8 s après le chargement ; sur /nouveautes, ne compter que les textes hors de tout `<article>`
- api: /api/demo/status
- api: /api/events — flux SSE, sans taille
- never: « Not Found » (route inconnue, dont /match sans identifiant : attendu un h1 « Page introuvable » et les liens Accueil / Calendrier, L180)
- api: /api/live-match/current — may be empty when aucun match n'est en cours ou proche ; « proche » = la fenêtre du backend (`live-match.service.ts`) : coup d'envoi dans les 24 h à venir, ou de 15 min avant à 3 h après le coup d'envoi, ou match fini depuis moins de 2 h. Au-delà de 24 h la réponse est vide (null mesuré ~32 h avant OL – Nice pendant que / annonçait « dans 1 jour » : conforme) ; ne la réclamer qu'à moins de 24 h
- shows: les textes secondaires (jeton fg-dim) posés sur une photo, un halo ou un panneau semi-transparent (bandeau de /, surtitre de /about, le premier `<p>` de son `<header>` : aucun `.eyebrow` sur cette page) à ≥ 4,5:1 mesuré sur les pixels réels, à 1440 comme à 390
- shows: le sur-titre du bandeau de / (« Prochain rendez-vous », « Approche du coup d'envoi », « Jour de match », « Match en direct ») est posé sur un fond pleinement opaque (`bg-bg`, ni `/90` ni `bg-live/10`) : son texte tient ≥ 4,5:1 mesuré sur les pixels réels, à 1440 comme à 390 (L234)
- shows: scrollWidth = clientWidth de la page, à 1440 comme à 390 (aucun défilement horizontal ; L156 : une table `sr-only` hors d'un `div.sr-only` gardait sa largeur de contenu, 480 px, et poussait la page à 520 px sur / et /standings)
- shows: aucun texte visible sous 12 px de taille **calculée** (`getComputedStyle(el).fontSize` de tout élément qui porte du texte, boîte de plus de 1 px, hors `sr-only`), à 1440 comme à 390 — sans exception, `<sup>` du rang (« 5e ») et noms de la composition de /match compris (L261 : le « e » était à 9 px, les noms à 8–10,5 px ; un nom trop large ne rétrécit pas : sa pastille s'élargit aux dépens des voisines, chaque rangée de la formation reste sur une ligne, coupure en syllabes en dernier recours, L269) ; preuve rejouable : `cd frontend && npm run test:navigateur` (`tests-navigateur/plancher-12px-L261.test.ts`)

## /
- shows: le bandeau titré « Prochain rendez-vous », ou « Approche du coup d'envoi » (match à moins de 36 h), ou « Jour de match » (match le jour même, L157 complète L73), ou « Match en direct » ; avec deux clubs et une date ; les tuiles Position, Points, Différence buts, Bilan championnat (avec la bande « Forme · N derniers matchs », L257), chacune avec une valeur ; « Dernier résultat » avec un score ; « OL en chiffres » ; le tracker de classement avec autant de points que d'entrées dans /api/standings/season-rankings (6 le 10-10) ; le lieu du prochain match (ligne de date de l'en-tête) est un nom de stade, ou rien à 1440 ; à 390 il finit par « · Domicile » ou « · Extérieur » (« Extérieur » seul si le stade est inconnu, L90) ; à 1440 la ligne « Lieu » du « Tableau de bord match » dit « Domicile » ou « Extérieur » (jamais un nom de stade, jamais vide, L211), et à 390 ce panneau n’est pas affiché (bandeau ≈ 240 px, ≤ 260 px avec le lieu sur deux lignes)
- shows: la carte du direct À venir affiche « vs » entre les deux clubs, tant que /api/live-match/current est `upcoming` avec des scores `null` (L73, QA L77)
- never: « Aucun match programmé. » ; « Aucun match joué cette saison. » ; « Aucune donnée d'évolution disponible. » ; une heure « 01h00 » ou « 02h00 » (minuit UTC) ; « -1 · -1 » (L73)
- api: /api/standings
- shows: en bas de page, « Heure des coups d’envoi de Ligue 1 : Football data provided by the Football-Data.org API » (L267)
- api: /api/season-matches — lu par le bandeau « Prochain rendez-vous » et par « Dernier résultat » (toutes compétitions) ; `/api/fixtures` n'est plus appelé par `/`
- api: /api/standings/season-rankings
- api: /api/season-matches/team-stats
- shows: le tracker de classement (section titrée « Tracker de classement ») commence à la journée 1 : le pied du graphique dit « Journée 1 → N » et la première ligne de la table `sr-only` du tracker (`[data-testid=resume-position-tracker] + div table tbody tr:first-child th`) vaut « 1 » ; /api/standings/season-rankings a autant d'entrées que de journées où l'OL a joué, et son premier `matchday` vaut 1 (L245, QA de L243 : un tracker qui commençait à J2 affichait « Actuellement 6e · 14 pts » à côté de « 3e · 17 pts »)
- shows: quand toutes les lignes de /api/standings ont le même `played` (= `currentMatchday`), la dernière entrée de /api/standings/season-rankings a `matchday` = `currentMatchday`, et sa `position` et ses `points` égalent ceux de la ligne de l'OL (`teamId` 523) de /api/standings ; à l'écran, « Actuellement <place> · <points> pts » du pied du tracker reprend ces deux valeurs. Si les `played` diffèrent (journée en cours, match reporté), l'égalité n'est pas exigée : le tracker s'arrête à la fin de la dernière journée de l'OL, le classement est celui du moment. Preuve rejouable sur données bouchonnées : `cd backend && npx jest standings.service.tracker-classement-L245` (J1 à J8 réelles 2026-27). Cas limite non exigé : l'OL à égalité avec un club sur tous les critères jusqu'aux victoires (le tracker compte aussi les victoires à l'extérieur et donne la meilleure place du groupe ; le classement n'a pas les victoires à l'extérieur et numérote 1 à 18) (L245)

## /standings
- shows: 18 lignes dans le tableau, chacune avec un nom de club et un écusson chargé ; positions de 1 à 18 ; la ligne de l'OL mise en avant
- shows: la colonne Pts visible sans défilement horizontal — 390 only
- shows: au premier écran (sans défiler), la 1re ligne du tableau entière au-dessus de la barre de navigation du bas (`nav[aria-label="Navigation principale"]`), à 320 × 568, 390 × 844 et 844 × 390 (téléphone couché) ; la ligne de l'OL (`tr#ligne-ol`) entière au-dessus de cette barre quand l'OL est 5e ou mieux, à 320 × 568 et 390 × 844 (L262, QA de L259 : à 320 × 568 elle passait 17 px dessous)
- shows: tant que la barre du bas est affichée (sous 1024 px, téléphone couché compris), un lien « Voir l'OL (<place>) » au-dessus du tableau (« Voir l'OL (5e) », « Voir l'OL (1er) »), entier au premier écran, 24 px de haut au moins ; suivi, il amène la ligne de l'OL entière entre l'en-tête collant du tableau et la barre du bas, focus posé sur elle (OL 17e compris) ; absent à 1440 (L262 ; preuve rejouable : `cd frontend && npm run test:navigateur`, `tests-navigateur/classement-ligne-ol-L262.test.ts`)
- never: « Aucune donnée disponible. » ; « Impossible de récupérer les données 365scores. » ; une ligne sans nom de club ; moins de 18 lignes
- api: /api/standings — `table` de 18 entrées
- api: /api/standings/season-rankings
- shows: le tracker de classement (section titrée « Tracker de classement ») commence à la journée 1 : le pied du graphique dit « Journée 1 → N » et la première ligne de la table `sr-only` du tracker (`[data-testid=resume-position-tracker] + div table tbody tr:first-child th`) vaut « 1 » ; /api/standings/season-rankings a autant d'entrées que de journées où l'OL a joué, et son premier `matchday` vaut 1 (L245, QA de L243 : un tracker qui commençait à J2 affichait « Actuellement 6e · 14 pts » à côté de « 3e · 17 pts »)
- shows: quand toutes les lignes de /api/standings ont le même `played` (= `currentMatchday`), la dernière entrée de /api/standings/season-rankings a `matchday` = `currentMatchday`, et sa `position` et ses `points` égalent ceux de la ligne de l'OL (`teamId` 523) de /api/standings ; à l'écran, « Actuellement <place> · <points> pts » du pied du tracker reprend ces deux valeurs. Si les `played` diffèrent (journée en cours, match reporté), l'égalité n'est pas exigée : le tracker s'arrête à la fin de la dernière journée de l'OL, le classement est celui du moment. Preuve rejouable sur données bouchonnées : `cd backend && npx jest standings.service.tracker-classement-L245` (J1 à J8 réelles 2026-27). Cas limite non exigé : l'OL à égalité avec un club sur tous les critères jusqu'aux victoires (le tracker compte aussi les victoires à l'extérieur et donne la meilleure place du groupe ; le classement n'a pas les victoires à l'extérieur et numérote 1 à 18) (L245)
- api: imagecache.365scores.com — 18 écussons chargés, 200, aucun 429 (le classement prend ses écussons au CDN 365scores, plus à `/api/wiki-image`)

## /players
- shows: « Dernier match » avec un score ; 11 titulaires sur le terrain ; un banc non vide, qui compte autant de joueurs que le banc de la page du même match ; onglet Effectif : au moins 18 liens vers une fiche joueur ; onglet Stats saison : au moins 18 lignes
- never: « Aucune compo récente trouvée. » ; « Erreur de chargement des stats. »
- never: le nom brut 365scores « France, Ligue 1 » (ou « UEFA … ») dans l'en-tête « Dernier match » : le nom vient du glossaire (« Ligue 1 », L72)
- shows: onglet Effectif (L214) : tout l'effectif de /api/players/squad (une carte par joueur, joueurs sans minute compris, ex. Bengui, Akouokou), chaque carte menant à sa fiche
- shows: banc de Composition — sur chaque ligne, la photo chargée ou, quand 365scores n'a pas d'image (`imageVersion` 1, ex. 266757 Angel García : l'URL répond 404), les initiales du nom complet (« AG ») ; jamais d'<img> cassée
- never: une requête vers `imagecache.365scores.com/.../v1/Athletes/<id>` (version 1 = pas d'image : la photo n'est pas demandée, aucune erreur 404 ni erreur console, L223)
- shows: onglet Effectif — une photo chargée sur chaque joueur ayant joué ; initiales tolérées pour les joueurs sans minute (L215 : un convoqué de la feuille du dernier match garde sa photo)
- never: « ? » ou « -1 » comme numéro sur le terrain de Composition (L214)
- api: /api/lineup — `starters` de 11
- api: /api/players/squad — sur l'onglet Effectif
- api: /api/players/season-stats — sur l'onglet Stats saison

## /player/$athleteId
Visiter 2185, ou n'importe quel lien de l'onglet Effectif de /players.
- shows: le nom du joueur en titre ; les tuiles Buts, Passes déc., Minutes ; au moins une ligne dans le tableau des matchs joués
- never: « Aucune statistique trouvée pour ce joueur. »
- shows: pour un convoqué qui n'a pas encore joué (ex. 133157, Justin Bengui ; /api/players/<id>/season-stats rend 404, attendu) : « n'a pas encore joué cette saison » en neutre (ni `role=alert` ni rouge), son nom, et le lien de retour
- never: « #-1 » ou « #0 » sous le nom (L213 ; ex. 51163, Paul Akouokou : 365scores envoie jerseyNum -1 pour un numéro inconnu, rien ne s'affiche à la place) ; le même numéro dans l'onglet Effectif de /players n'est pas écrit non plus (rien à la place ; seul Stats saison écrit « — »)
- api: /api/players/<id>/season-stats

## /match/$gameId
Visiter le lien de la carte du direct sur / quand elle existe ; sinon
/match/<gameId de /api/lineup>?matchupId=<homeId>-<awayId>-<gameId> : 465 (l'OL) et opponentId de /api/lineup,
dans l'ordre que donne isHome. Pour un match des Bleus : un lien de /equipe-de-france (5061 dans le matchupId).
- shows: l'en-tête du score avec deux clubs ; « Faits du match » avec au moins un événement pour un match terminé (may be absent when le match n'a pas commencé : sans événement le bloc n'existe pas, et la colonne centrale à 1440 commence alors à « Statistiques », sans vide au-dessus, L79) ; « Statistiques » (may show « Pas encore de statistiques. » when le match n'a pas commencé, L77 ; sur un match des Bleus à venir, le message est « Les statistiques apparaîtront au coup d’envoi. », L167) ; deux blocs « Composition » de 11 (règle L211 : le bloc « Composition » n'existe que lorsque 365scores publie une feuille, probable ou confirmée, pour le match ; l'exemple Hoffenheim – Lyon sans `lineups` est périmé, 365scores y publiait la composition probable le 22-10, 11 + 12 mesurés ; sur un match à venir dont la réponse n'a pas de `lineups`, ni colonnes ni bloc « Composition », mais « Statistiques » (« Pas encore de statistiques. ») et « Joueurs en vue » (« Les joueurs en vue apparaîtront avec les statistiques du match. ») restent affichés — L162, L173 ; sur un match terminé sans joueurs en vue, le bloc est absent) ; sur un match de Ligue 1 seulement, « Classement en direct » avec 5 lignes dont Lyon (sur un match de coupe ou d'Europe, le bloc est absent : la réponse de /api/live-match/<gameId>/stats n'a pas de clé `standings`, undefined et non null, vu sur Lyon – Crystal Palace le 16-10, L158)
- never: « Match introuvable » ; « Lien incomplet » ; « -1 · -1 » à la place du score d'un match à venir (L73)
- never: le nom brut 365scores « France, Ligue 1 » (ou « UEFA … ») à côté du statut du match : le nom vient du glossaire (« Ligue 1 », L72) ; une compétition non suivie garde son nom brut
- shows: sur un match des Bleus (5061 dans le matchupId, L167) : `body.theme-bleus` ; le lien de retour [data-testid=lien-retour-equipe] « Équipe de France » (le lien « Équipe de France » de la barre latérale existe sur toutes les pages, il ne compte pas) ; texte de la France hsl(224 90% 75%) dans l'en-tête et les repères de sens « ← X attaque » de la Carte des tirs ; pastilles, points et courbes de la France hsl(224 80% 58%) (Momentum, Carte des tirs et leurs légendes), adversaire hsl(0 0% 96%) ; une bordure néon bleu-blanc-rouge sur `.entete-neon` ; des noms d'équipe sur 2 lignes au plus, sans rognage, à 390
- never: sur un match de l'OL (sans 5061 dans le matchupId), `body.theme-bleus`, [data-testid=lien-retour-equipe] ou une couleur des Bleus : rien ne change
- shows: « Faits du match » avec le compte « N faits » (« 1 fait » au singulier) égal au nombre d'`events` de /api/live-match/<gameId>/stats (L161)
- shows: sur un match terminé de plus de 5 faits, [data-testid=liste-faits] = 5 lignes de 44 px (clientHeight 220, scrollHeight > 220) à 1440 et à 390, ouverte sur les 5 faits les plus récents (scrollTop 0, DOM en ordre chronologique) ; liste focalisable (tabindex=0, role=region) ; bouton [data-testid=repere-faits-anciens] « ↑ N faits plus anciens » (N = faits − 5, « 1 fait plus ancien » au singulier) ; une fois la liste remontée, le repère devient « Début du match », aria-disabled=true ; 32 px de haut
- shows: à 5 faits ou moins, ni repère ni tabindex sur la liste ; sans fait (match pas commencé), pas de bloc « Faits du match » — may be absent
- shows: « Momentum » (may be absent tant que `momentum` est vide : match à venir) visible sans défiler trop loin : bottom < 900 à 1440 × 900 et, depuis L186 (Statistiques avant Momentum à 390 px), « Statistiques » top < 786 à 390 × 844 (Momentum : 805 à 865 mesurés, il suit Statistiques) ; 1366 × 768 : bas de [data-testid=rangee-stats-elan] ≤ 768 (L187, test `npm run test:navigateur`) ; à 1440 seulement, le titre « Carte des tirs » (may be absent tant que `shots` est vide) aussi au-dessus de 900
- never: dans la liste des faits, un bouton fléché (::-webkit-scrollbar-button avec display ≠ none) ou une teinte verte ; un libellé tronqué sous 390 px (389 px et moins ; à 390 px et au-delà, un libellé long clampé à deux lignes par une ellipse est conforme)
- never: « Classement en direct » sur un match qui n'est pas de Ligue 1
- never: à 320 px, une formation de la pastille « Composition » coupée sur 2 lignes (« 4-4-/2 », « 4-2-/3-1 »), même avec un nom de club long (Anderlecht, Fenerbahçe SK)
- never: sur un match à venir, une composition non « Confirmé » par 365scores sans l'étiquette « Composition probable » ; un numéro de maillot « 0 » (titulaire ou banc)
- shows: sur un match à venir, un numéro de maillot sur chaque titulaire et chaque remplaçant des deux compositions, y compris quand 365scores envoie 0 (reprise du numéro des 5 derniers matchs du club, le plus récent d'abord, L133) — tolérance : un joueur absent de ces 5 matchs (recrue, blessé de longue durée) peut rester sans numéro
- shows: sur un match de Ligue 1 à venir à plus de 14 jours dont l'heure est fixée côté `/api/season-matches` (`timeConfirmed` vrai, ex. Lyon – Angers du 31/10 à J+14,3), l'en-tête affiche l'heure et non « Horaire à confirmer » : `timeConfirmed` de `/api/live-match/<gameId>/stats` égale celui du même match dans `/api/season-matches` (L170)
- shows: même égalité hors Ligue 1 : un match de Ligue Europa, de Ligue des champions ou de Coupe de France à plus de 14 jours (ex. Lyon – Lillestrom, Ligue Europa, jeu. 26/11) a `timeConfirmed` vrai dans `/api/live-match/<gameId>/stats` comme dans `/api/season-matches` (L172)
- api: /api/live-match/<gameId>/stats

## /fixtures
- shows: tous les matchs de la saison, toutes compétitions où l'OL joue (Ligue 1, Ligue des champions et ses qualifications, Ligue Europa, coupes) : autant de lignes que /api/season-matches en renvoie (46 le 03-10) ; « Matchs listés » égal au nombre de lignes affichées, quel que soit le filtre de statut ou de compétition (au total, sans filtre) ; à 0 ligne la vue rapide est masquée (L51) et « Aucun match dans cette catégorie. » + « Afficher tous les matchs » la remplacent, sans « Matchs listés 0 » ; ce bouton rend le focus au titre « Calendrier », « Chargement des matchs… » est annoncé (role=status) ; les pastilles par compétition, dont la somme égale « Toutes »
- shows: un score sur chaque match joué ; une heure ou « Horaire à confirmer » sur chaque match à venir, jamais les deux ; un match dont l'horaire n'est pas fixé a aussi un jour de remplissage : la ligne dit « Week-end du dd/mm » (vendredi à dimanche, « du dd/mm » à l'écran) ou « Date à confirmer » (`unconfirmedDay`, L47), jamais le jour de remplissage présenté comme sûr (L73, QA L32)
- never: « Aucun match dans cette catégorie. » quand la pastille choisie annonce au moins 1 match ; une heure « 01:00 » ou « 02:00 » (minuit UTC)
- shows: sous la liste, la ligne « Heures des coups d’envoi de Ligue 1 : Football data provided by the Football-Data.org API », la mention en lien vers https://www.football-data.org/ (L267)
- shows: en haut, un bouton « S’abonner » (clavier, 44 px de haut) qui ouvre un panneau : liens « Apple Calendrier, Outlook… » (webcal://…/api/calendar.ics) et « Google Agenda », l’adresse https à copier, la phrase « Coupe de France, Ligue Europa et Ligue des champions n’y sont pas » et la mention football-data (L264)
- api: /api/season-matches
- api: /api/calendar.ics — text/calendar, Ligue 1 seule (football-data) ; 503 si football-data n’a fourni aucun match

## /news
- shows: « Chaînes YouTube recommandées » avec au moins une carte ; « À la une » avec au moins 10 liens d'articles
- never: « Erreur de chargement. » ; « Aucun article pour la source » ; sur une carte d'article, une description qui commence par le titre de la carte (Google News groupé : « Titre… 20 MinutesTitre2 Le Figaro… », L171)
- api: /api/news
- api: /api/youtube-channels

## /cups
- shows: un bloc par compétition hors Ligue 1 de /api/season-matches (Ligue Europa et Ligue des champions — qualifications : 2 onglets ; les qualifications listent 4 matchs joués avec tour, manche et score, statut Éliminé) ; chaque bloc liste ses matchs joués
- never: « Erreur de chargement des données coupes. » ; « éliminé » tant que /api/season-matches a un match à venir dans cette compétition
- api: /api/cups — may be empty when aucune coupe n'a commencé

## /map
- shows: 18 marqueurs sur la carte ; les tuiles de la carte chargées ; la légende « Aller / Retour » SOUS la carte, à toute largeur, jamais posée dessus (L195 : elle cachait le × et l'en-tête de la fiche) ; elle est donc hors de la ligne `## *` des textes sur panneau semi-transparent (pas de fond translucide à mesurer, L199)
- shows: à l'ouverture la carte est cadrée sur la France, zoom ≥ 6 à 1440 × 900 (L192) ; la molette fait défiler la page sans zoomer (`window.scrollY` change, zoom inchangé) ; un bouton « Recentrer » (en bas à gauche, après les boutons de zoom) ramène au cadrage d'ouverture
- shows: chaque club a une zone cliquable d'au moins 24 × 24 px que ne recouvre aucune autre, à 1440, 390 et 320 px (L193, L197)
- shows: la fiche d'un club s'ouvre au clavier (`role=dialog` nommé par le club, focus dedans), son bouton × est nommé « Fermer la fiche », Échap la ferme et rend le focus au marqueur du club (L195)
- shows: un clic au centre de chaque marqueur ouvre la bulle de ce club, et la bulle n'est recouverte par aucun contrôle de la carte (L73, QA L70)
- never: « Chargement de la carte… » après 8 s
- never: « Pas de match OL recensé » (ni marqueur « Pas encore joué » faute de données : tant que /api/season-matches n'a pas répondu, « Chargement de la carte… » ; en erreur, un message avec « Réessayer », L194)
- never: dans la bulle d'un club dont le match de Ligue 1 est en cours (/api/season-matches `IN_PLAY`), ce match sous « À venir » : il est sous « En direct » avec son score du côté de l'OL (« 2–1 »), ou « en direct » sans score, et n'entre pas dans le bilan V N D (L91, QA L81 09-10 : Lens 2-1 Lyon 90+6')
- shows: dans les crédits sous la carte, « Football data provided by the Football-Data.org API » en lien vers https://www.football-data.org/ (L267)
- api: /api/season-matches — lu par la carte

## /equipe-de-france
- shows: le titre « Équipe de France » ; trois blocs « Prochain match », « Derniers résultats » (5 lignes, « Domicile – Extérieur », chacune un lien [data-testid=lien-resultat-match] vers /match/<id>?matchupId=<home>-<away>-<id>, L167) et « Effectif » (Gardiens, Défenseurs, Milieux, Attaquants avec leur nombre) ; le prochain match donne toujours son jour (« Jeu. 12/11 ») puis l'heure ou « Horaire à confirmer » (« Prochain match » may show « Aucun match programmé. » [data-testid=message-aucun-match] when /api/france répond `"nextMatch":null`, entre deux fenêtres internationales : conforme, mesuré le 17-11 après France – Turquie du 15-11, L252) ; au téléphone, le bouton « Plus » actif
- never: « Impossible de charger l’équipe de France. » ; « Aucune donnée sur l’équipe de France pour le moment. » ; une heure de coup d'envoi présentée comme sûre quand elle est « à confirmer » ; « Date et horaire à confirmer » ou « Week-end du … » pour le prochain match des Bleus (le jour est connu)
- api: /api/france

## /fcnoobz
- shows: le titre « FC NOOBZ » ; 4 cartes : en tête, en pleine largeur, au-dessus des 2 tuiles « Bientôt » (Lecteur de sauvegarde FM, Histoire du club), deux tuiles liens côte à côte à 1440 px : « Jeux vidéo », lien vers /fcnoobz/jeux-video, et « Mes carrières », lien vers /fcnoobz/carrieres (signe « Voir la page → » visible sur chacune) ; les 2 tuiles « Bientôt » ne sont pas des liens ; plus de tuile « Palmarès virtuel » (remplacée par « Mes carrières », L121) ; l'image du club (L8, L123, L121)

## /fcnoobz/jeux-video
- shows: le h1 « Jeux vidéo » ; le lien « ← FC Noobz » ; 6 blocs, chacun non vide : « Dernière sortie » (Football Manager 27, « Sorti le Mar. 10/11/2026 », plateformes), « Prochaine sortie » (« Aucune sortie annoncée pour le moment. » tant que l'édition suivante n'est pas annoncée), « Éditions précédentes » (au moins une édition avec sa date), « Nouveautés de Football Manager 27 » (au moins une, titre et description), « Mises à jour » (« Mise à jour 27.1.1 », la plus récente en tête, avec date et contenu), « La série » (présentation de Football Manager) ; sous la dernière sortie, chaque nouveauté et chaque mise à jour, une ligne « Source : <site> » en lien ; la ligne « Infos vérifiées le JJ/MM/AAAA sur footballmanager.com, … Les dates peuvent changer. » (01/12/2026 le 01-12) ; scrollWidth = clientWidth à 1440 comme à 390 (L25, L123, L122)
- never: « Chargement de Football Manager… » ; « Réessayer » (état d'erreur) ; « Aucune info Football Manager pour le moment. » (état vide) ; « Date à confirmer » tant que le fichier porte une date de sortie ; « Nouveautés annoncées » ou « À venir » pour Football Manager 27, sorti (L122)
- api: /jeux-video-data/football-manager.json — fichier statique, relu à la main sur les sources en ligne (L25, L123, L122)

## /fcnoobz/carrieres
- shows: le h1 « Mes carrières » ; le lien « ← FC Noobz » ; la phrase « Parties de Football Manager : des résultats de jeu vidéo, pas de vrais matchs. » ; tant que public/fcnoobz-data/carrieres.json n'a aucune saison (cas du 25-11) : « Aucune carrière importée pour le moment. » ; dès qu'il en a : un bloc par édition (h2 « Football Manager NN », la plus récente en tête), une carte par club (nom, « N saisons · M titres »), une ligne par saison (saison, division, place « 3e » ou « Place non relevée »), et la ligne « Relevé du JJ/MM/AAAA, … » ; scrollWidth = clientWidth à 1440 comme à 390 (L121)
- never: « Chargement des carrières… » ; « Impossible de charger les carrières. » ; « Réessayer » ; un nom de joueur ou un montant (liste blanche de l'import, R7)
- api: /fcnoobz-data/carrieres.json — fichier statique, produit par l'import local (frontend/scripts/fcnoobz-import.mjs) et commité à la main (L121)

## /about
- shows: le titre « Vibe coded with Claude Code » ; les sections Frontend, Backend, Infra (titres h3, pas h2), chacune non vide ; chaque lien de « Mes autres sites » répond 2xx
- shows: la mention « Football data provided by the Football-Data.org API », en lien vers https://www.football-data.org/ (L267)

## /nouveautes
- shows: le titre « Ce qui a changé » ; au moins 5 entrées, chacune avec une date, un titre et sa capture chargée
- never: « Aucune nouveauté publiée pour l'instant. »
- api: /nouveautes-data/nouveautes.json

## /plan
- shows: le titre « Ce qui se prépare » ; les sections « En cours (n) », « Prévu (n) », « Récemment livré (n) », n égal au nombre de cartes
- never: « Aucun plan publié pour l'instant. » ; « Vérifiez la connexion, puis réessayez. »
- api: /plan-data/plan.json
