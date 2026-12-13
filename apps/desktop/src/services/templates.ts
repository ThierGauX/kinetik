import {
  createEmptyDocument,
  type KinetikBlock,
  type KinetikDocument,
} from "@kinetik/shared";

const collections: Record<string, string[][]> = {
  Études: [
    [
      "Fiche de révision",
      "Rappel actif · 20 minutes",
      "#Notion clé",
      "Définition en une phrase…",
      ">Quel exemple permet de la retrouver ?",
      "#Test sans notes",
      "!Expliquer le mécanisme",
      "!Donner un contre-exemple",
      "!Revoir dans trois jours",
    ],
    [
      "Cours magistral",
      "Méthode Cornell",
      "#Question du jour",
      "Pourquoi…",
      "@Notions|Notes de cours;Concept|Exemple;Méthode|Application",
      "#Synthèse",
      "Les trois idées à retenir…",
    ],
    [
      "Dissertation",
      "Argumentation en trois temps",
      "#Introduction",
      "Accroche · définition · problématique",
      "#I. Défendre une thèse",
      "Argument et exemple précis…",
      "#II. En montrer les limites",
      "Objection et référence…",
      "#III. Dépasser l’opposition",
      "Nouvelle perspective…",
      "#Conclusion",
      "Réponse à la question initiale…",
    ],
    [
      "Rapport de stage",
      "Entreprise · période · tuteur",
      "#Environnement",
      "Équipe et responsabilités…",
      "#Mission principale",
      "Problème, contraintes et démarche…",
      "@Livrable|Résultat;Prototype|Retour du tuteur;Présentation|Points à revoir",
      "#Bilan",
      "Ce que je sais faire aujourd’hui…",
    ],
    [
      "Mémoire",
      "Recherche · année universitaire",
      ">Question de recherche",
      "#État de l’art",
      "Travaux fondateurs et limites…",
      "#Protocole",
      "Hypothèse et méthode…",
      "#Discussion",
      "Résultats et biais…",
      "#Bibliographie",
      "Auteur, titre, année, pages.",
    ],
  ],
  Code: [
    [
      "Notebook Python",
      "Exploration de données",
      "#Échantillon",
      "~valeurs = [12, 19, 17, 26, 31]\nmoyenne = sum(valeurs) / len(valeurs)\nprint(moyenne)",
      "#Interprétation",
      "La moyenne observée est {{moyenne}}.",
      "~print('Étendue', max(valeurs) - min(valeurs))",
    ],
    [
      "Documentation API",
      "Référence · v1",
      "#GET /articles",
      "Retourne la liste des articles.",
      "@Paramètre|Type|Défaut;page|entier|1;limite|entier|20",
      "#Réponse",
      "200 · Liste d’articles",
      "#Erreurs",
      "400 · Paramètre invalide",
    ],
    [
      "README",
      "Nom du projet · v0.1",
      ">À quoi sert ce projet ?",
      "#Installation",
      "Prérequis et commandes…",
      "#Premier usage",
      "Exemple minimal…",
      "#Contribution",
      "!Lancer les tests",
      "!Mettre à jour la documentation",
      "#Licence",
      "Conditions de réutilisation…",
    ],
    [
      "Journal de bugs",
      "Suivi qualité",
      "@Réf.|Impact|État;B01|Majeur|Ouvert;B02|Mineur|À vérifier",
      "#Reproduction",
      "Environnement et étapes…",
      "#Attendu / observé",
      "Différence constatée…",
      "!Ajouter un test de régression",
      "!Vérifier la correction",
    ],
    [
      "Architecture",
      "Décision technique · ADR 01",
      "#Contexte",
      "Contraintes et besoins…",
      "@Option|Avantage|Coût;Local|Latence faible|Stockage;Distant|Partage|Réseau",
      "#Décision",
      "Option retenue et justification…",
      "#Conséquences",
      "Réversibilité et maintenance…",
    ],
  ],
  Organisation: [
    [
      "Planning hebdo",
      "Une semaine en un coup d’œil",
      ">Priorité de la semaine",
      "@Jour|Matin|Après-midi;Lundi|Planification|;Mardi||;Mercredi||;Jeudi||;Vendredi||Bilan;Samedi||;Dimanche||",
      "#À reporter",
      "!Reprogrammer les tâches restantes",
    ],
    [
      "Objectifs",
      "Trimestre · résultats clés",
      "#Mon cap",
      "Ce que je veux accomplir…",
      "@Indicateur|Départ|Cible|Actuel;Livraisons|0|4|1;Retours|0|20|3",
      "#Prochain pas",
      "!Bloquer une heure au calendrier",
    ],
    [
      "Projet",
      "Du brief à la livraison",
      "#Livrable",
      "Périmètre et critères de réussite…",
      "@Phase|Pilote|Échéance;Cadrage||J+2;Production||J+10;Recette||J+14",
      "#Risques",
      "!Valider les dépendances",
      "!Préparer une solution de repli",
    ],
    [
      "Kanban",
      "Déplacez les cartes avec Alt + ← ou →",
      "%Maquette|Tests|Publication|Recherche|Brief",
      "#À débloquer",
      "!Obtenir un retour sur la maquette",
      "#Rétrospective",
      "Que changer au prochain cycle ?",
    ],
    [
      "Habitudes",
      "Une case par jour",
      "@Rituel|L|M|M|J|V|S|D;Lecture|✓||||||;Sport|||||||;Écriture|||||||",
      "#Bilan du dimanche",
      "Ce qui m’a aidé à tenir…",
      "!Préparer la semaine suivante",
    ],
  ],
  Finance: [
    [
      "Budget mensuel",
      "Prévision et dépenses · €",
      "@Poste|Prévu|Réel|Solde;Logement|700|700|=B1-C1;Courses|250|210|=B2-C2;Loisirs|100|60|=B3-C3;Total|=SUM(B1:B3)|=SUM(C1:C3)|=SUM(D1:D3)",
      "#Écarts",
      "Dépenses à surveiller…",
    ],
    [
      "Dépenses",
      "Journal de caisse · €",
      "@Date|Libellé|Catégorie|Montant;01|Train|Transport|32;02|Marché|Courses|28;03|||0;Total|||=SUM(D1:D3)",
      "!Pointer les justificatifs",
    ],
    [
      "Épargne",
      "Progression par objectif",
      "@Projet|Cible|Acquis|Reste;Voyage|1200|300|=B1-C1;Matériel|800|250|=B2-C2;Total|=SUM(B1:B2)|=SUM(C1:C2)|=SUM(D1:D2)",
      "#Prochaine échéance",
      "Date et montant à mettre de côté…",
    ],
    [
      "Facture",
      "Brouillon · référence et date",
      "#Émetteur / client",
      "Identités, adresses et identifiants…",
      "@Service|Quantité|Tarif HT|Total HT;Conception|2|300|=B1*C1;Livraison|1|50|=B2*C2;Total|||=SUM(D1:D2)",
      "#Règlement",
      "Taxes, mentions applicables et échéance à compléter.",
    ],
    [
      "Trésorerie",
      "Flux trimestriels · €",
      "@Mois|Entrées|Sorties|Net;Janvier|1800|1300|=B1-C1;Février|1900|1450|=B2-C2;Mars|1850|1370|=B3-C3;Total|=SUM(B1:B3)|=SUM(C1:C3)|=SUM(D1:D3)",
      "#Observations",
      "Principales variations…",
    ],
  ],
  Création: [
    [
      "Portfolio",
      "Sélection de travaux · 01—03",
      ">Mon regard en quelques mots",
      "#01 / Identité",
      "Client, rôle et intention…",
      "#02 / Espace",
      "Contraintes et parti pris…",
      "#03 / Mouvement",
      "Processus et résultat…",
      "#Contact",
      "Adresse et liens…",
    ],
    [
      "Moodboard",
      "Direction artistique",
      ">Lumière rasante, papier brut, formes nettes.",
      "@Couleur|Hex|Usage;Encre|#10110F|Fond;Citron|#E4FF1A|Accent;Craie|#F2F2EE|Texte",
      "#Matières",
      "Grain, texture et références…",
      "#Typographie",
      "Titres et corps de texte…",
    ],
    [
      "Magazine",
      "N° 01 · Édition indépendante",
      "#Édito",
      "Ce numéro est né d’une question…",
      "#Grand format",
      "Ouverture du reportage…",
      ">La phrase qui résume la rencontre.",
      "#En coulisses",
      "Crédits et prochaines parutions…",
    ],
    [
      "Scénario",
      "Court métrage · version 1",
      "#01 — EXT. GARE — AUBE",
      "Un train quitte le quai. Une valise reste seule.",
      ">LÉA — Tu as entendu ?",
      "#02 — INT. HALL — JOUR",
      "La foule se disperse…",
      "#Notes de mise en scène",
      "Ambiance et mouvements…",
    ],
    [
      "Carnet d’idées",
      "Collecte libre",
      ">Et si…",
      "#Piste 01",
      "Observation et intuition…",
      "#Piste 02",
      "Une autre manière de faire…",
      "#Expérience",
      "!Fabriquer une première version",
      "!La montrer à quelqu’un",
    ],
  ],
  Travail: [
    [
      "CV",
      "Prénom Nom · métier · contact",
      "#Profil",
      "Spécialité et expérience…",
      "#Expérience",
      "2024–2026 · Poste, entreprise et résultats…",
      "#Formation",
      "Diplôme et établissement…",
      "#Compétences",
      "Outils, langues et spécialités…",
    ],
    [
      "Lettre de motivation",
      "Destinataire · ville · date",
      "#Candidature au poste de…",
      "Madame, Monsieur,",
      "Ce qui m’attire dans votre équipe…",
      "Une réalisation qui illustre mon expérience…",
      "Ce que nous pourrions construire ensemble…",
      "Je reste disponible pour un entretien.",
      "Prénom Nom",
    ],
    [
      "Réunion",
      "Date · participants · durée",
      "#Ordre du jour",
      "!Revoir les avancées",
      "!Trancher les questions ouvertes",
      "#Décisions",
      "Choix et justification…",
      "@Action|Responsable|Échéance;Diffuser le compte rendu||;Faire le suivi||",
    ],
    [
      "Business plan",
      "Synthèse du projet",
      "#Problème",
      "Clientèle et besoin…",
      "#Proposition de valeur",
      "Offre et alternatives…",
      "@Activité|Prix|Volume|Revenu;Abonnement|12|50|=B1*C1;Service|80|10|=B2*C2;Total|||=SUM(D1:D2)",
      "#Étapes clés",
      "Équipe et ressources…",
    ],
    [
      "Présentation",
      "Trame de présentation · 5 minutes",
      "#01 / Accroche",
      ">Une question au public",
      "#02 / Constat",
      "Un chiffre et sa source…",
      "#03 / Solution",
      "Démonstration et bénéfices…",
      "#04 / Conclusion",
      "Action attendue…",
    ],
  ],
};

