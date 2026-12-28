# MVP « Jeu d'Alessia » — tranche verticale Vicus Kitsune

## Lancer le jeu

```powershell
cd app
npm install        # une seule fois (three, vite, typescript)
npm run dev        # http://localhost:5173
```

Build de production : `npm run build` (fait `tsc --noEmit` puis `vite build` → `app/dist/`),
aperçu du build : `npm run preview`.

## Ce que contient la tranche verticale

- **Personnage** : espèce Kitsune, classe Sorcier. 3 modèles prédéfinis (Akira, Kohaku, Yuki),
  nom libre, 4 pelages, 4 robes ; aperçu 3D animé à la création.
- **Monde** : village Vicus Kitsune (pagode, 5 maisons, étal de Kenta, kiosque de Tamako, monument,
  torii, statues, lanternes, bambous, ~230 touffes d'herbe) + Bois du Grand Renard de l'autre côté
  du pont (rivière, pont vermillon, herbes-lune, buissons de baies, terrier du renardeau, souche du hibou,
  plateau du sanctuaire avec torii et 3 braseros). Caméra orthographique isométrique, rotation par paliers de 90°.
- **Rendu gravure** : shader maison (`app/src/render/engraving/engraving.ts`) — contours à l'encre
  (enveloppe inversée) + hachures en écran à 4 niveaux de ton + papier teinté + eau ondulée animée.
  Tout est procédural (aucun modèle ni texture importé).
- **Quêtes (4, jouables jusqu'au terme)** :
  1. *Les lanternes éteintes* (Ancienne Sayuri) — rallumer 3 lanternes avec Feu-follet (F).
  2. *Le remède de Hana* (Herboriste Hana) — cueillir 4 herbes-lune dans le bois après le pont.
  3. *Le renardeau craintif* (Tamako) — apprivoiser le renardeau avec 3 baies de renard.
  4. *L'éveil du sanctuaire* (Ancienne Sayuri) — éveiller 3 braseros avec le pouvoir du familier (R).
- **Boucle familier** : apprivoiser (baies) → suit le personnage → animalerie de Tamako
  (changer le pelage gratuitement, actif / inactif, vendre un inactif 12 kobans) → pouvoir en jeu (R).
  Second familier optionnel : hibou-lanterne (2 baies).
- **Économie** : kobans (récompenses de quêtes), étal de Kenta (baie 6 kobans, collier à grelot 15 kobans
  qui accélère la recharge du pouvoir du familier), sac à 28 emplacements (grille visuelle),
  herbes-lune et baies récoltables, buissons à 2 baies.
- **XP / niveaux** : 5 paliers (0, 50, 130, 260, 450), affichés dans l'en-tête du HUD.
- **Sauvegarde** : `localStorage` clé `alessia_save_v1`, écriture après chaque action, toutes les 5 s
  et sur `pagehide` ; reprise via « Reprendre la partie » ; réinitialisation via Aide → Recommencer (double confirmation).
- **Contrôles** : clic/tap sur le sol pour marcher, ZQSD/WASD/flèches, clic sur un habitant ou un objet
  pour marcher jusqu'à lui puis interagir, Espace/Entrée (Interagir), F (Feu-follet), R (Familier),
  J/I/C (Journal / Sac / Familiers), Q/E (rotation caméra), molette ou pincement à deux doigts (zoom).
  Tous les boutons du HUD sont cliquables/tactiles ; aucune fonctionnalité ne dépend du survol.

## Vérifications réelles effectuées (navigateur, 1280×720, serveur Vite de dev)

- Création : préréglages, nom, pelage, robe → partie lancée avec le personnage choisi.
- Déplacement au clic, collisions (contournement des PNJ, buissons, torii), traversée du pont à pied.
- Les 4 quêtes de bout en bout, avec relevé d'état après chaque étape (kobans, XP, niveau, inventaire,
  drapeaux de quête et d'objets) ; fin : « Toutes les quêtes sont terminées », Niv. 3, 147 kobans, 240 XP.
- Boucle familier : 3 baies → renardeau suit → animalerie (pelage Argenté, inactif, actif, vente 12 kobans
  du hibou apprivoisé) ; hibou (2 baies) apprivoisé puis vendu.
- Boutique Kenta : achat du collier à grelot (15) et d'une baie (6), libellés mis à jour.
- Panneaux Journal / Sac / Familiers / Aide ; Aide → Recommencer → écran de création sans sauvegarde.
- Sauvegarde/reprise : rechargement du navigateur → « Reprendre la partie » restaure position, quêtes,
  familier, inventaire, drapeaux.
- Tablette et téléphone : rendu vérifié à 820×1180 et 390×844 (HUD adapté, XP masqué sous 520 px) ;
  appui tactile et pincement simulés par événements `PointerEvent` (`pointerType: "touch"`).
- Build de production : `npm run build` OK (TS 0 erreur), `dist/` servi par `vite preview` et chargé.

### Défauts trouvés pendant le playtest et corrigés

1. **Dialogue inopérant après l'ouverture de la boutique ou de l'animalerie** depuis un dialogue :
   le panneau s'ouvrait, le dialogue restait affiché dessous sans gestionnaire actif.
   → le dialogue est fermé proprement (`ui.closeDialog()`) avant d'ouvrir le panneau.
2. **Interaction en attente** : en arrivant pile sur le point d'approche, l'interaction n'était pas déclenchée ;
   en cas de blocage en route, elle restait pendante (Espace pouvait déclencher la cible à distance).
   → déclenchement à l'arrivée si la cible est à portée, effacement si le déplacement est bloqué.
3. **Appui clavier plus court qu'une image ignoré** (F, R, Espace sur une machine lente) :
   → `consumePress()` dans `controls.ts` : chaque appui physique est mémorisé jusqu'à consommation.
4. **`pagehide` re-sauvegardait après effacement de la sauvegarde** lors de « Recommencer » :
   → drapeau `resetting` pour bloquer l'écriture pendant la réinitialisation.
5. **« Reprendre la partie » sans effet** si la sauvegarde a disparu ou est illisible après l'affichage
   de l'écran de création : → bouton masqué (`ui.setContinueAvailable(false)`), l'écran de création reste actif.

### Écran de création : aperçu allégé (2026-12-23, après le MVP)

L'écran de création faisait tourner le village en continu (caméra auto-rotative + rendu plein écran
à chaque image). Refonte de ce seul écran :

- **Scène d'aperçu dédiée** (`app/src/render/app/previewStage.ts`) : fond parchemin uni, le kitsune
  seul, caméra orthographique cadrée sur sa silhouette (étendue réelle des sommets) et centrée dans
  la zone libre laissée par le panneau (à droite sur bureau, bande supérieure sur tablette/portrait).
- **Rendu à la demande** : la boucle d'animation (`createLoop`) ne démarre qu'à l'entrée en jeu ;
  en création, un seul rendu est fait au chargement, puis uniquement au changement de préréglage,
  de pelage ou de robe, au redimensionnement et au retour d'onglet. Personnage figé (aucune animation).
- Le village, les quêtes, les personnages et le reste du jeu sont inchangés.

Mesure CPU en Chrome headless 159 (`--headless=new`, 1280×720, `vite preview`, profil neuf, page en
écran de création, échantillon 10 s après 7 s de stabilisation, machine 4 cœurs) :

| Indicateur | Avant | Après |
| --- | --- | --- |
| Thread principal de la page (`Performance.getMetrics` → `TaskDuration`) | 1,198 s / 10 s (11,8 % d'un cœur) | 0,003 s / 10 s (0,0 %) |
| Processus renderer + GPU (`Get-Process`, `TotalProcessorTime`) | 1,78 s / 11,9 s (15,0 % d'un cœur) | 0,20 s / 11,5 s (1,8 %) |
| Rendus de l'aperçu en 10 s au repos (`previewRenders`) | boucle continue (~30 images/s) | 1 (aucun nouveau rendu) |

Le total de l'instance Chrome (processus navigateur + services) reste dominé par l'activité de fond
de Chrome headless, mesurée au même niveau sur une page vide (`about:blank` : ~37 % d'un cœur).

Vérifié en headless : `previewRenders` passe de 1 à 2 (pelage « Nuit »), 3 (robe « Indigo »), 4 et 5
(simulations 390×844 puis 820×1180) ; « Commencer l'aventure » repasse en mode `playing`, le
personnage créé (pelage/robe choisis) apparaît dans le village et la scène se rend de nouveau.
Non vérifié : confort de jeu sur GPU logiciel, et le rendu de la version dev (`npm run dev`) — seule
la version de production (`npm run build` + `vite preview`) a été mesurée.

### Message de bienvenue : validation explicite (2026-12-23, après le MVP)

Le message de bienvenue du début de partie (« Bienvenue à Vicus Kitsune », auparavant un `ui.banner`
effacé au bout de 4,6 s) reste désormais affiché jusqu'à une validation explicite :

- **Carte modale** `#welcome-layer` (voile sombre + carte parchemin) avec un bouton « Commencer »
  (50 px de haut, pleine largeur de la carte) ; `aria-modal`, titre et texte liés, focus placé sur le
  bouton à l'affichage, `#hud` rendu `inert` pendant l'attente.
- **Validation uniquement par le bouton** : clic, appui tactile, ou Entrée/Espace quand il a le focus.
  Un clic sur le voile ou sur le sol, une touche de déplacement (W, flèches), J/I/C/Espace/F/R et même
  un clic sur un bouton du HUD ne ferment pas le message ; `openPanel` et `openDialog` sont bloqués
  tant qu'il est ouvert (`welcomeOpen()` entre dans `anyOverlayOpen()`).
- **Le jeu attend** cette validation : déplacement, interaction, sort et familier sont suspendus
  (`handleHotkeys` sort tôt, `stepPlayer` sauté) ; le village continue simplement son rendu derrière
  le voile. Après validation, `controls.flushPresses()` évite qu'un Entrée/Space de validation ne
  déclenche une action de jeu.
- Les bandeaux transitoires (`ui.banner` : nouveau familier, quête terminée, fin d'aventure)
  gardent leur minuterie et leur style (non modifiés). « Reprendre la partie » n'affiche pas le
  message.
- Fichiers : `app/index.html` (`#welcome-layer`), `app/src/style.css` (`.welcome-*`),
  `app/src/ui/ui.ts` (`showWelcome`/`hideWelcome`/`welcomeOpen`, `welcomeAck`),
  `app/src/game.ts` (`startNewGame`, `handleHotkeys`, `ui.bind`).

Vérifié en Chrome headless 159 (`--headless=new`, build de production servi en `vite preview` sur
127.0.0.1:5180, pilotage CDP, viewport 1280×720 puis 390×844 et 820×1180) :

- Message affiché après « Commencer l'aventure » (titre, texte, bouton, focus sur le bouton) ;
  toujours ouvert et visible après 10,3 s puis 13,5 s d'attente (ancien délai : 4,6 s).
- Refus des validations implicites : clics souris sur le sol, dans le coin HUD et sur le voile ;
  touche W maintenue 0,7 s ; touche J ; clic forcé sur le bouton Journal ; touche F → message
  toujours ouvert, position du joueur inchangée (0 ; 6,5), aucun panneau ouvert.
- Validation réelle : clic souris sur « Commencer » → message fermé, couche masquée, aucun
  panneau/dialogue ; W déplace alors le personnage (3,88 u). Validation clavier Entrée → message
  fermé, aucun dialogue déclenché, position inchangée. Validation tactile (390×844) → message fermé.
- Lisibilité : carte et bouton entièrement dans le viewport en 1280×720, 820×1180 et 390×844,
  aucun débordement horizontal, bouton de 50 px ; voile et carte centrés, HUD visible mais assombri
  et inactif pendant l'attente.
- Régression : le journal s'ouvre par J et se ferme par Échap après validation ; les bandeaux
  transitoires (`ui.banner`) s'effacent toujours seuls ; « Reprendre la partie » recharge la partie
  sans afficher le message.

Non vérifié : confort de lecture sur appareils physiques (captures headless uniquement), et la
navigation au clavier au-delà de Tab/Entrée (pas de piège à focus explicite en dehors du HUD inerte).

### Bandeau HUD stable, sauvegarde conditionnelle et menu Paramètres (2026-12-23, après le MVP)

Trois demandes de Bruno après son test du HUD (le libellé « Sauvegarde auto » qui passait à
« Sauvegardé » élargissait le bandeau et faisait passer les kobans à la ligne) :

1. **Bandeau d'information à dimensions fixes** (`app/src/style.css`, `#hud-header`) :
   largeur `min(560px, calc(100% - 20px))`, hauteur 54 px, `flex-wrap: nowrap`,
   `overflow: hidden`. La zone identité prend l'espace restant (`flex: 1`, `min-width: 0`) ;
   le nom et le sous-titre restent sur une ligne avec ellipse. Largeurs réservées : barre d'XP
   112 px + texte XP 80 px (`tabular-nums`), pastille kobans 130 px centrée (`tabular-nums`).
   En ≤ 900 px ou portrait : bandeau pleine largeur (marges 8 px), hauteur 50 px ; sous 520 px :
   barre d'XP masquée et boutons du menu compactés (padding 11 px, 12,5 px) pour tenir sur une
   seule ligne, carte de quête décalée à 130 px.
2. **Sauvegarde uniquement si l'état a changé** (`app/src/game.ts`) : `snapshotOfState` (JSON de
   l'état sans le temps de jeu) ; `save(force)` n'écrit que si l'empreinte diffère de la dernière
   sauvegarde (ou si `force`). La reprise (`continueSavedGame`) amorce l'empreinte et
   `lastSavedAt` depuis la sauvegarde existante sans écrire. L'autosave toutes les 5 s,
   `pagehide` et `visibilitychange` appellent toujours `save()` (donc conditionnel) ; le bouton
   « Sauvegarder » force l'écriture. `savedAtOf()` ajouté dans `app/src/simulation/state.ts`.
3. **Menu « Paramètres »** (`app/index.html`, `app/src/ui/ui.ts`, `app/src/style.css`) : le
   libellé de sauvegarde quitte le HUD. Le bouton « Aide » est remplacé par « Paramètres »
   (`#btn-settings`, touches J, I, C, P) ; un panneau unique regroupe trois sections autonomes
   (`addSection`) : **Sauvegarde** (statut « Sauvegarde auto : HH:MM:SS » ou « Sauvegarde
   manuelle : HH:MM:SS », date `JJ/MM HH:MM:SS` si un autre jour, bouton « Sauvegarder »),
   **Aide et commandes** (grille existante, liste des menus mise à jour), **Partie** (bouton
   « Recommencer la partie » avec la double confirmation existante, état armé remis à zéro à
   chaque ouverture/fermeture). Aucune section Sons/Musiques vide ; la structure en sections
   permet d'en ajouter une sans retoucher la mise en page.

Vérifié en Chrome headless 159 (`--headless=new`, build de production servi en `vite preview`
sur 127.0.0.1:5180, pilotage CDP, viewport exact par émulation 1280×720, 820×1180 et 390×844) :

- **Bandeau** : toujours 560×54 px à (10 ; 10), `scrollWidth = clientWidth = 556`,
  `scrollHeight = clientHeight = 50` pour un nom court (« Akira »), après déplacement, avec un
  nom long (« MaximilienneKits », tronqué par ellipse, largeur du bloc identité 133 px), avec
  des valeurs extrêmes (Niv. 5, « Niveau max », « Kobans : 123456 ») et avec un nom long saisi
  depuis l'écran de création. Les rectangles des enfants (identité, XP, kobans) sont identiques
  dans les cinq cas ; sous-titre et montant de kobans non tronqués (zooms 24 et 25).
  Téléphone 390×844 : bandeau 374×50 px, nom long non tronqué, barre d'XP masquée, menu sur une
  seule ligne (quatre boutons à y = 74, bas à 122), carte de quête à y = 130 sans chevauchement.
- **Sauvegarde conditionnelle** (deux compteurs concordants : `__alessia.saveWrites()` et un
  espion sur `Storage.prototype.setItem` pour la clé `alessia_save_v1`) : partie neuve 1
  écriture ; 12 s sans rien faire → 1 ; déplacement W 1,1 s puis 6,8 s → 3 (écriture en cours de
  route et à l'arrêt) ; 10 s sans rien faire → 3 ; clic « Sauvegarder » → 4 (`manual`) ;
  cueillette réelle (`interactWithId('bush_0')`, baies 1 → 3) → 5 (`auto`) ; 10 s sans rien
  faire → 5 ; `pagehide` après un déplacement → 5 → 6, avec la position courante enregistrée ;
  rechargement puis « Reprendre la partie » → 0 écriture, `savedAt` inchangé, baies 3, position
  (-7,279 ; -0,779), 10,5 s sans rien faire → 0.
- **Menu Paramètres** : ouvert par la touche P, par Tab ×5 puis Entrée sur `#btn-settings`, par
  clic souris, et par tactile en 820×1180 et 390×844. Desktop 1280×720 : panneau (310 ; 76)
  660×567,9 entièrement dans le viewport, trois sections dans l'ordre, deux boutons de 50 px,
  aucun texte son/musique, pas de débordement horizontal. Le passage de « Sauvegarde auto :
  HH:MM:SS » à « Sauvegarde manuelle : HH:MM:SS » laisse panneau, sections, statut (hauteur
  18,89 px) et boutons strictement identiques. Tablette 820×1180 : bouton du HUD 116×48,
  sauvegarde et fermeture tactiles OK. Téléphone 390×844 : panneau (14 ; 59,1) 362×725,8 dans
  le viewport, corps défilant (715 > 659), grille d'aide sur une colonne (322 px), boutons
  322×50 dans le viewport, sauvegarde et fermeture tactiles OK.
- **Double confirmation** : premier clic → « Confirmer : effacer la sauvegarde et recommencer »
  (`btn-danger is-armed`) ; Échap puis réouverture → texte revenu à « Recommencer la partie » ;
  nouvel armement puis confirmation → rechargement, écran de création, clé `alessia_save_v1`
  supprimée, bouton « Reprendre » masqué.

Non vérifié : confort sur appareil physique (tactile simulé), et l'ajout d'une section
Sons/Musiques (structure seulement en place, aucun contenu audio dans le MVP).

### Style pastel sans hachures (2026-12-23, après retour du testeur)

Retour du testeur cible (enfant de 10-12 ans) via Bruno : l'effet hachuré et les couleurs ne
lui plaisent pas. Demande : supprimer toute hachure, passer à une palette pastel douce mais
lumineuse et vivante ; conserver les contours à l'encre, le fond parchemin, la lisibilité de
l'interface, toute la logique de jeu, l'écran de création (aperçu statique), le message de
bienvenue, le menu Paramètres et la taille du bandeau.

**Shader (`app/src/render/engraving/engraving.ts`)**
- `hatch()`, `stroke()`, `waterInk()` et l'uniforme `uHatchScale` sont supprimés : plus aucune
  ligne ni motif hachuré n'est calculé (surfaces, terrain, eau).
- Surfaces : teinte pastel (par sommet ou uniforme) mélangée au parchemin
  (`colorMix = uPaperAmount * 0.35 + 0.82`), puis deux tons doux par
  `smoothstep(0.18, 0.82, lumière)` : ombre pastel froide (multiplication ~`0.68 ; 0.66 ; 0.88`,
  plus 10 % de papier lilas) et lumière chaude (+18 % de blanc chaud). La lumière garde
  `ndl * 0.5 + 0.5`, le renfort de volume sur les silhouettes de biais (`rim`) et la variation
  douce au sol (`groundNoise`). Grain de papier résiduel ±2 %.
- Eau : deux ondes sinusoïdales lentes font varier la teinte entre bleu soutenu et bleu clair
  (`uPattern = 1`), sans aucun trait.
- Lanternes et flammes : `uEmissive` mélange vers une lueur chaude (1,0 ; 0,92 ; 0,66).
  `uShade` (ex-`uLineStrength`) règle la profondeur de l'ombre douce.
- Contours : enveloppe inversée à l'encre inchangée (`#241a12`).

**Ombres portées (`app/src/render/characters/kitsune.ts`)**
- `createBlobShadow` n'utilise plus le matériau gravé : disque translucide uni à dégradé radial
  lisse (canvas 128 px, alpha 1 → 0), lilas `#6e679c`, opacité 0,62, sans motif, à y = 0,055
  (au-dessus des sentiers). Rayon 0,72 pour les kitsunes ; 0,42 / 0,38 pour les familiers
  (mis à l'échelle par leur groupe).

**Palette (`app/src/palette.ts`, nouveau)** — toutes les couleurs 3D et de personnage y sont
centralisées, importées par `buildWorld.ts`, `dynamic.ts`, `kitsune.ts`, `familiers.ts`,
`worldData.ts` et `state.ts` (plus aucun littéral hexadécimal hors palette dans ces fichiers) :

| Usage | Valeurs |
| --- | --- |
| Encre / papier (inchangés) | `#241a12` / `#efe5cf` |
| Toits | corail `#f79a8f`, pêche `#fbb98f` / `#fdc9a0`, rose `#fa9fa6`, menthe `#9fe3c9` |
| Murs | crème `#fff4e2`, rose pâle `#ffeef2`, beurre `#fff7d9`, pêche `#ffefe0` |
| Pierre / bois / porte | `#e1dcf2` / `#c9c2e3`, `#edc5a0` / `#a98a7a`, `#b58e82` |
| Torii / accents | `#fa8d99`, `#dc8598` |
| Feuillages | `#b3e696`, `#c8f0ae`, `#98e0cf` (pins), `#ffbdd6` (cerisiers), bambous `#a2e59c` / `#b3ebb0` / `#c7f2bc` |
| Rochers / montagnes | `#cbc4e6` / `#dad4f0` / `#b4add6`, `#c6cdf5` / `#bfc8f2` / `#cfd2f7` / `#c3cbf4` |
| Eau | `#9bd6f5` (reflets éclaircis vers `#c4efff`) |
| Sol et chemins | `#f7f0e1`, place `#f9ecd6`, anneau `#f4dcc4`, sentier `#f9ead0` / bord `#efd9bd`, clairière `#f7ead6` |
| Pelages | roux `#ffb37a`, argenté `#eef1f9`, ambré `#ffd48a`, nuit `#9f96d6` |
| Robes / ceinture | vermillon `#ff8a80`, indigo `#8fb7f5`, prune `#c795e6`, mousse `#96da9e`, or `#ffe08a` |
| PNJ | Sayuri `#f6efe4` / `#e79aae`, Kenta `#ffb37a` / `#8fb7f5`, Hana `#ffd48a` / `#96da9e`, Tamako `#eea87f` / `#f6c88f`, Taro `#ffd48a` / `#f5a18f`, Ren `#b3b6d6` / `#93c2cf` |
| Familiers | renardeau (pelages ci-dessus), hibou ocre `#f6d5a4` / neige `#fbf7ee` / nuit `#b0a9d8` ; plumage `#f3d2a4`, ventre `#fff3dd`, disques `#fff8ec`, bec `#f4ac7e`, grelot `#f8dd93` |
| Objets | lanterne allumée `#ffefb0`, brasero `#bfb0c9` / `#c9b7c4` / `#d8c6d0`, braises `#e8a29a`, flammes `#ffe6a3` / `#ffc98a`, baies `#f58f8f`, herbes `#9fd6ae` / `#b3e3bc` |
| Fleurs / herbes | `#ff9fb0`, `#ffe07a`, `#f7c4e6`, tiges `#9ccfa0` |

**Interface** : `style.css` inchangé (même empreinte de build) ; panneaux, boutons, bandeau,
menu Paramètres et écran de création gardent leur style. Seules les pastilles de l'écran de
création et l'avatar du HUD reflètent les nouvelles couleurs, car elles lisent les couleurs du
personnage définies dans `state.ts`.

**Vérifié** (Chrome headless 159, `--headless=new`, build de production `vite preview` sur
127.0.0.1:5181, pilotage CDP, viewport exact par émulation, profils neufs) :
- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 7,90 kB,
  `assets/index-BXH48MIo.css` 16,57 kB inchangé, `assets/index-BK90Twnb.js` 650,00 kB).
- Captures avant (build hachuré) et après (build final) : écran de création, village avec le
  personnage, personnage zoomé (molette ×6), bois (téléportation -12,4 ; -25,4 près du terrier
  et du renardeau) en 1280×720, 820×1180 et 390×844 (26 à 49). Les 12 captures « après » ont
  été relues : aucune hachure visible, ni sur les modèles, ni sur le sol, ni sur l'eau, ni dans
  les ombres ; ombres portées douces et lisibles ; palette pastel homogène ; interface et
  bandeau inchangés. En complément : 50 (lanternes allumées, lueur chaude pastel) et 51 (début
  de partie après quête acceptée et première lanterne allumée).
- Test de jeu réel sur le build final (`smoke-play.mjs`) : écran de création (aperçu rendu une
  fois), démarrage, message de bienvenue affiché puis validé, mode `playing` ; touche W
  maintenue 0,9 s → déplacement de 4,89 u ; dialogue de l'Ancienne Sayuri ouvert, option
  « J'accepte : « Les lanternes éteintes » » → `quests.q1 = active` ; journal (J) ouvert et
  fermé par Échap ; Paramètres (P) ouvert (« Sauvegarde auto : 23:44:36 ») et fermé par Échap ;
  cueillette réelle d'un buisson → baies 1 → 3 et +1 écriture de sauvegarde ; Feu-follet (F)
  près de la pagode → lanterne 0 allumée et +1 écriture. Seule erreur console : `favicon.ico`
  en 404 (préexistante, sans rapport).

Non vérifié : rendu des braseros allumés et d'un familier apprivoisé en capture (teintes
définies dans la palette et le shader, non capturées en jeu), confort réel sur appareils
physiques et performance chiffrée (le shader fait moins de calculs par pixel qu'avant, non
mesuré).

### Hachures légères sur rendu pastel (2026-12-24, demande de Bruno)

Contexte : après la suppression des hachures, la perspective se lit moins bien. Bruno demande de
réintroduire des hachures nettement moins denses que dans la première version, sur les modèles,
le sol et les ombres portées, sans revenir au style dense refusé par le testeur cible ni salir les
aplats pastel. Palette, contours à l'encre, ombres douces, interface et logique de jeu inchangés.

**Ce qui change**

- `app/src/render/engraving/engraving.ts` (fragment shader) :
  - nouveaux uniformes `uHatch`, `uGroundHatch`, `uPixelRatio` (déclaré dans le fragment), fonction
    `hatchStroke` anti-aliasée ;
  - hachures d'ombre en espace écran : trait principal à 45° **espacé de 10 px CSS** (`HATCH_SPACING`,
    multiplié par le DPR), largeur `HATCH_WIDTH = 0,065` (≈ 1,3 px CSS), présent seulement quand la
    lumière descend sous 0,60 (fondu 0,60 → 0,34) donc sur les faces ombrées uniquement ;
  - second trait croisé **espacé de 15 px CSS**, limité aux ombres les plus profondes (fondu
    0,40 → 0,22, force × 0,6) : jamais de quadrillage sur les faces éclairées ;
  - encre adoucie : `mix(col, uInk, 0.55)` puis mélange × 0,42 → le trait reste teinté par le
    pastel, jamais noir ;
  - hachures atténuées par `uEmissive` (lanternes allumées, flamme) ; l'eau (`pattern: "water"`)
    n'est jamais hachurée ;
  - lignes de sol : une seule famille de lignes parallèles à l'axe Z monde, **écart 0,95 u**
    (`vWorldPos.x / 0.95`), largeur ≈ 1,3 px adaptée par `fwidth`, force `uGroundHatch` (0,55 sur
    le sol), renforcées sur les tons sombres (sentiers) et légèrement modulées par le bruit de sol ;
  - options `hatch` (défaut 1) et `groundHatch` (défaut 0) dans `EngravingMaterialOptions`.
- `app/src/render/world/buildWorld.ts` : sol → `groundHatch: 0.55`.
- `app/src/render/world/dynamic.ts` : flamme du brasero → `hatch: 0`.
- `app/src/render/characters/kitsune.ts` : `getShadowTexture` conserve le dégradé radial, le rayon
  et l'opacité (0,62) et ajoute dans la texture 128 px des hachures diagonales à 45° (espacement
  13 px de texture, trait 1,5 px, encre lilas `rgba(54, 48, 86, 0.72)` en `source-atop`).
- Inchangés : `app/src/palette.ts`, matériaux d'encre des contours, `style.css`
  (`assets/index-BXH48MIo.css` 16,57 kB, même empreinte), écran de création, message de bienvenue,
  menu Paramètres, logique de jeu.

**Vérifié** (Chrome headless 159, `--headless=new`, `vite preview` sur 127.0.0.1:5181, viewports
exacts par émulation, profils neufs) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 7,90 kB,
  `assets/index-BXH48MIo.css` 16,57 kB, `assets/index-B-gL4RgB.js` 652,40 kB).
- Comparaison sans hachures (52 à 60, build pastel précédent) / avec hachures légères (61 à 69,
  build final) : village, personnage zoomé (molette ×6) et bois (téléportation -12,4 ; -25,4) en
  1280×720, 820×1180 et 390×844. Relecture : hachures fines visibles sur les faces ombrées des
  toits, murs, pont, statues et personnages, sur le sol (lignes espacées) et dans les ombres
  portées (surtout visibles à l'écran de création et autour des personnages) ; les aplats éclairés
  restent propres, la palette pastel et les contours sont intacts ; aucun quadrillage dense.
  Compléments : 70 (création 1280×720, hachures visibles sur la grande robe), 71 (lanternes
  allumées : zones émissives non hachurées) et 72 (début de partie réel).
- Test de jeu réel (`smoke-play.mjs`) sur le build final : création OK (aperçu rendu une fois),
  bienvenue affichée puis validée, mode `playing` ; W maintenu 0,9 s → 5,07 u parcourus ; dialogue
  de l'Ancienne Sayuri (« Ancienne Sayuri · Ancienne du village »), acceptation → `quests.q1 =
  active` ; journal (J) ouvert/fermé par Échap ; Paramètres (P) ouvert (« Sauvegarde auto :
  01:03:38 ») puis fermé par Échap ; buisson récolté → baies 1 → 3 et +1 écriture ; Feu-follet (F)
  → lanterne 0 allumée et +1 écriture. Seule erreur console : `favicon.ico` en 404 (préexistante).

Non vérifié : braseros allumés et familier apprivoisé en capture, performance chiffrée, rendu sur
tablette physique, relecture des captures tablette/téléphone par Bruno ou le testeur.

### Habillage du personnage : rotation, tenues, couleurs, accessoires, garde-robe (2026-12-24, demande de Bruno)

Contexte : extension de l'écran de création en jeu d'habillage. Bruno demande 9 points : rotation du
personnage pilotée par le joueur (sans rotation automatique), plusieurs couvre-chefs, couleur des
yeux (pastilles + sélecteur libre), plusieurs vêtements et formes de corps, caractéristiques kitsune
(queues, oreilles), couleurs (pelage, vêtement, ceinture/col, yeux), accessoires cohérents avec
l'univers (sans objets modernes), bouton « Au hasard », et une garde-robe pour enregistrer et porter
plusieurs tenues en création comme en jeu. Contraintes : apparence conservée en jeu et sauvegardée,
anciennes sauvegardes toujours chargeables, palette pastel, contours et hachures inchangés,
interface, écran de bienvenue, menu Paramètres et logique de jeu intacts, chaque option accessible
souris/clavier/tactile sans survol, utilisable en 1280×720 et 820×1180.

**Ce qui change**

- `app/src/simulation/state.ts` : types et listes `HAT_CHOICES` (6), `OUTFIT_CHOICES` (5),
  `BODY_CHOICES` (4), `TAIL_CHOICES` (4), `EARS_CHOICES` (4), `ACCESSORY_CHOICES` (6),
  `EYE_CHOICES` (4), `SASH_CHOICES` (4), `DEFAULT_APPEARANCE` (ancien look du joueur : bandeau, robe,
  aucun accessoire, standard, queue simple, oreilles droites, œil Encre) ; `OutfitLook` (10 champs :
  fur, robe, sash, eye, hat, outfit, accessory, body, tail, ears) ; les 3 presets (Akira, Kohaku,
  Yuki) varient désormais sur ces 10 champs. `normalizeCharacter(raw, fallback)` valide chaque id et
  chaque couleur hex et complète les champs absents ; `lookOfCharacter` ; `applyLookToCharacter` ne
  recopie que les 10 champs d'apparence (nom et identifiant conservés, `preset` → `custom`).
  `normalizeState` replie l'apparence manquante sur le preset par défaut complet (corrige un crash
  sur ancienne sauvegarde dans `updateColorUI`). Garde-robe : clé dédiée `alessia_wardrobe_v1`,
  `MAX_WARDROBE = 8`, `loadWardrobe` / `addWardrobeEntry` (nom auto « Tenue N », `null` si pleine) /
  `removeWardrobeEntry`. Version de sauvegarde inchangée (1).
- `app/src/render/characters/kitsune.ts` (réécrit) : `BODY_METRICS` (largeur, galbe, hauteur, tête) ;
  `buildBodyBatch` paramétré par silhouette, vêtement (haori à manches larges et pans, cape à
  cylindre partiel dos et agrafe, armure à plastron, épaulettes, lames de jupe et emblème, tunique
  courte à jambes visibles), ceinture et col colorés, yeux teintés (iris de la couleur choisie,
  pupille à l'encre, reflet pâle), 4 oreilles (droites, longues, tombantes, rondes), 6 couvre-chefs,
  6 accessoires (lanterne à la ceinture, collier à grelot, bâton de feu-follet tenu en main, sac de
  cueillette avec baies et herbe-lune, masque de renard porté sur le côté de la tête) ; ombre portée
  ajustée à la largeur du corps ; hachures et contours inchangés. Le champ `tails` reste utilisé par
  les PNJ.
- `app/src/render/app/previewStage.ts` : `setYaw(offset)` / `getYaw()` — offset ajouté à
  `CHARACTER_YAW` pour la seule scène d'aperçu (0 = de face).
- `app/index.html` : panneau de création refondu — barre `.creation-toolbar` (boutons ⟲/⟳, indication
  de glisser, bouton « Au hasard »), 4 blocs de couleur (pelage, vêtement, ceinture/col, yeux) avec
  4 pastilles + `<details>` « Couleur libre (H · S · L) » (3 curseurs, aperçu, code hex),
  grilles d'options (couvre-chef, vêtement, accessoire, silhouette, queue, oreilles), bloc
  Garde-robe. HUD, bienvenue, dialogue, journal, Paramètres inchangés.
- `app/src/ui/ui.ts` : conversions hex ↔ RVB ↔ TSL ; `colorControls` (pastilles + curseurs,
  `updateColorUI`), `choiceGroups` (`buildChoices` / `updateChoices`), `markCustom`, presets,
  rotation (`rotatePreview`), « Au hasard » (`randomFrom` / `randomColor` : 10 attributs tirés dans
  les listes de défaut, le nom est conservé), garde-robe en création (enregistrer, porter, supprimer)
  et section « Garde-robe » dans Paramètres (« Enregistrer la tenue actuelle », pastilles de couleur,
  Porter, Supprimer) ; `showCreation` / `hideCreation` basculent `body.creation-mode`.
- `app/src/game.ts` : `buildPlayerRig` transmet les 10 champs ; rotation par glisser du pointeur sur
  le canvas en création (un seul pointeur suivi, `dx × 0,012` rad, un rendu par mouvement), par
  clavier (←/Q = −π/12, →/E = +π/12, ignoré dans les champs de saisie) et par les boutons (±π/6) ;
  aucun rendu continu ni `requestAnimationFrame` en création. `wearOutfit` applique la tenue,
  reconstruit le rig en place, rafraîchit l'interface, sauvegarde et affiche « Tenue portée ! ».
  Débogage : `previewYaw()`, `setPreviewYaw()`, `wardrobe()`.
- `app/src/style.css` : styles de la barre d'outils, des blocs de couleur, des curseurs, des
  pastilles, des grilles d'options et de la garde-robe ; `cursor: grab` sur l'aperçu en création.

**Options disponibles**

| Catégorie | Nombre | Détail |
| --- | --- | --- |
| Couvre-chefs | 6 | Aucun, Bandeau, Kasa, Chapeau pointu, Casque, Couronne |
| Vêtements | 5 | Robe, Haori, Cape, Armure, Tunique |
| Silhouettes | 4 | Svelte, Standard, Rond, Grand |
| Queues | 4 | Simple, Double, Triple, Panache |
| Oreilles | 4 | Droites, Longues, Tombantes, Rondes |
| Accessoires | 6 | Aucun, Lanterne à la ceinture, Collier à grelot, Bâton de feu-follet, Sac de cueillette, Masque de renard |
| Couleurs | 4 familles × (4 pastilles + libre) | Pelage (Roux, Argenté, Ambré, Nuit), vêtement (Vermillon, Indigo, Prune, Mousse), ceinture et col (Or, Crème, Rose, Sarcelle), yeux (Encre `#241a12`, Ambre `#d99a3d`, Émeraude `#3fa37a`, Azur `#4a86d8`) ; chaque famille accepte en plus toute teinte TSL (0–360 / 0–100 / 0–100) |

Les accessoires sont choisis dans l'univers du jeu (village de kitsune, lanternes, feu-follet,
récolte) : aucun objet moderne. Les 4 familles de couleurs pilotent : le pelage (corps, oreilles,
queues), le vêtement principal (robe, haori, cape, armure, tunique), la ceinture et le col (ceinture,
bandeau, revers, col, emblèmes et liens des accessoires), les yeux (iris).

**Vérifié** (Chrome headless 159, `--headless=new`, `vite preview` sur 127.0.0.1:5182, port libre
choisi car 5173 occupé par un autre projet, profils neufs, machine 4 cœurs) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 14,17 kB,
  `assets/index-CKbJQ3uq.css` 18,72 kB, `assets/index-DWk93Bjj.js` 668,91 kB).
- Harnais création 1280×720 : au repos `previewRenders = 1` (aucun rendu continu). Glisser souris :
  yaw 0 → 1,44 rad, rendus 1 → 11 uniquement pendant le glissement. Clavier : 3 × ← = −0,785 rad,
  → = +0,262 rad. Boutons : ±0,524 rad (±30°). Chaque option cliquée à la souris et sélectionnée :
  6 couvre-chefs, 5 vêtements, 4 silhouettes, 4 queues, 4 oreilles, 6 accessoires. Yeux : curseurs
  → `#8C3CDD` (aucune pastille cochée) ; 4 pastilles OK. Couleurs libres : pelage `#90DFBE`,
  vêtement `#A18BE4`, ceinture `#F0834C`, œil Azur. « Au hasard » : 2 tirages, 10 attributs sur 10
  changés à chaque fois, nom conservé. Garde-robe en création : « Tenue 1 » enregistrée puis
  « Porter » restaure exactement la même tenue. Tenue finale (casque, armure, lanterne, rond, triple,
  longues, œil Azur, robe prune, ceinture rose, pelage roux) : `state.character` en jeu et sauvegarde
  `alessia_save_v1` identiques (10/10), nom « Akira ». En jeu, Paramètres (P) : enregistre
  « Tenue 2 » → [Tenue 1, Tenue 2] ; « Porter » Tenue 1 change couvre-chef, accessoire, silhouette et
  queue, nom conservé, sauvegarde réécrite. Ancienne sauvegarde ({name, preset, fur, robe, sash}
  seulement) : écran de création avec les défauts (bandeau, robe, aucun, standard, simple, droites,
  œil Encre), « Reprendre la partie » → mode `playing`, nom « Ancien ». Seule erreur console :
  `favicon.ico` 404 (préexistante).
- Harnais tablette 820×1180 (tactile simulé CDP) : panneau de création entièrement dans le viewport
  (800×850, défilement interne 1500 px, pas de débordement horizontal), boutons 44–50 px. Rotation au
  doigt : yaw 0 → 2,16 rad, rendus 2 → 14 (rendu initial + redimensionnement d'émulation + doigt).
  Appuis tactiles : accessoire bâton, vêtement cape, pastille Émeraude puis curseurs → `#288CBD`,
  « Tenue 1 » enregistrée, « Au hasard » 10/10 attributs changés, démarrage tactile → bienvenue →
  `playing`, Paramètres → garde-robe → « Porter » Tenue 1 → personnage changé, nom conservé,
  fermeture OK.
- Mesure CPU au repos, écran de création, build final (10 s après 7 s de stabilisation) :

  | Mesure | Avant la refonte (2026-12-23) | Après habillage (2026-12-24) |
  | --- | --- | --- |
  | Thread principal de la page (`TaskDuration`) | 0,003 s / 10 s | 0,001 s / 10 s (0 script, 0 mise en page) |
  | Processus renderer + GPU (`TotalProcessorTime`) | 0,20 s / 11,5 s (1,8 % d'un cœur) | 0,00 s / 10,29 s (0,0 %) |
  | Rendus de l'aperçu en 10 s au repos (`previewRenders`) | 1 | 1 |

  (Les processus `browser` et `utility` de Chrome headless ont consommé respectivement 2,62 s et
  1,27 s sur la même fenêtre ; ils n'exécutent pas la page.)
- Test de jeu réel (`smoke-play.mjs`) sur le build final : création OK (aperçu rendu une fois),
  bienvenue validée, mode `playing` ; W maintenu 0,9 s → 5,06 u ; dialogue de l'Ancienne Sayuri,
  acceptation → `quests.q1 = active` ; journal ouvert/fermé par Échap ; Paramètres ouverts
  (« Sauvegarde auto ») puis fermés par Échap ; buisson récolté → baies 1 → 3, +1 écriture ;
  Feu-follet (F) → lanterne 0 allumée, +1 écriture. Seule erreur console : `favicon.ico` 404.

Non vérifié : confort tactile sur tablette physique (tactile simulé), au-delà de 2 entrées en
garde-robe (limite 8 non atteinte en test), renommage manuel d'une tenue (non prévu : noms auto
« Tenue N »), cohérence visuelle des 36 combinaisons vêtement × silhouette (captures une option à la
fois avec la tenue par défaut).

### Corrections de l'habillage : onglets, inclinaison, roue des couleurs, bâton, sac refait, masque retiré (2026-12-24, demande de Bruno)

Contexte : après essai de l'habillage livré le même jour, Bruno demande six corrections : inclinaison
avant/arrière du personnage déclenchée par le joueur (boutons, clavier, glisser éventuel) ; suppression
du masque de renard ; feu-follet du bâton posé au bout du fut ; sac de cueillette à refaire ou à
remplacer ; répartition du panneau de création en onglets sans ascenseur en 1280×720 comme en
820×1180, « Commencer l'aventure » toujours accessible ; roue des couleurs à la place des curseurs TSL,
utilisable souris, doigt et clavier, les 4 pastilles par défaut restant disponibles. Inchangés :
couvre-chefs, vêtements, silhouettes, queues, oreilles, « Au hasard », garde-robe, rendu pastel avec
contours et hachures légères, logique de jeu, interface en jeu. Au repos, l'écran de création ne doit
rien calculer.

**Ce qui change**

- `app/src/simulation/state.ts` : `AccessoryId` et `ACCESSORY_CHOICES` passent à 5 entrées (Aucun,
  Lanterne à la ceinture, Collier à grelot, Bâton de feu-follet, Sac de cueillette) ; `"masque"` est
  supprimé du type et des listes. Le preset Yuki prend `grelot` (au lieu de `masque`), Kohaku garde
  `sac`, Akira `none`. `normalizeCharacter` valide l'accessoire contre `ACCESSORY_IDS` : toute
  sauvegarde ou tenue de garde-robe qui porte `"masque"` ou une valeur inconnue retombe sur « Aucun »
  sans erreur. Version de sauvegarde (1) et clé de garde-robe `alessia_wardrobe_v1` inchangées.
- `app/src/render/characters/kitsune.ts` : branche `masque` supprimée. Bâton de feu-follet reconstruit :
  fut incliné (`lean = -0.06`), coupelle dorée et anneau au sommet du fut, feu-follet **posé dans la
  coupelle** (boule, cœur clair, pointe dans l'axe du fut) au lieu d'une flamme flottante. Sac de
  cueillette **refait et conservé** (pas remplacé) : bourse ronde beige sur la hanche droite, ourlet
  roulé, intérieur sombre, deux baies rouges et deux feuilles d'herbe-lune qui dépassent, patte en
  cuir reliée à la ceinture avec boucle dorée.
- `app/src/render/app/previewStage.ts` : `setPitch(offset)` / `getPitch()` ; orientation en `YXZ`
  (lacet puis tangage) et compensation de position pour que le pivot `(0, 0.95, 0)` reste fixe quand le
  personnage s'incline ; `setCharacter` remet position et rotation à zéro puis applique l'orientation.
- `app/src/game.ts` : `TILT_MAX = π/6` (30°), `clampTilt`, `tiltPreview(delta)` (un rendu unique,
  borné). Glisser sur l'aperçu : horizontal `dx × 0,012` rad pour le lacet, vertical `dy × 0,008` rad
  pour le tangage (tirer vers le bas = basculer vers l'avant), un seul rendu par mouvement. Clavier :
  ←/Q et →/E pour le lacet, ↑ (arrière) et ↓ (avant) pour le tangage, par pas de π/12. Débogage :
  `previewPitch()`, `setPreviewPitch()`.
- `app/index.html` : panneau de création restructuré — en-tête compact, barre d'outils à 4 boutons
  ronds (⟲ pivoter à gauche, ⟳ à droite, ▲ incliner en arrière, ▼ en avant) avec indication des gestes
  et « Au hasard » ; 5 onglets (`Modèle`, `Couleurs`, `Tenue`, `Traits`, `Garde-robe` en
  `tablist`/`tab`/`tabpanel`) ; onglet Couleurs : 4 boutons de famille avec puce de la couleur
  courante (Pelage, Vêtement, Ceinture et col, Yeux), canvas `#color-wheel` (anneau de teinte + carré
  saturation/clarté, focusable) et 4 pastilles, aperçu et code hexadécimal ; pied fixe
  `.creation-actions` (« Commencer l'aventure », « Reprendre la partie ») hors des onglets. Anciens
  blocs (`#creation-fur`…, `<details>` « Couleur libre », curseurs H/S/L) supprimés.
- `app/src/ui/ui.ts` : onglets (clic ; flèches, Home/Fin au clavier sans pivoter l'aperçu ; `hidden`
  sur les volets inactifs) ; roue des couleurs : `drawWheel()` (anneau de teinte mis en cache, carré
  saturation/clarté redessiné quand la teinte change, marqueurs anneau et carré), `wheelModeAt` /
  `applyWheelFromPointer` (anneau si le rayon atteint le bord intérieur, sinon carré), pointeur
  souris/doigt avec capture, clavier ←/→ teinte ±5° (Maj ±1°) et ↑/↓ clarté ±5 ; `applyWheelColor`
  met à jour la famille active, décoche les pastilles (`markCustom`), rafraîchit l'aperçu et redessine
  le personnage une fois ; `syncWheelFromCharacter` à chaque changement de famille, de preset, de
  pastille, « Au hasard », « Porter », ouverture ; `drawWheel` ne fait rien tant que l'onglet est masqué
  (`clientWidth === 0`) ; redessin de la roue au redimensionnement si l'onglet est actif.
- `app/src/style.css` : panneau en colonne, `height: min(calc(100% - 8px), 618px)` (610 px mesurés en
  1280×720), `overflow: hidden` ; en-tête, onglets et pied fixes, seul le volet actif défile ; onglets
  de 42 px (44 px actif, 46–48 px en tactile, 42 px compacts sous 520 px) ; familles en grille de 4 ;
  roue de 176 px (200 px en portrait ≤ 900, 150 px ≤ 520) ; pastilles en grille 2×2 ; liste de
  garde-robe défilante dans son onglet avec bouton d'enregistrement fixe ; en portrait (≤ 900 px) le
  panneau occupe le bas de l'écran (`min(62vh, …)`) et laisse la bande d'aperçu au-dessus ; styles des
  curseurs TSL supprimés.

**Options disponibles**

| Catégorie | Nombre | Détail |
| --- | --- | --- |
| Accessoires | 5 | Aucun, Lanterne à la ceinture, Collier à grelot, Bâton de feu-follet, Sac de cueillette |

Le masque de renard n'est plus proposé (5 accessoires, au lieu de 6). Le sac de cueillette est
**conservé, refait** : bourse ronde beige à la hanche droite, ourlet roulé, intérieur sombre, deux
baies et deux feuilles d'herbe-lune qui dépassent, patte en cuir à la ceinture et boucle dorée (zooms
`173-zoom-sac-cueillette.png` et `174-zoom-sac-cueillette-cote.png`). Le feu-follet du bâton est assis
dans la coupelle au sommet du fut (`172-zoom-baton-feu-follet.png`).

**Vérifié** (Chrome headless 159, `--headless=new`, `vite preview` sur 127.0.0.1:5182, profils neufs,
machine 4 cœurs) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 14,06 kB,
  `assets/index-CU2_4qCj.css` 20,80 kB, `assets/index-Bjq8tgkH.js` 673,34 kB, gzip 179,02 kB) ; le
  serveur de vérification sert ces trois fichiers, et les harnais ont tourné sur ce build.
- Harnais bureau 1280×720 (`report-fix.json`, captures 135–163) :
  - Onglets : panneau 500×610 (`clientHeight` 606 = `scrollHeight` 606), chacun des 5 volets
    `clientHeight` 321 = `scrollHeight` 321 (aucun ascenseur de panneau, de volet ni de page
    720 = 720) ; « Commencer l'aventure » à 601–651 px, visible sur les 5 onglets ; garde-robe
    240 = 240 (1 entrée). Clavier sur la tablist : → passe à Couleurs, ← revient à Modèle, lacet de
    l'aperçu inchangé.
  - Roue des couleurs : canvas 166 px ; pixels échantillonnés dans l'anneau à 0/120/240° :
    (255, 10, 10) / (10, 255, 10) / (10, 10, 255) ; carré clair en haut à droite, sombre en bas à
    gauche. Souris : anneau 28° → `#FFB87A`, puis carré (0,55 ; −0,42) → pelage `#ECAD76`, aucune
    pastille cochée (couleur libre), 2 rendus pour 2 événements. Clavier (focus `color-wheel`,
    5 × → puis ↓) → `#E9D960`, lacet et tangage inchangés. Familles : Yeux 268° + carré → `#7014D8` ;
    Vêtement 212° + carré → `#72AAEB` ; pastille Sarcelle → `#93C2CF` ; pastille Roux → `#FFB37A`.
  - Inclinaison : 3 × bouton ▼ (avant) → +0,524 rad (borne 30°), 4 × bouton ▲ (arrière) → −0,524 rad,
    retour à 0 (7 clics = 7 rendus) ; clavier ↓ → +0,262, 2 × ↑ → −0,262 ; glisser vertical de
    80 px → +0,524 (10 rendus pendant le geste, 0 rendu après, au repos). Lacet non régressé :
    glisser 120 px → +1,44 rad, boutons 0,524 rad, 2 × ← clavier −0,524 rad.
  - Accessoires : liste `["none", "lanterne", "grelot", "baton", "sac"]` (5, plus de masque), chaque
    option sélectionnée et capturée (143–149, bâton et sac aussi de côté).
  - « Au hasard » : 2 tirages, 10 attributs sur 10 changés à chaque fois, nom conservé, accessoires
    tirés : sac puis aucun. Garde-robe en création : « Tenue 1 » enregistrée, « Au hasard » change la
    tenue, « Porter » restaure exactement la même.
  - Tenue finale : pelage à la roue (anneau 140° + carré) `#86EEA9`, robe Prune `#C795E6`, ceinture Or
    `#FFE08A`, yeux Azur `#4A86D8`, bâton, kasa, tunique, grand, panache, longues, nom « Alessia »
    (capture 157). Début de partie : bienvenue validée, `playing`, `state.character` identique sur les
    11 champs, sauvegarde `alessia_save_v1` identique (captures 158, 159). Paramètres (P) :
    « Tenue 2 » enregistrée → [Tenue 1, Tenue 2] ; « Porter » Tenue 1 change 9 attributs, 1 écriture
    de sauvegarde, nom conservé, panneau fermé par Échap (captures 160, 161).
  - Ancienne sauvegarde avec `accessory: "masque"` et entrée de garde-robe « Tenue 3 » masque :
    écran de création avec accessoire « Aucun », nom « Ancien », couronne et cape conservés ;
    garde-robe [Tenue 1 → none, Tenue 2 → baton, Tenue 3 → none] ; « Reprendre la partie » →
    `playing`, `character.accessory = "none"` (captures 162, 163).
  - Seule erreur console : `favicon.ico` 404 (préexistante).
- Harnais tablette 820×1180 (tactile simulé CDP, `report-fix-tablet.json`, captures 164–171) :
  - Onglets : panneau 800×732 (haut 438, `clientHeight` 728 = `scrollHeight` 728), chacun des 5
    volets 435 = 435, garde-robe 350 = 350, « Commencer l'aventure » à 1106–1156 px, visible sur les
    5 onglets, page 1180 = 1180, les 5 onglets tiennent entre 28 et 792 px.
  - Roue au doigt (canvas 190 px) : appui sur l'anneau à 165° → `#7AFFDE` ; glissement le long de
    l'anneau 165° → 200° → `#7AD3FF`, puis 200° → 230° → `#7A90FF` ; appui dans le carré → pelage
    `#8697EE` appliqué (capture 169). Familles au doigt : Vêtement (roue 268° + carré → `#521796`,
    pastille Prune → `#C795E6`), Ceinture Or → `#FFE08A`, Yeux Azur → `#4A86D8`.
  - Inclinaison tactile : bouton ▼ 0 → 0,262 → 0,524 rad, ▼▲▲ retour à 0 (2 rendus) ; glisser vertical
    au doigt de 80 px sur l'aperçu → 0,524 rad (10 rendus pendant le geste, 0 après) ; rotation au doigt
    (glisser horizontal 110 px) → lacet 1,32 rad, tangage 0.
  - Tenue finale au doigt (bâton, kasa, tunique, grand, panache, longues, nom « Alessia », pelage
    `#8697EE`), « Commencer l'aventure » → bienvenue → `playing`, `state.character` identique (11/11),
    capture 171. Seule erreur console : `favicon.ico` 404.
- Mesure CPU au repos, écran de création, build final (Chrome headless, 1280×720, `vite preview`,
  profil neuf, 4 cœurs ; 7 s ou 30 s de stabilisation selon la colonne, échantillon de 10 s) :

  | Mesure | Après habillage (7 s, 2026-12-24) | Après corrections, 7 s (3 passes) | Après corrections, 30 s (2 passes) |
  | --- | --- | --- | --- |
  | Thread principal de la page (`TaskDuration`) | 0,001 s / 10 s | 0,043–0,098 s / 10 s (0,4–1,0 %) | 0,001–0,003 s / 10 s (0,0 %) |
  | Processus renderer + GPU (`TotalProcessorTime`) | 0,00 s / 10,29 s | 0,19–0,22 s / 11,9–12,5 s (1,5–1,7 %) | 0,09–0,11 s / 11,45–11,65 s (0,8–0,9 %) |
  | Rendus de l'aperçu au repos (`previewRenders`) | 1 | 1 | 1 |
  | Script, mise en page (`ScriptDuration`, `LayoutCount`) | 0, 0 | 0, 0 | 0, 0 |

  À 7 s de stabilisation, les processus `browser` et `utility` de Chrome headless consomment encore
  2,36–2,53 s et 0,09–0,14 s (travail de premier lancement d'un profil neuf) et gonflent légèrement le
  temps de tâche de la page ; à 30 s, ils retombent à 0,14–0,72 s et 0,02–0,06 s, et la page ne fait
  plus que 1 à 3 ms de travail en 10 s. Dans les cinq passes : un seul rendu du personnage au repos,
  aucune boucle d'animation, aucune mise en page.
- Test de jeu réel (`smoke-play.mjs`) sur le build final (capture 175) : création OK (aperçu rendu une
  fois), bienvenue validée, `playing` ; W maintenu 0,9 s → 5,06 u ; dialogue de l'Ancienne Sayuri,
  acceptation → `quests.q1 = active` ; journal et Paramètres ouverts puis fermés par Échap ; buisson
  récolté → baies 1 → 3, +1 écriture ; Feu-follet (F) → lanterne 0 allumée, +1 écriture. Seule erreur
  console : `favicon.ico` 404.

Non vérifié : tablette physique (tactile simulé par CDP), téléphone 390×844 après ces changements
(seule la mise en page 1280×720 et 820×1180 est mesurée ; la règle des onglets compacts existe mais
n'est pas vérifiée par capture), confort réel du glissement vertical à la souris et au doigt (mesuré
par le code et les événements simulés uniquement), lecture de la roue des couleurs au doigt sur un
écran mat, cohérence visuelle de la roue avec un lecteur d'écran (libellés ARIA et `aria-valuetext`
posés mais non testés avec un lecteur), renommage des tenues (non prévu), liste de garde-robe au-delà
de 2 entrées (défilement interne du volet non sollicité en test).

### Écran Sac : noms dans les cases, détail au clic, portrait du personnage (2026-12-24, demande de Bruno)

Demande de Bruno, sur le build validé (`67986be`, branche `sac-inventaire` dans le worktree
`.worktrees/sac-inventaire`) :

- nom de chaque objet dans sa case (lisible, sur 2 lignes au plus) ;
- sous la grille, uniquement le détail de la case cliquée (nom, quantité, description) ; une seule
  case sélectionnée et mise en évidence ; zone vide avant clic (un indice d'une ligne toléré) ;
- personnage du joueur visible dans le Sac avec sa tenue actuelle (y compris portée depuis
  Paramètres), représentation seule, sans équipement d'accessoires ;
- aucun ascenseur en 1280×720 ni en 820×1180 ;
- kobans, bouton fermer et quantitatifs inchangés ;
- rendu du portrait à l'ouverture ou à la demande, jamais en continu.

Réalisation :

- **`app/src/render/app/bagPortrait.ts`** (nouveau) : `createBagPortrait(buildRig)` rend un canvas
  WebGL dédié au panneau (`#bag-portrait`, 200×300 sur bureau, 180×270 en tablette/portrait, 100 %×150
  sur téléphone ≤620 px), peint avec la scène d'aperçu existante (`createPreviewStage()`, fond papier,
  caméra orthographique, pose neutre, sans `rig.update` donc sans animation). Le rig est reconstruit
  seulement si la signature du look change (`fur|robe|sash|eye|hat|outfit|accessory|body|tail|ears`).
  Un rendu survient au montage (ouverture du Sac, re-rendu du panneau), au redimensionnement, et à la
  réouverture si la tenue a changé ; aucun `setAnimationLoop` ni boucle rAF. Canvas et renderer créés
  au premier affichage du Sac seulement (le contexte WebGL du jeu n'est pas partagé : l'affichage en
  jeu n'est pas touché). Un compteur `renders()` et la signature `look()` sont exposés dans
  `window.__alessia` (`bagPortraitRenders()`, `bagPortraitLook()`).
- **`app/src/game.ts`** : instancie `createBagPortrait(buildPlayerRig)`, branche `attachBagPortrait`
  (remonte le portrait seulement en `playing`), rappelle `bagPortrait.refresh()` dans `onResize`.
- **`app/src/ui/ui.ts`** : panneau `bag` réécrit en `.bag-layout` (portrait à gauche, `.bag-main` à
  droite) : cases de 7 colonnes (`button.bag-slot.is-filled[data-item][aria-pressed][aria-label]`
  avec `.bag-glyph`, `.bag-count` `×N`, `.bag-name`), cases vides `div.bag-slot[aria-hidden]`,
  zone `.bag-detail#bag-detail[aria-live=polite]` sous la grille. Sélection unique
  (`bagSelected`), remise à zéro à chaque ouverture ; `selectBagSlot` met à jour `aria-pressed`,
  la classe `.is-selected` et le seul `#bag-detail` (pas de reconstruction du panneau, donc pas de
  nouveau rendu du portrait). `openPanel` retire `.hidden` avant `rerenderPanel()` pour que le host
  ait une taille mesurable au premier rendu.
- **`app/src/style.css`** : panneau Sac `min(880px, 100%)`, `.bag-layout` 200 px + `1fr`,
  `.bag-portrait` 200×300 (180×270 sous 900 px ou portrait, pleine largeur au-dessus de la grille
  sous 620 px), `.bag-name` 12 px sur 2 lignes (`-webkit-line-clamp: 2`, `overflow-wrap: anywhere`),
  `.bag-detail` hauteur minimale 78 px pour éviter les sauts.

Mesures (Chrome headless `--headless=new`, profil neuf, build de production servi par
`vite preview`) :

| Mesure | Bureau 1280×720 | Tablette 820×1180 (tactile CDP) |
| --- | --- | --- |
| Panneau | 880×568 (haut 76, bas 644) | 792×531 (haut 324, bas 856) |
| Débordement / ascenseur | `panelBody` 501 = 501, document 720 = 720 | `panelBody` 464 = 464, document 1180 = 1180 |
| Grille | 7 × 84 px (624×354) | 7 × 74,86 px (560×317) |
| Détail sous la grille | 624×78 | 624×78 |
| Portrait | 200×300, canvas 198×298 (buffer identique) | 180×270, canvas 178×268 |
| Noms | « Baie de renard » 2 lignes (h 28, w 74), « Herbe-lune » 1 ligne (h 14, w 62) | « Baie de renard » 2 lignes (h 28, w 65), « Herbe-lune » 1 ligne (w 62) |
| Cases | 28 (2 remplies : baie ×4, herbe ×5) | 28 (mêmes données) |
| Rendu portrait à l'ouverture | 1 | 1 |
| Rendu après repos Sac ouvert | 1 après 10 s (aucun rendu supplémentaire) | 1 après 2,5 s |
| Clic/tap baie puis herbe | 1 seule `.is-selected`, `aria-pressed`, détail mis à jour, rendus inchangés | idem |
| Clavier (focus + Entrée sur la case baie) | sélection baie | — |
| Redimensionnement → retour | +1 puis +1 rendu ; canvas 178×268 à 700×900 | +1 puis +1 rendu |
| Fermeture (1,3 s) / réouverture | 0 rendu / +1, sans sélection, détail = indice | 0 / +1 |
| Sac vide | 28 cases, 0 remplie, « Votre sac est vide. » | idem |
| Tenue portée depuis Paramètres puis Sac rouvert | +1 rendu, `bagPortraitLook()` = nouvelle signature | +1 rendu, signature changée |

- Analyse des captures (PIL) : l'intérieur du portrait contient 44,1 % (bureau) / 45,2 % (tablette)
  de pixels hors fond ; les captures (a) avant clic, (b) case cliquée et (c) sac vide sont identiques
  pixel pour pixel dans la zone du portrait (0,0 % de différence) → aucun rendu au clic ni au repos ;
  (a) vs (d) tenue portée : 48,1 % / 49,4 % de différence → le personnage affiché suit la tenue.
- **CPU au repos (écran de création, 10 s après 30 s de stabilisation)** : OS total 0,11 s / 10,37 s
  (1,1 % d'un cœur ; `browser` 0,06 s, `renderer` 0,05 s, `gpu` 0,00 s) ; CDP : `TaskDuration`
  0,001 s / 10,02 s (0,0 %), `ScriptDuration` 0,00 s, `LayoutCount` 0, `previewRenders` 1. Un seul
  contexte WebGL supplémentaire est créé, et seulement à l'ouverture du Sac ; au repos il n'est pas
  sollicité.
- Seule erreur console observée : `favicon.ico` 404 (préexistante).

Non vérifié : tablette physique (tactile et tap simulés par CDP), téléphone 390×844 sur cet écran
(la règle ≤620 px place le portrait au-dessus de la grille mais aucune capture n'a été prise),
noms d'objets de plus de 2 lignes (seuls les 2 objets actuels existent), lecteur d'écran (libellés
`aria-label` et `aria-live` posés, non testés), position des accessoires non équipés (par
construction le portrait ne montre que le personnage et sa tenue).

### Vue de jeu : fond déplaçable, portée de vue, brouillard et zones connues (2026-12-24, demande de Bruno)

Demande de Bruno (worktree `.worktrees/sac-inventaire`, branche `sac-inventaire`, non commité) :

- clic ou doigt maintenu puis glissé : le fond se déplace, le personnage reste immobile dans le
  monde ; au relâchement, la vue revient sur lui ; un simple clic/tap au sol le déplace toujours ;
  un glissé ne déclenche aucun déplacement ; les boutons de l'interface ne sont pas gênés ; au
  tactile, ni menu contextuel ni sélection de texte pendant le geste ;
- portée de vue : brouillard avec mémoire d'exploration (terrain exploré visible, jamais vu
  masqué, mémorisé dans la sauvegarde) et zones connues sans y être allé (un parchemin et des
  répliques de PNJ) ; ce qui est hors de portée n'est pas affiché en direct (PNJ masqués pendant
  le déplacement du fond) ; au zoom par défaut en jeu normal, la portée couvre tout ce que la
  caméra montre autour du personnage (aucune brume sans zoomer au-delà ni déplacer le fond) ;
  anciennes sauvegardes compatibles ; rendu pastel et contours à l'encre sans alourdir ;
- CPU au repos inchangé, écran Sac de la passe précédente sans régression.

Réalisation :

- **`app/src/simulation/exploration.ts`** (nouveau, sans Three.js ni DOM) : `VIEW_RADIUS = 24` ;
  grille de cases de 1,5 unité (origine −54 ; −66, 72 × 74 cases, soit 108 × 111 unités) ;
  `EXPLORE_RADIUS = 24,75` (portée + demi-case, pour que tout le cadre du zoom par défaut soit
  exploré) ; `EXPLORE_STEP = 0,7` ; `paintCircle`, `encodeExplored`/`decodeExplored` (chaîne de
  5 328 caractères `'0'`/`'1'`, ~5 Ko), `exploredGridFrom` (repli : disque autour du joueur si le
  champ manque), `knownGridFromFlags` ; `REVEAL_ZONES` : `sanctuaire` (6 ; −30,5 ; r 13, « le
  sanctuaire du Grand Renard »), `clairiere` (−12,4 ; −26,6 ; r 9,5, « la clairière du
  renardeau »), `bosquet` (15,2 ; −22,8 ; r 9,5, « le bosquet de bambous »).
- **`app/src/simulation/state.ts`** : champ `GameState.explored` (chaîne) initialisé par
  `createInitialState` ; `normalizeState` le reconstruit (`exploredGridFrom`) : une ancienne
  sauvegarde sans ce champ reçoit le disque exploré autour de sa position sauvegardée ;
  `SAVE_VERSION` reste 1 ; les révélations passent par `state.flags` (`reveal_sanctuaire`,
  `reveal_clairiere`, `reveal_bosquet`, `parchemin_lu`).
- **`app/src/input/cameraRig.ts`** : décalage temporaire (`panX/panZ`) entre le suivi du
  personnage et la cible de caméra ; `panByPixels` (le contenu suit le doigt, le vertical est
  divisé par sin(élévation)) ; **limite de déplacement : 72 % du demi-cadre visible dans chaque
  axe écran** (ellipse : 72 % de la demi-hauteur au sol vers le haut ou le bas, 72 % de la
  demi-largeur sur les côtés) — le personnage reste toujours à l'écran. Valeurs mesurées :
  bureau 1280×720 → 9,98 unités (haut) et 10,24 (côté) au zoom 1, 15,46 et 15,87 au zoom arrière
  1,55, 6,18 et 6,35 au zoom rapproché 0,62 ; tablette 820×1180 → 14,34 et 5,75 au zoom 1, 22,23
  et 8,92 au zoom 1,55. Pendant le geste la caméra suit presque immédiatement (lissage
  k = 26), au relâchement elle revient doucement sur le personnage (k = 7).
- **`app/src/input/controls.ts`** : seuil de glisse 14 px (même seuil que le tap) ; le glisse
  démarre avec le déplacement déjà parcouru ; un geste qui a glissé ne déclenche jamais `onTap` ;
  un deuxième doigt termine le glisse et passe au pincement ; `contextmenu` et `selectstart`
  annulés sur le canevas ; `blur` termine le geste. Correction trouvée par le harnais : la
  position du pointeur était écrasée avant le calcul du delta, si bien que le fond ne suivait
  que le premier mouvement ; la position précédente est maintenant conservée.
- **`app/src/style.css`** : `#viewport canvas` : `touch-action: none`, `user-select: none`,
  `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`.
- **`app/src/render/app/viewMask.ts`** (nouveau) : texture RG8 72 × 74 (R = exploré, G = connu)
  partagée par `engravingShared.uMask` ; `load(explored, flags, x, z)`, `explore(x, z)` (peint
  le disque et ne remet la texture à jour que si des cases ont changé), `reveal(id)`,
  `exploredGrid()`, `exploredAt`, `knownAt`, `uploads()`.
- **`app/src/render/engraving/engraving.ts`** : fonction GLSL `fogPaper` (uniformes `uMask`,
  `uMaskRect`, `uReveal`), appliquée aux surfaces **et** aux contours à l'encre : **jamais vu** =
  lavis lilas clair nuageux opaque (deux tons + bruit) avec hachures de carte et trait d'encre à
  la frontière ; **connu non visité** = terrain lisible sous un voile clair bleu-lilas, hachures
  croisées et frontière en pointillés ; **exploré** = rendu normal. `uReveal` vaut 1 seulement
  autour du rendu de la scène de jeu (l'aperçu de création et le portrait du Sac restent
  intacts). Aucun appel de rendu ni boucle supplémentaire.
- **`app/src/render/world/dynamic.ts`** : `buildScroll` — parchemin sur socle (poteau, planche,
  feuille à lignes d'encre, sceau vermillon, auvent).
- **`app/src/simulation/dialogs.ts`** : action `reveal` (zone) ; **Ancienne Sayuri** → « Le Bois
  du Grand Renard ? » révèle le **sanctuaire** ; **Kenta** → « Une rumeur ? » révèle le
  **bosquet de bambous** (mention ajoutée si la zone est déjà connue).
- **`app/src/game.ts`** : parchemin « du Grand Renard » (1,35 ; 2,35) près du petit sanctuaire de
  la place, interactif (« Lire / Relire le parchemin du Grand Renard ») → révèle la **clairière
  du renardeau** (bannière 5,2 s) ; bannière « Zone révélée » sur les répliques ; `viewMask`
  chargé à l'entrée en jeu, `state.explored` réécrit quand des cases changent ; visibilité par
  portée (`isInView`, rayon 24) des PNJ, lanternes, herbes, buissons, braseros, renardeau, hibou
  et parchemin (les marqueurs enfants suivent) ; le tap ne vise que les interactifs à portée et
  la destination au sol est bornée à 22,5 unités ; le glisse annule marche et interaction en
  attente ; message de bienvenue mis à jour (« Touchez le sol pour marcher ; maintenez et
  glissez pour regarder autour. ») ; débogage `view` (`radius`, `pan`, `camera`, `gestures`,
  `exploredAt`, `knownAt`, `maskUploads`, `npcs`, `objects`, `revealZone`, `readParchment`) et
  `groundAtScreen`.
- **`app/src/ui/ui.ts`** : aide Paramètres, ligne « Regarder autour ».

Mesures (harnais `view-check.mjs`, Chrome headless `--headless=new`, profil neuf, build de
production servi par `vite preview`) :

| Mesure | Bureau 1280×720 (souris) | Tablette 820×1180 (tactile CDP) |
| --- | --- | --- |
| Vue par défaut, zoom 1 : 4 coins du cadre | explorés (20,45 et 18,78 u du joueur) ; 8 points à 26 u : aucun exploré | explorés (22,35 et 20,12 u) ; 8 points à 26 u : aucun exploré |
| Glisse maintenu (90×180 px / 70×230 px) | pan 6,93 u haut, −2,00 côté (ratio 0,72) ; joueur immobile (0 ; 6,5) ; 0 tap, +1 geste de glisse | pan 7,76 u haut, −1,36 côté (ratio 0,59) ; joueur immobile ; 0 tap, +1 geste |
| Personnage à l'écran (avant → pendant → après) | (640 ; 358) → (730 ; 538) → (640 ; 358) | (410 ; 588) → (480 ; 818) → (410 ; 588) |
| Relâchement (1,4 s après) | pan 0, caméra sur le joueur (écart < 0,001), 0 tap | idem |
| Clic/tap au sol | 1 tap ; arrivée (1,65 ; 3,82) pour la cible (1,60 ; 3,90) | 1 tap ; arrivée (1,60 ; 3,89) |
| Tactile simulé : glisse au doigt (170 px) | pan 6,54 u ; joueur immobile ; 0 tap ; +1 glisse ; retour | pan 5,74 u ; idem |
| Tactile simulé : tap au doigt | 1 tap ; arrivée (−0,69 ; 5,19) à 0,07 u de la cible | 1 tap ; arrivée (−0,70 ; 5,27) à 0,10 u |
| CSS du canevas | `touch-action: none`, `user-select: none`, `contextmenu` et `selectstart` annulés | idem |
| PNJ pendant le pan (joueur à 4 ; −15, zoom 1,55, quart de tour) | visibles : Sayuri 18,0, Kenta 14,4, Tamako 21,7, Taro 18,1 u ; masqués dans le cadre : Hana 24,9, Ren 26,3 u ; règle « visible = distance ≤ 24 » vérifiée | mêmes PNJ et distances, positions écran dans le cadre |
| Zone masquée → explorée (même cadrage, 20 points sondés) | 10 masqués → 6 explorés ; 4 restent masqués (bord du cadre) | 10 → 6 explorés ; 4 restent masqués |
| Parchemin (tap → marche → lecture) | lu (« tap-marche »), bannière « Parchemin du Grand Renard », `parchemin_lu = 1`, `reveal_clairiere = 1` ; zone connue (connu, non exploré) ; centre à l'écran (842 ; 96) | lu de même ; centre à l'écran (625 ; 311) |
| Dialogue Sayuri (tap PNJ → option « Le Bois du Grand Renard ? ») | ouvert, `reveal_sanctuaire = 1`, bannière « Zone révélée — Le sanctuaire du Grand Renard sort de la brume. » ; centre connu à l'écran (1 068 ; 280) | ouvert, idem ; centre à l'écran (223 ; 355) |
| Kenta « Une rumeur ? » (vérification numérique) | `reveal_bosquet = 1`, bosquet connu et non exploré | idem |
| Ancienne sauvegarde (champ `explored` et flags de révélation retirés) | « Continuer » visible, partie chargée ; `explored` reconstruit : 5 328 cases dont 853 explorées (disque de 24,75 u) ; joueur et +20 u explorés, +28 u non ; 0 flag de révélation ; 9 points masqués / 11 explorés dans le cadre déplacé | idem (10 / 10) |
| CPU au repos (écran de création, 10 s après 30 s de stabilisation) | 0,17 s / 10,28 s et 0,19 s / 10,36 s (1,7 à 1,8 % d'un cœur ; browser 0,09–0,11 s, renderer 0,05–0,08 s, utility 0,02 s, GPU 0,00 s) ; CDP : `TaskDuration` 0,001 s / 10 s, `ScriptDuration` 0, `LayoutCount` 0, `previewRenders` 1 | — |
| Écran Sac (non-régression, `bag-check.mjs`) | panneau 880×568, corps 501 = 501, portrait 200×300 (canvas 198×298), 1 rendu à l'ouverture, 1 après repos | panneau 792×531, corps 464 = 464, portrait 180×270 (canvas 178×268), 1 rendu |
| Erreurs console | 0 (hors `favicon.ico` 404, préexistante) | 0 (hors `favicon.ico` 404) |

- `tsc --noEmit` et `npm run build` passent ; aucune erreur console pendant les harnais.
- Captures de la passe : 184–193 (bureau) et 194–203 (tablette), voir le tableau des captures.

Non vérifié : tablette physique (tactile, glisse et tap simulés par CDP) ; téléphone 390×844
(non retesté pour cette vue) ; écran très large (au-delà d'un ratio de 2,56, la largeur du cadre
au zoom 1 dépasse 24 unités : la brume serait visible sur les côtés au lieu du bord) ; le rendu
« connu » n'est visible qu'au-delà de 24,75 unités du personnage, donc en zoom arrière et/ou en
déplaçant le fond (les zones révélées sont hors du disque déjà exploré autour du lieu de la
révélation) ; les PNJ masqués restent comptés par le gameplay (portée d'interaction inchangée,
seul l'affichage est masqué).

### Familier hibou volant : vol en déplacement, pose à l'arrêt (2026-12-24, demande de Bruno)

Demande de Bruno (dossier principal, branche `main`, non commité) :

- le hibou familier vole quand il se déplace et se pose (ailes repliées, immobile) quand le
  personnage s'arrête ; il ne marche jamais ;
- en vol : ailes animées, hauteur crédible au-dessus du sol, suit le personnage sans le traverser
  ni le masquer ;
- transition vol ↔ posé continue, sans saut visible ;
- hibou visible dans le cadre en 1280×720 et 820×1180 ;
- périmètre : seul le familier hibou ; renardeau, PNJ, vue/brouillard et inventaire inchangés ;
  le hibou perché sauvage garde son rendu ; pas de boucle de rendu supplémentaire et CPU au repos
  inchangé ; les sauvegardes existantes se chargent.

Réalisation :

- **`app/src/render/characters/familiers.ts`** : `OWL_CRUISE_ALTITUDE = 1,15` (hauteur de vol,
  unités monde) ; `addOwlBody` et `addOwlWingsFolded` extraits et réutilisés par `buildOwlRig`
  (le hibou perché sauvage garde exactement le même modèle et le même `update`) ; nouvelle variante
  `buildOwlFlightRig` (`OwlFlightRig`) : groupe `hibou-lanterne-vol`, ombre portée
  `createBlobShadow(0.38)` qui reste plaquée au sol (elle redescend de `altitude / scale`, rétrécit
  de 34 % et perd la moitié de son opacité à 1,15 u), deux ailes séparées pivotant à l'épaule
  (±0,225 ; 0,54 ; −0,02), battement `(1,7 + sin(phase) × 0,55) × vol` à 17 rad/s, corps incliné
  de 0,14 rad en vol ; niveau de vol lissé `flight += (cible − flight) × (1 − e^(−8,5·dt))` ; au
  repos `restPose()` remet ailes, inclinaison et tangage à zéro et la phase n'avance plus (aucun
  mouvement).
- **`app/src/game.ts`** : champ `FamiliarRuntime.owlFlight` ; le hibou suiveur utilise
  `buildOwlFlightRig({ scale: 0,82 })` ; place en vol `back = 0,85 + idx × 0,5`, `lat = 1,35` (sur
  le côté et en retrait ; le renardeau garde 1,35 et 0,72), cible repliée par
  `W.nearestWalkable(tx, tz, 0,26, 1,8)` pour viser le tablier du pont plutôt que l'eau ; vitesse
  `min(13 ; 6,4 + dist × 2,8)` ; déplacement par sous-pas de 0,22 u (12 au plus) : ligne droite si
  la case est praticable (`W.canStand` ou survol de la rivière et de ses berges `owlOverWater`,
  bande `RIVER_HALF_WIDTH + 1,1`) et si le hibou ne s'approche pas du personnage sous
  `OWL_PLAYER_CLEARANCE = 1,0`, sinon glissement sur l'arc autour du personnage (rayon
  `cur + min(0,25 ; −radial × 0,6)` pour s'écarter), sinon glissement par axe, sinon arrêt ;
  `wantsFlight = déplacement réel du personnage || dist > 0,45 || hop` : le hibou reste en vol
  pendant toute la marche (sans se poser à chaque rattrapage de sa cible) et se pose dès que le
  personnage s'arrête et qu'il est arrivé ; hauteur `groundHeight + 1,15 × flightLevel + hopLift` ;
  le feu-follet du pouvoir part de 0,45 u au-dessus du hibou.
- Débogage `window.__alessia` : `familiars()` (position, altitude, niveau de vol, ailes, distance à
  la cible et au personnage), `canStandAt(x, z, r)`.

Mesures (harnais `owl-check.mjs`, Chrome headless `--headless=new`, profil neuf, build de
production servi par `vite preview`) :

| Mesure | Bureau 1280×720 (souris) | Tablette 820×1180 (tactile CDP) |
| --- | --- | --- |
| À l'arrêt (posture) | posé à (−1,00 ; 7,43), altitude 0, vol 0, ailes 0 ; deux relevés à 0,39 s d'écart : dx = dz = dy = 0, ailes 0 | posé à (−1,02 ; 7,43), altitude 0, vol 0, ailes 0 ; delta 0 |
| À l'arrêt (cadre) | distance au personnage 1,351 u ; centre écran (579 ; 377), boîte entièrement dans le cadre, pas de chevauchement avec la boîte du personnage | 1,383 u ; centre (339 ; 609), idem |
| En marche (tap au sol, 5,29 u / 4,48 u parcourus) | 30 échantillons (~50 ms) : 30/30 dans le cadre ; altitude max 1,146 u | 28 échantillons : 28/28 dans le cadre ; altitude max 1,146 u |
| Vol continu pendant la marche | aucun retour sous 0,5 après le décollage (0 plongée) ; niveau de vol minimal 0,764 en marche | 0 plongée ; minimum 0,775 |
| Battement des ailes | amplitude 1,018 rad (gauche/droite symétriques) | 1,053 rad |
| Transition (montée / descente) | écart d'altitude maximal entre échantillons 0,113 u (≤ 1,88 u/s) ; à l'arrivée altitude 0, vol 0, ailes 0 | 0,101 u (≤ 1,44 u/s) ; idem |
| Chevauchement des boîtes projetées | 3 échantillons (0–0,13 s) au décollage, le temps que le hibou passe derrière le personnage (le personnage reste au premier plan) ; captures de déplacement sans chevauchement | 3 échantillons (0–0,14 s) ; idem |
| Traversée de la rivière (nord → sud du pont) | 1,79 s, 16 relevés, arrivée z −16,21, posé | 1,49 s, 13 relevés, arrivée z −16,11, posé |
| Sauvegarde rechargée (« Continuer ») | hibou présent, posé (altitude 0, distance à la cible 0,27) | idem (0,42) |
| Hibou perché sauvage | visible (`objects.hibou = true`), aucun familier ; capture 211 identique à 206 | — |
| CPU au repos (écran de création, 10 s après 30 s de stabilisation) | CDP : `TaskDuration` 0,001 s / 10 s, `ScriptDuration` 0, `LayoutCount` 0, 1 rendu d'aperçu ; processus 0,16 s / 10,32 s (1,5 % d'un cœur : browser 0,09, renderer 0,06, GPU 0,00) | — |
| Erreurs console | 0 (hors `favicon.ico` 404, préexistante) | 0 (hors `favicon.ico` 404) |

- `tsc --noEmit` et `npm run build` passent ; aucune erreur console pendant les harnais.
- Captures de la passe : 204–213 (avant 204–208 sur le build d'origine, après 209–213).

Non vérifié : tablette physique (tap tactile simulé par CDP) ; téléphone 390×844 ; la montée au
décollage n'a pas été capturée image par image (une capture d'écran prend ~0,6 s) : elle est
mesurée par la trace (~0,25 s pour atteindre l'altitude de croisière) ; le hibou perché sauvage
n'est pas recapturé sur tablette (bureau seul, comme lors de la passe précédente) ; le pompage
en marche a été corrigé après observation de la trace (le hibou se posait à chaque rattrapage de
sa place) ; le hibou peut momentanément passer derrière le personnage au décollage.

### Arrivée au point de destination : plus de basculement de sens (2026-12-27, signalement de Bruno)

Signalement de Bruno (dossier principal, branche `main`, commit de départ `9854516`) : en déplaçant
le personnage, quand il arrive au point de destination, il lui arrive de « ne pas trouver sa
position » et de basculer de sens en continu (gauche/droite), de façon intermittente.

Cause (reproduite par une trace image par image de position, cible, distance restante, orientation,
état marche/repos et pas de temps) :

- **`app/src/game.ts`, `stepPlayer`** : le pas valait `PLAYER_SPEED × dt` (5,4 u/s) sans être borné
  par la distance restante, alors que le seuil d'arrivée est 0,1 u. Dès qu'une image dure plus de
  0,037 s (pas > 0,2 u), le dernier pas peut dépasser la cible de plus de 0,1 u : le personnage
  repart alors en sens inverse, dépasse à nouveau la cible, et ainsi de suite tant que les images
  restent lentes. L'orientation bascule de π à chaque image (`min(1, dt × 14)` sature à dt ≥ 0,071 s).
  C'est intermittent parce que cela ne se produit que sur une suite d'images lentes (appareil
  chargé, passage du ramasse-miettes, onglet ralenti) au moment précis de l'arrivée.
- Reproduction avant correction : à 30 i/s (bureau), un tap à 0,9 u a donné deux cycles complets
  (distance restante 0,3618 → 0,1782 → 0,3618 → 0,1782 → 0,0016 u ; orientation 1,164 → −1,9776 →
  1,164 → −0,3006 rad ; `dt` = 0,1 s sur quatre images puis 0,033 s). Avec des images lentes
  forcées (boucle occupée de 70 ms par image, 13–15 i/s, `dt` 0,08–0,1 s), 2 arrivées sur 6 ont
  basculé : une avec un retournement (saut d'orientation de 2,93 rad), une avec 6 retournements
  consécutifs (trajet 2,56 × la distance directe, saut d'orientation de 2,93 rad).
- Défaut voisin corrigé au passage : le glissement par axe acceptait un déplacement nul
  (`nz == pz`) quand la direction était alignée sur un axe et l'obstacle en face. Contre un
  obstacle, `moving` restait vrai sans aucun déplacement : le personnage marchait sur place
  indéfiniment (constaté sur le scénario « obstacle », bloqué à 0,585 u de sa cible, cible jamais
  abandonnée).

Correction (`app/src/game.ts` seulement) :

- pas borné par la distance restante : `step = Math.min(remaining, PLAYER_SPEED × dt)` ; le
  personnage s'arrête exactement sur sa destination au lieu de la dépasser ;
- glissement le long d'un décor borné par la distance restante de l'axe (`|sx| ≤ |dx|`,
  `|sz| ≤ |dz|`) et ignoré si la composante de direction est nulle ; si aucun axe ne donne de
  déplacement, la destination et l'interaction en attente sont abandonnées et `moving` vaut faux
  (fini la marche sur place) ;
- orientation prise sur le déplacement réellement effectué (`Math.atan2(movedX, movedZ)`) ;
- lecture de débogage `player()` (position, cible, distance restante, orientation, marche/repos,
  pas de temps) ; rien de changé au clavier, au tap, aux interactions, à la caméra, aux familiers
  ni à la sauvegarde ; aucune boucle de rendu ajoutée.

Mesures (harnais `walk-check.mjs`, Chrome headless, profil neuf, build de production servi par
`vite preview` ; scénarios proche ~0,9 u, moyen ~3 u, loin ~9 u, obstacle (ligne droite bloquée),
bord de carte, et série de 6 arrivées proches de 0,9 à 2,15 u ; « images lentes » = boucle occupée
de 70 ms par image, ~15 i/s, `dt` jusqu'à 0,1 s, pas jusqu'à 0,54 u) :

| Mesure | Bureau 1280×720 | Tablette 820×1180 (tactile CDP) |
| --- | --- | --- |
| Avant, 30 i/s, arrivée proche | 2 cycles de bascule (distance 0,3618 ↔ 0,1782 u, orientation 1,164 ↔ −1,9776 rad) | — |
| Avant, images lentes, série de 6 arrivées | 2/6 basculent : 1 retournement (saut 2,93 rad) ; 6 retournements consécutifs (trajet 2,56 × la distance) | — |
| Après, 30 i/s, série de 6 arrivées | 6/6 stabilisées : 0 retournement, trajet = distance, aucun mouvement ni rotation ensuite | 6/6 idem |
| Après, images lentes, série de 6 arrivées | 6/6 stabilisées : 0 retournement | 6/6 idem |
| Après, 30 i/s : proche / moyen / loin / bord | arrivée exacte sur la destination (écart ≤ 0,002 u) ; immobile et orientation constante après l'arrivée (derniers 500 ms : 0,000 u, 0,000 rad) | écart 0 u ; idem |
| Après, images lentes : proche / moyen / loin / bord | écart 0 u malgré des pas de 0,54 u ; 0 retournement | écart 0 u ; idem |
| Après, obstacle (ligne droite bloquée) | destination abandonnée à 0,61 u (30 i/s) / 1,51 u (images lentes), `moving` faux : arrêt net, plus de marche sur place | 0,59 u / 0,77 u ; `moving` faux |
| Non-régression familier hibou (`owl-check.mjs`) | vol continu en marche, pose immobile à l'arrêt, traversée de la rivière, rechargement : identiques à la passe précédente | — |
| Erreurs console | 0 (hors `favicon.ico` 404, préexistante) | 0 (hors `favicon.ico` 404) |

- `tsc --noEmit` et `npm run build` passent.
- Captures de la passe : 214 (arrivée sur la destination, bureau), 215 (idem tablette), 216 (arrêt
  devant un obstacle, bureau). Le basculement lui-même n'a pas pu être figé sur une capture
  (une capture d'écran prend ~0,6 s) : il est établi par les traces.

Non vérifié : tablette physique (tap tactile simulé par CDP) ; téléphone 390×844 ; le clavier
(relatif à la caméra) n'a pas été retesté sur ce harnais, son code de pas n'a pas changé hormis
le glissement par axe ; la reproduction sur la machine de Bruno n'a pas été refaite dans son
navigateur (le signalement a été reproduit en headless sous les mêmes conditions d'images
lentes).

### Personnage joueur : visage de renard kawaii, chapeaux posés, bâton dégagé (2026-12-27, demande de Bruno)

Retour de Bruno sur l'écran de création (capture jointe : kasa, œil rose, bâton) : le
personnage joueur n'est pas soigné au niveau du reste. Points relevés sur la capture et
reproduits sur le build de départ (`e32b096`, captures 217 et 218) : le kasa flotte
au-dessus de la tête, le bâton longe le bord du chapeau, le visage est un museau rond
d'ourson, les traits ne sont pas kawaii, et la couleur choisie pour les yeux déborde du
cerne (croissants colorés visibles hors de l'œil).

Cause :

- l'avatar du joueur utilisait la même géométrie de tête que les PNJ (`buildKitsuneRig`
  sans variante) : crâne lisse, gros museau clair en sphère, petits yeux dont l'iris coloré
  portait sa propre enveloppe de contour ; les couvre-chefs étaient posés au-dessus du
  crâne sans rayon calculé (d'où le flottement) et le bâton était tenu le long du corps
  par un bras au repos (d'où la collision avec le bord du kasa) ;
- aucun réglage ne distinguait le joueur (création, portrait du Sac, plateau) des PNJ et
  des familiers, qui partagent `kitsune.ts`.

Correction (`app/src/render/characters/kitsune.ts`, plus une ligne dans `app/src/game.ts`) :

- variante `hero` ajoutée à `KitsuneLook` (`hero?: boolean`) ; seul `buildPlayerRig` dans
  `game.ts` la passe à `true` : création, portrait du Sac et personnage du plateau
  utilisent le modèle soigné ; les PNJ et le renardeau gardent exactement le code
  historique, conservé dans chaque branche `else` ;
- visage de renard kawaii : crâne ovale, chanfrein et pointe de museau, bas du museau clair
  fondu sans contour, truffe menue à l'encre avec reflet, bouche en « w » (deux arcs fins),
  touffes de joues en cônes (deux par côté) pour la silhouette renard, pommettes rosées
  posées sur la normale du crâne ;
- yeux : cerne d'encre derrière l'iris, iris de la couleur choisie, pupille à l'encre, deux
  reflets clairs ; toutes les pièces sont dans le lot principal avec `outline: false`
  (aucune enveloppe de contour autour d'une pièce colorée) : la couleur reste strictement
  à l'intérieur du cerne, quelles que soient la teinte et sa clarté ;
- oreilles redessinées (plus fines, aplaties, intérieur visible) pour les quatre variantes ;
  les oreilles rondes sont posées sur les tempes pour rester visibles sous les bords larges ;
- couvre-chefs ajustés au crâne : bandeau (tore + nœud + pans), kasa (cône + bouton) incliné
  de 0,2 rad vers l'arrière pour dégager le regard à la caméra isométrique, chapeau pointu
  (bord + cône + ruban + pompon), casque (calotte, bord doré, joyau, protège-joues
  arrondis), couronne (tore + 7 fleurs + fleur centrale) ;
- bâton : la main droite se referme sur le fût (bras orienté vers la prise, doigts en
  anneau), le bâton est tenu à l'écart du corps (incliné vers l'extérieur, sommet ramené
  sous le bord des chapeaux) et sa flamme passe dans les tons abricot pour se distinguer du
  jaune paille du kasa ;
- aucun changement au schéma de sauvegarde (aucun champ ajouté), aux PNJ, aux familiers, au
  déplacement, à la caméra, à l'inventaire ni au nombre de lots de rendu.

Vérifications réelles (Chrome headless, harnais CDP `char-shots.mjs`, `char-extra.mjs`,
`char-game.mjs` ; clics réels sur les contrôles de création ; build de production servi par
`vite preview` ; profils neufs) :

- 6 couvre-chefs × face / côté / dos, rotations du bâton à ±30° et ±60° avec kasa, pointu,
  casque, couronne, kasa × 4 oreilles × face / côté / dos, 4 autres chapeaux × 3 oreilles,
  et 12 teintes d'yeux : 72 captures bureau 1280×720 et 72 tablette 820×1180 (tactile CDP),
  0 erreur console ; silhouettes (svelte, standard, rond, grand) et tenues (haori, cape,
  armure, tunique) revérifiées avec kasa + bâton : assemblage inchangé ;
- chapeaux : plus de flottement ; le kasa est incliné en arrière et laisse voir le regard,
  les oreilles traversent le bord, le pointu et le casque sont posés sur le crâne, la
  couronne entoure le crâne, le bandeau passe au-dessus des yeux ;
- bâton : séparé du kasa et du chapeau pointu de face, à ±30° et ±60°, de dos ; la main
  tient le fût, la flamme abricot reste distincte du jaune paille du kasa ;
- yeux : teintes relevées par le champ hexadécimal de l'écran : encre `#241a12`, ambre
  `#d99a3d`, émeraude `#3fa37a`, azur `#4a86d8`, rose `#EE637F`, blanc `#FFFFFF`, noir
  `#000000`, magenta `#FF00FF`, jaune `#FFEC19`, cyan `#00EAFF`, vert foncé `#066B16`,
  gris clair `#D1D1D1` ; sur les captures, toutes les teintes restent à l'intérieur du
  cerne d'encre (plus de croissants colorés à l'extérieur de l'œil) ;
- rendu : repos de l'aperçu sans boucle (`previewRenders` 185 → 185 en 2,5 s) ; géométrie de
  l'aperçu kasa + bâton : 5 maillots (ombre 28 triangles, corps 23 616 sommets / 7 872
  triangles, contour du corps 1 926 / 3 764, queue 3 024 / 1 008, contour de la queue
  512 / 1 008), soit les mêmes lots de rendu qu'avant ;
- parcours réel (souris bureau, tactile CDP tablette) : création avec kasa + œil rose +
  bâton (œil réglé par la roue des couleurs, `#EE637F`), démarrage, plateau (le personnage
  avance vers la caméra pour être vu de face : kasa, œil rose et bâton visibles), zoom, Sac :
  le portrait utilise le même modèle soigné ; `bagPortraitRenders()` passe de 0 à 1 à
  l'ouverture puis reste à 1 après 1,6 s (aucun rendu au repos), canvas 198×298 (bureau) /
  178×268 (tablette) ;
- ancienne sauvegarde (format `version: 1`, sans œil, chapeau, tenue, silhouette, queue ni
  oreilles) : bouton « Reprendre » visible, chargement en jeu, plateau et Sac corrects ; les
  champs manquants reprennent leurs valeurs par défaut (bandeau, robe, aucun accessoire,
  oreilles droites, œil encre) ;
- `tsc --noEmit` et `npm run build` passent.

Non vérifié : tablette physique (tactile simulé) ; téléphone 390×844 non recapturé pour
cette passe ; au profil latéral exact (90°), le bâton passe derrière le corps (masqué) et
seule la pointe de la flamme dépasse à côté du museau, tandis qu'au profil opposé il est
devant le corps, détaché du kasa ; les captures livrées utilisent 0°, ±30° et ±60°.

### Extension du monde : vergers, bocage, sources, colline, six quêtes et deux sorts (2026-12-27, demande de Bruno)

Demande de Bruno : le jeu plaît au public 10-12 ans ; il veut plus de quêtes, un village agrandi, plus de PNJ, une carte plus vaste et, si possible, plus de sorts que le Feu-follet. Tout ce qui était validé (style pastel à contours et hachures, écran Sac, vue de jeu avec portée et brouillard à mémoire, zones connues, hibou volant, arrivée stabilisée, visage `hero`, menu Paramètres, absence de son, apparence et comportement des PNJ et familiers existants) reste inchangé.

**Ce qui est ajouté**

- **Monde** (`app/src/simulation/worldData.ts`) : quatre nouveaux quartiers praticables (ellipses), reliés par des sentiers :
  - *Bocage de l'est* (x 31,5 ; z 2,5 ; 15 × 12) : auberge (toit corail), forge (toit pêche clair, cheminée), trois maisons, Nao et Tetsu ; sentier depuis la place avec une branche vers la forge ;
  - *Vergers de l'ouest* (x −31,5 ; z 4 ; 14 × 12) : salon de thé (kiosque, toit menthe), serre, deux maisons, Yuzu et Kenji, quatre théiers ; sentier depuis la place ;
  - *Sources du Grand Renard* (x 1 ; z −51,5 ; 25 × 9,5) : clairière en terre sûre, étang (eau et bergeloue) au centre (8 ; −52), Aki, trois fleurs de lune, trois lanternes des sources, trois nappes de brume ; sentier depuis le carrefour du bois en contournant le sanctuaire par l'ouest ;
  - *Colline aux carillons* (x 36,5 ; z −29 ; 13,5 × 12) : Haru, trois carillons à vent, arbres et rochers de bord ; sentier depuis le bosquet de bambous.
  - Deux couloirs praticables (passage ouest du sanctuaire, passage vers la colline), 7 lanternes décoratives, ~30 rochers, 2 bambous, 8 arbres, herbes (430) et fleurs (160) réparties sur x −46..52 et z −63..17 ; montagnes repoussées hors des zones jouables ; caméra bornée par `CAMERA_BOUNDS` (x −46..51,5 ; z −62..17,5) dans `cameraRig.ts` ; sol, rivière et berges élargis (180 × 180, rivière −90..90) dans `buildWorld.ts`.
- **PNJ** (six, même modèle et mêmes règles que les neuf existants, aucun `hero`) : Yuzu (maîtresse de thé, quête q5), Kenji (jardinier, révèle les sources), Nao l'éclaireuse (bocage, q8, révèle sources et colline), Tetsu le forgeron (forge, révèle la colline et forge un collier à grelot contre 2 baies), Aki (gardienne des sources, q7 puis q10), Haru (facteur de carillons, q6).
- **Sorts** : trois sorts disponibles dès le début, chacun avec son bouton dans le HUD (souris et tactile) et sa touche clavier :
  - Feu-follet (F, bouton rouge, existant) : lanternes du village (q1) et lanternes des sources (q10, 3 cibles) ;
  - Souffle (G, bouton sarcelle) : carillons à vent de la colline (q6, 3) et nappes de brume (q8, 3), trois orbes en éventail ;
  - Lueur (H, bouton indigo) : fleurs de lune des sources (q7, 3), éclosion et lueur.
  - Cible automatique : la plus proche cible active du sort à portée (5,6 u) ; sinon orbe libre, sans message sauf si la quête du sort est en cours (indice dans le toast). Recharge 0,8 s par sort. Les cibles portent un libellé d'action (« Faire éclore la fleur de lune (Lueur) », « Dissiper la nappe de brume (Souffle) »…), lisible au clic ou au tap.
- **Six quêtes** (total 10), débloquées par chaîne, sans impasse :
  - q5 « Le thé des vergers » (Yuzu, disponible au départ, 3e piste du HUD) : 4 feuilles de thé aux théiers du verger → 25 kobans, 35 XP, 1 baie ;
  - q3 faite → q4 et q9 « Le hibou-lanterne » (Tamako) : apprivoiser le hibou-lanterne avec 2 baies → 35 kobans, 60 XP, 2 baies ;
  - q4 faite → q6 « Le chant des carillons » (Haru) : 3 carillons au Souffle → 40 kobans, 70 XP ; et q7 « Les fleurs de lune » (Aki) : 3 fleurs à la Lueur → 45 kobans, 80 XP, 2 herbes ;
  - q6 faite → q8 « Le grand brouillard » (Nao) : 3 nappes de brume au Souffle → 40 kobans, 65 XP ;
  - q7 faite → q10 « Les lanternes des sources » (Aki) : 3 lanternes au Feu-follet → 50 kobans, 90 XP.
  - `reconcileUnlocks(state)` (`state.ts`) ouvre au chargement les quêtes dont le préalable est déjà rempli ; `QUEST_ORDER = q1, q2, q5, q3, q4, q9, q6, q7, q8, q10` ; après q4, bannière « Le sanctuaire est éveillé ! » ; à la dixième quête terminée, bannière « Aventure terminée ! » puis exploration libre. Nouvel objet : feuille de thé (`the`, glyphe ❧).
- **Exploration** (`exploration.ts`) : grille 100 × 90 (9 000 cases ; `MASK_CELL` 1,5 ; x −72..78 ; z −87..48). Une sauvegarde de l'ancien monde (72 × 74, origine −54 / −66) est remappée case par case par décalage exact (+12 en x, +14 en z) : l'ancienne case (30,40), soit (−8,25 ; −5,25), reste explorée à la même position monde. Deux zones révélables de plus : `sources` (drapeau `reveal_sources`, x 1, z −51,5, r 12) et `colline` (`reveal_colline`, 36,5 ; −29 ; r 11) ; grille connue 100 × 90 (~18 Ko).
- **Correction trouvée par le harnais** (`ui.ts`, `game.ts`) : le masquage différé de 350 ms d'une bannière n'était pas annulé quand une nouvelle bannière s'affichait ; « Le sanctuaire est éveillé ! » et « Aventure terminée ! », programmées 4,4 s après « Quête terminée ! » (4,2 s), disparaissaient 150 ms après leur apparition. Les deux minuteurs (affichage et masquage différé) sont annulés à chaque nouvelle bannière et les bannières spéciales sont espacées de 4,7 s.
- **Sauvegarde** : format `version: 1` inchangé ; `normalizeState` complète les nouveaux drapeaux et compteurs, reconstruit la grille (`exploredGridFrom`) puis appelle `reconcileUnlocks`. Une ancienne sauvegarde sans les nouveaux champs garde ses quêtes et drapeaux, voit q6, q7 et q9 s'ouvrir si q3 et q4 sont faites.
- **Interface** : `#hud-spells` regroupe les trois boutons (`#btn-spell-feu`, `#btn-spell-souffle`, `#btn-spell-lueur`) avec badge de recharge et mise en évidence de la cible à portée ; Paramètres : trois lignes d'aide (F / G / H) ; HUD : jusqu'à trois « Autre piste ». Aucun chevauchement mesuré, même avec un prompt long (« Parler à Tetsu le forgeron ») : en 1280×720, actions 746..1268 px pour une caméra à 12..228 ; en 820×1180, actions 323..812 pour une caméra à 8..210.

**Vérifications réelles** (Chrome headless, build de production `vite preview` port 5186, profils neufs ; harnais CDP `ext-play.mjs`, `old-save.mjs`, `fog-ext.mjs`, `capture-sources.mjs`, `idle-cpu.mjs` ; souris réelle en 1280×720, tactile CDP en 820×1180) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 14,87 kB, `assets/index-3BhzE--e.css` 22,59 kB, `assets/index-9ftvZRjW.js` 725,16 kB, gzip 194,09 kB). Avant l'extension (commit `3ee3fea`) : JS 695,25 kB, gzip 186,59 kB (+29,9 kB, soit +4,0 % en gzip).
- Parcours complet des 10 quêtes, 163 contrôles par format, 0 échec en 1280×720 (souris) comme en 820×1180 (tactile) : trois sorts et trois pistes au HUD ; quêtes initiales (q1, q2, q5 ouvertes) ; grille de 9 000 cases ; q5 (4 théiers, +25 kobans, +35 XP, +1 baie) ; buisson (+2 baies) ; Tetsu révèle la colline puis forge le collier à grelot (2 baies) ; Kenji révèle les sources ; q1 (touche F et bouton), q2, q3, q4 (touche R / bouton Familier), q9 (hibou, 2 familiers actifs), q6 (touche G et bouton), q7 (touche H et bouton), q10 (touche F et bouton), q8 (touche G et bouton), bannière « Aventure terminée ! » visible ; fin : 10 quêtes `done`, 382 kobans, 640 XP, niveau 5, sac { thé 4, herbe 6, baie 3 }, collier forgé, 2 familiers. Seule erreur console : `favicon.ico` 404 (préexistante).
- Brouillard et zones connues : au départ, sources et colline ni connues ni explorées (compteur d'envois du masque 1 → 31 en fin de parcours) ; les quatre nouveaux quartiers sont explorés, sources et colline connues et explorées, le coin hors zone (−68 ; −82) reste non exploré. `fog-ext.mjs` (8/8) : cadre par défaut sans brume ; après la révélation de la colline par Tetsu (clic réel) et un glissé au clic maintenu vers la colline (dézoom, pan 15,05 / −4,68, ratio 0,999), 5 points de sonde sur 30 sont en zone connue non explorée (voile clair, hachures, pointillés) et 5 en brume dense, joueur immobile (8,8 ; −20,4), vue revenue au personnage au relâchement.
- Ancienne sauvegarde (`old-save.mjs`) : (a) grille 72 × 74 et quêtes q1, q3, q4 faites : 20 contrôles, 0 échec ; « Continuer » visible, reprise par clic souris réel, nom conservé, habillage complété, `explored` à 9 000 cases ; les anciennes cases (30,40) (−8,25 ; −5,25) et (60,10) (36,75 ; −50,25) restent explorées, (5,5) (−45,75 ; −57,75) non ; q1 à q4 conservées, q5 disponible, q6, q7 et q9 ouvertes par `reconcileUnlocks`, q8 et q10 verrouillées ; Journal ouvert (quêtes anciennes et nouvelles listées) ; salon de thé atteignable, prompt « Parler à Yuzu » ; aucune écriture de sauvegarde pendant 6,5 s au repos. (b) sans champ `explored` : 18 contrôles, 0 échec ; grille reconstruite en disque de 24,75 u autour de (0 ; 6,5), cellules lointaines non explorées, mêmes déblocages.
- CPU au repos (`idle-cpu.mjs`, 1280×720, `Performance.getMetrics`), comparé au même test sur le build de référence `3ee3fea` : création 0,011 s / 10 s (0,11 %) contre 0,005 s (0,05 %) ; en jeu au repos pendant 12 s : 1,465 s (12,19 % d'un cœur) contre 1,374 s (11,43 %) ; après une marche puis 8 s : 0,984 s (12,28 %) contre 0,942 s (11,75 %). Même boucle unique (`requestAnimationFrame` 30,2/s dans les deux builds, 30,6 / 30,5 en création), aucun rendu d'aperçu supplémentaire (`previewRenders` 1, delta 0), aucune sauvegarde écrite sans changement d'état (`saveWrites` delta 0 au repos ; une écriture après la marche puis plus rien, 3 dans les deux builds).
- Captures : 33 nouvelles (246 à 278) en 1280×720 et 820×1180 (tactile) : HUD à trois sorts, vergers et salon de thé, bocage, forge, auberge, colline et carillon, sources (étang, fleur de lune, brume avant et après Souffle), bannière de fin, HUD avec prompt long en 820×1180, ancienne sauvegarde (création, journal, salon de thé), brouillard et zone connue sur la carte agrandie.

Non vérifié : tablette physique (tactile simulé par CDP) ; téléphone 390×844 non recapturé pour cette passe ; le CPU en jeu au repos dépend du rendu logiciel headless (SwiftShader) et n'a pas été mesuré sur GPU réel ; les captures de scène des nouveaux quartiers ont été prises après téléportation de test (harnais), seuls les dialogues, récoltes, sorts et déplacements de contrôle passant par des clics et touches réels. Près de la nappe de brume 0, la canopée de l'arbre sacré peut masquer le personnage selon l'angle de caméra (occlusion 2,5D habituelle ; le bouton d'action reste lisible et une rotation de caméra dégage la vue).

### Carte illustrée par dézoom, vue décalée persistante, recentrage et déplacement depuis la carte (2026-12-27, demande de Bruno)

Demande de Bruno : dézoomer davantage jusqu'à une carte illustrée ; comme en jeu, la carte montre le terrain exploré et les zones connues (révélées par parchemin ou PNJ sans y être allé), le reste reste masqué, et ce qui est hors de portée de vue n'est pas affiché (PNJ compris) ; rendu de carte illustrée au style du jeu (parchemin, contours à l'encre, hachures légères, palette pastel) avec noms des quartiers, pictogrammes pour les bâtiments et les PNJ, position du personnage, repères sur les lieux des objectifs de quête en cours — un objectif situé dans une zone encore masquée ne doit pas révéler le terrain autour ; un clic maintenu qui décale l'écran laisse la vue où le clic est relâché, avec un bouton (affiché seulement vue décalée) et un raccourci clavier pour revenir au personnage, et tout déplacement du personnage recentre la vue ; un clic court sur la carte envoie le personnage à cet endroit et la vue le suit, le glissement restant un déplacement de l'écran. Le reste est inchangé (style, Sac, portée de vue et brouillard, hibou, arrivée, visage, Paramètres, absence de son). Ce comportement remplace le retour automatique de la vue au relâchement décrit dans les sections du 2026-12-24 ; les mesures et la capture `186-…` de ces sections restent l'historique de cette passe.

**Ce qui est ajouté ou changé**

- **Plage de zoom** (`app/src/input/cameraRig.ts`) : `ZOOM_MIN = 0,62`, `ZOOM_MAX = 2,6` (avant 0,62..1,55) ; `MAP_ZOOM_START = 1,85`, `MAP_ZOOM_FULL = 2`, `mapBlendAt(zoom)` (fondu linéaire de l'opacité de la carte entre 1,85 et 2) ; `clampPan()` extrait et rappelé aussi dans `setViewport`. Chaque cran de « − », de molette ou de pincement divise le zoom par 1,16 : partant de 1, le 4e cran donne 1,81 (encore la vue de jeu), le 5e 2,10 (carte opaque).
- **Vue décalée persistante** : au relâchement d'un glissement, `endPan()` arrête le geste sans annuler le décalage (`panned()` dit si la vue est décalée) ; `resetPan()` annule le décalage (retour lissé k = 7, k = 26 pendant le geste). Le décalage reste borné à 72 % du demi-cadre visible, comme avant.
- **Recentrage** : bouton rond `#btn-recenter` (glyphe ◎, `aria-label` et `title` « Recentrer sur le personnage (V) »), posé au-dessus de la rangée caméra (`.btn-recenter { left: 0; bottom: calc(100% + 8px) }`, hors flux), caché par défaut et affiché seulement quand la vue est décalée (décalage caméra, ou en carte décalage de la carte) ; touche **`V`**, libre (déjà prises : Espace, Entrée, Échap, F, G, H, R, J, I, C, P, Q, E, ZQSD/WASD, flèches). Tout déplacement du personnage — clic ou tap au sol, approche d'un élément interactif, clavier, clic sur la carte — annule le décalage ; depuis la carte, il ramène en plus au dernier zoom de jeu (`lastGameZoom`, dernier zoom ≤ 1,85).
- **Carte illustrée** (`app/src/ui/mapView.ts`, nouveau ; canevas 2D `#map-canvas` superposé à la 3D dans `#viewport`, `z-index: 1`, `pointer-events: none` — les gestes continuent d'atteindre le canevas de jeu, la scène 3D continue d'être rendue dessous) :
  - fenêtre monde `[−48..52] × [−64..18]` (100 × 82 u), nord en haut ; feuille de parchemin `#f8f1e0` à double liseré, ombre et repère « N » à flèche, fond `#efe5cf`. Cadrage : portrait (tablette, téléphone) marges haut 196 / bas 132 px, bureau haut 74 / bas 92 px, côtés 16 px. Échelles et centres mesurés : 1280×720 → 6,756 px/u, centre (640 ; 351) ; 820×1180 → 7,88 px/u, (410 ; 622) ; 390×844 → 3,58 px/u, (195 ; 454), feuille 374 × 308 px, sous le HUD ;
  - terrain : les six quartiers en pastel (village `#ead9b0`, bois `#cfdfb8`…) avec contour encre 1,6 px et liseré pointillé intérieur, rivière et hachures, étang des sources, pont à planches, sentiers en pointillés, rochers, arbres (ronds colorés + trait), bambous (traits verticaux), torii, sanctuaire ; bâtiments : maison (corps + toit), pagode (corps étroit, trois toits débordants), auvent rayé, kiosque, monument ;
  - masques : grille 100 × 90 étirée à l'échelle de la carte (lissage bilinéaire), composée par `ImageData` : zones **explorées** en terrain net, zones **connues** non explorées en même terrain sous un voile de papier à 46 %, reste en **parchemin nu**. `viewMask.knownGrid()` ajouté (`app/src/render/app/viewMask.ts`). Le canevas n'est reconstruit que si la carte est visible et que la grille a changé (exploration ou révélation), une image par changement ;
  - noms (`MAP_LABELS`, `worldData.ts`) : six quartiers (Vicus Kitsune, Bois du Grand Renard, Bocage de l'est, Vergers de l'ouest, Sources du Grand Renard, Colline aux carillons) et trois lieux (Sanctuaire, Clairière du renardeau, Bosquet de bambous) ; un nom n'est porté que si son point d'ancrage est exploré ou connu ; Georgia, halo de papier, taille ajustée à la largeur. Sous une échelle de 5 px/u (téléphone), les noms de lieux secondaires se chevaucheraient : seuls les noms de quartiers restent portés ;
  - PNJ : pictogrammes seulement (buste dans la couleur de la robe, tête claire), sans nom, et **seulement à portée de vue** (≤ 24 u), même règle qu'en jeu ; un repère de quête coiffe le pictogramme si le PNJ en porte un ;
  - repères d'objectifs : cibles non récoltées des quêtes actives (lanternes q1, herbes q2, braseros q4, théiers q5, carillons q6, fleurs de lune q7, brumes q8, lanternes des sources q10, renardeau q3, hibou q9) et PNJ marqueurs (quête disponible ou à rendre) hors de vue ; losange doré `#e2b24a` (cible), bleu `#5f8fd0` (à rendre), rouge `#d96a5a` (quête disponible), halo pulsant. Un repère est dessiné même sur une zone masquée, sur le parchemin nu : le terrain autour reste masqué ;
  - personnage : disque `#b5462f` à pointe d'orientation et halo pulsant, nom du personnage au-dessus.
- **Déplacement depuis la carte** (`game.ts`, `handleTap`) : en carte (zoom > 1,85), un appui court sans glisse donne la destination (`screenToWorld` → `nearestWalkable(x, z, 0,36 ; 3,2)` en partant de la cible) ; hors du territoire ou sur l'eau, rien (on reste en carte) ; sinon les décalages caméra et carte sont annulés, le zoom revient à `lastGameZoom`, le personnage marche en ligne droite (même déplacement que le clic au sol) et la caméra recentrée le suit ; une destination à moins de 0,2 u ne déclenche rien. (Remplacé le même jour par un trajet calculé qui contourne les obstacles : voir la section « Déplacement depuis la carte avec contournement, repère « quête disponible » masqué » ; le clic au sol en vue de jeu reste en ligne droite.) Un glissement sur la carte déplace la carte (borné à 22 % du cadre, `panByPixels`) et ne donne pas de destination ; le bouton ◎ recentre aussi la carte.
- **HUD et tactile** (`style.css`, `index.html`) : les conteneurs `#hud-camera`, `#hud-actions`, `#hud-spells` passent en `pointer-events: none` (seuls les boutons capturent le toucher, plus les vides entre deux boutons). Téléphone ≤ 520 px : boutons ronds de la caméra à 48 px et bouton d'interaction sur sa propre ligne au-dessus des actions (`position: absolute ; right: 0 ; bottom: calc(100% + 8px)`). Cela corrige deux recouvrements mesurés en 390×844 : le bouton « Parler à … » recouvrait le centre du bouton « − » (le toucher tombait sur `#btn-interact-label`, zoom impossible dès qu'un prompt était affiché) et « Familier » mordait la rangée caméra de 8 px. Bureau et tablette : mise en page inchangée.
- **Ordre de rendu corrigé** (`game.ts`, trouvé par le harnais) : `mapView.setVisible(true, blend)` est appelé avant `mapView.draw(...)` ; auparavant la première image en carte montrait un canevas encore vide (pixels transparents).
- **Aide dans Paramètres** (`ui.ts`) : « Regarder autour » indique que la vue reste où on la laisse ; ajout de « Recentrer la vue » (bouton ◎ au-dessus des contrôles caméra, ou touche V, bouton visible seulement vue décalée) et de « Carte » (toucher un lieu pour y envoyer le personnage, glisser pour déplacer la carte) ; « Caméra » signale qu'on peut dézoomer jusqu'à la carte.

**Vérifications réelles** (Chrome headless, build de production `vite preview` port 5186, profils neufs ; harnais CDP `map-check.mjs` — 53 contrôles en 1280×720 souris réelle, 51 en 820×1180 tactile CDP, 47 en 390×844 tactile CDP —, `map-full.mjs` (17 visites), `ext-play.mjs` (163), `old-save.mjs` (20 et 18), `idle-cpu.mjs`) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`dist/index.html` 15,15 kB, `assets/index-DE0zexsW.css` 22,99 kB, `assets/index-6sRC8gV5.js` 740,57 kB, gzip 197,90 kB ; avant cette passe : JS 725,16 kB, gzip 194,09 kB).
- `map-check.mjs` : 53/53 (bureau), 51/51 (tablette), 47/47 (téléphone), 0 erreur console (la 404 `favicon.ico` préexistante est écartée).
  - Vue par défaut : carte cachée, bouton recentrer caché, zoom 1 ; sélection de la destination par le harnais : (0 ; 5,5) au village.
  - Glissement du fond : le décalage reste après relâchement (bureau : pan x −3,08 / z +0,69, `panning: false` ; tablette −2,70 / 0,60 ; téléphone −3,78 / 0,84), bouton ◎ visible ; clic réel sur ◎ → pan 0 et bouton caché ; touche `V` → même effet ; clic au sol → le personnage part (0,91 u en bureau, 0,78 en tablette, 1,20 en téléphone) et la vue se recentre ; clavier (bureau) → marche de 3,42 u et recentrage.
  - Dézoom par clics réels sur « − » : carte visible à opacité 1, mode carte, zoom 2,1003 (5 crans).
  - Couches : village exploré ; colline connue non explorée (`knownAt` vrai, `exploredAt` faux) ; herbe de q2 à (15,4 ; −23,6) ni explorée ni connue ; sources masquées. Pixels du canevas (moyenne 7 × 7) : zone masquée = papier (248 ; 241 ; 224), village = terrain (214 ; 194 ; 152), colline = lavis (236 ; 234 ; 209), différent du village ; à 32 px du repère de l'herbe (côté gauche et côté nord) = papier sur les trois formats (le repère ne révèle pas le terrain autour).
  - PNJ : les six PNJ du village sont listés sur la carte et visibles en jeu ; aucun PNJ hors de portée de vue n'est listé (`view.npcs()` hors vue ⊄ carte).
  - Repères : 6 repères actifs (cinq herbes de q2 en zone masquée et Yuzu, quête disponible, aux vergers), dont l'herbe masquée présente avec `kind: target` (règle modifiée le même jour : un repère de PNJ hors vue n'est affiché que si son emplacement est exploré ou connu ; voir la section suivante).
  - Carte et gestes : glisser sur la carte décale la carte (pan 80 / 40 px en bureau), reste en carte, bouton ◎ visible, aucun déplacement du personnage ; ◎ ramène la carte à pan 0 et cache le bouton.
  - Clic sur la carte : destination sur sol praticable et dans l'écran — (−8 ; 0,2) depuis (−5,1 ; 6,6) en bureau ; retour à la vue de jeu (zoom 1,81), personnage arrivé à 0,000001 u de la destination, 7,03 u parcourus, caméra qui le suit (écart 0,0003 u, zoom 1,81).
  - Zoom avant : retour à la vue de jeu, carte cachée, mode jeu, opacité 0.
  - HUD : bouton ◎ dans l'écran (bureau : 12..60 × 602..650 ; caméra 12..228 × 658..706 ; actions 751..1268 × 638..706), sans chevauchement avec les actions, la quête ni les menus ; clic réel sur ◎ en jeu → vue recentrée, bouton caché.
- `map-full.mjs` (17 visites, 6 repères, 6 PNJ, zoom 2,1003, `dirty: false`) : carte plein territoire lisible en bureau (échelle 6,756), tablette (7,88) et téléphone (3,58 : noms de quartiers seuls, plus de chevauchement). Captures 283, 286, 289.
- Non-régression : `ext-play.mjs` 163/163 (seule erreur console : la 404 `favicon.ico` préexistante) ; `old-save.mjs` 20/20 (grille) et 18/18 (sans `explored`) — la mesure « aucune écriture au repos » attend désormais 6 s après le téléport avant de compter, pour laisser passer le tick de sauvegarde de 5 s dû au déplacement (sans quoi l'écriture légitime du déplacement était comptée) ; `idle-cpu.mjs` : création 0,05 % d'un cœur, jeu au repos 12,45 %, après marche 9,93 %, 0 rendu d'aperçu, `saveWrites` delta 0 au repos et 1 après la marche (comme avant), `requestAnimationFrame` 30,1/s.
- Captures : 12 nouvelles (279 à 290) en 1280×720, 820×1180 (tactile) et 390×844 (tactile) : carte partielle village + colline connue, vue et carte décalées avec bouton ◎, marche depuis la carte, carte plein territoire sur les trois formats, HUD téléphone avec prompt et bouton ◎.

Non vérifié : tablette et téléphone physiques (tactile simulé par CDP) ; rendu de la carte sur un vrai GPU (canvas 2D, dépend du navigateur) ; lisibilité des noms à 9 px sur 390×844 ; `fog-ext.mjs` n'est pas rejoué car il mesurait l'ancien retour de la vue au relâchement (comportement changé volontairement), ses contrôles de zones connues et de brume étant repris par `map-check.mjs` et `ext-play.mjs` ; le déplacement depuis la carte est depuis calculé avec contournement des obstacles (voir la section suivante).

### Déplacement depuis la carte avec contournement, repère « quête disponible » masqué (2026-12-27, demande de Bruno)

Demande de Bruno : un déplacement lancé depuis la carte ne doit plus s'arrêter au premier obstacle — il faut contourner bâtiments, rivière (par le pont), rochers et étang ; si la destination n'est pas atteignable, le personnage doit aller au point atteignable le plus proche et s'y arrêter. Le déplacement au clic dans la vue de jeu reste en ligne droite (déjà validé). Sur la carte, le repère « quête disponible » d'un PNJ hors de portée de vue ne doit plus apparaître quand son emplacement n'est ni exploré ni connu ; il reste affiché si l'emplacement est exploré ou connu, et les repères des objectifs de quête en cours restent marqués, y compris sur parchemin nu. Cible : bureau et tablette uniquement (décision de Bruno du 2026-12-27 : le téléphone n'est pas une cible ; le format 390×844 n'est plus testé ni capturé).

**Ce qui est ajouté ou changé**

- **Calcul de chemin** (`app/src/simulation/pathfind.ts`, nouveau) : `findPath(sx, sz, tx, tz)` renvoie `{ points, reached }` (points de passage, dernier point = destination ou point atteignable le plus proche) ou `null` si aucune case praticable n'existe au départ ou à l'arrivée.
  - grille de praticabilité de 0,5 u sur tout le territoire (193 × 156 cases, x −46..50,5, z −61,5..16,5), construite une seule fois au premier besoin, au modèle `canStand(x, z, 0,36)` de la marche ;
  - A* à 8 voisins sans coupe d'angle, heuristique octile, tas binaire sur tableaux typés réutilisés (aucune allocation par recherche ; `stamp`/`gScore`/`parent` remis à zéro par remplissage) ; **chaque arête est vérifiée** par `segmentClear` (`canStand` échantillonné tous les 0,1 u) : la grille de 0,5 u peut laisser deux cases voisines libres alors qu'un collider étroit — lanterne décorative à (22,6 ; 3,6), garde-fou latéral du pont large de 0,18 u — coupe le segment entre leurs centres ; c'est ce qui bloquait le personnage au premier essai (arrêt à 9,46 u de la destination en tablette, puis à 27,42 u de la colline) ;
  - lissage par visibilité directe : depuis le point courant, saut au point brut le plus loin visible (`segmentClear`, 0,1 u) ; si même le pas brut suivant n'est pas visible (départ exact hors du centre de sa case), un point de contournement est cherché de part et d'autre de la normale (±0,25 à ±1,5 u) et validé des deux côtés ;
  - destination inatteignable : `reached = false`, le dernier point est la case atteignable la plus proche de la cible (repli sur la case fermée de distance octile minimale à la cible).
- **Suivi du chemin** (`app/src/game.ts`, `stepPlayer`) : `movePath` / `pathIndex` ; le personnage vise le point de passage courant et passe au suivant dès qu'il est à moins de 0,26 u ; arrivée à moins de 0,1 u de la destination comme avant ; bloqué sur un point intermédiaire, il passe au point suivant ; bloqué au dernier, il abandonne la destination et l'interaction en attente (comportement d'origine). `clearMoveTarget()` (cible, chemin, repère de destination) est appelé dans tous les cas où la cible était déjà effacée : glissement hors carte, interaction, clavier, arrivée, entrée en jeu, téléportation. Le repère de destination est posé sur le dernier point réellement atteignable. `player()` (API de débogage) expose `path` et `pathIndex`.
- **Clic au sol et approche d'un élément interactif** en vue de jeu : inchangés, ligne droite (`movePath = null`). Clic sur la carte : `nearestWalkable` puis `findPath` ; si `findPath` renvoie `null`, trajet direct vers le point corrigé.
- **Repère « quête disponible » / « à rendre » d'un PNJ hors vue** (`buildMapState`) : le repère n'est ajouté que si `viewMask.exploredAt` ou `viewMask.knownAt` est vrai à la position du PNJ. Aucune zone révélable (sanctuaire, bosquet, clairière, sources, colline) ne couvre les vergers : Yuzu (-29,6 ; 12,4) disparaît de la carte tant que le joueur n'y est pas allé. Les cibles des quêtes en cours (herbes de q2, etc.) restent marquées partout, y compris sur parchemin nu.

**Vérifications réelles** (Chrome headless, build de production `vite preview` port 5186, profils neufs ; harnais CDP `map-travel.mjs` (6 trajets), `map-check.mjs`, `map-marker.mjs`, `map-full.mjs`, `ext-play.mjs`, `old-save.mjs`, `idle-cpu.mjs` ; sonde Node sur `simulation/pathfind.ts` seul ; un seul Chrome à la fois — deux harnais lancés en parallèle s'occluent et faussent le suivi) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`assets/index-5XoSWilw.js` 744,05 kB, gzip 199,50 kB ; `assets/index-DE0zexsW.css` 22,99 kB inchangé ; `dist/index.html` 15,15 kB ; avant cette passe : JS 740,57 kB, gzip 197,90 kB).
- Sonde Node 26.15.1 (modules `simulation/` copiés hors du dépôt, exécutés directement) : les 6 trajets de référence sont `reached = true` avec 0 échantillon non praticable sur 2 728 ; 397 chemins tirés au hasard entre points praticables du territoire : 0 chemin invalide, 0 non atteint, pire détour ×4,95 (est du bocage → sud de la rivière, passage obligé par le pont à l'ouest) ; premier appel 322 ms (construction de la grille incluse), puis 10 à 88 ms par chemin.
- `map-travel.mjs` : destinations cliquées sur la carte (vrais clics souris / touchers CDP), suivi de position toutes les 150 ms, contrôle de chaque segment à 0,1 u sur `canStand(…, 0,36)`.
  - Bureau 1280×720 : 6/6 trajets arrivés, 0 erreur console, 0 échantillon non praticable sur 2 611.
  - Tablette 820×1180 (tactile CDP) : 6/6, 0 erreur, 0 échantillon non praticable sur 2 580.
  - Détail bureau (entre parenthèses, tablette quand différent) : clic carte 70 à 608 ms au premier clic (construction de la grille + recherche), 70 à 164 ms ensuite.

| Trajet (départ → cible cliquée) | Arrivée | Durée | Parcouru / ligne droite | Écart max à la ligne droite | Pont | Points de passage |
| --- | --- | --- | --- | --- | --- | --- |
| Village (0 ; 5,5) → Sources (8 ; −52), étang au centre : cible corrigée en (10,7 ; −52) | (10,70 ; −52,00), écart 0,000 | 12,0 s | 62,6 / 55,8 u | 9,5 u | oui | 8 (pont à x ≈ 3,75, couloir des sources à x ≈ −0,75, contourne l'étang par l'est) |
| Village → Bocage (31,5 ; 2,5) | (31,50 ; 2,50), écart 0,000 | 5,8 s | 30,6 / 30,6 u | 0,5 u | non | 3 (trajet direct, rien sur la ligne) |
| Village → Vergers (−31,5 ; 4) | (−31,49 ; 4,00), écart 0,008 | 5,7 s | 30,5 / 30,5 u | 0,2 u | non | 3 (direct) |
| Village → (−8 ; −10), derrière la pagode : la ligne droite traverse la pagode | (−8,00 ; −10,00), écart 0,000 | 3,3 s | 17,8 / 16,4 u | 2,9 u | non | 5 (passe à l'est puis au sud de la pagode : (−1,75 ; 0,25) → (−3,25 ; −7,75) → (−4,75 ; −8,75)) |
| Village → Colline (36,5 ; −29) | (36,48 ; −29,00), écart 0,058 | 10,6 s | 56,1 / 49,0 u | 12,9 u | oui | 7 (pont, lisière du bosquet de bambous, couloir de la colline) |
| Bocage (31,5 ; 2,5) → Vergers (−31,5 ; 4) : traversée du village d'est en ouest | (−31,50 ; 4,00), écart 0,000 | 11,5 s | 61,8 / 61,8 u | 0,8 u | non | 3 (direct, passe au nord du monument) |

  - Tablette : mêmes six trajets, écarts d'arrivée 0,000 à 0,028 ; durées 10,9 s (sources), 5,9 s (bocage), 5,8 s (vergers), 3,5 s (pagode), 10,5 s (colline), 11,6 s (bocage → vergers) ; parcouru 30,6 à 62,1 u ; même usage du pont sur sources et colline ; clic carte 178 à 597 ms au premier clic, 180 à 271 ms ensuite.
- `map-check.mjs` : 56/56 (bureau, souris réelle), 54/54 (tablette, tactile CDP), 0 erreur console ; nouveaux contrôles : q5 `available`, emplacement de Yuzu ni exploré ni connu → aucun repère à ses coordonnées (seuls les 5 repères `target` des herbes de q2 sont présents) ; après téléportation sur place, Yuzu est explorée, en vue et listée comme PNJ sur la carte ; de retour au village (−5,1 ; 6,6), hors de vue, son repère `kind: quest` est présent (6 repères). Les contrôles des cibles en zone masquée restent verts. Le clic carte de la section E (7 u) passe par le calcul de chemin : arrivée à 0,000001 u, 7,03 u parcourus.
- `map-marker.mjs` : bureau et tablette — avant visite : q5 `available`, emplacement ni exploré ni connu, aucun repère sur la carte ; sur place : vergers explorés ; retour au village : repère `kind: quest` présent (1 repère).
- `map-full.mjs` (17 visites, 6 repères, 6 PNJ, zoom 2,1003, `dirty: false`) : bureau et tablette.
- Non-régression : `ext-play.mjs` 163/163 (seule erreur console : la 404 `favicon.ico` préexistante) ; `old-save.mjs` 20/20 (grille 72×74) et 18/18 (sans `explored`) ; `idle-cpu.mjs` : création 0,07 % d'un cœur, jeu au repos 13,67 %, après marche 14,42 % (avant : 0,05 / 12,45 / 9,93 %), 0 rendu d'aperçu, `saveWrites` delta 0 au repos et 1 après la marche, `requestAnimationFrame` 30,5/s en création et 26,5/s en jeu.
- Captures : 16 nouvelles (291 à 306) en 1280×720 et 820×1180 : trajets avec pont et arrivées aux quatre quartiers, contournement de la pagode, repère « quête disponible » masqué puis affiché après visite des vergers.

Non vérifié : la branche de repli « point atteignable le plus proche » (`reached = false`) n'a pas pu être déclenchée par un clic réel — toutes les zones praticables actuelles sont reliées entre elles (397 couples tirés au hasard : 0 non atteint) ; elle n'est couverte que par relecture du code. Tablette physique (tactile simulé par CDP) ; temps du premier clic mesurés en rendu logiciel headless (SwiftShader), non représentatifs d'un appareil réel ; téléphone 390×844 hors cible depuis la décision du 2026-12-27, plus testé ni capturé (la passe précédente l'avait mesuré et corrigé).

### Deux villages kitsune, quêtes à étapes, niveaux 1 à 10, boutiques et garde-robe (2026-12-28, demande de Bruno)

Demande de Bruno : deux nouveaux villages kitsune, l'un au nord au-delà des Sources du Grand Renard, l'autre à l'est au-delà de la Colline aux carillons, chacun avec habitants, quêtes et boutique ; des quêtes plus compliquées sans chronomètre (chaînes de plusieurs étapes entre villages, objets à transporter, conditions à remplir, énigmes ou indices lisibles pour enfants avec réessai immédiat) ; des niveaux portés à 10, chaque palier apportant un sort ou une capacité visible ; une boutique dans chaque village y compris Vicus Kitsune, avec chapeaux, tenues et accessoires contre des kobans, essayage avant achat et écran Garde-robe ; des vêtements visibles en jeu et dans le Sac. Cible inchangée : bureau 1280×720 (souris) et tablette 820×1180 (tactile) ; téléphone 390×844 hors cible (décision du 2026-12-27). Tout ce qui était validé reste inchangé : style pastel à contours et hachures, Sac, carte illustrée, vue décalée et recentrage, trajet depuis la carte, hibou volant, arrivée stabilisée, visage `hero`, menu Paramètres, absence de son, garde-robe de tenues enregistrées (`WARDROBE_KEY`), sorts historiques (Feu-follet, Souffle, Lueur) non verrouillés, sauvegardes `version: 1`.

**Ce qui est ajouté**

- **Monde** (`app/src/simulation/worldData.ts`) :
  - *Yukimura* (x 1 ; z −79 ; 15 × 12), village sous la neige au nord des sources : maison de l'Ancienne Yukino, échoppe de Tsuru (toit menthe), trois maisons de neige, torii d'entrée, lanternes ; Ancienne Yukino, Tsuru et Tobio ;
  - *Akatsuki* (x 62 ; z −29 ; 14 × 12), village des lanternes à l'est de la colline : maison de l'Ancienne Hoshi, boutique de Sumire (toit rose), trois maisons, torii, lanternes célestes ; Ancienne Hoshi, Sumire et Riku ;
  - deux couloirs praticables : Sources → Yukimura (x −0,6..3,2 ; z −70..−60,5) et Colline → Akatsuki (x 48,5..56 ; z −31,2..−26,8) ; bornes caméra `CAMERA_BOUNDS` : x −46..77, z −92..17,5 ;
  - cibles des nouveaux sorts : 3 cristaux de givre (Yukimura), 3 miroirs d'aurore (Akatsuki), 5 lanternes célestes (2 à Yukimura, 3 à Akatsuki), 6 tambours de fête (2 à Yukimura, 2 à Akatsuki, 2 au sanctuaire), la grande lanterne de la fête (place du village) et la lanterne du vœu (près du sanctuaire) ; quatre cachettes : village (3 baies avec Grand flair), sanctuaire (Tambour d'or), Yukimura (cristal de givre), Akatsuki (graine d'aurore) ;
  - carte illustrée étendue (`app/src/ui/mapView.ts` : `VIEW_MIN_X = −48, VIEW_MAX_X = 78, VIEW_MIN_Z = −95, VIEW_MAX_Z = 18` ; libellés « Yukimura » et « Akatsuki »), sol et éparpillement élargis.
- **PNJ** (six nouveaux, même modèle et mêmes règles que les douze existants — dix-huit en tout : Sayuri, Kenta, Hana, Tamako, Taro, Ren, Yuzu, Kenji, Nao, Tetsu, Aki, Haru, Yukino, Tsuru, Tobio, Hoshi, Sumire, Riku — aucun `hero`) : Ancienne Yukino (ancienne de Yukimura), Tsuru (couturière, échoppe de Yukimura), Tobio (petit tambourinaire, q14), Ancienne Hoshi (ancienne d'Akatsuki), Sumire (marchande d'étoffes, boutique d'Akatsuki), Riku (apprenti musicien, sans quête).
- **Objets** (`ITEMS`) : Cristal de givre, Graine d'aurore, Tambour d'or, Lettre pour Yukimura, Sablier de givre, Lanterne de la fête.
- **Quêtes q11 à q16** (total 16), chaînes à étapes (`steps` : étape automatique sur cible ou cachette, dialogue de PNJ, objets remis, compteur x/y), conditions de niveau (`minLevel`), de quête préalable (`after`) et d'objet à posséder (`needsItem`, non consommé), objets remis à l'acceptation (`gives`) ; aucune impasse, aucun chronomètre :
  - q11 « La lettre pour Yukimura » (Ancienne Sayuri, niveau 3, après q4) : remettre la lettre à l'Ancienne Yukino → glacer les 3 cristaux au Souffle de givre (T) → apporter un cristal à Tsuru → revenir voir Sayuri ; 40 kobans, 200 XP, 1 baie ;
  - q12 « Le sablier de givre » (Ancienne Yukino, niveau 4, après q11) : remettre le sablier à l'Ancienne Hoshi → réveiller les 3 miroirs d'aurore à Éclat de miroir (Y) → énigme d'Hoshi (3 choix, indice, « Réessayer ») → fouiller la cachette d'Akatsuki au Flair (R) → revenir voir Yukino ; 50 kobans, 260 XP, 2 baies ;
  - q13 « Les lanternes célestes » (Ancienne Hoshi, niveau 6, après q12, demande 1 graine d'aurore) : cueillir 2 feuilles de thé au verger → les apporter avec la graine à Sumire → allumer les 3 lanternes célestes d'Akatsuki à Lueur d'aurore (U) → les 2 de Yukimura → revenir voir Hoshi ; 60 kobans, 280 XP, 2 baies ;
  - q14 « Le Tambour d'or » (Tobio, niveau 7, après q13) : trois énigmes (Yuzu au salon de thé, Tetsu au bocage, Haru sur la colline) → fouiller la cachette au pied de l'arbre sacré au Flair (R) → revenir voir Tobio ; 65 kobans, 300 XP, 2 baies ;
  - q15 « La fête des lanternes » (Ancienne Sayuri, niveau 8, après q14) : faire vibrer les 2 tambours de Yukimura à Mélodie du tambour (B) → les 2 d'Akatsuki → allumer la grande lanterne de la place à Lueur d'aurore (U) → revenir voir Sayuri ; 80 kobans, 340 XP, 2 baies ;
  - q16 « Le vœu du Grand Renard » (Ancienne Sayuri, niveau 9, après q15, demande 1 cristal de givre, non consommé) : montrer le cristal à Yukino puis à Hoshi → faire vibrer les 2 tambours du sanctuaire (B) → allumer la lanterne du vœu (U) → revenir voir Sayuri ; 120 kobans, 420 XP.
  - `QUEST_ORDER` (`state.ts`) n'est pas l'ordre numérique : `q1, q2, q5, q3, q4, q9, q6, q7, q8, q10, q11, q12, q13, q14, q15, q16` ; « Aventure terminée ! » n'est plus déclenchée qu'à la seizième quête terminée (texte : « Toutes les quêtes de Vicus Kitsune, de Yukimura et d'Akatsuki sont accomplies. »).
  - Énigmes : nœud `riddle` (`dialogs.ts`) ; mauvaise réponse → « Indice : … » et boutons « Réessayer » (retour au même choix) et « Plus tard » ; bonne réponse → phrase de félicitation et « D'accord » ; aucune consommation d'objet à une mauvaise réponse.
- **Niveaux 1 à 10** (`MAX_LEVEL = 10`, `XP_THRESHOLDS = [0, 50, 130, 260, 450, 650, 880, 1130, 1400, 1700]`) ; chaque palier a un déblocage visible, annoncé dans la bannière « Niveau N atteint ! », listé dans le Journal et dans l'aide des Paramètres :
  - niveau 2 : Souffle de givre (T) ;
  - niveau 3 : Flair du familier (R) — le familier fouille les cachettes ;
  - niveau 4 : Éclat de miroir (Y) ;
  - niveau 5 : Récolte abondante — +1 herbe-lune, +1 feuille de thé et +1 cristal de givre à chaque récolte (pas les baies) ;
  - niveau 6 : Lueur d'aurore (U) ;
  - niveau 7 : Élan kitsune — déplacement ×1,10 et recharge du familier ×0,7 ;
  - niveau 8 : Mélodie du tambour (B) ;
  - niveau 9 : Grand flair — cachettes repérées 1,5 u plus loin (portée 5,0 → 6,5 u) et +1 à la fouille d'une cachette : 3 baies à la cachette du village, +1 cristal de givre (2 au total) à la cachette de Yukimura, rien de plus sur les cachettes au Tambour d'or et à la Graine d'aurore ;
  - niveau 10 : Bénédiction du Grand Renard — recharge des sorts et du familier ×0,75, halo doré autour du familier.
  - Feu-follet, Souffle et Lueur restent disponibles au niveau 1 (`SPELL_UNLOCK`).
- **Boutiques** (`SHOPS`, `shopStock`, `buyClothing`), une par village ; chaque article montre son prix et son niveau requis, avec « Essayer » et « Acheter » ; l'essai met la pièce sur le portrait du panneau et sur le personnage en jeu sans débiter de kobans, « Retirer l'essai » revient à la tenue réelle ; l'achat porte immédiatement la pièce (toast « Acheté et porté : … ») ; sous le niveau requis, les deux boutons sont désactivés (« Niveau N requis ») :

| Boutique | Article | Type | Prix | Niveau |
| --- | --- | --- | --- | --- |
| Étal de Kenta (Vicus Kitsune) | Foulard de renard | accessoire | 16 | 1 |
| Étal de Kenta | Capeline de paille | chapeau | 22 | 1 |
| Étal de Kenta | Tablier de village | tenue | 30 | 1 |
| Échoppe de Tsuru (Yukimura) | Moufles de neige | accessoire | 24 | 3 |
| Échoppe de Tsuru | Bonnet de neige | chapeau | 30 | 3 |
| Échoppe de Tsuru | Manteau de givre | tenue | 42 | 4 |
| Boutique de Sumire (Akatsuki) | Chapeau de fête | chapeau | 38 | 5 |
| Boutique de Sumire | Éventail d'aurore | accessoire | 30 | 5 |
| Boutique de Sumire | Kimono d'aurore | tenue | 54 | 6 |

  - L'étal de Kenta garde la baie de renard (6 kobans) et le collier à grelot forgé par Tetsu (2 baies).
- **Garde-robe** (écran `dressing`, bouton du menu à cinq entrées ou touche O) : portrait du personnage, trois catégories (Chapeaux, Tenues, Accessoires), « Porter » sur chaque pièce achetée, « Porté » désactivé pour celle qui est en place, « Tenue d'origine » (la tenue de création du personnage : pour un nouveau personnage, bandeau, robe, aucun accessoire). La garde-robe de tenues enregistrées des Paramètres (sauvegarder / appliquer / supprimer) est inchangée.
- **Rendu** : variantes de tenues, chapeaux et accessoires dans `kitsune.ts` (tablier, manteau, kimono, capeline, bonnet, chapeau de fête, foulard, moufles, éventail) et `dynamic.ts` (cristaux, miroirs, lanternes célestes, tambours, lanternes de fête et du vœu, cachettes) ; le personnage en jeu et le portrait du Sac reflètent la tenue portée.
- **Exploration** (`app/src/simulation/exploration.ts`) : grille portée à 116 × 110 = 12 760 cases (`MASK_X0 = −72, MASK_Z0 = −117`) ; migration exacte des deux anciennes grilles (100 × 90 : décalage x 0, z 20 ; 72 × 74 : décalage x 12, z 34) ; zones révélées `yukimura` (1 ; −79 ; r 14) et `akatsuki` (62 ; −29 ; r 14).
- **Chemin** (`app/src/simulation/pathfind.ts`) : grille `X0 = −46, Z0 = −93, NX = 250, NZ = 222`.
- **Sauvegarde** : format `version: 1` inchangé ; `normalizeState` ramène `ownedClothes` à une liste vide s'il est absent, limite `originLook` aux pièces de base — et, pour une sauvegarde sans `originLook`, reprend l'apparence qu'elle enregistre —, retire les articles de boutique portés mais non possédés (remplacés par la pièce de base), reconstruit la grille migrée et appelle `reconcileUnlocks`.
- **Interface** : jusqu'à sept sorts dans `#hud-spells` (T, Y, U, B en plus de F, G, H ; en tablette 4 puis 3 par rangée) ; menu à cinq boutons (Journal, Sac, Familiers, Garde-robe, Paramètres) ; Journal avec quêtes à étapes, conditions et paliers de niveau ; aide des Paramètres à jour. Deux corrections après mesure : `.hud-hint` remonté au-dessus de la rangée d'actions (`bottom: 94px`) et `.toast` remonté (136 px en bureau, 268 px en tablette) pour ne plus passer sous la barre des sorts ; `.hud-spells` élargi à 376 px en tablette.

**Vérifications réelles** (Chrome headless, build de production `vite preview` port 5186, profils neufs ; harnais CDP `chain2.mjs` et `ext-play2.mjs` ; souris réelle en 1280×720, tactile CDP en 820×1180) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`assets/index-33u40flV.js` 781,67 kB, gzip 213,35 kB ; `assets/index-BO2_Kl2J.css` 24,12 kB, gzip 5,91 kB ; `dist/index.html` 16,68 kB ; avant cette passe : JS 744,05 kB, gzip 199,50 kB ; CSS 22,99 kB).
- Sonde hors navigateur (Node, modules `simulation/` compilés hors dépôt) : `SONDE OK`, 0 échec — 49 points importants avec approche praticable ; 5 trajets de référence (`village → Yukimura` 83,2 u, `village → Akatsuki` 83,4 u, `sources → Yukimura` 24,5 u, `colline → Akatsuki` 25,5 u, `Yukimura → Akatsuki` 103,7 u, 0 segment non praticable) ; 196 chemins tirés au hasard, 0 invalide, 0 non atteint ; migrations 100 × 90 et 72 × 74 exactes ; chaîne complète q1..q16 (q6..q10 simulées) jusqu'au niveau 10 ; conditions de niveau, d'objet et de prérequis ; sorts et talents par niveau ; boutiques, achats, essai/port, restauration, normalisation ; sauvegarde et ancienne sauvegarde `version: 1` ; dialogues, énigmes avec réessai et contrôles d'objets.
- Parcours complet `chain2.mjs` (création, q1 réelle, état de fin de q4 injecté au niveau 3 avec 120 kobans, puis q11 à q16 en clics et touches réels, téléportation vers les PNJ et cibles, fouille des cachettes à la touche R, essayage/achat/garde-robe, Sac, Paramètres, carte agrandie, trajet depuis la carte, ancienne sauvegarde 100 × 90) : **181 contrôles, 0 échec, 0 erreur console** en 1280×720 (`desktop-chain2-report.json`, 27 captures) ; **181 contrôles, 0 échec, 0 erreur console** en 820×1180 (`tablet-chain2-report.json`, 27 captures). Détail bureau :
  - départ : 3 sorts (Feu-follet, Souffle, Lueur) et 5 boutons de menu ; grille de 12 760 cases ; q1, q2, q5 ouvertes, q11 à q16 verrouillées ; HUD niveau 1 sans chevauchement (caméra 12..228, actions 922..1268) ;
  - q1 : dialogue de Sayuri, trois lanternes au Feu-follet, retour, 40 XP, niveau 1 ;
  - niveau 3 : Souffle de givre visible ; Étal de Kenta (Foulard 16, Capeline 22, Tablier 30, tous essayables et achetables, baie et collier présents) ; Échoppe de Tsuru (Manteau « Niveau 4 requis » désactivé, Bonnet essayable) ; Boutique de Sumire entièrement verrouillée (niveaux 5 et 6) ;
  - q11 : lettre remise (sac : lettre 0), 3 cristaux glacés, 1 cristal donné à Tsuru (sac : 2 cristaux), bannière « Quête terminée ! » (+40 kobans, +200 XP, +1 baie), « Niveau 4 atteint ! — Éclat de miroir », q12 disponible, bouton Éclat de miroir apparu ; bannière « Zone révélée » pour Yukimura à l'acceptation ;
  - q12 : sablier remis à Hoshi, 3 miroirs réveillés, énigme d'Hoshi (3 choix, indice, « Réessayer » revient au même texte, puis bonne réponse), cachette d'Akatsuki fouillée à la touche R réelle (`cache_3 = 1`, graine 1), bannière « Niveau 6 atteint ! — Récolte abondante · Lueur d'aurore », q13 disponible ; bannière « Zone révélée » pour Akatsuki à l'acceptation ;
  - q13 : graine et 2 thés confiés à Sumire (sac : thé 2, graine 0), 3 lanternes célestes d'Akatsuki puis 2 de Yukimura à la Lueur d'aurore, bannière « Niveau 7 atteint ! — Élan kitsune », q14 disponible ;
  - q14 : énigmes de Yuzu, Tetsu et Haru (3 choix, indice sur mauvaise réponse, « Réessayer », réussite), cachette du sanctuaire fouillée à la touche R (Tambour d'or), bannière « Niveau 8 atteint ! — Mélodie du tambour », q15 disponible, sept sorts visibles, HUD niveau 8 sans chevauchement (caméra 12..228, actions 432..1268) ;
  - q15 : 2 tambours de Yukimura puis 2 d'Akatsuki à la Mélodie (touche B et bouton), grande lanterne allumée à la Lueur d'aurore, bannière « Niveau 9 atteint ! — Grand flair », q16 disponible ;
  - q16 : cristal montré à Yukino puis Hoshi (sac : cristaux inchangés), 2 tambours du sanctuaire, lanterne du vœu allumée, bannière « Niveau 10 atteint ! — Bénédiction du Grand Renard » puis « Aventure terminée ! », 2 010 XP, niveau 10, 16 quêtes `done` ; cachette du village : +3 baies (Grand flair). Le bilan de 2 010 XP est celui de ce parcours, qui injecte 210 XP à la fin de q4 au lieu des 275 XP réels de q1, q2, q5, q3 et q4 ; le parcours naturel des seize quêtes donne 2 440 XP (et la sonde hors navigateur, qui ne crédite pas q6 à q10, 2 075 XP) ;
  - boutiques (200 kobans injectés pour le test) : essai de la Capeline (affichage « capeline|robe|none », aucun achat, 200 kobans inchangés), « Retirer l'essai » revient à « bandeau|robe|none », essai puis achat → 178 kobans, capeline possédée et portée, toast « Acheté et porté : Capeline de paille (22 kobans). » ; achats du Foulard et du Tablier → 132 kobans, 3 pièces possédées, capeline, foulard et tablier portés ; garde-robe (touche O) : titre « Garde-robe », portrait, trois catégories, 3 pièces « Porté » désactivé, « Tenue d'origine » → bandeau, robe, aucun accessoire (3 pièces conservées), « Porter » sur le Foulard → accessoire `foulard`, portrait « bandeau|robe|foulard|… » ; Sac : portrait avec `foulard` en 7e champ ; Paramètres : garde-robe enregistrée intacte (4 rubriques), aide « Mélodie du tambour » présente ;
  - carte agrandie : Yukimura et Akatsuki dans le cadre (571,4 ; 152,4) et (870,4 ; 397,6) sur 1280×720 ; clic sur la carte vers Yukimura (1 ; −76) : trajet passé, arrivée (1,00 ; −75,98) sans mouvement ;
  - ancienne sauvegarde (grille 100 × 90, sans `ownedClothes` ni `originLook`, personnage portant un foulard) : rechargée par « Continuer », grille migrée à 12 760 cases, position, kobans et niveau conservés ; `ownedClothes` reste vide, le foulard porté sans être possédé est remplacé par la pièce de base et `originLook` reprend l'apparence enregistrée (contrat corrigé par la passe « Rivière, bannières et tenue d'origine » ci-dessous) ;
  - tablette 820×1180 : mêmes contrôles ; HUD niveau 1 mesuré caméra 8..242 / actions 436..812 (hauteur 78), HUD niveau 8 caméra 8..242 / actions 284..812 (hauteur 248 : interaction 588..716 et 7 sorts sur 2 rangées de 4 + 3).
- Non-régression du parcours historique (`ext-play2.mjs`, 1280×720, souris réelle) : **164 contrôles, 0 échec** ; seule erreur console : `favicon.ico` 404 (préexistante) ; les dix quêtes q1 à q10 rejouées intégralement dans l'ordre (q5, q1, q2, q3, q4, q9, q6, q7, q10, q8), dialogues, sorts F/G/H (touches et boutons), hibou apprivoisé, 2 familiers actifs, collier forgé ; fin : 10 quêtes `done`, q11 disponible, q12 à q16 verrouillées, 382 kobans, 640 XP, niveau 5, sac { baie 3, herbe 6, thé 4 }, grille de 12 760 cases ; verger, bocage, sources et colline explorés, coin (−68 ; −82) non exploré ; aucune bannière « Aventure terminée ! » à la dixième quête.

**Non vérifié** : tablette physique (tactile simulé par CDP) ; parcours historique rejoué en 1280×720 seulement (le tactile tablette n'est couvert que par `chain2.mjs`, qui rejoue q1 et q11 à q16 et non q2 à q10) ; premier clic et fluidité en rendu logiciel headless (SwiftShader), non représentatifs d'un appareil réel ; téléphone 390×844 hors cible depuis la décision du 2026-12-27.

### Rivière, bannières, tenue d'origine et garde-robe (2026-12-28, corrections d'audit)

Demande de Bruno : corriger les défauts relevés par l'audit de la passe précédente et faire apparaître la rivière dans le monde 3D (elle est sur la carte illustrée au nord de Vicus Kitsune mais le pont n'enjambait rien). Cible inchangée : bureau 1280×720 (souris) et tablette 820×1180 (tactile) ; téléphone 390×844 hors cible (décision du 2026-12-27). Tout ce qui était validé reste inchangé par ailleurs ; sauvegardes `version: 1` toujours chargeables. Les étapes automatiques qui se valident avant que la quête les demande ne sont pas modifiées (comportement accepté).

**Ce qui est corrigé**

- **Tenue d'origine** (`app/src/simulation/state.ts`) : `sanitizeOriginLook(raw.originLook, base.character)` retombait sur le personnage de repli `PRESET_DEFAULT()` (bandeau, robe, aucun accessoire) au lieu de l'apparence enregistrée. Désormais `sanitizeOriginLook(raw.originLook, character)` reçoit le personnage sauvegardé nettoyé : pour une sauvegarde sans `originLook`, la tenue d'origine est l'apparence qu'elle enregistre (pièces de base ; une pièce de boutique n'est jamais une tenue d'origine et retombe sur la pièce de base). Pour un nouveau personnage, la tenue d'origine reste celle de la création ; `createInitialState` refuse désormais une pièce de boutique à la création (repli sur la pièce de base).
- **Contournement de la garde-robe enregistrée** : trois portes fermées —
  - `normalizeState` n'ajoute plus à `ownedClothes` les vêtements de boutique portés (`for (const worn …) push` supprimé) ; un article de boutique non possédé porté par un personnage sauvegardé est remplacé par la pièce de base ;
  - « Porter » dans les Paramètres (`wearOutfit`, `game.ts`) filtre la tenue enregistrée par `ownedClothes` via `ownedClothingLook(look, owned, apparence actuelle)` : une pièce non achetée dans la partie est ignorée (l'emplacement garde la pièce actuelle) et le toast l'annonce (« Tenue portée — articles non achetés dans cette partie ignorés. ») ;
  - « Porter » dans la garde-robe de l'écran de création (`ui.ts`) filtre avec une liste vide : seules les pièces de base s'appliquent.
  Le libre choix de base (fourrure, robe, ceinture, yeux, chapeau, tenue et accessoire de base) et l'enregistrement des tenues restent inchangés : une tenue enregistrée peut mentionner des articles achetés, ils ne s'appliquent que dans une partie où ils sont possédés.
- **Bannière en tablette** (`app/src/style.css`, media query tablette/portrait seulement, bureau inchangé) : `.banner` était centrée à `top: 16 %` et recouvrait `#hud-quest` (capture 336). Elle est placée à droite sous le menu : `top: 130px ; right: 8px ; left: auto ; max-width: calc(100% - 332px)`, transformation d'entrée `translate(0, 0)` et échelle 0,95 → 1.
- **Bannière de niveau tronquée (q4, q12, q16)** : `ui.banner` met les bannières en file (`bannerQueue`) au lieu de remplacer celle qui s'affiche ; les trois bannières spéciales (sanctuaire éveillé, sablier, aventure terminée) sont programmées à 4 600 ms au lieu de 7 600 ms pour s'enchaîner derrière « Niveau N atteint ! » (qui garde ses 6 200 ms). Sur q12 : « Quête terminée ! » 0–4,2 s, « Niveau 6 atteint ! » 4,6–10,8 s, « Le sablier a parlé » 11,15–16,35 s. Effet de bord assumé : une bannière déclenchée pendant qu'une autre s'affiche attend son tour (la bannière « Zone révélée » de q12 apparaît ainsi après « Niveau 4 atteint ! »).
- **Foulard de renard** (`app/src/palette.ts`, `app/src/render/characters/kitsune.ts`) : il utilisait `TORII_RED` (#fa8d99), presque la couleur de la robe par défaut `ROBE_CORAIL` (#ff8a80). Nouvelles couleurs `SCARF_RED` (#c93a52) et liseré `SCARF_TRIM` (#fff0cf) ; tour de cou plus épais (rayon 0,235 W, tube 0,078 W), liseré crème au-dessus, nœud devant et deux pans bordés de crème. Style de rendu inchangé.
- **Rivière dans le monde** : le tracé (`riverZ(x) = −14,5 + sin(0,1 x)`), la demi-largeur (2,0), le pont (`BRIDGE` : x 4, demi-largeur 1,15, demi-tablier 3,3, arche 0,55), les collisions (`inRiver`, `onBridge`, `groundHeight`, `canStand`) et la carte illustrée (`mapView.drawRiver`) existaient déjà ; seule l'eau n'était pas dessinée. Cause : `riverRibbonGeometry` (`app/src/render/world/shapes.ts`) avait un ordre de sommets inversé (normale −Y), éliminé par le back-face culling du matériau gravure (`FrontSide`). Ordre corrigé (comme `ribbonGeometry`), rubans d'eau et de berge étendus à x −134..166 (bornes du sol). La rivière passe sous le pont, longe les berges plus claires et suit le même brouillard que le sol (même masque d'exploration). Cinq rochers d'habillage des berges (décoratifs, sans collision) restent dans la frange d'eau, comme prévu par le décor d'origine.
- **`docs/notes-mvp.md`** : cinq imprécisions de la section du 2026-12-28 corrigées — douze PNJ existants (dix-huit en tout, pas quinze) ; ordre réel de `QUEST_ORDER` (q1, q2, q5, q3, q4, q9, q6, q7, q8, q10, q11 à q16) ; effet réel de Grand flair (+1 à la fouille : 3 baies à la cachette du village, +1 cristal de givre à la cachette de Yukimura — 2 au total —, rien sur les cachettes au Tambour d'or et à la Graine d'aurore) ; « Tenue d'origine » = tenue de création (bandeau, robe, aucun accessoire pour un nouveau personnage) ; le bilan de 2 010 XP est celui du parcours injecté par le harnais (210 XP à la fin de q4 au lieu des 275 XP réels), le parcours naturel des seize quêtes donne 2 440 XP (sonde hors navigateur : 2 075 XP, q6 à q10 non créditées).

**Vérifications réelles** (Chrome headless, build de production `vite preview` port 5186, profils neufs ; harnais CDP `pass3.mjs`, `chain2.mjs` et `ext-play2.mjs` ; souris réelle en 1280×720, tactile CDP en 820×1180) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`assets/index-CzMjpOkh.js` 782,79 kB, gzip 209,80 kB ; `assets/index-BV0u7olh.css` 24,27 kB, gzip 5,82 kB ; `dist/index.html` 16 684 o ; avant cette passe : JS 781,67 kB, gzip 213,35 kB ; CSS 24,12 kB, gzip 5,91 kB).
- Sonde hors navigateur (Node, modules `simulation/` compilés hors dépôt) : `SONDE OK`, 0 échec. Bloc boutiques / normalisation : article de boutique porté sans achat (capeline, foulard) retiré et remplacé par la pièce de base, `ownedClothes` vide après normalisation, `originLook` sans pièce de boutique, article réellement acheté conservé, `originLook` forcé en pièce de base, ancienne sauvegarde de base (kasa, haori, lanterne) conservée et reprise comme tenue d'origine, `restoreOriginLook` rend kasa / haori / lanterne, `ownedClothingLook` refuse sans achat et applique avec achat, `createInitialState` sans pièce de boutique. Bloc rivière : `riverZ(0) = −14,5`, demi-largeur 2,0, pont au-dessus de l'eau, tablier plus long que l'eau, pont praticable au centre et sur les deux rives, eau non praticable hors pont (x 8,5 et hors tablier), arche > 0,3, approche du pont au niveau du sol, aucun objet jouable dans l'eau (18 PNJ, bâtiments, statues, torii, lanternes, braseros, cristaux, miroirs, lanternes célestes, tambours, cachettes, thés, herbes), 5 rochers d'habillage dans la frange d'eau ; trajets : village → sources 8 points / 20 points sur l'eau / 2 franchissements, village → Yukimura 7 / 20 / 2, village → colline 6 / 20 / 2, village → Akatsuki 7 / 20 / 2, colline → sources 7 / 0 / 0 (même rive) ; les 49 points importants, les 5 trajets de référence et les 196 chemins aléatoires (0 invalide, 0 non atteint) restent au vert.
- `pass3.mjs` (nouveau harnais : création, bannières, boutique, garde-robe, foulard, rivière, rechargements) : **43 contrôles, 0 échec, 0 erreur console** en 1280×720 (9 captures) et **43 contrôles, 0 échec, 0 erreur console** en 820×1180 (9 captures). Détail bureau :
  - création : garde-robe locale contenant « Tenue test » (capeline + foulard), « Porter » laisse bandeau / robe / aucun (identiques avant et après) ;
  - départ : aucun article de boutique porté, `ownedClothes` vide, `originLook` = bandeau / robe / aucun, grille de 12 760 cases ;
  - bannières (séquence réelle de q12 déclenchée par le harnais) : 0,3 s « Quête terminée ! » ; 5 s « Niveau 6 atteint ! » avec « Lueur d'aurore » ; **toujours affichée à 10 s** ; 11,6 s « Le sablier a parlé » ; toujours là à 15,2 s ; masquée à 17,2 s. Rectangles mesurés à 5 s : bannière 380..900 × 115..216, carte de quête 10..320 × 86..217, menu 789..1270 × 10..54, bandeau 10..570 × 10..64, actions 922..1268 × 638..706 ;
  - boutique de Kenta : achat du Foulard de renard (200 → 184 kobans, possédé, porté) ; Paramètres : « Enregistrer la tenue actuelle » ajoute « Tenue 1 » (2 tenues avec « Tenue test ») ; possession retirée (état de test) → « Porter » laisse l'accessoire à « aucun » et affiche le toast « Tenue portée — articles non achetés dans cette partie ignorés. » ; possession rendue → « Porter » porte le foulard et affiche « Tenue portée ! » ;
  - foulard : portrait du Sac « bandeau|robe|foulard|… » ; en jeu, tour de cou rouge soutenu (mesuré #c57478–#c9777d sur la robe #e7958a–#ee9a90) et nœud/pans à bordure crème visibles au portrait ;
  - rivière : `canStand` vrai sur le pont (4 ; −14,11), faux dans l'eau (8 ; −13,78) et à l'est (14 ; −14,42), approche (4 ; −11) praticable ; brouillard : (4 ; −14,11) et (8 ; −13,78) explorés après téléportation près du pont ; traversée réelle par clic sur le sol vers (4 ; −19,6) : 15 échantillons, 6 dans la bande d'eau, écart latéral maximal 0 u par rapport à l'axe du pont, arrivée (4,00 ; −19,61) en 1,7 s ;
  - rechargement : sauvegarde modifiée (sans `ownedClothes`, sans `originLook`, capeline / tablier / foulard portés) réécrite depuis l'écran de création, puis « Continuer » : aucun article de boutique porté (bandeau, robe, aucun), `ownedClothes` vide, `originLook` sans pièce de boutique, grille de 12 760 cases, position, kobans et niveau du fichier conservés ;
  - ancienne sauvegarde sans `ownedClothes` ni `originLook` (kasa, haori, lanterne) : apparence conservée, `originLook` = {kasa, haori, lanterne}, « Tenue d'origine » rend cette apparence (et non bandeau / robe / aucun).
  - tablette 820×1180 : bannière 324..812 × 130..231, carte de quête 8..308 × 124..253 (16 px d'écart, aucun recouvrement), menu 8..812 × 74..122, bandeau 8..812 × 8..58, actions 436..812 × 1092..1170 ; traversée par le pont : 17 échantillons, 6 dans l'eau, écart latéral maximal 0 u, arrivée (4,00 ; −19,58) en 2,0 s.
- Parcours complet `chain2.mjs` (création, q1 réelle, état de fin de q4 injecté, q11 à q16 en clics et touches réels, boutiques, garde-robe, Sac, carte agrandie, trajet depuis la carte, ancienne sauvegarde) : **183 contrôles, 0 échec, 0 erreur console** en 1280×720 (27 captures) et **183 contrôles, 0 échec, 0 erreur console** en 820×1180 (27 captures). Deux adaptations du harnais, pas du jeu : la bannière « Zone révélée » de q12 est attendue par son titre (elle suit « Niveau 4 atteint ! » dans la file) ; l'ancienne sauvegarde 100 × 90 est injectée depuis l'écran de création (via Paramètres → Recommencer la partie) car, en jeu, un rechargement déclenche `pagehide` → `save()` qui réécrivait le fichier ; l'ancienne version du contrôle passait donc sur la sauvegarde courante. Le contrôle porte maintenant sur un fichier réellement modifié (grille 9 000 cases, sans `ownedClothes` ni `originLook`, personnage en foulard) : reprise par « Continuer », grille migrée à 12 760 cases, position (1 ; −73), 132 kobans et niveau 10 conservés, `ownedClothes` vide, foulard retiré (pièce de base), `originLook` = apparence enregistrée.

- Non-régression du parcours historique `ext-play2.mjs` (1280×720, souris réelle ; q1 à q10 d'affilée) : **164 contrôles, 0 échec** ; seule erreur console : `favicon.ico` 404 (préexistante). Fin de parcours inchangée : dix quêtes `done`, q11 disponible, q12 à q16 verrouillées, 382 kobans, 640 XP, niveau 5, sac { baie 3, herbe 6, thé 4 }, grille de 12 760 cases ; aucune bannière « Aventure terminée ! » à la dixième quête (bannière masquée 4,6 s après la fin de q8).

**Non vérifié** : tablette physique (tactile simulé par CDP) ; parcours historique q2 à q10 rejoué en 1280×720 seulement (le tactile tablette n'est couvert que par `chain2.mjs` et `pass3.mjs`, qui rejouent q1 et q11 à q16) ; premier clic et fluidité en rendu logiciel headless (SwiftShader), non représentatifs d'un appareil réel.

### Carte illustrée à deux niveaux : carte détaillée et carte régionale (2026-12-28, demande de Bruno)

En dézoomant au-delà de la carte illustrée existante, une seconde carte — régionale et simplifiée — remplace désormais la première. La carte détaillée reste le niveau 1, inchangé dans son principe ; le niveau 2 est nouveau.

- **Niveau 1 (carte détaillée)** : le territoire à l'échelle d'origine — quartiers, maisons, chemins, rivière, pont, torii, noms, PNJ, repères de quête. Seule la géométrie des quartiers change (formes organiques, ci-dessous) ; le cadre est élargi à l'est (bornes monde x −48..82, z −95..18, marge de feuille 2 u ; avant : x −50..80, z −97..20) pour qu'Akatsuki (x 48..76) ne touche plus le bord. Bureau : feuille 657×574 px, échelle 4,90 px/u ; tablette : feuille 812×709 px, échelle 6,06 px/u.
- **Niveau 2 (carte régionale simplifiée)** : grandes régions naturelles en lavis organiques (bois, vergers, bocage, sources, colline), clairière, arbres semés, bosquet de bambous, arbre sacré et torii du sanctuaire, courbes de niveau de la colline, roseaux ; géographie imprimée sur toute la feuille — reliefs lointains du pourtour (pics adoucis, lavis + ombre), rivière (`riverZ` réelle), étang des sources, pont, sentiers reliant les villages (aucune rue interne). Chaque village est un **emblème entier** : lavis organique, torii d'encre, touche propre (flocons à Yukimura, disque d'aurore à Akatsuki), nom sur le lavis — sans maisons ni routes internes. Cartouche « Les terres kitsune / Carte des villages » en haut à gauche de la feuille, rose des vents en haut à droite.
- **Cadre du niveau 2** : bornes monde x −54..82, z −98..24 ; la feuille a la proportion de la géographie et occupe la plus grande place possible dans la zone libre (bureau : 618×554 px à 331..949 × 74..628, échelle 4,31 px/u ; tablette : 788×707 px à 16..804 × 269..976, échelle 5,57 px/u). Les trois villages tiennent en entier dans la feuille avec au moins 32 px de marge (bureau : Vicus 485..675 × 447..587, Yukimura 509..659 × 110..230, Akatsuki 777..917 × 326..446 ; tablette : Vicus 209..455 × 746..927, Yukimura 241..434 × 311..466, Akatsuki 587..768 × 590..744).
- **Seuils de zoom** (`app/src/input/cameraRig.ts`) : `ZOOM_MAX` porté de 2,6 à 3,5 ; niveau 1 inchangé (`MAP_ZOOM_START` = 1,85, `MAP_ZOOM_FULL` = 2,0) ; niveau 2 entre `MAP2_ZOOM_START` = 2,5 et `MAP2_ZOOM_FULL` = 2,7 (`mapLevel2BlendAt`), fondu croisé entre les deux cartes. Un cran « − » multiplie le zoom par 1,16 : depuis la vue de jeu, le 5e cran (2,10) montre le niveau 1, le 7e (2,83) montre le niveau 2 en plein. `mapView.setZoom(zoom)` est appelé à chaque image (`app/src/game.ts`) ; `view.map.level()`, `levelBlend()` et `info()` (champs `level`, `levelBlend`, `sheet`, `bounds` ajoutés) exposent le niveau actif.
- **Formes organiques** (`app/src/ui/mapView.ts`) : `blobPoints` remplace les ellipses par des contours à lobes déterministes (même graine = même forme). Les lobes ne font que s'ajouter (facteur ≥ 1) : la forme dessinée contient toujours l'ellipse de référence, donc la zone jouable. Relief 0,13 pour les quartiers du niveau 1, 0,16 pour les régions et 0,15 pour les villages du niveau 2. Contour encre + liseré pointillé intérieur (0,93).
- **Brouillard** : niveau 1 inchangé. Niveau 2 : la cartographie de base (reliefs, rivière, étang, pont, sentiers) est imprimée sur toute la feuille ; régions, arbres, noms et villages restent soumis au brouillard (voile de papier 0,46 pour les zones connues sans y être allé). Un village est un emblème entier : il n'apparaît que si son point d'ancrage est exploré (opacité 1) ou connu (0,55), et n'est jamais coupé par le bord du brouillard — c'est la réponse au village tronqué signalé par Bruno (la coupure observée sur sa capture était le bord du brouillard, pas celui du cadre). Choix fait après constat que le brouillard par cases coupait la rivière en deux au milieu de la carte régionale.
- **Comportements conservés aux deux niveaux** : le clic sur la carte envoie le personnage à cet endroit (destination, trajet calculé contournant obstacles et rivière par le pont) et la vue revient en jeu ; glisser déplace la carte ; bouton ◎ et touche V recentrent ; un déplacement du personnage (clic ou clavier) ferme la carte et recentre ; le décalage du niveau 2 est le même `pan` que celui du niveau 1, remis à zéro par le recentrage.
- **Défauts corrigés pendant la passe** : la carte niveau 1 restait visible autour de la feuille niveau 2 (bordure et bout de rivière à gauche) → fondu croisé ; une montagne passait sous le cartouche → coins du cartouche et de la rose des vents laissés libres ; le nom « Vergers de l'ouest » passait sous un repère de quête et « Colline aux carillons » traversait les courbes de niveau → positions revues ; le contour des pics suivait le polygone d'ombre au lieu de la silhouette → silhouette tracée deux fois (tracé puis contour).

**Vérifications réelles** (Chrome headless, build de production `vite preview` sur 127.0.0.1:5186, profils neufs ; souris CDP en 1280×720, tactile CDP en 820×1180) :

- `tsc --noEmit` : 0 erreur ; `npm run build` : OK (`assets/index-Br5-9bYI.js` 813,14 kB, gzip 220,44 kB ; `assets/index-BV0u7olh.css` 24,85 kB, gzip 6,01 kB ; `dist/index.html` 16,68 kB).
- Nouveau harnais `map-levels.mjs` (deux niveaux, brouillard, cadrage des trois villages, pan/ recentrage au niveau 2, clic = destination, retour niveau 1 puis jeu) : **36 contrôles, 0 échec, 0 erreur console** en 1280×720 et **36 contrôles, 0 échec, 0 erreur console** en 820×1180. Mesures : niveau 1 atteint à zoom 2,10 (`level()` = 1, `levelBlend` = 0), niveau 2 plein à zoom 2,83 (`level()` = 2, `levelBlend` = 1) ; brouillard niveau 1 : Vicus visible, Akatsuki masqué avant exploration ; brouillard niveau 2 avant exploration : Vicus visible, Yukimura et Akatsuki masqués (pixel = papier) ; après exploration : les deux emblèmes visibles ; villages entiers dans la fenêtre et dans la feuille (tableau ci-dessus) ; glisse niveau 2 : pan (90 ; 40), bouton ◎ → pan (0 ; 0) et bouton masqué, seconde glisse (−80 ; 30) puis touche V → pan (0 ; 0) ; déplacement clavier (W) pendant la carte niveau 2 : carte fermée (zoom 1,81, invisible) et pan remis à zéro à la réouverture ; clic au niveau 2 vers (−4 ; 8) : destination (−4,09 ; 8,00), personnage arrivé à (−4,09 ; 8,00), vue revenue en jeu (carte masquée) ; retour par zoom : niveau 1 plein à zoom 2,43 puis vue de jeu.
- Non-régression des comportements validés de la carte, `map-check.mjs` (vue décalée persistante, bouton recentrer, touche V, clic au sol, clavier, clic sur la carte = destination, trajets) : **56 contrôles, 0 échec** en 1280×720 et **54 contrôles, 0 échec** en 820×1180, 0 erreur console.
- `map-full.mjs` (territoire complet exploré, carte niveau 1, repères et PNJ) : niveau 1 à zoom 2,10, `level` = 1, 6 repères, 6 PNJ, 0 erreur console. `map-travel.mjs` (six trajets depuis la carte, dont deux par le pont) : **6/6 trajets OK**, 0 erreur.
- `pass3.mjs` : **43/43** en 1280×720 et **43/43** en 820×1180, 0 erreur console.
- `chain2.mjs` (création, q1 réelle, q11 à q16, boutiques, garde-robe, Sac, carte agrandie, trajet depuis la carte, ancienne sauvegarde) : **183 contrôles, 0 échec, 0 erreur console** en 1280×720 (27 captures) et **183 contrôles, 0 échec, 0 erreur console** en 820×1180 (27 captures).
- `ext-play2.mjs` (parcours historique q1 à q10 en 1280×720) : **164 contrôles, 0 échec** ; seule erreur console : `favicon.ico` 404 (préexistante).

**Non vérifié** : tablette physique (tactile simulé par CDP) ; fluidité du fondu croisé entre les deux niveaux en rendu logiciel headless (SwiftShader) ; téléphone hors cible.

### Non vérifié / limites connus

- Pas de test sur tablette physique : le tactile est simulé (événements pointeur tactiles).
- Pas de test de performance sur matériel modeste (un seul viewport de navigateur de bureau).
- Pas de mode paysage tablette dédié au-delà de la mise en page 1280×720.

## Assets et provenance

- **Tout le rendu du MVP est procédural** (géométrie et shader Three.js) : aucune image, texture,
  police ni modèle GLB n'est chargé au lancement.
- Les deux cartes fournies par Bruno (`frostheim_map_v2_preview.png`, `Carte du monde merveilleux`)
  n'ont servi que d'inspiration (ambiance, palette papier/encre) ; elles ne sont ni copiées ni embarquées.
- `assets/sets/models/*.glb` (`tile_ground`, `prop_crate`) et `app/public/assets/models/` sont les
  assets pilotes de l'ancien prototype Sculta ; ils restent sur disque mais ne sont plus utilisés par le MVP.
- `app/src/render/probe.ts` est la scène d'essai du shader (non importée par le jeu).
- Dépendances : `three` 0.188, `vite` 8.4.5, `typescript` 7.1.2 (package.json).

## Captures (docs/captures/)

| Fichier | Contenu |
| --- | --- |
| `01-creation-personnage.png` | Écran de création (préréglages, pelage, robe) |
| `02-vicus-kitsune.png` | Village Vicus Kitsune en jeu, HUD complet |
| `03-dialogue-sayuri.png` | Dialogue de l'Ancienne Sayuri (quête 1) |
| `04-lanternes-allumees.png` | Lanternes rallumées, objectif 3/3 |
| `05-quete-lanternes-rendue.png` | Quête rendue (kobans + XP, chemin débloqué) |
| `06-herbes-lune-bois.png` | Bois du Grand Renard, herbes-lune 4/4 |
| `07-renardeau-apprivoise.png` | Renardeau apprivoisé au terrier, bouton Familier actif |
| `08-animalerie.png` | Animalerie de Tamako (pelage, actif/inactif, vente) |
| `09-braseros-sanctuaire.png` | Sanctuaire, trois braseros éveillés 3/3 |
| `10-aventure-terminee.png` | Fin d'aventure, toutes quêtes terminées (Niv. 3) |
| `11-tablette-820x1180.png` | Mise en page tablette portrait 820×1180 |
| `12-telephone-390x844.png` | Mise en page téléphone 390×844 |
| `13-creation-personnage-apres.png` | Écran de création après refonte de l'aperçu (cadrage serré, fond parchemin) |
| `14-bienvenue-validation.png` | Message de bienvenue du début de partie (validation par le bouton « Commencer ») |
| `15-hud-bandeau-normal.png` | Bandeau HUD, nom court (« Akira »), largeur de référence 560 px |
| `16-hud-bandeau-nom-long.png` | Bandeau HUD avec nom long (ellipse), largeur et hauteur inchangées |
| `17-hud-bandeau-valeurs-extremes.png` | Bandeau HUD avec Niv. 5, « Niveau max » et 123456 kobans |
| `18-hud-nom-long-creation.png` | Bandeau HUD après création avec un nom long |
| `19-parametres-desktop-auto.png` | Menu Paramètres (1280×720), statut « Sauvegarde auto » |
| `20-parametres-desktop-manuel.png` | Menu Paramètres (1280×720), statut « Sauvegarde manuelle » |
| `21-parametres-tablette-820x1180.png` | Menu Paramètres sur tablette 820×1180 |
| `22-parametres-phone-390x844.png` | Menu Paramètres sur téléphone 390×844 |
| `23-hud-phone-390x844.png` | HUD téléphone 390×844 : menu sur une ligne, quête dégagée |
| `24-zoom-hud-nom-long.png` | Zoom du bandeau (nom long) : sous-titre et niveau complets |
| `25-zoom-hud-valeurs-extremes.png` | Zoom du bandeau (valeurs extrêmes) : « Niveau max » et kobans complets |
| `26-avant-creation-1280x720.png` … `29-avant-bois-1280x720.png` | Avant (hachures), 1280×720 : création, village, personnage zoomé, bois |
| `30-avant-creation-820x1180.png` … `33-avant-bois-820x1180.png` | Avant (hachures), 820×1180 : mêmes vues |
| `34-avant-creation-390x844.png` … `37-avant-bois-390x844.png` | Avant (hachures), 390×844 : mêmes vues |
| `38-apres-creation-1280x720.png` … `41-apres-bois-1280x720.png` | Après (pastel sans hachures), 1280×720 : création, village, personnage zoomé, bois |
| `42-apres-creation-820x1180.png` … `45-apres-bois-820x1180.png` | Après (pastel), 820×1180 : mêmes vues |
| `46-apres-creation-390x844.png` … `49-apres-bois-390x844.png` | Après (pastel), 390×844 : mêmes vues |
| `50-apres-lanternes-1280x720.png` | Après : lanternes allumées, lueur chaude pastel et ombres douces |
| `51-apres-debut-partie-1280x720.png` | Après : début de partie réel (quête 1 acceptée, lanterne allumée 1/3) |
| `52-sans-hachures-village-1280x720.png` … `54-sans-hachures-bois-1280x720.png` | Sans hachures (pastel), 1280×720 : village, personnage zoomé, bois |
| `55-sans-hachures-village-820x1180.png` … `57-sans-hachures-bois-820x1180.png` | Sans hachures, 820×1180 : mêmes vues |
| `58-sans-hachures-village-390x844.png` … `60-sans-hachures-bois-390x844.png` | Sans hachures, 390×844 : mêmes vues |
| `61-hachures-legeres-village-1280x720.png` … `63-hachures-legeres-bois-1280x720.png` | Hachures légères, 1280×720 : village, personnage zoomé, bois |
| `64-hachures-legeres-village-820x1180.png` … `66-hachures-legeres-bois-820x1180.png` | Hachures légères, 820×1180 : mêmes vues |
| `67-hachures-legeres-village-390x844.png` … `69-hachures-legeres-bois-390x844.png` | Hachures légères, 390×844 : mêmes vues |
| `70-hachures-legeres-creation-1280x720.png` | Hachures légères : écran de création (grand personnage, hachures visibles sur la robe ombrée) |
| `71-hachures-legeres-lanternes-1280x720.png` | Hachures légères : lanternes allumées, zones émissives non hachurées |
| `72-hachures-legeres-debut-partie-1280x720.png` | Hachures légères : début de partie réel (quête 1 acceptée, lanterne 1/3) |
| `73-habillage-creation-1280x720.png` | Habillage : écran de création complet (barre d'outils, couleurs, options, garde-robe) |
| `74-habillage-face-1280x720.png` … `76-habillage-dos-1280x720.png` | Rotation de l'aperçu : face, côté, dos |
| `77-couvre-chef-none.png` … `82-couvre-chef-couronne.png` | Couvre-chefs : aucun, bandeau, kasa, chapeau pointu, casque, couronne |
| `83-vetement-robe.png` … `87-vetement-tunique.png` | Vêtements : robe, haori, cape, armure, tunique |
| `88-silhouette-svelte.png` … `91-silhouette-grand.png` | Silhouettes : svelte, standard, rond, grand |
| `92-queue-simple.png` … `95-queue-panache.png` | Queues : simple, double, triple, panache |
| `96-oreilles-droites.png` … `99-oreilles-rondes.png` | Oreilles : droites, longues, tombantes, rondes |
| `100-accessoire-none.png` … `105-accessoire-masque.png` | Accessoires : aucun, lanterne à la ceinture, collier à grelot, bâton de feu-follet, sac de cueillette, masque de renard |
| `106-yeux-selecteur.png`, `107-yeux-couleur-libre.png` | Yeux : 4 pastilles et sélecteur libre TSL |
| `108-yeux-encre.png` … `111-yeux-azur.png` | Yeux : Encre, Ambre, Émeraude, Azur |
| `112-couleurs-libres-pelage.png` … `114-couleurs-libres-ceinture.png` | Couleurs libres : pelage, vêtement, ceinture et col |
| `115-au-hasard-1.png`, `116-au-hasard-2.png` | Deux tirages « Au hasard » |
| `117-garde-robe-creation.png` | Garde-robe en création (« Tenue 1 » enregistrée, bouton Porter) |
| `118-tenue-finale-creation.png` | Tenue finale en création (casque, armure, lanterne, silhouette ronde, queue triple, oreilles longues, œil azur) |
| `119-en-jeu-village.png`, `120-en-jeu-personnage.png` | Tenue finale en jeu : village et personnage |
| `121-parametres-garde-robe.png` | Paramètres en jeu : section Garde-robe |
| `122-en-jeu-tenue-changee.png` | Changement de tenue en jeu (Tenue 1 portée, nom conservé) |
| `123-ancienne-sauvegarde-creation.png`, `124-ancienne-sauvegarde-en-jeu.png` | Ancienne sauvegarde (sans les nouveaux champs) : création et reprise |
| `125-tablette-creation-820x1180.png` … `129-tablette-garde-robe-820x1180.png` | Tablette 820×1180 : création, rotation au doigt, accessoire, yeux, garde-robe |
| `130-tablette-en-jeu-820x1180.png` … `133-tablette-en-jeu-tenue-portee-820x1180.png` | Tablette : en jeu, Paramètres, garde-robe (Porter), tenue portée |
| `134-habillage-debut-partie-1280x720.png` | Début de partie réel sur le build final |
| `135-creation-onglet-modele-1280x720.png` … `139-creation-onglet-garde-robe-1280x720.png` | Corrections : les 5 onglets (Modèle, Couleurs, Tenue, Traits, Garde-robe), 1280×720, sans ascenseur |
| `140-inclinaison-avant-1280x720.png` … `142-inclinaison-clavier-1280x720.png` | Inclinaison avant (30°), arrière (−30°), clavier |
| `143-accessoire-aucun.png` … `149-accessoire-sac-cote.png` | 5 accessoires (aucun, lanterne, grelot, bâton, sac) ; bâton et sac aussi de côté |
| `150-roue-couleurs-1280x720.png` … `154-roue-vetement-clique-1280x720.png` | Roue des couleurs : initiale, pelage cliqué, clavier, yeux, vêtement |
| `155-au-hasard-1280x720.png`, `156-garde-robe-creation-1280x720.png` | « Au hasard » (5 accessoires) ; garde-robe en création |
| `157-tenue-finale-creation-1280x720.png` | Tenue finale en création (pelage à la roue, robe Prune, Or, Azur, bâton, kasa, tunique) |
| `158-en-jeu-village-1280x720.png`, `159-en-jeu-personnage-1280x720.png` | Tenue finale en jeu : village et personnage |
| `160-parametres-garde-robe-1280x720.png`, `161-en-jeu-tenue-changee-1280x720.png` | Paramètres (garde-robe en jeu) ; tenue changée |
| `162-ancienne-sauvegarde-masque-creation.png`, `163-ancienne-sauvegarde-masque-en-jeu.png` | Ancienne sauvegarde avec le masque : création (Aucun) et reprise en jeu |
| `164-creation-onglet-modele-820x1180.png` … `168-creation-onglet-garde-robe-820x1180.png` | Tablette 820×1180 : les 5 onglets, sans ascenseur |
| `169-roue-au-doigt-820x1180.png` | Tablette : roue des couleurs au doigt (anneau, glissement, carré), pelage appliqué |
| `170-inclinaison-au-doigt-820x1180.png` | Tablette : inclinaison par bouton tactile |
| `171-en-jeu-820x1180.png` | Tablette : en jeu avec la tenue finale |
| `172-zoom-baton-feu-follet.png` | Zoom ×3 : feu-follet posé dans la coupelle au sommet du bâton |
| `173-zoom-sac-cueillette.png`, `174-zoom-sac-cueillette-cote.png` | Zoom ×3 : sac de cueillette refait, face et de côté |
| `175-debut-partie-final-1280x720.png` | Début de partie réel (smoke-play) sur le build final des corrections |
| `176-sac-plusieurs-objets-1280x720.png` | Sac 1280×720 : 28 cases, noms dans les cases, portrait du personnage, détail vide (indice) |
| `177-sac-case-selectionnee-1280x720.png` | Sac 1280×720 : case « Baie de renard » sélectionnée et détail affiché |
| `178-sac-vide-1280x720.png` | Sac 1280×720 : sac vide (28 cases vides, « Votre sac est vide. ») |
| `179-sac-personnage-tenue-1280x720.png` | Sac 1280×720 : tenue portée depuis Paramètres visible dans le portrait |
| `180-sac-plusieurs-objets-820x1180.png` | Sac 820×1180 : mêmes données, portrait à côté de la grille |
| `181-sac-case-selectionnee-820x1180.png` | Sac 820×1180 : case sélectionnée au tap et détail affiché |
| `182-sac-vide-820x1180.png` | Sac 820×1180 : sac vide |
| `183-sac-personnage-tenue-820x1180.png` | Sac 820×1180 : tenue portée visible dans le portrait |
| `184-defaut-sans-brume-1280x720.png` | Vue de jeu par défaut (zoom 1) : aucune brume visible, PNJ du village visibles |
| `185-fond-deplace-1280x720.png` | (a) Fond déplacé pendant un glissé maintenu (souris), personnage immobile dans le monde |
| `186-retour-vue-1280x720.png` | (b) Au relâchement : la vue est revenue sur le personnage |
| `187-tactile-glisse-1280x720.png` | Glissé tactile simulé (doigt, souris désactivée) : fond déplacé, personnage immobile, aucun tap |
| `188-pnj-portee-1280x720.png` | (c) Pan vers le village : Sayuri, Kenta, Tamako, Taro visibles (≤ 24 u), Hana et Ren hors portée masqués |
| `189-zone-masquee-1280x720.png` | (d) Zone non explorée : lavis lilas et hachures, trait d'encre à la frontière |
| `190-zone-exploree-1280x720.png` | (d) Même cadrage après exploration : terrain visible, le bord du cadre reste masqué |
| `191-parchemin-zone-connue-1280x720.png` | (e) Bannière du parchemin : la clairière du renardeau devient connue (voile clair, hachures, pointillés) |
| `192-dialogue-zone-connue-1280x720.png` | (f) Réplique de l'Ancienne Sayuri : bannière « Zone révélée », sanctuaire connu (voile + pointillés) |
| `193-ancienne-sauvegarde-1280x720.png` | (g) Ancienne sauvegarde chargée : « Partie restaurée. », disque exploré autour de la position sauvegardée, brume au-delà |
| `194-defaut-sans-brume-820x1180.png` … `203-ancienne-sauvegarde-820x1180.png` | Mêmes 10 vues en 820×1180 (tablette, tactile CDP) : défaut, fond déplacé, retour, glissé tactile, PNJ, zone masquée, zone explorée, parchemin, dialogue, ancienne sauvegarde |
| `204-deplacement-1280x720.png` | Avant : hibou familier au sol (il marche) pendant le déplacement du personnage, 1280×720 |
| `205-arret-1280x720.png` | Avant : hibou familier posé à l'arrêt, 1280×720 |
| `206-hibou-perche-1280x720.png` | Avant : hibou perché sauvage du sanctuaire (modèle d'origine) |
| `207-deplacement-820x1180.png`, `208-arret-820x1180.png` | Avant, tablette 820×1180 : déplacement et arrêt |
| `209-deplacement-1280x720.png` | Après : hibou en vol, ailes déployées, à côté du personnage en marche, 1280×720 |
| `210-arret-1280x720.png` | Après : hibou posé au sol, ailes repliées, à l'arrêt, 1280×720 |
| `211-hibou-perche-1280x720.png` | Après : hibou perché sauvage du sanctuaire, rendu inchangé |
| `212-deplacement-820x1180.png`, `213-arret-820x1180.png` | Après, tablette 820×1180 : vol en marche et pose à l'arrêt |
| `214-arrivee-destination-1280x720.png` | Arrivée stabilisée sur la destination (bureau 1280×720), personnage immobile |
| `215-arrivee-destination-820x1180.png` | Arrivée stabilisée sur la destination (tablette 820×1180) |
| `216-arret-obstacle-1280x720.png` | Arrêt devant un obstacle : destination abandonnée, personnage immobile (plus de marche sur place) |
| `217-avant-heros-kasa-baton-1280x720.png` | Avant : kasa flottant, bâton le long du chapeau, museau d'ourson, œil rose débordant |
| `218-avant-heros-yeux-magenta-1280x720.png` | Avant : œil magenta dont la couleur déborde du cerne, bandeau en retrait |
| `219-creation-heros-visage-renard-1280x720.png` | Après : visage de renard kawaii (museau, truffe, bouche « w », pommettes rosées, touffes de joues) |
| `220-creation-heros-bandeau-1280x720.png` | Bandeau posé au-dessus des yeux (nœud et pans derrière la tête) |
| `221-creation-heros-kasa-1280x720.png` | Kasa posé sur la tête, incliné en arrière, oreilles qui traversent le bord |
| `222-creation-heros-pointu-1280x720.png` | Chapeau pointu posé sur le crâne (bord, ruban, pompon) |
| `223-creation-heros-casque-1280x720.png` | Casque posé (calotte, bord doré, joyau, protège-joues arrondis) |
| `224-creation-heros-couronne-1280x720.png` | Couronne autour du crâne (tore doré, fleurs) |
| `225-creation-heros-kasa-oreilles-tombantes-1280x720.png` | Kasa avec oreilles tombantes : oreilles visibles de part et d'autre |
| `226-creation-heros-kasa-oreilles-rondes-1280x720.png` | Kasa avec oreilles rondes sur les tempes, visibles sous le bord |
| `227-creation-heros-kasa-baton-yaw30-1280x720.png` | Kasa + bâton à +30° : bâton détaché du bord, flamme abricot distincte |
| `228-creation-heros-pointu-baton-yaw30-1280x720.png` | Chapeau pointu + bâton à +30° : bâton détaché du chapeau |
| `229-creation-heros-kasa-dos-1280x720.png` | Kasa vu de dos (bouton, oreilles, bâton à l'écart) |
| `230-creation-heros-yeux-blanc-1280x720.png` | Yeux blancs : cerne d'encre contenant toute la couleur |
| `231-creation-heros-yeux-noir-1280x720.png` | Yeux noirs : iris et pupille lisibles grâce aux deux reflets |
| `232-creation-heros-yeux-magenta-1280x720.png` | Yeux magenta : couleur strictement à l'intérieur du cerne |
| `233-creation-heros-yeux-jaune-1280x720.png` | Yeux jaunes : couleur strictement à l'intérieur du cerne |
| `234-creation-heros-yeux-cyan-1280x720.png` | Yeux cyan : couleur strictement à l'intérieur du cerne |
| `235-creation-heros-kasa-rose-baton-1280x720.png` | Écran de création complet : kasa + œil rose + bâton (souris, 1280×720) |
| `236-sac-portrait-heros-1280x720.png` | Sac 1280×720 : portrait du personnage soigné (kasa, œil rose, bâton) |
| `237-plateau-heros-vue-face-1280x720.png` | Plateau 1280×720 : personnage de face (avance vers la caméra), kasa, œil rose et bâton |
| `238-plateau-heros-zoom-1280x720.png` | Plateau 1280×720, zoom : personnage, kasa et bâton en jeu |
| `239-creation-heros-kasa-rose-baton-820x1180.png` | Création, tablette 820×1180 (tactile CDP) : kasa + œil rose + bâton |
| `240-sac-portrait-heros-820x1180.png` | Sac 820×1180 : portrait du personnage soigné |
| `241-plateau-heros-vue-face-820x1180.png` | Plateau 820×1180 : personnage de face |
| `242-plateau-heros-zoom-820x1180.png` | Plateau 820×1180, zoom : personnage, kasa et bâton |
| `243-ancienne-sauvegarde-creation-1280x720.png` | Ancienne sauvegarde chargée : création, bouton « Reprendre » visible, champs manquants complétés |
| `244-ancienne-sauvegarde-plateau-1280x720.png` | Ancienne sauvegarde : personnage en jeu (bandeau, robe, aucun accessoire) |
| `245-ancienne-sauvegarde-sac-1280x720.png` | Ancienne sauvegarde : portrait dans le Sac |
| `246-hud-trois-sorts-1280x720.png` | Extension, 1280×720 : HUD à trois sorts (Feu-follet, Souffle, Lueur) et trois pistes de quête |
| `247-verger-theiers-1280x720.png` | Vergers de l'ouest : les quatre théiers (feuilles de thé) |
| `248-verger-salon-the-1280x720.png` | Salon de thé de Yuzu, quête « Le thé des vergers » terminée |
| `249-bocage-forge-1280x720.png` | Bocage de l'est : forge de Tetsu, prompt « Parler à Tetsu le forgeron » |
| `250-bocage-est-auberge-1280x720.png` | Bocage de l'est : auberge et place du quartier |
| `251-sanctuaire-braseros-1280x720.png` | Sanctuaire : braseros éveillés (quête 4, non régression) |
| `252-colline-carillon-1280x720.png` | Colline aux carillons : carillon animé au Souffle, objectif 1/3 |
| `253-colline-haru-1280x720.png` | Colline : Haru, facteur de carillons |
| `254-sources-etang-1280x720.png` | Sources du Grand Renard : étang, Aki et lanterne des sources |
| `255-sources-fleur-lune-1280x720.png` | Sources : fleur de lune à faire éclore à la Lueur |
| `256-sources-lanternes-1280x720.png` | Sources : lanternes allumées au Feu-follet (quête 10) |
| `257-sources-brume-1280x720.png` | Sources : nappe de brume avant le Souffle (caméra pivotée) |
| `258-sources-brume-dissipee-1280x720.png` | Sources : nappe dissipée au Souffle, toast « Nappes de brume dissipées : 1/3 » |
| `259-fin-aventure-1280x720.png` | Fin d'aventure : bannière « Aventure terminée ! » (10 quêtes, niveau max) |
| `260-hud-trois-sorts-820x1180.png` | Extension, 820×1180 (tactile) : HUD à trois sorts |
| `261-verger-theiers-820x1180.png` | Vergers : théiers |
| `262-verger-salon-the-820x1180.png` | Salon de thé de Yuzu |
| `263-bocage-forge-820x1180.png` | Bocage : forge et prompt d'interaction |
| `264-bocage-est-auberge-820x1180.png` | Bocage : auberge |
| `265-sanctuaire-braseros-820x1180.png` | Sanctuaire : braseros |
| `266-colline-carillon-820x1180.png` | Colline : carillon au Souffle |
| `267-colline-haru-820x1180.png` | Colline : Haru |
| `268-sources-etang-820x1180.png` | Sources : étang et Aki |
| `269-sources-fleur-lune-820x1180.png` | Sources : fleur de lune |
| `270-sources-lanternes-820x1180.png` | Sources : lanternes allumées |
| `271-sources-brume-820x1180.png` | Sources : nappe de brume |
| `272-fin-aventure-820x1180.png` | Fin d'aventure : bannière « Aventure terminée ! » |
| `273-hud-prompt-interaction-820x1180.png` | HUD 820×1180 : prompt long et trois sorts, aucun chevauchement |
| `274-ancienne-sauvegarde-creation-1280x720.png` | Ancienne sauvegarde : écran de création, bouton « Continuer » |
| `275-ancienne-sauvegarde-journal-1280x720.png` | Ancienne sauvegarde : Journal (quêtes conservées et nouvelles quêtes débloquées) |
| `276-ancienne-sauvegarde-salon-the-1280x720.png` | Ancienne sauvegarde : salon de thé atteint, prompt « Parler à Yuzu » |
| `277-brouillard-vue-defaut-1280x720.png` | Vue par défaut sur la carte agrandie : aucune brume dans le cadre |
| `278-brouillard-zone-connue-colline-1280x720.png` | Fond déplacé vers la colline : zone connue (voile, hachures, pointillés) et brume dense au-delà |
| `279-carte-village-partiel-1280x720.png` | Carte illustrée au 5e cran de dézoom : village exploré, colline connue en lavis, reste en parchemin nu, 6 repères de quête (dont herbes en zone masquée), PNJ à portée de vue |
| `280-carte-decalee-bouton-recentrer-1280x720.png` | Carte décalée par glissement (pan 80 / 40) : bouton ◎ visible au-dessus de la rangée caméra |
| `281-carte-clic-destination-marche-1280x720.png` | Clic sur la carte : retour à la vue de jeu, personnage en route vers la destination, caméra recentrée |
| `282-vue-decalee-bouton-recentrer-1280x720.png` | Vue de jeu décalée par glissement du fond : le décalage reste après relâchement, bouton ◎ visible |
| `283-carte-plein-territoire-1280x720.png` | Carte plein territoire (rendu final) : quartiers, lieux, bâtiments, sentiers, rivière, repères et PNJ |
| `284-carte-tablette-820x1180.png` | Carte illustrée en 820×1180 (tactile) : village exploré, colline connue, herbes en zone masquée |
| `285-carte-decalee-bouton-recentrer-tablette-820x1180.png` | Tablette : carte décalée au doigt, bouton ◎ visible |
| `286-carte-plein-territoire-tablette-820x1180.png` | Tablette : carte plein territoire avec noms de quartiers et de lieux |
| `287-carte-telephone-390x844.png` | Téléphone 390×844 : carte illustrée, noms de quartiers seuls, HUD sans recouvrement |
| `288-carte-decalee-bouton-recentrer-telephone-390x844.png` | Téléphone : carte décalée au doigt, bouton ◎ visible |
| `289-carte-plein-territoire-telephone-390x844.png` | Téléphone : carte plein territoire, noms de quartiers seuls |
| `290-hud-telephone-prompt-recentrer-390x844.png` | Téléphone : prompt « Parler à … » sur sa propre ligne au-dessus des sorts, bouton ◎ visible, bouton « − » dégagé |
| `291-trajet-village-sources-pont-1280x720.png` | Trajet carte village → sources : le personnage traverse le pont (trajet calculé) |
| `292-trajet-village-sources-etang-1280x720.png` | Trajet village → sources : arrivée sur la berge est de l'étang, contourné par l'est |
| `293-trajet-village-pagode-1280x720.png` | Trajet village → (−8 ; −10) : la ligne droite traversait la pagode, personnage arrivé derrière elle |
| `294-trajet-village-colline-pont-1280x720.png` | Trajet village → colline : passage du pont |
| `295-trajet-village-colline-arrivee-1280x720.png` | Trajet village → colline : arrivée au centre de la colline aux carillons |
| `296-trajet-village-bocage-1280x720.png` | Trajet village → bocage de l'est : arrivée au centre du quartier |
| `297-trajet-village-vergers-1280x720.png` | Trajet village → vergers de l'ouest : arrivée au centre du quartier |
| `298-trajet-bocage-vergers-1280x720.png` | Trajet bocage → vergers (62 u, traversée du village d'est en ouest) : arrivée |
| `299-repere-quete-masque-vergers-1280x720.png` | Carte au départ : vergers en parchemin nu, aucun repère de Yuzu (q5 disponible) ni ailleurs |
| `300-repere-quete-affiche-apres-visite-1280x720.png` | Carte après visite des vergers et retour au village : repère rouge « quête disponible » à l'emplacement de Yuzu, hors de vue |
| `301-trajet-village-sources-pont-tablette-820x1180.png` | Tablette : trajet village → sources, passage du pont |
| `302-trajet-village-sources-etang-tablette-820x1180.png` | Tablette : trajet village → sources, arrivée près de l'étang |
| `303-trajet-village-pagode-tablette-820x1180.png` | Tablette : contournement de la pagode, arrivée |
| `304-trajet-village-colline-tablette-820x1180.png` | Tablette : arrivée au centre de la colline |
| `305-repere-quete-masque-vergers-tablette-820x1180.png` | Tablette : carte au départ, vergers en parchemin nu, aucun repère de PNJ |
| `306-repere-quete-affiche-apres-visite-tablette-820x1180.png` | Tablette : repère « quête disponible » de Yuzu affiché après visite des vergers |
| `307-hud-niveau1-trois-sorts-1280x720.png` | Bureau : HUD niveau 1, trois sorts au départ (Feu-follet, Souffle, Lueur) et menu à cinq boutons |
| `308-boutique-kenta-niveau1-1280x720.png` | Bureau : Étal de Kenta au niveau 3 (120 kobans), foulard, capeline et tablier essayables, étal baie et collier conservés |
| `309-banniere-zone-revelee-yukimura-1280x720.png` | Bureau : bannière « Zone révélée » pour Yukimura à l'acceptation de q11 |
| `310-village-yukimura-1280x720.png` | Bureau : Yukimura, échoppe de Tsuru, maisons de neige, torii et habitants (Ancienne Yukino, Tsuru, Tobio) |
| `311-banniere-niveau4-eclat-de-miroir-1280x720.png` | Bureau : bannière « Niveau 4 atteint ! — Éclat de miroir » |
| `312-banniere-zone-revelee-akatsuki-1280x720.png` | Bureau : bannière « Zone révélée » pour Akatsuki à l'acceptation de q12 |
| `313-village-akatsuki-1280x720.png` | Bureau : Akatsuki, boutique de Sumire, maisons, torii et habitants (Ancienne Hoshi, Sumire, Riku) |
| `314-enigme-indice-reessayer-1280x720.png` | Bureau : énigme d'Hoshi, mauvaise réponse, indice et bouton « Réessayer » |
| `315-banniere-niveau6-lueur-aurore-1280x720.png` | Bureau : bannière « Niveau 6 atteint ! — Récolte abondante · Lueur d'aurore » |
| `316-lanternes-celestes-akatsuki-1280x720.png` | Bureau : lanternes célestes d'Akatsuki allumées à la Lueur d'aurore (q13, 3/3) |
| `317-banniere-niveau8-melodie-1280x720.png` | Bureau : bannière « Niveau 8 atteint ! — Mélodie du tambour » |
| `318-hud-sept-sorts-1280x720.png` | Bureau : HUD niveau 8 à sept sorts (F, G, H, T, Y, U, B), sans chevauchement avec la caméra |
| `319-grande-lanterne-fete-1280x720.png` | Bureau : grande lanterne de la fête allumée sur la place du village (q15) |
| `320-lanterne-du-voeu-1280x720.png` | Bureau : lanterne du vœu allumée près du sanctuaire (q16) |
| `321-banniere-niveau10-benediction-1280x720.png` | Bureau : bannière « Niveau 10 atteint ! — Bénédiction du Grand Renard » |
| `322-banniere-aventure-terminee-1280x720.png` | Bureau : bannière « Aventure terminée ! » après la seizième quête |
| `323-boutique-kenta-niveau10-1280x720.png` | Bureau : Étal de Kenta au niveau 10 (200 kobans), les trois vêtements sont achetables |
| `324-boutique-essai-capeline-1280x720.png` | Bureau : essai de la Capeline de paille dans la boutique (portrait et personnage, sans achat) |
| `325-boutique-capeline-achetee-1280x720.png` | Bureau : capeline achetée et portée, toast « Acheté et porté » |
| `326-jeu-tenue-achetee-1280x720.png` | Bureau : en jeu, capeline, tablier et foulard portés après achat |
| `327-garde-robe-trois-pieces-1280x720.png` | Bureau : écran Garde-robe, portrait, trois catégories, pièces achetées marquées « Porté » |
| `328-garde-robe-tenue-origine-1280x720.png` | Bureau : Garde-robe après « Tenue d'origine » (bandeau, robe, sans accessoire) |
| `329-jeu-foulard-1280x720.png` | Bureau : en jeu, foulard porté depuis la Garde-robe |
| `330-sac-portrait-foulard-1280x720.png` | Bureau : Sac, portrait du personnage avec le foulard (7e champ accessoire) |
| `331-carte-agrandie-deux-villages-1280x720.png` | Bureau : carte illustrée agrandie, Yukimura et Akatsuki dans le cadre |
| `332-trajet-carte-arrivee-yukimura-1280x720.png` | Bureau : clic sur la carte vers Yukimura, arrivée stabilisée à destination |
| `333-ancienne-sauvegarde-100x90-reprise-1280x720.png` | Bureau : ancienne sauvegarde (grille 100 × 90, sans vêtements), grille migrée à 12 760 cases, tenue d'origine complétée |
| `334-hud-niveau1-trois-sorts-820x1180.png` | Tablette : HUD niveau 1, trois sorts et menu à cinq boutons |
| `335-boutique-kenta-niveau1-820x1180.png` | Tablette : Étal de Kenta, trois vêtements essayables |
| `336-banniere-zone-revelee-yukimura-820x1180.png` | Tablette : bannière « Zone révélée » pour Yukimura |
| `337-village-yukimura-820x1180.png` | Tablette : village de Yukimura et ses habitants |
| `338-banniere-niveau4-eclat-de-miroir-820x1180.png` | Tablette : bannière « Niveau 4 atteint ! — Éclat de miroir » |
| `339-banniere-zone-revelee-akatsuki-820x1180.png` | Tablette : bannière « Zone révélée » pour Akatsuki |
| `340-village-akatsuki-820x1180.png` | Tablette : village d'Akatsuki et ses habitants |
| `341-enigme-indice-reessayer-820x1180.png` | Tablette : énigme, indice et bouton « Réessayer » |
| `342-banniere-niveau6-lueur-aurore-820x1180.png` | Tablette : bannière « Niveau 6 atteint ! » |
| `343-lanternes-celestes-akatsuki-820x1180.png` | Tablette : lanternes célestes d'Akatsuki allumées |
| `344-banniere-niveau8-melodie-820x1180.png` | Tablette : bannière « Niveau 8 atteint ! » |
| `345-hud-sept-sorts-820x1180.png` | Tablette : HUD à sept sorts sur deux rangées (4 + 3), seulement 248 px de haut |
| `346-grande-lanterne-fete-820x1180.png` | Tablette : grande lanterne de la fête allumée |
| `347-lanterne-du-voeu-820x1180.png` | Tablette : lanterne du vœu allumée |
| `348-banniere-niveau10-benediction-820x1180.png` | Tablette : bannière « Niveau 10 atteint ! » |
| `349-banniere-aventure-terminee-820x1180.png` | Tablette : bannière « Aventure terminée ! » |
| `350-boutique-kenta-niveau10-820x1180.png` | Tablette : Étal de Kenta au niveau 10 |
| `351-boutique-essai-capeline-820x1180.png` | Tablette : essai de la Capeline de paille |
| `352-boutique-capeline-achetee-820x1180.png` | Tablette : capeline achetée et portée |
| `353-jeu-tenue-achetee-820x1180.png` | Tablette : en jeu, capeline, tablier et foulard |
| `354-garde-robe-trois-pieces-820x1180.png` | Tablette : écran Garde-robe, trois catégories |
| `355-garde-robe-tenue-origine-820x1180.png` | Tablette : Garde-robe, « Tenue d'origine » |
| `356-jeu-foulard-820x1180.png` | Tablette : en jeu, foulard porté |
| `357-sac-portrait-foulard-820x1180.png` | Tablette : Sac, portrait avec le foulard |
| `358-carte-agrandie-deux-villages-820x1180.png` | Tablette : carte agrandie, Yukimura et Akatsuki dans le cadre |
| `359-trajet-carte-arrivee-yukimura-820x1180.png` | Tablette : trajet depuis la carte, arrivée à Yukimura |
| `360-ancienne-sauvegarde-100x90-reprise-820x1180.png` | Tablette : ancienne sauvegarde 100 × 90 reprise, grille migrée |
| `361-foulard-en-jeu-1280x720.png` | Bureau : foulard de renard porté en jeu (rouge soutenu et liseré crème) |
| `362-garde-robe-portrait-foulard-1280x720.png` | Bureau : écran Garde-robe, portrait avec le foulard |
| `363-riviere-et-pont-1280x720.png` | Bureau : rivière et pont, approche depuis le sud |
| `364-riviere-sur-le-pont-1280x720.png` | Bureau : sur le pont, la rivière passe dessous |
| `365-riviere-vers-lest-1280x720.png` | Bureau : la rivière à l'est du pont |
| `366-riviere-traversee-par-le-pont-1280x720.png` | Bureau : arrivée sur l'autre rive après traversée par le pont |
| `367-banniere-speciale-enchainee-1280x720.png` | Bureau : bannière « Le sablier a parlé » enchaînée derrière « Niveau 6 atteint ! » |
| `368-banniere-niveau-carte-quete-1280x720.png` | Bureau : bannière « Niveau 6 atteint ! » et carte de quête |
| `369-banniere-niveau-carte-quete-820x1180.png` | Tablette : bannière à droite de la carte de quête, sans recouvrement (corrige la capture 336) |
| `370-riviere-et-pont-820x1180.png` | Tablette : rivière et pont |
| `371-riviere-sur-le-pont-820x1180.png` | Tablette : sur le pont |
| `372-riviere-vers-lest-820x1180.png` | Tablette : rivière à l'est du pont |
| `373-foulard-en-jeu-820x1180.png` | Tablette : foulard porté en jeu |
| `374-garde-robe-portrait-foulard-820x1180.png` | Tablette : écran Garde-robe, portrait avec le foulard |
| `375-garde-robe-tenue-origine-ancienne-sauvegarde-820x1180.png` | Tablette : ancienne sauvegarde, kasa / haori / lanterne rendus par « Tenue d'origine » |
| `376-carte-niveau1-territoire-1280x720.png` | Bureau : carte illustrée niveau 1 (territoire détaillé, quartiers organiques) |
| `377-carte-niveau2-regionale-1280x720.png` | Bureau : carte régionale niveau 2, Vicus Kitsune, Yukimura et Akatsuki entiers |
| `378-carte-niveau1-territoire-820x1180.png` | Tablette : carte illustrée niveau 1 (territoire détaillé) |
| `379-carte-niveau2-regionale-820x1180.png` | Tablette : carte régionale niveau 2, les trois villages entiers |
| `prototype-iso.png` | Ancien prototype isométrique (avant MVP) |
