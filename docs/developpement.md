# Développer Kinetik

[Installation](../README.md#démarrer-depuis-les-sources) · [Guide](guide.md) · [Feuille de route](roadmap.md)

## Tester un profil neuf

Pour tester le premier démarrage sans toucher au profil courant, renseignez `VITE_KINETIK_PROFILE=essai` dans `apps/desktop/.env.local` puis relancez Vite ou recompilez. Ce nom distingue les préférences, les documents du navigateur et l’historique IndexedDB. Les profils partagent le quota du navigateur. Les fichiers du moteur Python dans `workspace_docs/` restent communs à tous les profils. Retirez la ligne puis relancez ou recompilez pour retrouver le profil par défaut.

## Architecture

| Chemin | Rôle |
| --- | --- |
| [apps/desktop/src](../apps/desktop/src) | Interface React, édition, présentations et stockage local |
| [apps/desktop/src-tauri](../apps/desktop/src-tauri) | Application native Tauri et configuration de distribution |
| [packages/shared/src](../packages/shared/src) | Types TypeScript, blocs et documents |
| [engine/python](../engine/python) | Moteur Python, fichiers, Jupyter et services locaux |
| [scripts](../scripts) | Préparation hors ligne, tests et création des paquets |

## Vérifications

```bash
npm run typecheck
npm --workspace @kinetik/desktop run lint
npm run test:catalog
npm run test:engine
npm run build
```

Le test du catalogue vérifie les modèles, les calculs, la recherche et la restauration en cas de quota dépassé. Les tests Python ouvrent un serveur local temporaire.

Après compilation, les tests d’interface utilisent Chromium et les fichiers de `apps/desktop/dist/`. Adaptez le chemin de Chromium à votre installation.

```bash
npm install --no-save playwright-core
export CHROMIUM_PATH=/usr/bin/chromium
node scripts/test-discovery.cjs
node scripts/test-productivity.cjs
node scripts/test-cockpit.cjs
node scripts/test-cycles.cjs
node scripts/test-gallery.cjs
node scripts/test-atelier.cjs
node scripts/test-caret.cjs
node scripts/test-study.cjs
node scripts/test-workspace.cjs
```

## Application native

Pour la version native, installez Rust et Cargo, ainsi que WebKitGTK 4.1 sous Linux ou les outils de développement Xcode sous macOS. Lancez `npm run dev:tauri` pour développer ou `npm run build:tauri` pour compiler. La [configuration CI](../.github/workflows/ci.yml) détaille les dépendances Linux.