function block(line: string, i: number): KinetikBlock {
  const id = "part-" + i,
    content = line.slice(1);
  switch (line[0]) {
    case "%":
      return {
        id,
        type: "kanban",
        cards: content
          .split("|")
          .map((text, index) => ({
            id: id + "-" + index,
            text,
            stage: index < 3 ? 0 : index === 3 ? 1 : 2,
          })),
      };
    case "#":
      return { id, type: "heading", level: 2, content };
    case ">":
      return { id, type: "quote", content };
    case "!":
      return {
        id,
        type: "listitem",
        listKind: "todo",
        checked: false,
        content,
      };
    case "~":
      return { id, type: "python", code: content };
    case "@": {
      const [headers = [], ...rows] = content
        .split(";")
        .map((row) => row.split("|"));
      return { id, type: "table", headers, rows };
    }
    default:
      return { id, type: "paragraph", content: line };
  }
}

export const gallery = Object.entries(collections)
  .flatMap(([tag, items], group) =>
    items.map(([title = "", description = "", ...lines], index) => ({
      id: tag + index,
      tag,
      title,
      description,
      group,
      index,
      build: (): KinetikDocument => ({
        ...createEmptyDocument("editorial-paper"),
        title,
        collection: tag,
        subtitle: description,
        blocks: lines.map(block),
      }),
    })),
  )
  .sort((a, b) => a.index - b.index);
