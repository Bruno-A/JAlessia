# Jeu d'Alessia

Jeu d'aventure 3D isométrique jouable dans le navigateur : vous incarnez un **kitsune sorcier** dans un univers inspiré du Japon féerique (torii, pagodes, lanternes, villages sous la neige, lanternes célestes). Le rendu est entièrement procédural (Three.js et shader maison, aucun modèle ni texture importé) : contours à l'encre, hachures légères, papier teinté et palette pastel.

Cette version est le **MVP (tranche verticale)** : l'aventure se joue de bout en bout, de la création du personnage à la fin des seize quêtes. Le jeu vise le **bureau** (1280×720, souris) et la **tablette** (820×1180, tactile) ; le téléphone n'est pas une cible.

## Aperçu en images

**Création du personnage** — onglet Tenue (vêtement, couvre-chef, accessoire) et aperçu 3D animé.

![Création du personnage, onglet Tenue](docs/captures/157-tenue-finale-creation-1280x720.png)

**Vicus Kitsune** — le village de départ : HUD (nom, niveau, XP, kobans), carte de quête, menu et boutons de sorts.

![Vicus Kitsune en jeu](docs/captures/158-en-jeu-village-1280x720.png)

**Yukimura** — village sous la neige, au nord des Sources du Grand Renard (quête « La lettre pour Yukimura »).

![Village de Yukimura](docs/captures/310-village-yukimura-1280x720.png)

**Akatsuki** — village des lanternes célestes, à l'est de la Colline aux carillons (quête « Le sablier de givre »).

