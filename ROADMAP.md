# Kinetik · Feuille de route

Les quatre étapes sont disponibles dans l’éditeur. Les tests de navigateur couvrent Chromium. La validation native reste à faire. Les commandes de saisie et de gestion des blocs déjà disponibles sont décrites dans le [guide de prise en main](README.md#prise-en-main-de-léditeur).

## Étape 1 — Écrire sans quitter le clavier

Accès par le bouton Commandes ou Ctrl/Cmd + K dans une feuille.

| N° | Fonction | Test de réussite |
|---|---|---|
| 1 | Reprise à la dernière phrase | Fermer le logiciel au milieu d’un paragraphe, puis le rouvrir au même mot, même après avoir ouvert un autre document. |
| 2 | Annuler et rétablir dans toute la feuille | Annuler puis rétablir une mise en forme, un déplacement et une modification de formule avec les raccourcis habituels. |
| 3 | Palette de commandes | Taper « exporter » ou « focus » dans une palette accessible au clavier et lancer l’action avec Entrée. |
| 4 | Recherche et remplacement | Parcourir les occurrences, voir un aperçu et remplacer dans le texte sans modifier le code ni les formules. |
| 5 | Sélection de plusieurs blocs | Sélectionner trois blocs au clavier, les déplacer ensemble puis les dupliquer en conservant leur ordre. |

**Validation de l’étape** — Rédiger, réorganiser, corriger puis rouvrir une page contenant du texte, du Python et un tableau sans utiliser la souris.

## Étape 2 — Organiser et récupérer ses documents

Les liens utilisent des identifiants stables. Le classement et les versions sont conservés sur cet appareil.

| N° | Fonction | Test de réussite |
|---|---|---|
| 6 | Dossiers et sous-dossiers | Ranger une feuille dans « Cours / Maths » et la retrouver après redémarrage. |
| 7 | Corbeille avec restauration | Restaurer un document supprimé avec son contenu et son dossier d’origine. |
| 8 | Historique des versions | Comparer deux versions, restaurer l’ancienne et conserver la plus récente. |
| 9 | Étiquettes et vues enregistrées | Enregistrer un filtre « examen » et y voir apparaître les nouveaux documents étiquetés. |
| 10 | Liens entre pages et références inverses | Créer un lien avec deux crochets ouvrants, renommer la cible et revenir à la page d’origine depuis la cible. |

**Validation de l’étape** — Déplacer, renommer et restaurer un dossier de cours sans casser les liens ni perdre une version.

## Étape 3 — Enrichir les feuilles

Définir pour chaque nouveau bloc son comportement en édition, lecture et export avant de l’ajouter au menu.

| N° | Fonction | Test de réussite |
|---|---|---|
| 11 | Images locales avec légendes | Coller une capture, la redimensionner et la retrouver hors ligne puis dans le PDF. |
| 12 | Sections repliables | Replier un grand chapitre et retrouver le texte intact à la réouverture. |
| 13 | Import et export CSV | Importer des données avec accents, séparateurs et virgules décimales puis les réexporter sans perte. |
| 14 | Graphiques liés au tableur | Créer un graphique depuis une plage et le voir évoluer après modification d’une cellule. |
| 15 | Références de cellules dans le texte | Insérer le total d’un budget dans une phrase et le voir changer quand les dépenses évoluent. |

**Validation de l’étape** — Construire un rapport illustré depuis un CSV et vérifier que le graphique, le tableau et le texte affichent le même total.

## Étape 4 — Transformer ses notes en outils de travail

Réutiliser les blocs et les liens des étapes précédentes plutôt que de multiplier les copies de données.

| N° | Fonction | Test de réussite |
|---|---|---|
| 16 | Kanban interactif | Déplacer une carte entre deux colonnes au clavier et conserver son état après fermeture. |
| 17 | Agenda des tâches | Ajouter une échéance dans une note et cocher la tâche depuis l’agenda sans créer de doublon. |
| 18 | Cartes de révision | Transformer une question et sa réponse en carte, puis revoir en priorité les réponses oubliées. |
| 19 | Dictée locale | Dicter une phrase hors ligne, l’insérer au curseur et pouvoir annuler en une seule action. |
| 20 | Assistant local avec sources | Poser une question sur un dossier, ouvrir le passage cité et obtenir une indication explicite si les notes ne suffisent pas. |

**Validation de l’étape** — Depuis un cours, construire une séance de révision, planifier une tâche et vérifier la source d’une réponse sans connexion.

## Ordre de livraison proposé

- Une branche par fonctionnalité avec un exemple reproductible et un test de régression.
- Pour chaque étape, vérifier le clavier, le petit écran, la lecture seule et la persistance après redémarrage.
- Avant publication, lancer la compilation et les tests Python, puis vérifier les parcours concernés dans Chromium et dans l’application native.
