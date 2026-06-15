# VMF Content Extractor — JavaScript / Electron

## Installation

```bash
npm install
npm start
```

## Build (exécutable)

```bash
npm run dist
```

Produit un installateur dans `dist/` pour Windows (.exe), Linux (.AppImage) ou macOS (.dmg).

## Configuration des chemins

- **content** : dossier de jeu Source Engine direct (`cstrike`, `hl2`, `tf`, `garrysmod`)
- **addons** : dossier contenant plusieurs addons (chaque sous-dossier est ajouté automatiquement)

La config est sauvegardée dans `paths.json` au lancement.