![Village d'Akatsuki](docs/captures/313-village-akatsuki-1280x720.png)

**Progression** — bannière « Niveau 8 atteint ! » (Mélodie du tambour) et les sept sorts dans le HUD.

![Bannière de niveau 8 et sept sorts](docs/captures/318-hud-sept-sorts-1280x720.png)

**Boutique** — l'étal de Kenta, avec essai de la Capeline de paille avant achat (les kobans ne sont pas débités).

![Boutique de Kenta, essai de la Capeline de paille](docs/captures/324-boutique-essai-capeline-1280x720.png)

**Garde-robe** — chapeau, tenue et accessoire achetés, avec « Porter » et « Tenue d'origine ».

![Écran Garde-robe](docs/captures/327-garde-robe-trois-pieces-1280x720.png)

**Carte illustrée, niveau 1** — le territoire détaillé : quartiers, pictogrammes, position du personnage et repères de quêtes.

![Carte illustrée du territoire (niveau 1)](docs/captures/376-carte-niveau1-territoire-1280x720.png)

**Carte illustrée, niveau 2** — en dézoomant davantage, la carte régionale « Les terres kitsune » avec les trois villages simplifiés.

![Carte régionale des terres kitsune (niveau 2)](docs/captures/377-carte-niveau2-regionale-1280x720.png)

**Rivière et pont** — la rivière au nord de Vicus Kitsune passe sous le pont vermillon.

![La rivière et le pont vermillon](docs/captures/363-riviere-et-pont-1280x720.png)

**Tablette 820×1180** — la même scène en portrait tactile, avec le HUD adapté.

![Rivière et pont en tablette 820×1180](docs/captures/370-riviere-et-pont-820x1180.png)

> Les captures sont dans `docs/captures/` (380 images, environ 400 Mo, stockées avec Git LFS). Le README les référence par chemin relatif plutôt que de les copier ; il faut donc cloner le dépôt avec Git LFS pour les afficher en local.

## Ce qui est jouable aujourd'hui

- **Création du personnage** : espèce kitsune, classe sorcier, trois modèles prédéfinis (Akira, Kohaku, Yuki), nom libre, pelage, silhouette, oreilles, queue, tenue, couvre-chef, accessoire (dont bâton de feu-follet et sac de cueillette), couleur des yeux, inclinaison, roue des couleurs, bouton « Au hasard » et garde-robe de tenues enregistrées. L'aperçu 3D est animé, avec « Commencer l'aventure ».
- **Trois villages et leurs régions** :
  - **Vicus Kitsune**, le village de départ (pagode, maisons, étal de Kenta, kiosque de Tamako, place, torii, pont, sanctuaire), entouré du Bois du Grand Renard, des Sources du Grand Renard, des Vergers de l'ouest et du Bocage de l'est ;
  - **Yukimura**, village sous la neige, au nord des Sources du Grand Renard ;
  - **Akatsuki**, village des lanternes célestes, à l'est de la Colline aux carillons.
  Chaque village a ses habitants (18 PNJ au total), ses quêtes et sa boutique.
- **16 quêtes** : chaînes à plusieurs étapes, avec conditions à remplir (niveau, objet à posséder, quête préalable), objets à transporter, énigmes à indices avec réessai immédiat, et aucun chronomètre. La bannière « Aventure terminée ! » arrive à la fin de la seizième quête.
- **Niveaux 1 à 10** : l'XP se gagne en accomplissant les quêtes ; chaque palier débloque un sort ou une capacité visible.
  - Niveau 1 : Feu-follet (F), Souffle (G) et Lueur (H), connus dès le départ ;
  - Niveau 2 : Souffle de givre (T) ; niveau 3 : Flair du familier (R) ; niveau 4 : Éclat de miroir (Y) ;
  - Niveau 5 : Récolte abondante ; niveau 6 : Lueur d'aurore (U) ; niveau 7 : Élan kitsune ; niveau 8 : Mélodie du tambour (B) ;
  - Niveau 9 : Grand flair ; niveau 10 : Bénédiction du Grand Renard.
- **Boutiques et garde-robe** : une boutique par village — Étal de Kenta (Vicus Kitsune : Foulard de renard 16, Capeline de paille 22, Tablier de village 30 kobans, plus baie et collier à grelot), Échoppe de Tsuru (Yukimura : Moufles de neige 24, Bonnet de neige 30, Manteau de givre 42 kobans), Boutique de Sumire (Akatsuki : Chapeau de fête 38, Éventail d'aurore 30, Kimono d'aurore 54 kobans). Chaque article indique son niveau requis, s'essaie avant achat (« Essayer » / « Retirer l'essai ») et, une fois acheté en kobans, se porte dans l'écran **Garde-robe** (Chapeaux, Tenues, Accessoires, « Tenue d'origine »). Les vêtements portés sont visibles en jeu et dans le Sac.
- **Familier** : le renardeau s'apprivoise avec 3 baies de renard, le hibou-lanterne avec 2 baies. Le familier suit le personnage (le hibou vole et se pose à l'arrêt), son pouvoir se lance avec R (puis Flair pour fouiller les cachettes), et l'animalerie de Tamako permet de changer son pelage, de l'activer ou de le désactiver, voire de revendre un familier inactif. Le collier à grelot accélère la recharge du pouvoir.
- **Sorts** : sept sorts — Feu-follet, Souffle, Lueur, Souffle de givre, Éclat de miroir, Lueur d'aurore et Mélodie du tambour —, lancés par le bouton du HUD ou la touche indiquée.
- **Carte illustrée à deux niveaux** : en dézoomant, le terrain devient une carte parchemin. Au premier niveau, la carte détaillée montre les quartiers, les pictogrammes des bâtiments et des PNJ, la position du personnage et les repères de quêtes, les zones explorées et les zones encore inconnues. En dézoomant davantage, la carte régionale « Les terres kitsune » montre les trois villages en vue simplifiée. Un clic sur la carte envoie le personnage à cet endroit ; la vue peut être décalée (bouton ou touche V pour recentrer), et elle se recentre dès qu'il se déplace.
- **Rivière et pont** : la rivière au nord de Vicus Kitsune suit le même tracé que sur la carte, avec une eau animée et des berges, et passe sous le pont vermillon.
- **Sauvegarde locale** : la partie est enregistrée automatiquement dans le navigateur (`localStorage`, clé `alessia_save_v1`) après chaque action, toutes les 5 s et à la fermeture de la page. Au lancement, « Reprendre la partie » restaure le personnage, sa position, ses quêtes, son familier, son inventaire et sa tenue. « Recommencer » (Paramètres → Aide) efface la sauvegarde après double confirmation.

