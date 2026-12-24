# Brief — jeu isométrique « Alessia »

Statut : **en attente des références visuelles** de Bruno dans `assets/references/`.

## À compléter à partir des références

- Thème / univers :
- Boucle de jeu (objectif, actions, état de fin) :
- Style visuel (couleurs, ambiance, niveau de détail) :
- Liste d'assets (8–15) : nom, dimensions, rôle de jeu, priorité, budget de triangles :

## Conventions techniques (validées par le prototype)

- Échelle : 1 tuile = 1 unité = 1 m ; grille de référence 8×8.
- Sculta : un fichier `.sculta` par pièce dans `assets/src-sculta/`.
- Export : GLB Y-up, unités en mètres, pivot à la base (y = 0), validé par `--strict`.
- Commande : `pwsh -ExecutionPolicy Bypass -File tools/export-asset.ps1 -Name <nom>`
  → `assets/models/<nom>.glb` + `assets/previews/<nom>.png` + copie dans `app/public/assets/models/`.
- Application : `app/` — Vite + TypeScript + Three.js, caméra orthographique isométrique
  (position cible + (d, d, d), soit 45° / 35,264°), HUD en DOM, `GLTFLoader`.
- Assets pilotes présents (validation du pipeline, hors thème) : `tile_ground`, `prop_crate`.

## Commandes utiles

- Installer les dépendances : `cd app; npm install`
- Développement : `cd app; npm run dev`
- Build : `cd app; npm run build`
