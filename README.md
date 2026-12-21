# Kinetik V2.0

![Bannière Kinetik](docs/brand/MKT-02_banniere-github-1280x640.svg)

**Installation V2 en une ligne (Linux & macOS, remise à zéro automatique au premier lancement) :**

```bash
curl -fsSL https://raw.githubusercontent.com/ThierGauX/kinetik/main/scripts/install_v2.sh | bash
```

**Écrivez un cours, exécutez du Python et explorez des courbes dans la même feuille.**

[![Tests Linux et macOS](https://github.com/ThierGauX/kinetik/actions/workflows/ci.yml/badge.svg)](https://github.com/ThierGauX/kinetik/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-5268cc)](LICENSE)

[Installer sur Mac](#installer-sur-mac) · [Sources](#démarrer-depuis-les-sources) · [Guide](docs/guide.md) · [Développement](docs/developpement.md) · [Feuille de route](docs/roadmap.md) · [Versions](https://github.com/ThierGauX/kinetik/releases)

![Le grapheur interactif dans la visite de Kinetik](docs/visite.png)

## À essayer en cinq minutes

Au premier lancement, sélectionnez **Découvrir les nouveautés** pour parcourir dix démos interactives. Vous pourrez les revoir depuis le logo Kinetik. La visite laisse votre bibliothèque vide.

| Dans Kinetik | Première expérience |
| --- | --- |
| [Tableau de bord](docs/guide.md#tableau-de-bord) | Organisez la semaine, créez un examen à partir de vos cours et suivez votre progression. |
| [Planning](docs/guide.md#planning-et-concentration) | Planifiez une révision, reliez-la à un cours et lancez une session Focus dans la feuille. |
| [Galerie](docs/guide.md#trois-essais-en-cinq-minutes) | Parmi les 45 modèles, ouvrez **Budget de festival**. Modifiez le coût du transport et observez le total changer dans le texte et le graphique. |
| [Laboratoire](docs/guide.md#laboratoire-scientifique) | Déplacez une tangente, estimez une intégrale ou résolvez une équation du second degré étape par étape. |
| [Éditeur](docs/guide.md#prise-en-main-de-léditeur) | Exécutez une cellule Python avec **Maj + Entrée**, puis transformez vos notes en cartes de révision. |
| [Studio](docs/guide.md#personnaliser-la-feuille) | Explorez 20 thèmes et 50 polices. Programmez le passage d’une palette claire à une palette sombre. |

<details>
<summary>Aperçu du tableau de bord</summary>

![Objectifs du jour, tâches et cours dans le tableau de bord](docs/tableau-de-bord.png)

</details>

<details>
<summary>Aperçu du Laboratoire en mode Surface 3D</summary>

![Maillage de la fonction sinus de x multipliée par le cosinus de y dans le thème Graphite](docs/surface-3d.png)

</details>

**Exemple de cours** · Les intégrales en [notebook Jupyter](docs/Integrales-Kinetik.ipynb) ou en [PDF](docs/Integrales-Kinetik.pdf).

## Installer sur Mac

Quittez Kinetik et fermez ses anciens onglets. Copiez cette ligne dans le Terminal pour télécharger et ouvrir le dernier installeur macOS. Dans la fenêtre qui s’ouvre, glissez Kinetik dans le dossier **Applications**.

```bash
curl -fL --retry 3 "https://github.com/ThierGauX/kinetik/releases/latest/download/Kinetik-Mac.dmg" -o "$HOME/Downloads/Kinetik-Mac.dmg" && open "$HOME/Downloads/Kinetik-Mac.dmg"
```

Ouvrez **Applications → Kinetik** et laissez la fenêtre du lanceur ouverte. Cette application universelle pour Mac Intel et Apple Silicon ouvre Kinetik dans votre navigateur. Elle ne dispose pas de notarisation Apple. Consultez les [instructions Apple](https://support.apple.com/fr-fr/102445) si macOS signale une vérification impossible.

Au premier lancement, entrez votre prénom puis choisissez **Découvrir les nouveautés**. Sur un profil existant, cliquez sur le logo Kinetik puis **Revoir les nouveautés**. Retrouvez le planning dans **Docs → Tableau de bord**.

## Démarrer depuis les sources

Sur Linux ou macOS, installez Node.js 22 et Python 3.12 ou plus récent. Depuis la racine du dépôt, lancez les commandes suivantes.

```bash
git clone https://github.com/ThierGauX/kinetik.git
cd kinetik
npm install
npm run dev
```

Ouvrez [localhost:1420](http://localhost:1420). Le premier lancement télécharge Python, ses paquets et le modèle de dictée français. Prévoyez une connexion pour cette étape. Pour ajouter la dictée anglaise hors ligne, lancez `python3 scripts/prepare_speech.py --en`.

Pour utiliser les fichiers `.kntk` du moteur local et les échanges Jupyter, ouvrez un second terminal à la racine et lancez `npm run dev:engine`. Le moteur écoute sur `127.0.0.1:8765` et utilise le dossier `workspace_docs/`.

Pour compiler l’application native ou lancer les tests, consultez le [guide de développement](docs/developpement.md).

---

Créé par **Gauthier et Aubin** sous [licence MIT](LICENSE).