### Commandes en jeu

- Se déplacer : clic ou tap sur le sol, ou ZQSD / WASD / flèches ; un clic sur un habitant ou un objet fait marcher jusqu'à lui puis interagir.
- Interagir : Espace ou Entrée.
- Sorts : F (Feu-follet), G (Souffle), H (Lueur), T (Souffle de givre), Y (Éclat de miroir), U (Lueur d'aurore), B (Mélodie du tambour), ou les boutons du HUD.
- Familier : R. Panneaux : J (Journal), I (Sac), C (Familiers), O (Garde-robe), P (Paramètres).
- Caméra : Q / E pour pivoter, molette ou pincement à deux doigts pour zoomer, V pour recentrer, Échap pour fermer.

## Ce qui n'est pas encore fait, limites connues

- **Pas de son** : ni musique, ni effets sonores.
- **Pas de comptes** : aucun serveur, aucune inscription, aucune sauvegarde en ligne. La sauvegarde reste **dans le navigateur** (`localStorage`), sur l'appareil du joueur : chacun garde sa progression sur son propre appareil et son propre navigateur (voir « La sauvegarde reste dans le navigateur »).
- **Pas de test sur une vraie tablette ni sur un GPU réel** : les vérifications ont été faites en navigateur headless (Chrome piloté par CDP), en rendu logiciel (SwiftShader) et avec un tactile **simulé** (`PointerEvent` / CDP). La fluidité réelle sur un appareil physique n'a pas été mesurée.
- **Téléphone hors cible** : le format 390×844 n'est plus testé et ne reçoit pas de correctif dédié. Les tailles de référence sont 1280×720 et 820×1180.

Le détail technique des passes successives et des vérifications est consigné dans [`docs/notes-mvp.md`](docs/notes-mvp.md).

## Lancer le jeu en local

Prérequis : [Node.js](https://nodejs.org/) **22 ou plus récent** (Vite 8 exige `^20.19.0 || >=22.12.0` ; vérifié ici avec Node 26.15.1 et npm 11.21.3) et npm. Aucune autre dépendance n'est nécessaire.

Toutes les commandes se lancent depuis le dossier `app` :

```powershell
cd app
npm install        # une seule fois (three, vite, typescript)
npm run dev        # serveur de développement
```

- `npm run dev` : Vite affiche l'adresse à ouvrir dans le navigateur (`http://localhost:5173/` par défaut). Si le port 5173 est déjà pris, Vite prend le suivant libre et l'affiche. Si un autre serveur de développement tourne déjà pour ce projet, Vite 8 refuse d'en démarrer un second et indique son adresse ; dans ce cas, ouvrir cette adresse ou lancer `npm run dev -- --bypass-lock`.
- `npm run build` : vérifie les types (`tsc --noEmit`) puis construit la version de production dans `app/dist/`.
- `npm run preview` : sert le contenu de `app/dist/` pour vérifier le build (`http://localhost:4173/` par défaut).

## Mettre le jeu en ligne

Le jeu est un **site statique** : aucune base de données, aucun serveur applicatif. `npm run build` (depuis `app`) produit le dossier `app/dist/`, soit **5 fichiers pour environ 842 Ko** :

| Fichier | Taille | Rôle |
| --- | --- | --- |
| `index.html` | 16,7 Ko | page unique du jeu |
| `assets/index-*.js` | 813 Ko (220 Ko gzip) | code du jeu, Three.js inclus |
| `assets/index-*.css` | 24,9 Ko (6 Ko gzip) | styles et interface |
| `assets/models/*.glb` | 2 × 3,6 Ko | fichiers statiques du pipeline d'assets |

### Option 1 — hébergement web basic en SFTP

Envoyer le **contenu** de `app/dist/` par SFTP à la racine web de l'hébergement (`www/`, `public_html/`, `htdocs/` selon l'hébergeur) : `index.html` et le dossier `assets/` avec son arborescence. Il ne faut pas envoyer le dossier `dist` lui-même. Le jeu est alors servi à l'adresse du domaine (`https://votre-domaine/`). Pour une mise à jour, refaire `npm run build`, puis remplacer les fichiers déposés.

### Option 2 — Netlify, Cloudflare Pages ou GitHub Pages depuis le dépôt GitHub

Le dépôt peut être relié à un hébergeur qui construit et publie le site à chaque mise à jour :

- **Netlify** : répertoire de base `app`, commande de build `npm run build`, dossier publié `dist` (c'est-à-dire `app/dist` depuis la racine du dépôt).
- **Cloudflare Pages** : répertoire racine `app`, commande de build `npm run build`, répertoire de sortie `dist`.
- **GitHub Pages** : le build n'est pas automatique depuis une branche ; utiliser un workflow GitHub Actions qui installe Node 22, exécute `npm ci` puis `npm run build` dans `app`, et publie `app/dist` (par exemple avec `actions/upload-pages-artifact` et `path: app/dist`).

Indiquer **Node 22 ou plus récent** à l'hébergeur (variable d'environnement `NODE_VERSION` chez Netlify et Cloudflare Pages, `node-version: 22` avec `actions/setup-node` sur GitHub Actions) : les versions par défaut des hébergeurs peuvent être plus anciennes que le minimum de Vite 8.

### Point d'attention : chemins absolus et racine du domaine

Le projet n'a **pas de fichier `vite.config.ts`** : Vite utilise donc sa base par défaut, `/`. Le `index.html` produit référence ses assets par des chemins absolus (`/assets/index-….js` et `/assets/index-….css`).

- **À la racine d'un domaine** (`https://jeu.exemple.fr/`), tout fonctionne sans réglage : c'est le cas de l'hébergement web basic et d'un domaine personnalisé sur Netlify ou Cloudflare Pages.
- **Dans un sous-dossier** (`https://exemple.fr/jeu/`, ou la page de projet GitHub Pages `https://<compte>.github.io/JAlessia/`), le navigateur chercherait `/assets/…` à la racine du domaine et le jeu ne se chargerait pas (page blanche, assets en 404). Il faut régler la **base Vite**.

Deux façons de faire, au choix :

**1. Créer `app/vite.config.ts`** (réglage persistant, conservé dans le dépôt) :

```ts
import { defineConfig } from "vite";

export default defineConfig({
  // Préfixe du sous-dossier (avec la barre finale), ou "./" pour des chemins relatifs
  base: "/JAlessia/",
});
```

Puis relancer `npm run build` depuis `app`. `dist/index.html` référence alors `/JAlessia/assets/…`. Exemples de valeur : `base: "/JAlessia/"` pour la page de projet GitHub Pages du dépôt `JAlessia` (nom exact du dépôt, casse comprise) ; `base: "./"` produit `./assets/…`, ce qui fonctionne dans n'importe quel sous-dossier comme à la racine ; `base: "/jeu/"` pour un sous-dossier `jeu` sur un hébergement classique.

**2. Sans créer de fichier**, pour un build ponctuel :

```powershell
npm run build -- --base=./
# ou
npm run build -- --base=/JAlessia/
```

C'est cette seconde forme qui a été vérifiée ici : `npm run build -- --base=./` produit un `dist/index.html` qui référence `./assets/index-….js` et `./assets/index-….css`. Attention : sans `base` enregistrée dans le dépôt, un build lancé par Netlify ou Cloudflare Pages reprend la base par défaut ; pour un sous-dossier, préférer donc le fichier `vite.config.ts`.

### La sauvegarde reste dans le navigateur

La progression n'est jamais envoyée sur un serveur : elle est stockée dans le `localStorage` du navigateur du joueur (clé `alessia_save_v1`). Chaque joueur garde donc sa partie sur son propre appareil et son propre navigateur ; il n'y a rien à configurer côté hébergement. Conséquence : pas de compte ni de reprise sur un autre appareil, et vider les données du site (ou changer de domaine, de sous-dossier ou de port) repart d'une sauvegarde vierge, le stockage étant rattaché à l'adresse d'origine.

## Licence

Ce projet est distribué sous licence MIT : voir le fichier [LICENSE](LICENSE).

Copyright (c) 2026 Bruno A.
