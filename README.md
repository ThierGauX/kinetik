<div align="center">

# KINETIK

### L'éditeur de documents vivants : texte éditorial, code Python/Jupyter natif, réseau local sans cloud et IA hybride.

![Plateformes](https://img.shields.io/badge/Plateformes-Linux%20%7C%20macOS-0f172a?style=for-the-badge)
![Stack](https://img.shields.io/badge/Core-Tauri%20v2%20%7C%20Rust-f97316?style=for-the-badge)
![UI](https://img.shields.io/badge/UI-React%20%7C%20TypeScript-38bdf8?style=for-the-badge)
![Engine](https://img.shields.io/badge/Engine-Python%20%7C%20Jupyter-eab308?style=for-the-badge)
![Collab](https://img.shields.io/badge/Collab-LAN%20Pair--%C3%A0--Pair-22c55e?style=for-the-badge)
![AI](https://img.shields.io/badge/IA-Locale%20%2B%20Cloud-a855f7?style=for-the-badge)
![Status](https://img.shields.io/badge/Statut-V1.0.0%20Pr%C3%AAt-10b981?style=for-the-badge)

*Conçu par **Gauthier** & **Aubin**.*

[Vision](#1-la-vision--le-document-vivant-hybride) •
[Fonctionnalités](#2-les-6-piliers-fonctionnels) •
[Architecture](#3-architecture-technique-linux--macos) •
[Format de fichier](#4-format-de-fichier-ouvert-kntk) •
[Roadmap V1](#5-feuille-de-route-roadmap-v1) •
[Dev & Workflow](#6-organisation--environnement-de-développement)

</div>

---

## Prise en main de l’éditeur

[Voir les quatre étapes et leurs critères de validation](ROADMAP.md)

### Construire un rapport

1. Insérez un tableur avec `/excel`. **Importer CSV** remplace la grille. Utilisez un fichier UTF-8 de 2 Mo et 20 000 cellules maximum, avec en-têtes et séparateur virgule, point-virgule ou tabulation. L’export CSV conserve les formules.
2. Insérez `/graphique`, sélectionnez le tableur et une plage comme `A1:B3`. La première colonne donne les libellés, la dernière les valeurs. Choisissez des barres ou une courbe.
3. Écrivez `Total {{T1.B3}}` dans un paragraphe. Remplacez T1 par le numéro affiché sur la grille. Le montant suit les calculs, y compris dans l’export HTML autonome.
4. Collez une capture ou utilisez `/image` pour régler sa largeur et sa légende. Chaque image intégrée occupe une partie du stockage local partagé et doit peser moins de 2,2 Mo.
5. Les titres `/h1`, `/h2` et `/h3` replient le contenu jusqu’au prochain titre de niveau égal ou supérieur. L’impression inclut les sections repliées.

### Organiser et réviser

- Insérez `/kanban` et déplacez une tâche avec **Alt + ← ou →**. Ajoutez une échéance sur une carte ou une tâche `/todo`. Ouvrez **Commandes → Agenda** pour cocher les tâches de la feuille.
- Utilisez `/carte` ou **⋯ → Créer une carte** sur un paragraphe tel que « Capitale du Portugal ? Lisbonne ». **Commandes → Réviser** repropose les réponses oubliées après une minute, puis espace les réussites de 1 à 30 jours.
- **Commandes → Assistant local** recherche des extraits par mots-clés dans les notes locales du dossier choisi. Cliquez sur **Source** pour ouvrir le passage. Les autres documents verrouillés et la corbeille sont exclus.
- **Commandes → Dictée** utilise le micro avec votre autorisation. Arrêtez, corrigez la transcription française puis insérez-la en une seule action. Le traitement se fait sur l’appareil. Le micro nécessite un contexte compatible comme localhost ou HTTPS.

Le premier démarrage depuis les sources ou la première compilation télécharge le [modèle français Vosk 0.22](https://alphacephei.com/vosk/models) (environ 42 Mo, [licence Apache 2.0](apps/desktop/public/Apache-2.0.txt)). Le script vérifie son empreinte et le reconditionne pour vosk-browser. Pour préparer le projet hors ligne, placez préalablement `vosk-model-small-fr-0.22.zip` dans `apps/desktop/public/speech/`. Le modèle préparé est inclus dans la compilation.

### Raccourcis et réglages

En mode édition, tapez directement dans la feuille. **Ctrl ou Cmd + ↑ / ↓** change de bloc et **Maj + F10** ouvre ses options. Les boutons de marge apparaissent au survol ou au toucher sur écran tactile.

- Ouvrez **Kinetik Studio** avec le bouton de réglage à côté du son. Essayez les six profils de frappe, le volume, les huit thèmes et les trois niveaux d’animation. Le profil initial Cherry MX Brown utilise deux [enregistrements de Foxfire-](apps/desktop/src/assets/CREDITS.md). Le mode Expressif anime aussi les lettres.
- En édition, **+ Insérer** ou **Ctrl ou Cmd + /** ouvre la recherche de blocs. Le **+** en marge place un élément avant ou après le bloc choisi. Cliquez sur **⋯** pour dupliquer, déplacer ou supprimer le bloc. Faites glisser ce bouton ou utilisez **Alt + ↑ ou ↓** pour réorganiser la page. **Annuler** restaure les blocs supprimés dans la feuille ouverte, jusqu’à 20 suppressions. Fermer la notification ou quitter la feuille efface cet historique.
- Dans **Docs**, utilisez **Ctrl ou Cmd + K** pour chercher un titre ou un modèle. L’étoile place un document en tête de liste. **Gérer tout** donne accès aux actions de renommage, duplication, impression et suppression.
- Ouvrez une couverture pour prévisualiser son contenu. **Utiliser ce modèle** crée une copie modifiable. Depuis une feuille, **Exporter → Enregistrer comme modèle** conserve une copie personnelle dans la galerie de cet appareil.
- **Focus** lance 25 minutes de rédaction. Vous pouvez suspendre le minuteur, terminer avec Échap et consulter la variation du nombre de mots.
- Les réglages, favoris et modèles personnels restent dans le stockage local du navigateur. Les vider efface également les documents uniquement enregistrés en local. Exportez les documents importants au préalable.

### Python dans une feuille

Dans **Insérer → Cellule Python**, cliquez sur **Matplotlib**, **Turtle**, **Math**, **NumPy**, **Pandas**, **Statistiques** ou **Hasard**. Une cellule vide reçoit un exemple exécutable. Dans une cellule déjà remplie, le bouton ajoute uniquement l’import. Appuyez sur **Maj + Entrée** pour exécuter. Les propositions sous le code se valident par **Tab**.

- La compilation intègre Python 3.12.7 avec Pyodide 0.27.7 et les paquets scientifiques. Le premier démarrage depuis les sources nécessite Internet pour préparer les fichiers, puis le calcul fonctionne hors connexion. Le moteur démarre dans un worker à la première exécution.
- Les cellules de la feuille partagent leurs variables jusqu’au rechargement, à l’exécution dans une autre feuille ou à l’arrêt automatique après 60 secondes de calcul. Les résultats restent dans la sauvegarde. Relancez les cellules pour reconstruire les variables.
- Matplotlib utilise Agg. La couche de compatibilité Turtle prend en charge les tracés usuels, les couleurs, les remplissages et les boucles. Les dessins sont statiques dans la feuille. Les fenêtres Tk, les événements clavier ou souris et les animations interactives de Turtle ne sont pas pris en charge.
- Pour employer les bibliothèques de votre installation Python, démarrez le serveur avec `npm run dev:engine`, puis l’interface avec `VITE_KINETIK_PYTHON=native npm run dev`. Les paquets disponibles dépendent alors de cet environnement. Le serveur reste nécessaire pour l’import et l’export Jupyter.

### Écriture et classement

| Action | Accès |
|---|---|
| Ouvrir la palette de commandes | Ctrl ou Cmd + K en édition |
| Annuler ou rétablir | Ctrl ou Cmd + Z, puis Maj + Ctrl ou Cmd + Z pour rétablir. Jusqu’à 100 modifications de la feuille ouverte |
| Rechercher et remplacer | Ctrl ou Cmd + F. Le texte des cellules Python et les formules ne sont pas modifiés |
| Déplacer, dupliquer ou supprimer plusieurs blocs | Commandes → Sélection. Utilisez Tab puis Espace pour cocher |
| Comparer et restaurer une version | Commandes → Versions. Les 20 dernières sauvegardes sont conservées dans IndexedDB |
| Créer un lien entre feuilles | Tapez `[[` dans un paragraphe ou ouvrez Commandes → Liens. Le lien est attaché à la feuille. Les références inverses utilisent les feuilles disponibles localement |
| Ranger une feuille | Docs → Classer. Saisissez un chemin comme `Cours/Maths` et des étiquettes séparées par une virgule |
| Déplacer ou renommer un dossier | Sélectionnez le dossier puis Modifier le dossier |
| Mémoriser une recherche avec ses filtres | Docs → Vues |
| Récupérer une feuille | Docs → Corbeille → Restaurer |

La position du curseur, les dossiers, les vues, les étiquettes, les versions et la corbeille restent sur cet appareil. La corbeille masque le document sans effacer sa copie sur disque. Un code PIN verrouille l’ouverture dans l’interface, sans chiffrement des fichiers ni des versions.

## 1. La Vision : Le « Document Vivant Hybride »

Aujourd'hui, pour travailler efficacement, on est souvent forcé de jongler entre 4 outils qui ne se parlent pas :
* un traitement de texte ou Notion pour écrire de beaux documents,
* Jupyter Notebook ou VS Code pour coder et tracer des graphiques en Python,
* un outil cloud payant ou lent pour collaborer à deux dans la même pièce,
* un navigateur ouvert sur une IA qui ne voit ni vos fichiers ni vos variables en mémoire.

**Kinetik réunit tout cela dans un seul logiciel natif, rapide et 100 % local-first** pour **Linux** et **macOS**.

Dans Kinetik, un document n'est plus un simple fichier texte statique : c'est une **feuille vivante** (esthétique *Swiss Neo-Editorial* papier & Volt `#E4FF1A`) composée de blocs riches (texte mis en page, listes, cases à cocher, citations, équations LaTeX, diagrammes Mermaid, tableaux, cellules Python exécutables, graphiques interactifs) reliés entre eux, augmentés par l'IA et partageables en temps réel sur votre réseau local sans serveur externe.

### En un coup d'œil : ce qui distingue Kinetik

| Capacité | Traitement de texte classique | Notion / Obsidian | Jupyter Notebook | VS Code | **Kinetik** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Beaux documents & export PDF pro | Oui | Moyen | Non | Non | **Oui** |
| Animations fluides & design éditorial | Non | Basique | Non | Non | **Oui** |
| Code Python exécutable + graphes live | Non | Non | Oui | Via plugin | **Oui** |
| Variables Python vivantes dans le texte | Non | Non | Non | Non | **Oui** |
| Collab temps réel en **Réseau Local (LAN)** | Non (Cloud) | Non (Cloud) | Non | Partiel (Cloud) | **Oui** |
| Partage de Kernel Python / IA sur le LAN | Non | Non | Non | Non | **Oui** |
| IA hybride (Locale hors-ligne + Cloud) | Non | Payant | Non | Code seul | **Oui** |
| 100 % Local-first & personnalisable | Partiel | Partiel | Oui | Oui | **Oui** |

---

## 2. Les 6 Piliers Fonctionnels

### 2.1 Écriture & Création de Documents Éditoriaux

* **Écran d'ouverture & Bibliothèque de documents** : accueil typographique **« Hi Gauthier. »** (ouverture à la touche `Espace` avec transition fluide) menant au Hub **Mes documents & Templates** (recherche instantanée, modèles prêts à l'emploi et import `.ipynb`).
* **Feuille de document continue** : édition directe sans cadre de formulaire superflu, avec modes **Édition** et **Lecture**.
* **Markdown vivant & Barre de mise en forme** :
  * Styles inline complets : **gras** (`**...**`, `Ctrl+B`), *italique* (`*...*`, `Ctrl+I`), <u>souligné</u> (`__...__`, `Ctrl+U`), ~~barré~~ (`~~...~~`, `Ctrl+Shift+X`), surlignage Volt (`==...==`, `Ctrl+Shift+H`), `code` (`` `...` ``, `Ctrl+E`), `$math$` (`Ctrl+M`) et `[lien](url)` (barre de mise en forme).
  * Raccourcis de blocs en début de ligne : `# `, `## `, `### `, `- ` / `* ` (puces), `1. ` (numérotée), `[] ` / `[ ] ` (todo), `> ` (citation), `---` (séparateur), `/py`.
* **Menu Slash (`/`)** : un appui sur `/` en début de ligne ouvre le sélecteur de type de bloc (`/py`, `/texte`, `/h1`, `/h2`, `/h3`, `/liste`, `/num`, `/todo`, `/citation`, `/sep`).
* **Blocs riches intégrés** :
  * **Équations LaTeX** inline et bloc.
  * **Diagrammes Mermaid** rendus en SVG hors-ligne.
  * **Encadrés sémantiques**, **tableaux**, **citations**, **checklists** et **listes interactives**.
* **Sommaire automatique & Sauvegarde continue** : sommaire cliquable généré dès 2 titres, auto-save vers l'espace local et raccourci `Ctrl/Cmd+S`.
* **Exports multi-format** : **PDF / Imprimer**, **Markdown (`.md`)**, **HTML autonome (`.html`)** et **Jupyter Notebook (`.ipynb`)**.

---

### 2.2 Design Éditorial, Animations & Clavier

* **Esthétique Swiss Neo-Editorial** : surface papier (`#FFFFFF`), bureau chaud (`#F2F2EE`), filets nets 1 px (`#111111`) et accent Volt (`#E4FF1A`) conforme WCAG AA.
* **Transitions fluides** : courbes `cubic-bezier(0.16, 1, 0.3, 1)` sur l'écran d'accueil, les modales et l'apparition des cellules.
* **Navigation clavier complète** : `Entrée` pour découper un bloc ou poursuivre une liste, `Backspace` en début de ligne pour rétrograder un titre/liste/citation ou fusionner, flèches Haut/Bas pour passer d'un bloc à l'autre.

---

### 2.3 Code Facile (Python First) & Système Jupyter

* **Cellules Python natives** : insérez du code Python exécutable n'importe où dans le fil du document (`+PY`, `/py` ou `Shift+Entrée`).
* **Variables vivantes inline** :
  * Calculez `moyenne = 14.2` dans une cellule Python.
  * Écrivez dans le texte : `La moyenne observée est de {{moyenne}} ms.`
  * À chaque exécution, la valeur se met à jour automatiquement dans la prose.
* **Compatibilité Jupyter complète** :
  * Noyau Python persistant avec import et export natifs au format `.ipynb`.
  * Rendu des sorties console, erreurs formatées, graphiques SVG/Matplotlib et tableaux structurés.
  * Détection des modules manquants avec installation assistée.

---

### 2.4 Réseau Local (LAN) & Collaboration Pair-à-Pair

Pensé pour travailler à deux dans la même pièce, en cours, en hackathon ou à la maison — **sans compte, sans abonnement et sans cloud**.

* **Découverte automatique sur le réseau local (radar UDP LAN)** et appairage par **code PIN à 6 chiffres**.
* **Édition collaborative temps réel (CRDT)** par bloc avec curseurs nommés (Gauthier & Aubin).
* **Partage de Kernel Python en LAN** et transfert de fichiers local.
* **Mini-chat local & diffusion Web locale** (`http://<ip-locale>:8765/live`).

---

### 2.5 IA Hybride & Maîtrisable

* **Architecture Hybride** : moteur local (**Ollama**) ou APIs Cloud BYOK (**Gemini, Claude, OpenAI**).
* **Actions IA contextuelles** : reformulation, correction, explication et correction de tracebacks Python avec aperçu Diff, Ghost Text (`Tab`) et RAG local sur les fichiers du projet.

---

### 2.6 Personnalisation & Extensibilité

* **Studio de Thèmes** : éditeur visuel avec vérification de contraste WCAG AA, import/export JSON et Custom CSS.
* **API de Plugins V1** et raccourcis clavier personnalisables.

---

## 3. Architecture Technique (Linux & macOS)

Kinetik combine **Rust (Tauri v2)** pour le shell natif, **React + TypeScript + Tailwind CSS** pour l'interface éditoriale, et **Python (FastAPI + Kernel)** pour l'exécution scientifique et l'IA.

```mermaid
flowchart TB
    subgraph UI["Frontend Desktop — React + TypeScript"]
        Editor["Feuille Documentaire & Cellules Python"]
        Hub["Splash Hi Gauthier & Hub Documents/Templates"]
        ExportUI["Export PDF / Markdown / HTML / .ipynb"]
    end

    subgraph Core["Cœur Natif — Tauri v2 (Rust)"]
        FS["Système de Fichiers Local-First (.kntk / .ipynb)"]
        LAN["Couche Réseau LAN (P2P / WebSocket)"]
        Proc["Gestionnaire de Sidecar Python"]
    end

    subgraph PyEngine["Moteur Scientifique & IA — Sidecar Python (FastAPI)"]
        Kernel["Kernel Python Persistant"]
        Store["Workspace Store (.kntk) & Import/Export .ipynb"]
        AI["Routeur IA Hybride (Ollama Local + Cloud + RAG)"]
    end

    UI <-->|"IPC Tauri / HTTP Local"| Core
    Core <-->|"HTTP / WebSocket Local"| PyEngine
    LAN <-->|"Collaboration P2P + Kernel partagé"| Peers["Autres instances Kinetik sur le LAN"]
```

### Stack technique

| Couche | Technologies | Rôle |
| :--- | :--- | :--- |
| **Shell Desktop** | **Tauri v2 (Rust)** | Binaire natif léger sur Linux (WebKitGTK) et macOS (WKWebView). |
| **Frontend** | **React 19 + TypeScript + Tailwind CSS** | Interface éditoriale papier/volt, rendu inline riche, sommaire et export. |
| **Shared** | **TypeScript (`@kinetik/shared`)** | Schéma `.kntk`, parseur de jetons inline, types LAN/IA/thèmes. |
| **Moteur Python** | **Python 3.12+**, FastAPI, Kernel persistant | Exécution Python, figures SVG/PNG, tableaux, `.ipynb`, HTML autonome, LAN & IA. |

---

## 4. Format de Fichier Ouvert (`.kntk`)

Pour garantir que vos documents restent **lisibles, propres dans Git et pérennes**, Kinetik adopte une philosophie **100 % Local-First** :

* Un document Kinetik est sauvegardé localement au format ouvert **`.kntk`** (JSON structuré et versionné) contenant les métadonnées, la liste ordonnée des blocs (`heading`, `paragraph`, `listitem`, `quote`, `divider`, `callout`, `latex`, `mermaid`, `table`, `checklist`, `python`) et les dernières sorties d'exécution.
* **Zéro enfermement** : export direct en **`.md`**, **`.html`**, **`.ipynb`** et **PDF** (via impression native).

---

## 5. Feuille de Route (Roadmap V1)

### Phase 0 — Fondations & Identité Visuelle
- [x] Création du dépôt GitHub & documentation de la vision (`README.md`)
- [x] Initialisation du monorepo **Tauri v2 + React/TypeScript + Sidecar Python**
- [x] Design System Swiss Neo-Editorial (WCAG AA) & ouverture cinétique **« Hi Gauthier. »** (`Espace`)
- [x] Configuration des builds natifs & CI GitHub Actions sur **Linux** et **macOS**

### Phase 1 — Le Cœur Éditeur & Bibliothèque
- [x] Hub **Mes documents & Templates** avec recherche instantanée et import `.ipynb`
- [x] Éditeur continu sur feuille (titres H1/H2/H3, listes à puces/numéros/todo, citations, séparateurs, encadrés, tableaux)
- [x] Mise en forme inline complète (gras, italique, souligné, barré, surlignage Volt, code, liens, LaTeX, `{{variables}}`) + barre contextuelle + Menu Slash (`/`)
- [x] Sommaire automatique & sauvegarde automatique (`.kntk`) + `Ctrl/Cmd+S`

### Phase 2 — Moteur Python & Système Jupyter
- [x] Sidecar Python avec noyau interactif persistant
- [x] Cellules Python avec numéros de lignes et exécution (`Shift+Entrée`)
- [x] Sorties texte, erreurs formatées, graphes vectoriels SVG / Matplotlib et tableaux
- [x] **Variables vivantes inline** (`{{variable}}`) synchronisées dans le texte
- [x] Import / Export bidirectionnel de notebooks `.ipynb`

### Phase 3 — Réseau Local (LAN) & Mode Duo
- [x] Découverte automatique des pairs sur le réseau local (radar UDP LAN) & appairage PIN 6 chiffres
- [x] Édition collaborative temps réel CRDT par bloc
- [x] Partage de Kernel Python sur le LAN & transfert de fichiers local
- [x] Serveur de lecture web local (`http://<ip-locale>:8765/live`)

### Phase 4 — Intégration IA Hybride
- [x] Connecteur universel : **Moteur AST/RAG Local + Ollama + APIs Cloud (Gemini, Claude, OpenAI)**
- [x] Correctifs Python en diff visuel, Ghost Text (`Tab`) & chat contextuel

### Phase 5 — Exports Pro & Sortie V1.0
- [x] Export **PDF / Imprimer**, **Markdown (`.md`)**, **HTML5 autonome** et **Notebook (`.ipynb`)**
- [x] Workflow Release **Linux** (`.AppImage` / `.deb` / `.rpm`) et **macOS** (`.dmg`) — **Release `v1.0.0`**

---

## 6. Organisation & Environnement de Développement

### Arborescence du dépôt

```text
kinetik/
├── apps/
│   └── desktop/            # Frontend React + TypeScript + Tailwind CSS
│       └── src-tauri/      # Cœur natif Rust (Tauri v2)
├── engine/
│   └── python/             # Sidecar Python (FastAPI, Kernel, .ipynb, LAN, IA, HTML)
├── packages/
│   └── shared/             # Schémas .kntk, parseur inline, types TS partagés
├── scripts/                # Scripts de lancement (start_kinetik.sh)
└── README.md               # Ce document
```

### Lancement rapide (Linux & macOS)

```bash
# Depuis les sources
npm install
npm run dev          # Interface et Python intégré sur http://localhost:1420

# Facultatif dans un second terminal pour le stockage .kntk et Jupyter
npm run dev:engine

# Lancer les tests & la vérification complète :
npm run test:engine
npm run typecheck
npm run build
```

Après compilation, les tests Chromium se lancent avec `node scripts/test-caret.cjs` et `node scripts/test-workspace.cjs`. Installez `playwright-core` pour ces tests et indiquez le chemin de Chromium dans la variable `CHROMIUM_PATH`.

### Prérequis techniques

* **Node.js** `20+`
* **Rust** (`rustup`, Cargo) pour Tauri v2
* **Python** `3.12+` (et [`uv`](https://docs.astral.sh/uv/) recommandé)
* Dépendances système Linux (WebKitGTK) ou Xcode Command Line Tools sur macOS

### Workflow Git (Gauthier & Aubin)

* **Branche `main`** : toujours propre et compilable.
* **Conventional Commits** : `feat(scope): ...`, `fix(scope): ...`, `docs(readme): ...`.

---

## 7. Philosophie & Licence

* **Local-First** : vos fichiers, vos idées et votre code vous appartiennent et fonctionnent sans internet.
* **Zéro friction** : lisible dès la première seconde, puissant quand vous creusez.

Licence **MIT** — voir [LICENSE](LICENSE).

---

<div align="center">

**Kinetik** — *Écrire, coder, collaborer, exporter — en mouvement.*

</div>
