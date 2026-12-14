# Kinetik

[![Tests Linux et macOS](https://github.com/ThierGauX/kinetik/actions/workflows/ci.yml/badge.svg)](https://github.com/ThierGauX/kinetik/actions/workflows/ci.yml)
[Licence MIT](LICENSE) · [Feuille de route](ROADMAP.md) · [Versions publiées](https://github.com/ThierGauX/kinetik/releases)

Kinetik réunit du texte, des calculs et du code Python dans une même feuille. Modifiez une dépense dans un tableur et retrouvez le nouveau total dans le texte, le graphique et l’export HTML. Vous pouvez aussi transformer une feuille en présentation ou en cartes de révision.

![Première diapositive de la visite avec le grapheur interactif](docs/visite.png)

Au premier lancement, choisis ton prénom et ton thème. **Découvrir les nouveautés** ouvre dix exemples interactifs, du grapheur aux cartes de révision. Navigue avec les flèches du clavier, les boutons ou un glissement horizontal. Tu peux passer la visite et la retrouver en cliquant sur le logo Kinetik puis **Revoir les nouveautés**.

Un profil neuf commence avec une bibliothèque vide. Les exemples restent disponibles dans la galerie. La visite ne crée aucun document.

## Démarrer depuis les sources

Sur Linux ou macOS, installez Node.js 22 et Python 3.12 ou plus récent. Depuis la racine du dépôt, lancez les commandes suivantes.

```bash
npm install
npm run dev
```

Ouvrez [localhost:1420](http://localhost:1420). Le premier lancement télécharge Python, ses paquets et le modèle de dictée français. Prévoyez une connexion pour cette étape. Pour ajouter la dictée anglaise hors ligne, lancez `python3 scripts/prepare_speech.py --en`.

Pour utiliser les fichiers `.kntk` du moteur local et les échanges Jupyter, ouvrez un second terminal à la racine et lancez `npm run dev:engine`. Le moteur écoute sur `127.0.0.1:8765` et utilise le dossier `workspace_docs/`.

## Trois essais en cinq minutes

Dans **Docs**, appuyez sur **Ctrl ou Cmd + K**. La recherche ignore les accents et accepte les mots dans n’importe quel ordre. Cliquez sur la couverture puis sur **Utiliser ce modèle** pour obtenir une copie.

| Recherche | Modèle | À essayer |
| --- | --- | --- |
| `festival budget` | Budget de festival | Passez le transport de 48 à 58 €. Le total doit passer de 150 à 160 €. |
| `des probabilites` | Dés et probabilités | Lancez la cellule avec **Maj + Entrée**, puis comparez 600 et 6 000 lancers. |
| `statistiques cartes` | Cartes de statistiques | Ouvrez **Commandes → Réviser** et vérifiez les réponses avec Python. |

Le [catalogue](apps/desktop/src/services/templates.ts) contient 45 modèles répartis en six collections. La galerie propose aussi des exemples Kinetik et vos modèles personnels. Pour un parcours plus long, consultez le cours sur les intégrales en [notebook](docs/Integrales-Kinetik.ipynb) ou en [PDF](docs/Integrales-Kinetik.pdf).

### Personnaliser la feuille

Kinetik Studio propose 20 thèmes. Parmi les nouvelles palettes claires figurent **Fjord**, **Sakura**, **Dune**, **Lagune**, **Perle** et **Atlas**. Pour un fond sombre, essayez **Boréal**, **Orbite**, **Braise**, **Velours**, **Encre** ou **Graphite**. Le mode **Minimal** réduit les animations. Les transitions de thème respectent aussi la préférence de mouvement du système.

**Design** permet de choisir parmi 50 polices latines installées avec l’application. Activez **Palette sur mesure** pour régler les couleurs, les bordures, les ombres et les arrondis. **Jour / nuit** applique deux thèmes selon l’heure locale, à 7 h et 19 h. Sélectionner une palette fixe désactive cette alternance. Les licences des polices figurent dans `font-licenses.txt` après compilation.

- Essayez **Aurore**, **Particules**, **Vagues** ou **Dégradé** avec le verre dépoli. Utilisez **Frappe** pour choisir un effet de lettre et **Curseur fluide** pour ajouter un repère animé.
- Dans **Son**, cinq ambiances synthétiques disposent d’un volume indépendant. Le son démarre sur demande et s’arrête avec **Couper** ou à la fermeture de l’application.
- **Style de page** conserve la couverture, l’icône, les couleurs et la police dans le document. **Suivre le Studio** rétablit les préférences générales.
- Glissez la poignée ⠿ pour déplacer le Studio, le Laboratoire, le sommaire ou le minuteur. Redimensionnez le Studio, le Laboratoire et le sommaire par le coin inférieur. Utilisez **Zen** pour masquer les commandes pendant la rédaction, puis **Échap** pour les retrouver.
- Dans **Docs**, le calendrier filtre les feuilles selon la date de leur dernière modification. **Continuer** ouvre la dernière feuille disponible.

## Laboratoire scientifique

Ouvrez une feuille en édition et cliquez sur **Laboratoire**. **Enregistrer et fermer** conserve les réglages dans cette feuille. La croix et **Échap** abandonnent les changements en cours. Les captures insérées sont des images fixes. Pour refaire un tracé, rouvrez le Laboratoire.

| Outil | Exemple à essayer |
| --- | --- |
| Grapheur | Tracez `a*sin(x)` et `x/3`, puis déplacez le curseur **a**. Les intersections sont estimées par échantillonnage et dichotomie. Les tangences et les oscillations rapides peuvent être manquées. |
| Surface 3D | Utilisez `sin(x)*cos(y)*a`, faites tourner le maillage en le glissant et changez les trois composantes du vecteur. |
| Simulations | Faites varier la longueur du pendule, la résistance du circuit RC, la fréquence d’une onde ou la probabilité d’une épreuve de Bernoulli. Avancez par pas de 0,1 s. |
| Calcul formel | Saisissez `x^3 - 3*x + 1` et demandez la dérivée, une primitive, les racines, une factorisation ou une limite à droite. Insérez ensuite la formule dans la feuille. |

Utilisez `*` pour multiplier, `^` pour les puissances et un point pour les décimales. Le grapheur prend en charge `pi`, `e`, `sin`, `cos`, `tan`, `exp`, `log`, `sqrt` et `abs`. Avec `/math`, sélectionnez un terme puis choisissez une fraction, une racine ou une autre notation pour l’entourer. KaTeX affiche le résultat.

### Cellules exécutables

Lancez une cellule avec **Maj + Entrée**. Vérifiez le contenu des cellules importées avant de les exécuter.

| Commande | Mode de calcul |
| --- | --- |
| `/py` | Python partage les variables de la feuille. **Paramètres** injecte le nombre `a` et la chaîne `texte`. Testez `print(texte, a ** 2)`. |
| `/js` | QuickJS exécute chaque cellule séparément et renvoie la dernière expression, par exemple `[1, 2, 3].map(x => x**2)`. |
| `/sql` | SQLite exécute une requête dans une base en mémoire indépendante. Essayez `WITH t(x) AS (VALUES (3), (9)) SELECT avg(x) FROM t`. L’affichage est limité à 100 lignes. |

**Déboguer** exécute la cellule une fois dans Python embarqué, puis permet de parcourir la trace dans les deux sens. La vue montre les variables avant chaque ligne et au retour, dans la limite de 500 événements et 30 variables. L’exécution peut modifier les variables de la feuille. Avec le moteur natif, la trace utilise un environnement embarqué distinct.

Les exports Python vers Markdown, HTML et Jupyter incluent les valeurs des paramètres. Les cellules JavaScript et SQL deviennent des exemples de code Markdown dans un notebook Jupyter Python.

### Sauvegarder son travail

Une sauvegarde JSON depuis **Docs** rassemble les entrées Kinetik du stockage local du navigateur. Elle exclut les versions IndexedDB et les fichiers présents uniquement sur disque. Copiez également `workspace_docs/` si vous utilisez le moteur natif. Une restauration remplace les entrées portant le même nom. Sauvegardez l’état actuel avant de restaurer un autre espace.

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
- **Commandes → Dictée** utilise le micro avec votre autorisation. Arrêtez, corrigez la transcription française puis insérez-la en une seule action. Le mode Vosk traite la voix sur l’appareil. Le mode navigateur dépend du service de reconnaissance du navigateur. Le micro nécessite un contexte compatible comme localhost ou HTTPS.

Le premier démarrage depuis les sources ou la première compilation télécharge le [modèle français Vosk 0.22](https://alphacephei.com/vosk/models) (environ 42 Mo, [licence Apache 2.0](apps/desktop/public/Apache-2.0.txt)). Le script vérifie son empreinte et le reconditionne pour vosk-browser. Pour préparer le projet hors ligne, placez préalablement `vosk-model-small-fr-0.22.zip` dans `apps/desktop/public/speech/`. Le modèle préparé est inclus dans la compilation.

### Raccourcis et réglages

En mode édition, tapez directement dans la feuille. **Ctrl ou Cmd + ↑ / ↓** change de bloc et **Maj + F10** ouvre ses options. Les boutons de marge apparaissent au survol ou au toucher sur écran tactile.

- Ouvrez **Kinetik Studio** avec le bouton de réglage à côté du son. Essayez les six profils de frappe, le volume, les vingt thèmes et les trois niveaux d’animation. Le profil initial Cherry MX Brown utilise deux [enregistrements de Foxfire-](apps/desktop/src/assets/CREDITS.md). Le mode Expressif anime aussi les lettres.
- En édition, **+ Insérer** ou **Ctrl ou Cmd + /** ouvre la recherche de blocs. Le **+** en marge place un élément avant ou après le bloc choisi. Cliquez sur **⋯** pour dupliquer, déplacer ou supprimer le bloc. Faites glisser ce bouton ou utilisez **Alt + ↑ ou ↓** pour réorganiser la page. **Annuler** restaure les blocs supprimés dans la feuille ouverte, jusqu’à 20 suppressions. Fermer la notification ou quitter la feuille efface cet historique.
- Dans **Docs**, utilisez **Ctrl ou Cmd + K** pour chercher par titre, dossier, étiquette ou modèle. L’étoile place un document en tête de liste. **Gérer tout** donne accès aux actions de renommage, duplication, impression et suppression.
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

## Développement

Pour tester le premier démarrage sans toucher au profil courant, renseignez `VITE_KINETIK_PROFILE=essai` dans `apps/desktop/.env.local` puis relancez Vite ou recompilez. Ce nom distingue les préférences, les documents du navigateur et l’historique IndexedDB. Les profils partagent le quota du navigateur. Les fichiers du moteur Python dans `workspace_docs/` restent communs à tous les profils. Retirez la ligne puis relancez ou recompilez pour retrouver le profil par défaut.

| Chemin | Rôle |
| --- | --- |
| [apps/desktop/src](apps/desktop/src) | Interface React, édition, présentations et stockage local |
| [apps/desktop/src-tauri](apps/desktop/src-tauri) | Application native Tauri et configuration de distribution |
| [packages/shared/src](packages/shared/src) | Types TypeScript, blocs et documents |
| [engine/python](engine/python) | Moteur Python, fichiers, Jupyter et services locaux |
| [scripts](scripts) | Préparation hors ligne, tests et création des paquets |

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
node scripts/test-gallery.cjs
node scripts/test-atelier.cjs
node scripts/test-caret.cjs
node scripts/test-study.cjs
node scripts/test-workspace.cjs
```

Pour la version native, installez Rust et Cargo, ainsi que WebKitGTK 4.1 sous Linux ou les outils de développement Xcode sous macOS. Lancez `npm run dev:tauri` pour développer ou `npm run build:tauri` pour compiler. La [configuration CI](.github/workflows/ci.yml) détaille les dépendances Linux.

Créé par **Gauthier et Aubin** sous [licence MIT](LICENSE).
