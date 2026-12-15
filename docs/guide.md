# Guide de Kinetik

[Accueil](../README.md) · [Installation](../README.md#démarrer-depuis-les-sources) · [Laboratoire](#laboratoire-scientifique) · [Raccourcis](#raccourcis-et-réglages)

Au premier lancement, choisissez votre prénom et votre thème. **Découvrir les nouveautés** ouvre dix exemples interactifs, du grapheur aux cartes de révision. Naviguez avec les flèches du clavier, les boutons ou un glissement horizontal. Vous pouvez passer la visite et la retrouver en cliquant sur le logo Kinetik puis **Revoir les nouveautés**.

À chaque lancement, **Hi** et votre prénom s’affichent avant la reprise. Cliquez sur la salutation pour avancer immédiatement. Un profil neuf commence avec une bibliothèque vide. Les exemples restent disponibles dans la galerie. La visite ne crée aucun document.

## Trois essais en cinq minutes

Dans **Docs**, appuyez sur **Ctrl ou Cmd + K**. La recherche ignore les accents et accepte les mots dans n’importe quel ordre. Cliquez sur la couverture puis sur **Utiliser ce modèle** pour obtenir une copie.

| Recherche | Modèle | À essayer |
| --- | --- | --- |
| `festival budget` | Budget de festival | Passez le transport de 48 à 58 €. Le total doit passer de 150 à 160 €. |
| `des probabilites` | Dés et probabilités | Lancez la cellule avec **Maj + Entrée**, puis comparez 600 et 6 000 lancers. |
| `statistiques cartes` | Cartes de statistiques | Ouvrez **Commandes → Réviser** et vérifiez les réponses avec Python. |

Le [catalogue](../apps/desktop/src/services/templates.ts) contient 45 modèles répartis en six collections. La galerie propose aussi des exemples Kinetik et vos modèles personnels. Pour un parcours plus long, consultez le cours sur les intégrales en [notebook](Integrales-Kinetik.ipynb) ou en [PDF](Integrales-Kinetik.pdf).

### Personnaliser la feuille

Kinetik Studio propose 20 thèmes. Parmi les nouvelles palettes claires figurent **Fjord**, **Sakura**, **Dune**, **Lagune**, **Perle** et **Atlas**. Pour un fond sombre, essayez **Boréal**, **Orbite**, **Braise**, **Velours**, **Encre** ou **Graphite**. Le mode **Minimal** réduit les animations. Les transitions de thème respectent aussi la préférence de mouvement du système.

**Design** permet de choisir parmi 50 polices latines installées avec l’application. Activez **Palette sur mesure** pour régler les couleurs, les bordures, les ombres et les arrondis. **Jour / nuit** applique deux thèmes selon l’heure locale, à 7 h et 19 h. Sélectionner une palette fixe désactive cette alternance. Les licences des polices figurent dans `font-licenses.txt` après compilation.

- Essayez **Aurore**, **Particules**, **Vagues** ou **Dégradé** avec le verre dépoli. Utilisez **Frappe** pour choisir un effet de lettre et **Curseur fluide** pour ajouter un repère animé.
- Dans **Son**, cinq ambiances synthétiques disposent d’un volume indépendant. Le son démarre sur demande et s’arrête avec **Couper** ou à la fermeture de l’application.
- **Style de page** conserve la couverture, l’icône, les couleurs et la police dans le document. **Suivre le Studio** rétablit les préférences générales.
- Glissez la poignée ⠿ pour déplacer le Studio, le Laboratoire, le sommaire ou le minuteur. Redimensionnez le Studio, le Laboratoire et le sommaire par le coin inférieur. Utilisez **Zen** pour masquer les commandes pendant la rédaction, puis **Échap** pour les retrouver.
- Dans **Docs**, le calendrier filtre les feuilles selon la date de leur dernière modification. **Continuer** ouvre la dernière feuille disponible.

## Tableau de bord

Ouvrez **Docs → Tableau de bord**. La vue **Aujourd’hui** regroupe les tâches, les cours, les documents récents et les cartes arrivées à échéance. Réglez vos objectifs de mots, de minutes, de révisions et de tâches. Le bilan compare deux périodes consécutives de sept jours. Sélectionnez une case de la carte d’activité pour consulter une journée parmi les 26 dernières semaines.

Les statistiques commencent avec cette version. Les mots correspondent aux augmentations entre sauvegardes. Une tâche est comptée à la date où vous la terminez. La rouvrir ou la supprimer modifie ce total.

### Organiser sa semaine

- **Calendrier** affiche un jour, une semaine ou un mois. Glissez une tâche sur un autre jour ou sélectionnez une date dans la vue Jour.
- **Kanban** partage ses données avec le calendrier et le planning. Renommez les quatre colonnes et déplacez les tâches par glissement ou avec la liste de leur état. La dernière colonne marque les tâches terminées.
- **Emploi du temps** répète les cours chaque semaine avec horaires, salle et professeur. Les périodes de vacances suspendent les cours, dates de début et de fin comprises.
- **Répartir mes révisions** propose des séances jusqu’à la veille d’un examen. Indiquez votre budget quotidien en dehors des cours. Les tâches ouvertes réduisent ce budget. Vous pouvez exclure les week-ends et les vacances. Vérifiez le temps restant avant de confirmer la proposition.

### Étudier et vérifier ses acquis

1. Dans un cours, écrivez par exemple « Capitale de la France : Paris ». Enregistrez puis ouvrez **Fiches**. Kinetik extrait localement les définitions, les formules, les cartes et des passages sous les titres. Vérifiez le résultat puis créez une feuille liée au cours.
2. **Examen** mélange les questions du cours choisi. Réglez la durée et le nombre de questions. La correction sur 20 compare le texte exact après normalisation des espaces. La casse et les accents comptent. Les formules se saisissent en LaTeX. Deux formulations équivalentes peuvent recevoir des notes différentes. Restez dans l’onglet jusqu’à la correction.
3. **Chapitres** regroupe les notions par matière. Classez-les selon votre maîtrise. **Notes** calcule les moyennes pondérées par semestre et simule la prochaine note nécessaire pour atteindre un objectif.
4. **Graphe** affiche les liens entrants et sortants de la feuille choisie. Cliquez sur un voisin pour le placer au centre. Les douze premiers voisins apparaissent autour du centre et la liste complète figure dessous.

Les fiches, les examens, le graphe et l’écran partagé utilisent les documents locaux non verrouillés et hors corbeille. Ouvrez d’abord les documents disponibles uniquement via le moteur pour les mettre en cache.

### Capturer et séparer ses projets

Utilisez **Ctrl / Cmd + Maj + Espace** depuis Docs ou une feuille pour capturer une idée, une formule ou une tâche. Retrouvez les idées et formules dans **Captures** et les tâches dans **Planning**.

Dans **Espaces**, créez une bibliothèque indépendante. Le changement recharge l’application et conserve la salutation. Chaque espace utilise ses propres documents, préférences, statistiques et versions. Les espaces supplémentaires sont locaux. Seul l’espace principal synchronise les fichiers du moteur Python. Les espaces partagent la capacité de stockage du navigateur. Exportez une sauvegarde dans chaque espace à conserver.

## Planning et concentration

Dans **Docs → Planning**, créez une tâche, indiquez une échéance et estimez sa durée. Vous pouvez la relier à une feuille et la marquer prioritaire. À date égale, les priorités passent en tête. **Aujourd’hui et retards** regroupe les tâches urgentes encore ouvertes. **Demain** décale une tâche à demain. Le temps restant suit le filtre actif, la barre de progression couvre tout le planning du profil local.

Dans la feuille, **Focus** démarre une session de 25 minutes. Choisissez 5, 15, 25, 45 ou 60 minutes pour réinitialiser le compte à rebours. Choisissez de un à huit cycles. Une pause automatique de cinq minutes sépare deux cycles. Vous pouvez écourter la pause ou suspendre le compte à rebours. La matière saisie apparaît dans le bilan. Seul le temps de travail entre dans le total Focus.

**Zen** masque les commandes et affiche une horloge. **Écran partagé** permet de consulter une deuxième feuille en lecture seule pendant la rédaction. Sur petit écran, la référence reste en bas. Dans **Studio → Son**, activez plusieurs ambiances, réglez chaque piste et le volume général. Cliquez à nouveau sur une piste pour la retirer ou sur **Couper** pour tout arrêter.

## Laboratoire scientifique

Ouvrez une feuille en édition et cliquez sur **Laboratoire**. **Enregistrer et fermer** conserve les réglages dans cette feuille. La croix et **Échap** abandonnent les changements en cours. Les captures insérées sont des images fixes. Pour refaire un tracé, rouvrez le Laboratoire.

| Outil | Exemple à essayer |
| --- | --- |
| Grapheur | Tracez `a*sin(x)` et `x/3`, puis déplacez le curseur **a**. Les intersections sont estimées par échantillonnage et dichotomie. Les tangences et les oscillations rapides peuvent être manquées. |
| Surface 3D | Utilisez `sin(x)*cos(y)*a`, faites tourner le maillage en le glissant et changez les trois composantes du vecteur. |
| Simulations | Faites varier la longueur du pendule, la résistance du circuit RC, la fréquence d’une onde ou la probabilité d’une épreuve de Bernoulli. Avancez par pas de 0,1 s. |
| Étude → Tangente et intégrale | Essayez `x^2` entre −2 et 2. À x = 1, la pente vaut 2 et l’intégrale sur tout l’intervalle vaut 16/3. Déplacez le point de contact pour faire varier la pente. |
| Étude → Second degré | Avec a = 1, b = −3, c = 2, les racines valent 1 et 2. Passez c à 4 pour observer deux racines complexes. Utilisez des coefficients entiers de valeur absolue au plus un million et a non nul. |
| Calcul formel | Saisissez `x^3 - 3*x + 1` et demandez la dérivée, une primitive, les racines, une factorisation ou une limite à droite. Insérez ensuite la formule dans la feuille. |

Dans **Étude**, la pente est estimée par différences finies et l’intégrale par la méthode de Simpson. Utilisez des fonctions lisses. L’échantillonnage peut manquer des singularités ou des oscillations rapides. **Insérer le résultat** ajoute la formule à la feuille.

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

[Voir les quatre étapes et leurs critères de validation](roadmap.md)

### Construire un rapport

1. Insérez un tableur avec `/excel`. **Importer CSV** remplace la grille. Utilisez un fichier UTF-8 de 2 Mo et 20 000 cellules maximum, avec en-têtes et séparateur virgule, point-virgule ou tabulation. L’export CSV conserve les formules.
2. Insérez `/graphique`, sélectionnez le tableur et une plage comme `A1:B3`. La première colonne donne les libellés, la dernière les valeurs. Choisissez des barres ou une courbe.
3. Écrivez `Total {{T1.B3}}` dans un paragraphe. Remplacez T1 par le numéro affiché sur la grille. Le montant suit les calculs, y compris dans l’export HTML autonome.
4. Collez une capture ou utilisez `/image` pour régler sa largeur et sa légende. Chaque image intégrée occupe une partie du stockage local partagé et doit peser moins de 2,2 Mo.
5. Les titres `/h1`, `/h2` et `/h3` replient le contenu jusqu’au prochain titre de niveau égal ou supérieur. L’impression inclut les sections repliées.

### Organiser et réviser

- Insérez `/kanban` et déplacez une tâche avec **Alt + ← ou →**. Ajoutez une échéance sur une carte ou une tâche `/todo`. Ouvrez **Commandes → Agenda** pour cocher les tâches de la feuille.
- Utilisez `/carte` ou **⋯ → Créer une carte** sur un paragraphe tel que « Capitale du Portugal ? Lisbonne ». **Commandes → Réviser** utilise FSRS pour programmer la prochaine échéance avec quatre choix de difficulté. Modifier une carte réinitialise son apprentissage.
- **Commandes → Assistant local** recherche des extraits par mots-clés dans les notes locales du dossier choisi. Cliquez sur **Source** pour ouvrir le passage. Les autres documents verrouillés et la corbeille sont exclus.
- **Commandes → Dictée** utilise le micro avec votre autorisation. Arrêtez, corrigez la transcription française puis insérez-la en une seule action. Le mode Vosk traite la voix sur l’appareil. Le mode navigateur dépend du service de reconnaissance du navigateur. Le micro nécessite un contexte compatible comme localhost ou HTTPS.

Le premier démarrage depuis les sources ou la première compilation télécharge le [modèle français Vosk 0.22](https://alphacephei.com/vosk/models) (environ 42 Mo, [licence Apache 2.0](../apps/desktop/public/Apache-2.0.txt)). Le script vérifie son empreinte et le reconditionne pour vosk-browser. Pour préparer le projet hors ligne, placez préalablement `vosk-model-small-fr-0.22.zip` dans `apps/desktop/public/speech/`. Le modèle préparé est inclus dans la compilation.

### Raccourcis et réglages

En mode édition, tapez directement dans la feuille. **Ctrl ou Cmd + ↑ / ↓** change de bloc et **Maj + F10** ouvre ses options. Les boutons de marge apparaissent au survol ou au toucher sur écran tactile.

- Ouvrez **Kinetik Studio** avec le bouton de réglage à côté du son. Essayez les six profils de frappe, le volume, les vingt thèmes et les trois niveaux d’animation. Le profil initial Cherry MX Brown utilise deux [enregistrements de Foxfire-](../apps/desktop/src/assets/CREDITS.md). Le mode Expressif anime aussi les lettres.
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

## Réinitialiser Kinetik

Dans **Docs**, cliquez sur **Tout réinitialiser** puis confirmez. Kinetik efface les documents locaux du profil actif, les réglages, les espaces de travail et les historiques de cette installation, puis redémarre sur l’écran de première visite. Si le moteur Python est accessible, ses documents partagés entre profils sont également supprimés. Sinon, ils peuvent réapparaître à la reconnexion. Cette opération est irréversible.
