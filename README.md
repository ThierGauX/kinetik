<div align="center">

# ⚡ KINETIK

### L'éditeur de documents vivants : texte sublime, code Python/Jupyter natif, réseau local sans cloud et IA omniprésente.

![Plateformes](https://img.shields.io/badge/Plateformes-Linux%20%7C%20macOS-0f172a?style=for-the-badge)
![Stack](https://img.shields.io/badge/Core-Tauri%20v2%20%7C%20Rust-f97316?style=for-the-badge)
![UI](https://img.shields.io/badge/UI-React%20%7C%20TypeScript-38bdf8?style=for-the-badge)
![Engine](https://img.shields.io/badge/Engine-Python%20%7C%20Jupyter-eab308?style=for-the-badge)
![Collab](https://img.shields.io/badge/Collab-LAN%20Pair--%C3%A0--Pair-22c55e?style=for-the-badge)
![AI](https://img.shields.io/badge/IA-Locale%20%2B%20Cloud-a855f7?style=for-the-badge)
![Status](https://img.shields.io/badge/Statut-V1.0.0%20Pr%C3%AAt-10b981?style=for-the-badge)

*Conçu avec passion par **Gauthier** & **Aubin**.*

[Vision](#-1-la-vision--le-document-vivant-hybride) •
[Fonctionnalités](#-2-les-6-piliers-fonctionnels) •
[Architecture](#-3-architecture-technique-linux--macos) •
[Format de fichier](#-4-format-de-fichier-ouvert-kntk) •
[Roadmap V1](#-5-feuille-de-route-roadmap-v1) •
[Dev & Workflow](#-6-organisation--environnement-de-développement)

</div>

---

## 🎯 1. La Vision : Le « Document Vivant Hybride »

Aujourd'hui, pour travailler efficacement, on est forcé de jongler entre 4 outils qui ne se parlent pas :
* un traitement de texte ou Notion pour écrire de beaux documents,
* Jupyter Notebook ou VS Code pour coder et tracer des graphiques en Python,
* un outil cloud payant ou lent pour collaborer à deux dans la même pièce,
* un navigateur ouvert sur une IA qui ne voit ni vos fichiers ni vos variables en mémoire.

**Kinetik réunit tout ça dans un seul logiciel natif, ultra-rapide, animé à 120 FPS et 100 % local-first** pour **Linux** et **macOS**.

Dans Kinetik, un document n'est plus un simple fichier texte statique : c'est un **espace vivant** composé de blocs riches (texte mis en page, équations LaTeX, diagrammes, tableaux, cellules Python exécutables, graphiques interactifs) reliés entre eux, augmentés par l'IA et partageables en temps réel sur votre réseau local sans serveur externe.

### En un coup d'œil : ce qui distingue Kinetik

| Capacité | Traitement de texte classique | Notion / Obsidian | Jupyter Notebook | VS Code | ⚡ **Kinetik** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Beaux documents & export PDF pro | ✅ | ⚠️ Moyen | ❌ | ❌ | ✅ |
| Animations fluides & design ultra-soigné | ❌ | ⚠️ Basique | ❌ | ❌ | ✅ |
| Code Python exécutable + graphes live | ❌ | ❌ | ✅ | ⚠️ Via plugin | ✅ |
| Variables Python vivantes dans le texte | ❌ | ❌ | ❌ | ❌ | ✅ |
| Collab temps réel en **Réseau Local (LAN)** | ❌ (Cloud) | ❌ (Cloud) | ❌ | ⚠️ (Cloud) | ✅ |
| Partage de Kernel Python / IA sur le LAN | ❌ | ❌ | ❌ | ❌ | ✅ |
| IA hybride (Locale hors-ligne + Cloud) | ❌ | 💰 Payant | ❌ | ⚠️ Code seul | ✅ |
| 100 % Local-first & ultra-personnalisable | ⚠️ | ⚠️ | ✅ | ✅ | ✅ |

---

## 🚀 2. Les 6 Piliers Fonctionnels

### 2.1 ✍️ Écriture & Création de Super Beaux Documents

* **Éditeur par blocs hybrides** : chaque paragraphe, titre, image, tableau, encadré, formule ou cellule de code est un bloc indépendant qu'on peut réorganiser par glisser-déposer, replier, commenter ou dupliquer.
* **Markdown vivant (WYSIWYG instantané)** : tapez `# Titre`, `**gras**`, `` `code` `` ou `$$E = mc^2$$` et le rendu se forme en direct sous vos yeux, sans écran scindé.
* **Menu Slash (`/`) universel** : un appui sur `/` ouvre une palette contextuelle animée pour insérer n'importe quel bloc (`/py`, `/math`, `/table`, `/callout`, `/mermaid`, `/dessin`, `/ia`, `/toc`, `/timer`).
* **Blocs riches intégrés** :
  * **Équations LaTeX** avec aperçu instantané et bibliothèque de symboles rapides.
  * **Diagrammes intelligents (Mermaid)** : organigrammes, schémas d'architecture, mind-maps, diagrammes de séquence.
  * **Croquis & Tableau blanc intégré** : un bloc de dessin vectoriel à main levée au milieu de vos notes.
  * **Encadrés sémantiques** : *Définition, Théorème, Astuce, Attention, Note*.
  * **Tableaux dynamiques** : tri, filtres et formules simples façon mini-tableur.
* **Templates prêts à l'emploi** : Rapport scientifique, Cours / Fiche de révision, Documentation technique, Cahier de laboratoire, Article, CV, Présentation.
* **Sommaire flottant intelligent** : barre latérale discrète générée automatiquement avec suivi de lecture fluide.
* **Exports de qualité éditoriale** :
  * **PDF haute qualité** (mise en page propre type LaTeX/Typst, gestion des sauts de page, masquage optionnel du code source).
  * **HTML autonome interactif** (un seul fichier partageable conservant le design et les graphes zoomables).
  * **Mode Présentation (Slides)** : un clic transforme le document en diaporama plein écran animé (chaque section principale devient une slide).

---

### 2.2 ✨ Design Classe, Animations & Plaisir d'Utilisation

* **Fluidité 60 / 120 FPS** : moteur d'interface GPU-accéléré avec animations physiques à ressort (*spring physics*) lors de l'apparition, du pliage ou du réagencement des blocs.
* **Curseur vivant (Smooth Caret)** : glissement fluide du curseur entre les caractères et sélection soyeuse.
* **Feedback visuel intelligent** :
  * Lorsqu'une cellule Python s'exécute, un halo lumineux subtil parcourt la bordure du bloc.
  * Indication douce de succès, d'alerte ou d'erreur sans jamais agresser l'œil.
* **Esthétique moderne & sobre** : transparence/flou légers (*glassmorphism* maîtrisé), micro-ombres propres, typographie pensée pour lire et coder des heures sans fatigue.
* **Mode Focus / Zen** : masque toute l'interface superflue et applique un effet « projecteur » doux sur le paragraphe actif.
* **Palette de commandes (`Ctrl+K` / `Cmd+K`)** : contrôle intégral au clavier (ouvrir un fichier, exécuter tout le Python, changer de thème, inviter un pair sur le LAN, invoquer l'IA, exporter).
* **Options « Juice » activables** : sons de frappe doux/mécaniques optionnels, micro-célébrations discrètes à la fin d'une session ou d'une suite de tests réussie.

---

### 2.3 🐍 Code Facile (Python First) & Système Jupyter Réinventé

* **Cellules Python natives** : insérez du code Python exécutable n'importe où dans un document texte.
* **Variables vivantes inline (Feature signature)** :
  * Vous calculez `vitesse_max = 42.8` dans une cellule Python.
  * Dans un paragraphe normal, vous écrivez : `La vitesse maximale mesurée est de {{vitesse_max}} m/s.`
  * Si vous modifiez vos données ou votre code, **le texte du document se met à jour automatiquement**.
* **Compatibilité Jupyter complète** :
  * Utilisation d'un vrai kernel IPython/Jupyter sous le capot.
  * Import et export natifs au format `.ipynb` (tout en travaillant par défaut dans le format `.kntk`, propre et compatible Git).
* **Sorties riches & interactives** :
  * Affichage haute définition des graphiques **Matplotlib, Seaborn, Plotly, Altair** avec zoom et export PNG/SVG en 1 clic.
  * Rendu de **DataFrames Pandas / Polars** et matrices **NumPy** sous forme de tableaux interactifs triables et filtrables.
* **Inspecteur de variables en direct** : panneau latéral listant toutes les variables en mémoire (nom, type, dimensions, aperçu des valeurs).
* **Zéro galère d'environnement Python** :
  * Détection automatique des installations Python et gestion simplifiée des environnements virtuels (`venv` / `uv`) par projet.
  * **Installation assistée** : si `ModuleNotFoundError: No module named 'scipy'` survient, un bouton `Installer scipy` apparaît directement sous la cellule.
* **Confort d'IDE moderne** :
  * Autocomplétion intelligente, vérification de types et diagnostics en temps réel (LSP / Pyright + Ruff).
  * Exécution granulaire : cellule unique, lignes sélectionnées uniquement, ou exécution séquentielle de tout le document.
  * **Terminal intégré coulissant** accessible en un raccourci.
* **Mode « Rapport Propre »** : masquer les blocs de code en 1 clic pour ne laisser apparaître que le texte, les formules, les variables vivantes et les graphiques.

---

### 2.4 🌐 Réseau Local (LAN) & Collaboration Pair-à-Pair

Pensé pour travailler à deux (ou en petit groupe) dans la même pièce, en cours, en hackathon ou à la maison — **sans compte, sans abonnement, sans cloud et sans latence**.

* **Découverte automatique sur le réseau local (mDNS / Zeroconf)** : dès que Kinetik est ouvert sur le même Wi-Fi ou réseau Ethernet, vos pairs apparaissent dans le radar local (*« Aubin est en ligne »*).
* **Sécurité locale maîtrisée** :
  * Communications chiffrées de bout en bout sur le réseau local.
  * Validation explicite ou appairage par **code PIN à 6 chiffres** (idéal sur un Wi-Fi public ou d'école).
* **Édition collaborative temps réel (CRDT)** :
  * Basée sur un moteur sans conflit (**Yjs / Automerge**) : plusieurs personnes éditent le même texte et les mêmes cellules en simultané avec des **curseurs colorés animés** portant leur nom.
  * **Résilience hors-ligne** : si le Wi-Fi coupe, chacun continue de travailler ; tout fusionne proprement à la reconnexion.
* **Partage de Kernel Python en LAN** :
  * Partagez une même session Python : quand une personne exécute une cellule, les résultats et graphiques apparaissent instantanément chez l'autre.
  * **Déport de puissance (Compute Offloading)** : exécutez des calculs lourds ou des scripts de machine learning sur le PC le plus puissant du réseau local depuis un ordinateur portable plus léger.
* **Partage de fichiers « AirDrop local »** : glissez-déposez un dataset `.csv`, des images ou un dossier entier vers un pair à la vitesse maximale du LAN.
* **Mode « Suivre un collaborateur »** : synchronisez votre vue sur le curseur et le défilement de votre binôme pour relire un document ou déboguer ensemble.
* **Commentaires ancrés & Mini-chat local** : discutez directement sur un bloc précis sans quitter le logiciel.
* **Diffusion Web locale instantanée** : ouvrez un serveur local temporaire (`http://192.168.x.x:port`) permettant à un smartphone, une tablette ou un tiers sans l'app de consulter le document ou suivre la présentation en direct.
* **Partage d'IA locale sur le LAN** : un seul ordinateur équipé d'un bon GPU/RAM peut servir un modèle local (Ollama) à tous les membres de la session LAN.

---

### 2.5 🧠 IA Omniprésente, Hybride & Maîtrisable

* **Architecture Hybride : 100 % Locale + Cloud au choix** :
  * **Mode Local (Gratuit & Hors-ligne)** : connexion native à **Ollama** / `llama.cpp` pour travailler sans internet et en toute confidentialité.
  * **Mode Cloud (BYOK — Bring Your Own Key)** : branchez vos propres clés API (**Gemini, Claude, OpenAI, Mistral**...) et choisissez quel modèle utiliser selon la tâche (rapide pour la complétion, puissant pour le raisonnement).
* **Ghost Text (Complétion prédictive)** : suggestions translucides en temps réel aussi bien pour le code Python que pour la rédaction de paragraphes (`Tab` pour accepter, `Esc` pour ignorer).
* **Menu IA contextuel sur sélection (`Ctrl+J` / `Cmd+J`)** :
  * *Sur du texte* : corriger, reformuler, synthétiser, développer, traduire, structurer en tableau, convertir en LaTeX.
  * *Sur du Python* : expliquer, optimiser, ajouter des types/docstrings, refactoriser, générer des tests `pytest`.
* **Débogueur IA en 1 clic** : lorsqu'une cellule Python lève une exception, Kinetik envoie à l'IA la traceback + le code + le résumé des variables en mémoire et propose un **correctif en diff visuel (rouge/vert)** applicable en un clic.
* **Chat latéral conscient de l'espace de travail** : l'assistant voit le document ouvert, les sorties de cellules, les variables actives et les fichiers du projet.
* **Génération de blocs exécutables** : demandez *« Analyse `ventes.csv` et trace un histogramme mensuel propre »* -> l'IA crée le texte explicatif + la cellule Python (exécutée après validation utilisateur) + le graphe.
* **RAG Local (Cerveau de Projet)** : déposez des PDF, cours ou documentations dans votre espace de travail ; l'IA indexe tout localement et répond en citant les sources et numéros de pages exacts.
* **Mode Mentor / Prof** : un interrupteur pédagogique où l'IA guide par indices et questions au lieu de donner directement la solution toute faite.
* **Personas personnalisables** : créez et sauvegardez vos propres profils d'assistants (ex. *Relecteur académique*, *Architecte Python*, *Coach présentation*).

---

### 2.6 🎨 Ultra-Personnalisation, Extensibilité & Bonus « Waouh »

* **Studio de Thèmes intégré** : éditeur visuel complet (couleurs, polices, arrondis, transparence, vitesse/style des animations) avec aperçu live et **export/import en 1 fichier JSON** pour partager vos thèmes.
* **Thèmes inclus** : *Papier Éditorial*, *Obsidian OLED*, *Glass Moderne*, *Néon Cyber*, *Terminal Rétro*, *Pastel Doux*.
* **Workspace modulaire & Profils** : onglets, écrans splittés librement, barres masquables, et profils de disposition interchangeables en 1 clic (*Écriture*, *Data/Python*, *Duo LAN*).
* **Raccourcis clavier 100 % remappables** + presets (*Kinetik*, *VS Code*, *Notion*, *Vim*).
* **Custom CSS** : injection libre de styles personnels pour modifier l'interface au pixel près.
* **Système de Plugins dès la V1** : API légère permettant d'ajouter de nouvelles commandes, de nouveaux types de blocs ou des automatisations en **Python** ou **TypeScript**.
* **Bonus « Waouh »** :
  * **Time-Machine visuel** : timeline animée pour remonter dans l'historique d'un document bloc par bloc et restaurer un état précis.
  * **Vue Canvas (Tableau infini)** : basculer un dossier ou les sections d'un document en cartes connectées pour brainstormer.
  * **Pomodoro synchronisé en LAN** : un minuteur de session de travail partagé entre binômes.
  * **Bibliothèque de Snippets** : sauvegarder et réinvoquer instantanément ses blocs de code ou modèles favoris.

---

## 🏗️ 3. Architecture Technique (Linux & macOS)

Kinetik est conçu dès le départ pour être **natif, léger, rapide et multi-plateforme (Linux & macOS)** en combinant le meilleur de trois mondes : **Rust (Tauri v2)** pour le natif et le réseau, **React + TypeScript** pour une interface sublime à 120 FPS, et **Python** pour la puissance scientifique et IA.

```mermaid
flowchart TB
    subgraph UI["Frontend Desktop — React + TypeScript (WebView Native)"]
        Editor["Éditeur par Blocs (TipTap / ProseMirror + CodeMirror 6)"]
        Anim["Moteur d'Animations (Motion / Framer Motion + Tailwind CSS)"]
        CRDT["Synchronisation CRDT (Yjs)"]
        Themes["Studio de Thèmes & Plugins UI"]
    end

    subgraph Core["Cœur Natif — Tauri v2 (Rust)"]
        FS["Système de Fichiers Local-First (.kntk / .ipynb)"]
        LAN["Couche Réseau LAN (mDNS / Zeroconf + WebSocket/QUIC chiffré)"]
        Proc["Gestionnaire de Processus & Sidecar Python"]
        Export["Moteur d'Export (PDF / HTML / Slides)"]
    end

    subgraph PyEngine["Moteur Scientifique & IA — Sidecar Python (FastAPI / WS)"]
        Kernel["Kernel IPython / Jupyter Client"]
        Env["Gestionnaire venv / uv + LSP Pyright"]
        AI["Routeur IA Hybride (Ollama Local + APIs Cloud + RAG)"]
    end

    UI <-->|"IPC Tauri haute vitesse"| Core
    Core <-->|"WebSocket Local / Stdio"| PyEngine
    LAN <-->|"Collaboration P2P + Kernel & IA partagés"| Peers["Autres instances Kinetik sur le LAN (Linux / macOS)"]
```

### Choix de la stack détaillée

| Couche | Technologies pressenties | Pourquoi ce choix ? |
| :--- | :--- | :--- |
| **Shell Desktop** | **Tauri v2 (Rust)** | Ultra léger (binaire compact, faible RAM contrairement à Electron), performances natives sur Linux et macOS, sécurité par permissions fines. |
| **Interface & Animations** | **React 19 + TypeScript + Tailwind CSS + Motion** | Liberté totale de design, animations physiques 60/120 FPS, écosystème riche pour les éditeurs riches et la personnalisation CSS. |
| **Éditeur Texte & Code** | **TipTap / ProseMirror** (texte riche) + **CodeMirror 6** (cellules Python) | Architecture modulaire par blocs, performances impeccables même sur de longs documents, extensible par plugins. |
| **Collaboration LAN** | **Yjs** (CRDT) + **mDNS / Zeroconf** + **WebSockets chiffrés** | Zéro conflit en édition simultanée, découverte automatique sur le Wi-Fi, marche 100 % hors-ligne. |
| **Moteur Python & Jupyter** | **Python 3.12+**, `jupyter_client`, `ipykernel`, **FastAPI**, **`uv`** | Exécution Python 100 % authentique, compatibilité native `.ipynb`, installation de packages ultra rapide avec `uv`. |
| **Intelligence Artificielle** | **Ollama** (local) + connecteurs **OpenAI / Anthropic / Google Gemini** + **Chroma/SQLite-vec** (RAG local) | Liberté totale entre confidentialité hors-ligne gratuite et puissance des meilleurs modèles cloud. |

### Support des plateformes (V1)

* **🐧 Linux** : WebKitGTK via Tauri v2 — packaging cible en **AppImage**, **`.deb`** (Ubuntu/Debian), **`.rpm`** (Fedora) et support Wayland / X11.
* **🍎 macOS** : WKWebView natif via Tauri v2 — builds **Apple Silicon (`arm64`)** et **Intel (`x86_64`)** distribués en **`.dmg`**.

---

## 📄 4. Format de Fichier Ouvert (`.kntk`)

Pour garantir que vos documents restent **lisibles à vie, propres dans Git et faciles à manipuler**, Kinetik adopte une philosophie **100 % Local-First** :

* Un document Kinetik est sauvegardé localement au format ouvert **`.kntk`** (structure JSON propre et versionnée, ou Markdown enrichi) contenant :
  * les métadonnées du document (titre, thème, profil, version),
  * la liste ordonnée des blocs (texte, LaTeX, diagrammes, cellules Python, variables exportées),
  * le cache optionnel des dernières sorties d'exécution (séparable pour garder les diffs Git ultra propres).
* **Zéro enfermement** : conversion fluide vers et depuis **`.ipynb`** (Jupyter), **`.md`** (Markdown), **`.pdf`** et **`.html`**.

---

## 🗺️ 5. Feuille de Route (Roadmap V1)

Pour construire Kinetik de façon solide, motivante et testable à chaque étape, la V1 est découpée en **6 phases progressives** :

### Phase 0 — Fondations & Identité Visuelle
- [x] Création du dépôt GitHub & documentation complète de la vision (`README.md`)
- [x] Initialisation du monorepo **Tauri v2 + React/TypeScript + Sidecar Python**
- [x] Mise en place du Design System (couleurs WCAG AA, typographie, composants, palette `Ctrl+K` & intro cinétique **« Hi Gauthier. »**)
- [x] Configuration des builds natifs & CI GitHub Actions sur **Linux** et **macOS**

### Phase 1 — Le Cœur Éditeur & Animations (MVP Utilisable)
- [x] Éditeur par blocs fluide (titres, texte riche, listes/checklists, citations, tableaux, encadrés)
- [x] Markdown vivant (WYSIWYG) + Menu Slash (`/`) animé
- [x] Rendu LaTeX en direct + diagrammes Mermaid SVG hors-ligne
- [x] Animations 60/120 FPS (spring WAAPI, transitions de blocs, Mode Focus Zen, Sommaire flottant)
- [x] Sauvegarde / ouverture de fichiers `.kntk` & gestion de dossier local

### Phase 2 — Moteur Python & Système Jupyter
- [x] Sidecar Python avec noyau interactif persistant
- [x] Blocs Python avec numéros de lignes et exécution cellule par cellule (`Shift+Entrée`)
- [x] Rendu des sorties texte, erreurs formatées, graphes vectoriels SVG / Matplotlib et tableaux interactifs triables
- [x] **Variables vivantes inline** (`{{variable}}`) synchronisées dans le texte
- [x] Inspecteur de variables latéral + installation assistée de packages (`pip` / `uv`)
- [x] Import / Export bidirectionnel de notebooks `.ipynb`

### Phase 3 — Réseau Local (LAN) & Mode Duo
- [x] Découverte automatique des pairs sur le réseau local (radar UDP LAN)
- [x] Appairage sécurisé par code PIN à 6 chiffres
- [x] Édition collaborative temps réel via fusion CRDT par bloc avec curseurs colorés (Gauthier & Aubin)
- [x] Mode « Suivre un collaborateur » & commentaires ancrés sur blocs + mini-chat LAN
- [x] Partage de Kernel Python sur le LAN & transfert de fichiers AirDrop local
- [x] Serveur de lecture / présentation web local (`http://<ip-locale>:8765/live`)

### Phase 4 — Intégration IA Hybride
- [x] Connecteur universel : **Moteur AST/RAG Local + Ollama (local) + APIs Cloud (Gemini, Claude, OpenAI)**
- [x] Barre d'actions IA sur sélection (`Ctrl+J`) : texte, LaTeX & code Python avec aperçu Diff
- [x] Bouton **« Expliquer & Corriger »** sur les erreurs Python avec diff visuel rouge/vert
- [x] Chat latéral contextuel (accès au document + variables Python en mémoire) & Mode Mentor
- [x] Ghost Text (complétion prédictive `Tab`) & génération de blocs exécutables
- [x] RAG local BM25/TF-IDF sur les fichiers du projet + partage d'IA locale en LAN

### Phase 5 — Personnalisation, Exports Pro & Sortie V1.0
- [x] Studio de thèmes visuel avec vérificateur WCAG AA + import/export JSON + Custom CSS
- [x] Export **PDF propre** (`@media print`), **HTML5 autonome** et **Mode Présentation (Slides 16:9)**
- [x] Raccourcis clavier remappables (presets Kinetik, VS Code, Notion, Vim) + profils de workspace
- [x] API de plugins V1 (extensions intégrées + créateur de plugins dans le Studio & `Ctrl+K`)
- [x] Workflow Release **Linux** (`.AppImage` / `.deb` / `.rpm`) et **macOS** (`.dmg`) — **Release `v1.0.0`** 🎉

---

## 🛠️ 6. Organisation & Environnement de Développement

### Arborescence cible du dépôt

```text
kinetik/
├── apps/
│   └── desktop/            # Frontend React + TypeScript + Tailwind + Animations
│       └── src-tauri/      # Cœur natif Rust (Tauri v2, FS, LAN mDNS/P2P, IPC)
├── engine/
│   └── python/             # Sidecar Python (FastAPI, Kernel Jupyter, IA/RAG, uv)
├── packages/
│   └── shared/             # Schémas du format .kntk, types TS partagés, thèmes
├── docs/                   # Spécifications techniques, maquettes, guides dev
└── README.md               # Ce document
```

### Lancement rapide (Linux & macOS)

```bash
# 1. Lancer en 1 seule commande le Sidecar Python + Radar LAN + Interface Kinetik :
./scripts/start_kinetik.sh

# Ou dans deux terminaux séparés :
npm run dev:engine   # Sidecar Python + Kernel + LAN + IA sur http://0.0.0.0:8765
npm run dev          # Interface Kinetik 120 FPS sur http://localhost:1420

# Lancer les tests & la vérification complète :
npm run test:engine
npm run typecheck
npm run build
```

### Prérequis techniques

* **Node.js** `20+` (ou `pnpm` / `bun`)
* **Rust** (`rustup`, Cargo) pour Tauri v2
* **Python** `3.12+` (et [`uv`](https://docs.astral.sh/uv/) recommandé pour des environnements ultra rapides)
* Dépendances système Linux (WebKitGTK) ou Xcode Command Line Tools sur macOS

### Workflow Git (Gauthier & Aubin)

Pour avancer vite et proprement à deux :
* **Branche `main`** : toujours propre et compilable.
* **Branches de fonctionnalités** : `feat/editor-blocks`, `feat/python-kernel`, `feat/lan-sync`, `feat/ai-debugger`...
* **Messages de commits clairs** ([Conventional Commits](https://www.conventionalcommits.org/)) :
  * `feat(editor): add slash menu with spring animation`
  * `feat(python): support inline live variables in markdown blocks`
  * `feat(lan): implement mDNS peer discovery`
  * `fix(ui): smooth caret alignment on zoomed screens`
  * `docs(readme): update v1 architecture and roadmap`

---

## 📜 7. Philosophie & Licence

* **Local-First** : vos fichiers, vos idées et votre code vous appartiennent et fonctionnent sans internet.
* **Zéro friction** : beau dès la première seconde, puissant quand vous creusez.
* **Construit pour le plaisir** : un outil qu'on a vraiment envie d'ouvrir tous les jours.

*Licence à définir ensemble (MIT recommandée pour un projet open-source).*

---

<div align="center">

**⚡ Kinetik** — *Écrire, coder, collaborer, créer — en mouvement.*

</div>
