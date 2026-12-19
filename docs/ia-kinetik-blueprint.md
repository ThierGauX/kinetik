# Blueprint complet : Concevoir l'IA propre à Kinetik (`Kinetik-IA`)

> **Statut** : Document de recherche et d'architecture détaillé (avant implémentation)  
> **Version cible** : Kinetik `v1.5+` (base actuelle : `v1.4.2`)  
> **Objectif** : Concevoir, entraîner, embarquer et posséder une **vraie IA maison intégrée à Kinetik** — hors-ligne par défaut, rapide sur Linux / Mac Intel / Apple Silicon, transparente sur ses sources, et native pour les documents `.kntk`, le kernel Python, les maths et le mode Mentor.

---

## Sommaire

1. [Vision et principes directeurs](#1-vision-et-principes-directeurs)
2. [Audit technique de l'existant dans Kinetik](#2-audit-technique-de-lexistant-dans-kinetik)
3. [Analyse approfondie des 3 voies techniques](#3-analyse-approfondie-des-3-voies-techniques)
4. [Architecture globale cible : Kinetik Neuro-Symbolique](#4-architecture-globale-cible--kinetik-neuro-symbolique)
5. [Voie A en détail : Notre mini-Transformer *from scratch* (`Kinetik-Nano`)](#5-voie-a-en-détail--notre-mini-transformer-from-scratch-kinetik-nano)
6. [Voie B en détail : Notre modèle spécialisé (`Kinetik-SLM-v1`)](#6-voie-b-en-détail--notre-modèle-spécialisé-kinetik-slm-v1)
7. [Dataset propriétaire Kinetik : formats & recettes](#7-dataset-propriétaire-kinetik--formats--recettes)
8. [RAG Hybride Local (`kinetik_rag.db`)](#8-rag-hybride-local-kinetik_ragdb)
9. [Sorties structurées garanties par grammaire GBNF](#9-sorties-structurées-garanties-par-grammaire-gbnf)
10. [Moteur d'inférence embarqué (sans Ollama)](#10-moteur-dinférence-embarqué-sans-ollama)
11. [Couche Neuro-Symbolique (AST, SymPy, vérificateur)](#11-couche-neuro-symbolique-ast-sympy-vérificateur)
12. [Évaluation automatisée, qualité & sécurité](#12-évaluation-automatisée-qualité--sécurité)
13. [Intégration UI/UX dans Kinetik](#13-intégration-uiux-dans-kinetik)
14. [Feuille de route technique fichier par fichier](#14-feuille-de-route-technique-fichier-par-fichier)

---

## 1. Vision et principes directeurs

Créer « notre propre IA » pour un éditeur scientifique comme Kinetik ne veut **pas** dire recréer un clone généraliste de GPT-4 qui coûte des millions d'euros. Cela veut dire construire un **système d'intelligence spécialisé, souverain et maîtrisé**, pensé exactement pour le modèle de données et les usages de Kinetik.

### Les 6 invariants de `Kinetik-IA`

1. **Hors-ligne d'abord** : aucune clé API ni serveur externe obligatoire. Ollama, Gemini, Claude et OpenAI restent des extensions optionnelles (BYOK).
2. **Vérifiable plutôt que bavarde** : en maths et en Python, l'IA ne *devine* pas un résultat si le moteur symbolique (SymPy) ou le kernel Python peut le calculer et le vérifier.
3. **Structurée nativement `.kntk`** : l'IA parle couramment les 16 types de blocs de Kinetik (`paragraph`, `heading`, `python`, `latex`, `mermaid`, `callout`, `table`, `chart`, `kanban`, `flashcard`, `checklist`, `javascript`, `sql`, `quote`, `listitem`, `divider`) et les variables vivantes `{{var}}`.
4. **Honnête sur ses sources** : toute réponse RAG cite les passages exacts (document + `blockId`) et **refuse explicitement** de répondre quand les notes locales ne suffisent pas.
5. **Pédagogue à la demande (Mode Mentor)** : guide l'utilisateur par indices progressifs et questions ciblées au lieu de livrer une réponse brute.
6. **Accessible sur machines modestes** : fonctionnement fluide sur un Mac Intel ou Linux avec 8 Go de RAM (aucun GPU dédié requis pour l'inférence).

---

## 2. Audit technique de l'existant dans Kinetik

Avant de concevoir la suite, voici la cartographie exacte des contrats et fichiers déjà en place dans le dépôt.

### 2.1 Contrats partagés ([`packages/shared/src/ai.ts`](file:///home/lestimegauthier/project/kinetik/packages/shared/src/ai.ts))
- **`AiProviderId`** : `"ollama-local" | "gemini-cloud" | "openai-cloud" | "anthropic-cloud" | "kinetik-builtin"`.
  - *À ajouter* : `"kinetik-local"` (modèle GGUF/ONNX embarqué via sidecar `llama-server` ou WASM) et éventuellement `"kinetik-nano"` (mini-modèle maison pour Ghost Text / routage).
- **`AiTransformAction`** : `"polish" | "summarize" | "to_latex" | "to_bullets" | "explain_code" | "add_docstring" | "generate_tests"`.
  - *Extensions naturelles* : `"to_flashcards"` (cartes FSRS), `"to_quiz"`, `"simplify_mentor"`, `"fix_grammar_fr"`, `"to_mermaid"`.
- **`RagCitation`** : `{ sourceTitle, filename, excerpt, score }`.
  - *À enrichir* : `blockId?: string`, `blockType?: KinetikBlockType`, `documentId?: string`, `matchKind?: "bm25" | "vector" | "hybrid"`, `confidence?: "high" | "medium" | "low"`.

### 2.2 Routes API du moteur Python ([`engine/python/src/kinetik_engine/server.py`](file:///home/lestimegauthier/project/kinetik/engine/python/src/kinetik_engine/server.py))
Les endpoints existants déjà câblés :
- `GET /api/v1/ai/config`
- `POST /api/v1/ai/config`
- `POST /api/v1/ai/transform`
- `POST /api/v1/ai/debug`
- `POST /api/v1/ai/ghost`
- `POST /api/v1/ai/chat`

*Nouveaux endpoints recommandés* :
- `GET /api/v1/ai/models` (liste les modèles locaux téléchargés, leur taille, leur état et la RAM estimée)
- `POST /api/v1/ai/models/download` (téléchargement progressif avec vérification SHA-256)
- `POST /api/v1/ai/chat/stream` (Server-Sent Events pour streaming token par token)
- `POST /api/v1/ai/rag/reindex` (force la réindexation SQLite FTS5 + vecteurs)
- `POST /api/v1/ai/rag/search` (recherche sémantique directe dans les notes, indépendante du chat)

### 2.3 Limites du `kinetik-builtin` actuel ([`engine/python/src/kinetik_engine/ai.py`](file:///home/lestimegauthier/project/kinetik/engine/python/src/kinetik_engine/ai.py))
1. **Pas de compréhension sémantique** : `generate_blocks_from_prompt` utilise 4 `if any(k in low for k in ...)`, ce qui produit toujours le même graphique ou la même équation de Schrödinger.
2. **RAG naïf** : `LocalRagIndex` recalcule tout le TF-IDF depuis zéro à chaque question, ne gère ni les synonymes (« dérivée » vs « pente »), ni la persistance sur disque, ni la recherche dans les dossiers imbriqués, ni les autres types de blocs (`flashcard`, `table`, `callout`, `kanban`, `checklist`).
3. **Débogueur figé** : ne couvre que `ZeroDivisionError`, `NameError` et `:` manquant ; tout le reste est simplement entouré d'un `try ... except Exception`.
4. **Ghost Text minimaliste** : basé sur 5 règles fixes (`kinetik_plot(`, `for `, `def `, `{{`, `en conclusion`).

### 2.4 Patron de distribution hors-ligne existant
Kinetik possède déjà un modèle propre dans [`scripts/prepare_speech.py`](file:///home/lestimegauthier/project/kinetik/scripts/prepare_speech.py) qui télécharge et prépare `vosk-model-small-fr-0.22.tar.gz` (~42 Mo) dans `apps/desktop/public/speech/`. Le futur `scripts/prepare_ai.py` suivra exactement la même philosophie : **zéro surprise au runtime, téléchargement vérifié par empreinte, cache local réutilisable entre profils**.

---

## 3. Analyse approfondie des 3 voies techniques

| Critère | Voie A : *From Scratch* (20M–100M) | Voie B : Fine-tune / Distillation (0,3B–1,7B) | Voie C : Hybride Neuro-Symbolique (Recommandée) |
| --- | --- | --- | --- |
| **Propriété intellectuelle** | 100 % code + poids + tokenizer | Poids adaptés Kinetik + dataset + pipeline | 100 % architecture + dataset + poids + routeur |
| **Compréhension du français** | Faible à moyenne (limitée par le budget) | Très bonne à excellente | Excellente |
| **Génération Python / LaTeX** | Fragile (hallucinations syntaxiques fréquentes) | Bonne | Très fiable (vérifiée par AST/SymPy/GBNF) |
| **Calculs mathématiques** | Faux dès que ça se complique | Moyen seul | **Exact** (délégué à SymPy / kernel Python) |
| **RAG avec citations** | Très fragile | Bon (excellent avec *Pleias-RAG*) | **Solide** (BM25 + vecteurs + RRF + refus) |
| **Coût d'entraînement GPU** | 50 € à 900 €+ (avec itérations) | **5 € à 30 €** (Colab/A100/RTX 4090) | **5 € à 30 €** (optionnel : +50 € pour Voie A en module Ghost) |
| **Temps jusqu'à un résultat utile** | 2 à 4 mois | 2 à 4 semaines | **1 à 2 semaines** (par paliers livrables) |
| **Intérêt pédagogique** | Maximum | Élevé | Maximum (on combine tout) |

**Conclusion stratégique** :  
On peut **cumuler le meilleur des deux mondes** :
- Livrer rapidement une **IA vraiment forte dans Kinetik** avec la **Voie C** (`RAG hybride` + `Kinetik-SLM-v1` + `SymPy/AST` + `GBNF`).
- Garder la **Voie A** (`Kinetik-Nano`) comme un **module de recherche dédié** (ex. `engine/kinetik_nano/`), d'abord pour des tâches ultra-rapides à distribution étroite (*Ghost Text* Python/LaTeX et routage d'intentions), où un petit Transformer maison excelle réellement !

---

## 4. Architecture globale cible : Kinetik Neuro-Symbolique

```mermaid
flowchart TB
    subgraph UI["Interface React (apps/desktop)"]
        Chat["AiAssistantPanel.tsx"]
        CtrlJ["AiActionModal (Ctrl+J)"]
        Ghost["Complétion Ghost Text"]
        Dbg["Bouton Corriger (cellule Python)"]
    end

    subgraph API["kinetik_engine (Python local / FastAPI)"]
        Router["Routeur d'Intention Kinetik<br/>(déterministe + score confiance)"]
        RAG["LocalHybridRag (kinetik_rag.db)<br/>SQLite FTS5 BM25 + sqlite-vec + RRF"]
        Sym["Couche Neuro-Symbolique<br/>AST Python · SymPy · Exécuteur vérifié"]
        Gram["Grammaires GBNF<br/>blocks.gbnf · debug.gbnf · flashcards.gbnf"]
    end

    subgraph Inference["Moteurs d'inférence locaux"]
        Sidecar["llama-server (sidecar C++)<br/>GGUF : Kinetik-SLM-v1 (Metal / AVX)"]
        Nano["Kinetik-Nano (optionnel)<br/>Mini-Transformer maison (Ghost / Route)"]
        Fallback["Fallback AST/Symbolique pur<br/>(0 Mo, toujours disponible)"]
    end

    UI --> Router
    Router -->|"Question sur le cours"| RAG
    Router -->|"Calcul / dérivée / intégrale / équation"| Sym
    Router -->|"Complétion temps réel (< 30 ms)"| Nano
    Router -->|"Rédaction / Blocs / Mentor / Debug"| Sidecar
    RAG -->|"Passages cités + score confiance"| Sidecar
    Gram --> Sidecar
    Sidecar --> Sym
    Sym -->|"Résultat validé + diff"| UI
    Sidecar -.->|"Si modèle absent"| Fallback
    Fallback --> UI
```

### Ordre de résolution (principe de cascade gracieuse)
1. **Niveau 0 (Instantané, 0 Mo)** : Moteur symbolique / AST / SymPy + recherche FTS5 BM25. Fonctionne dès le premier lancement sans téléchargement.
2. **Niveau 1 (Hors-ligne léger, ~50 Mo)** : Ajout de l'index vectoriel `multilingual-e5-small` INT8 pour le RAG sémantique hybride.
3. **Niveau 2 (Kinetik-SLM-v1, ~400 Mo – 1,3 Go)** : Modèle local fine-tuné Kinetik exécuté par `llama-server` avec décodage GBNF contraint.
4. **Niveau 3 (Optionnel avancé)** : Ollama local (modèle 3B–8B si l'utilisateur a un Mac M1–M4 / GPU) ou API Cloud BYOK (Gemini, Claude, OpenAI).

---

## 5. Voie A en détail : Notre mini-Transformer *from scratch* (`Kinetik-Nano`)

Si l'on veut écrire notre **propre réseau de neurones ligne par ligne en PyTorch**, voici la spécification exacte d'un modèle **moderne** (architecture 2025–2026) optimisé pour un PC modeste ou un petit GPU cloud.

### 5.1 Choisir une taille réaliste

| Profil | Paramètres | `d_model` | Couches | Têtes Q / KV (GQA) | `d_ff` (SwiGLU) | Contexte | RAM FP16 / Q8 | Usage réaliste |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Nano-15M** | ~15M | 384 | 6 | 6 / 2 | 1024 | 512 | ~30 Mo / ~15 Mo | Prototype pédagogique, Ghost Text simple, routage |
| **Nano-45M** | ~45M | 512 | 10 | 8 / 2 | 1408 | 1024 | ~90 Mo / ~45 Mo | Ghost Text Python/LaTeX, complétion `.kntk` |
| **Mini-110M** | ~110M | 768 | 12 | 12 / 4 | 2048 | 2048 | ~220 Mo / ~110 Mo | Résumés courts, reformulation ciblée (si entraîné ≥ 2 Md tokens) |

### 5.2 Tokenizer BPE maison (français + code + LaTeX)
Un tokenizer générique anglais découpe mal les accents français (`é, è, ê, à, ç, œ`) et les commandes LaTeX (`\frac`, `\int`, `\sum`).

- **Bibliothèque** : `tokenizers` (Rust/Python de Hugging Face) en mode **Byte-level BPE**.
- **Taille de vocabulaire recommandée** : `16 384` (pour Nano-15M/45M) ou `32 768` (pour Mini-110M). Un vocabulaire trop grand (ex. 128k) gaspille la majorité des paramètres dans la matrice d'embedding sur un petit modèle !
- **Tokens spéciaux propres à Kinetik** :
  ```text
  <|bos|> <|eos|> <|pad|>
  <|system|> <|user|> <|assistant|> <|end|>
  <|mentor_on|> <|mentor_off|>
  <|rag_start|> <|rag_doc|> <|rag_end|>
  <|blk_paragraph|> <|blk_python|> <|blk_latex|> <|blk_mermaid|>
  <|blk_callout|> <|blk_table|> <|blk_flashcard|> <|blk_end|>
  <|py_err|> <|py_vars|> <|py_fix|>
  ```
- **Pré-tokenisation** : préserver l'indentation Python (espaces multiples de 2 et 4) et les chiffres un par un (`digits` séparés pour aider l'arithmétique).

### 5.3 Briques architecturales modernes (résumé technique)
1. **RMSNorm (Pre-Norm)** :
   $$\text{RMSNorm}(x) = \frac{x}{\sqrt{\frac{1}{d}\sum_{i=1}^{d} x_i^2 + \epsilon}} \odot \gamma$$
2. **RoPE (Rotary Position Embeddings)** : applique une rotation dans le plan complexe aux vecteurs $Q$ et $K$ selon la position $t$, permettant une généralisation propre aux positions relatives sans matrice d'embedding absolue.
3. **Grouped-Query Attention (GQA)** : 3 ou 4 têtes $Q$ partagent la même paire $(K, V)$, ce qui divise par 3 à 4 la taille du KV-cache pendant la génération.
4. **SwiGLU FFN** :
   $$\text{SwiGLU}(x) = W_2 \big(\text{SiLU}(W_1 x) \odot W_3 x\big)$$
5. **Poids liés (*Weight Tying*)** : partager la matrice `lm_head` avec `token_embeddings` économise `vocab_size × d_model` paramètres (~12M à 25M paramètres économisés !).
6. **Optimiseur hybride Muon + AdamW** :
   - **Muon** (SGD avec momentum + orthogonalisation de Newton-Schulz) sur les matrices 2D internes (`q/k/v/o_proj`, `w1/w2/w3`).
   - **AdamW** (`lr=3e-4`, `betas=(0.9, 0.95)`, `weight_decay=0.01`) sur les embeddings, normes et tête de sortie.
   - Planning *warmup* linéaire (5 %) + décroissance cosinus (ou *WSD : Warmup-Stable-Decay* pour reprendre facilement un run avec de meilleures données).

### 5.4 Recette d'entraînement en 3 étapes (curriculum)
1. **Étape 1 — Langue & syntaxe de base** :
   - Français propre (sous-ensemble filtré de **FineWeb-2 FR** + **Common Corpus / PleIAs**).
   - Code Python éducatif propre (type *The Stack v2* filtré, notebooks commentés).
   - Formulaire maths/physique en LaTeX.
2. **Étape 2 — *Annealing* haute qualité (derniers 15 % des tokens)** :
   - Monter la proportion de manuels scolaires, exercices résolus, docstrings Python, et synthétiques de haute pureté (logique type *Cosmopedia / FineMath*).
3. **Étape 3 — SFT spécialisé Kinetik** :
   - Fine-tuning sur le dataset propriétaire Kinetik (section 7), perte masquée (*completion-only loss*) uniquement sur les tokens de réponse de l'assistant.

### 5.5 Estimation du calcul réel
Formule standard :
$$\text{FLOPs} \approx 6 \cdot N \cdot D$$
- **Nano-15M** sur 300M tokens (20:1) : $2{,}7 \times 10^{16}$ FLOPs → **~2–4 heures sur 1 GPU T4/L4 gratuit (Colab/Kaggle)** !
- **Nano-45M** sur 2 Md tokens (~45:1) : $5{,}4 \times 10^{17}$ FLOPs → **~10–15 heures sur 1 RTX 4090 / A100** (~15–30 €).
- **Mini-110M** sur 2,2 Md tokens (20:1) : $1{,}45 \times 10^{18}$ FLOPs → **~30–40 heures sur 1 H100** (~80–120 €).

> [!TIP]
> **Recommandation** : Si vous voulez vivre l'expérience complète *from scratch*, commencez par **Nano-15M** (faisable gratuitement sur Colab/Kaggle en une après-midi) pour valider tout le pipeline : tokenizer → dataloader → modèle → entraînement → courbe de loss → export GGUF/ONNX → intégration Ghost Text dans Kinetik !

---

## 6. Voie B en détail : Notre modèle spécialisé (`Kinetik-SLM-v1`)

C'est la voie qui donnera à Kinetik une IA **vraiment bluffante** tout en restant 100 % locale et légère.

### 6.1 Matrice de choix du modèle de base

| Modèle de base | Params | Forces pour Kinetik | Faiblesses | Taille `Q8_0` | Taille `Q4_K_M` |
| --- | --- | --- | --- | --- | --- |
| **Pleias-RAG-350M** | 350M | Français natif, **citations littérales**, Common Corpus légalement propre | Faible en génération de code complexe | ~390 Mo | ~230 Mo |
| **Qwen3-0.6B** | 600M | Excellent compromis taille / multilingue / JSON / Python | Raisonnement profond limité | ~650 Mo | ~400 Mo |
| **Gemma 3 1B IT** | 1B | Très bonne fluidité FR, contexte long, tokenizer moderne | Licence Gemma (pas Apache 2.0) | ~1,1 Go | ~650 Mo |
| **Pleias-RAG-1.2B** | 1,2B | **Roi du RAG sourcé local en FR**, très peu d'hallucinations | Moins bon que Qwen en code pur | ~1,3 Go | ~750 Mo |
| **Qwen3-1.7B** | 1,7B | **Meilleur équilibre global** FR + Python + LaTeX + JSON + Mentor | ~1,1 Go minimum en RAM | ~1,8 Go | ~1,1 Go |
| **SmolLM3-3B** | 3B | Très solide (mode `/think` et `/no_think`, 6 langues dont FR) | Trop lourd sur vieux Mac Intel 8 Go | ~3,2 Go | ~1,9 Go |

### 6.2 Deux profils recommandés pour Kinetik
- **Profil « Éco » (par défaut)** : `kinetik-slm-0.6b` (basé sur `Qwen3-0.6B`, quantifié **`Q8_0`** ≈ 650 Mo). Tourne partout à grande vitesse.
- **Profil « Pro / Études »** : `kinetik-slm-1.7b` (basé sur `Qwen3-1.7B`, quantifié **`Q4_K_M`** ≈ 1,1 Go) — ou un modèle **RAG dédié** basé sur `Pleias-RAG-1.2B` pour les questions sur les cours.

### 6.3 Pipeline d'entraînement recommandé (Unsloth + QLoRA + SFT + DPO)
1. **SFT (Supervised Fine-Tuning)** via **Unsloth + TRL** :
   - `load_in_4bit=True` (QLoRA) pour tenir dans 8–16 Go de VRAM.
   - LoRA `r=32`, `lora_alpha=64`, sur toutes les projections linéaires : `q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj`.
   - `max_seq_length=4096` (important pour inclure plusieurs passages RAG + le code Python + les variables du kernel).
   - 2 à 3 époques, `learning_rate=2e-4` (ou `1e-4` pour 1.7B), *cosine scheduler*, `warmup_ratio=0.05`.
   - *Assistant-only loss* (on ne calcule la loss que sur la réponse du modèle, pas sur les prompts).
2. **DPO / ORPO (Alignement qualité — étape bonus très rentable)** :
   - Créer 1 000 à 2 000 paires `(chosen, rejected)` sur deux axes critiques :
     - **Refus RAG** : *chosen* = « Tes notes ne mentionnent pas… » vs *rejected* = hallucination inventée.
     - **Mode Mentor** : *chosen* = indice pédagogique progressif vs *rejected* = réponse brute sans explication.
3. **Fusion & Export multi-cibles** :
   - `model.save_pretrained_gguf("kinetik-slm-v1", tokenizer, quantization_method="q8_0")` (pour ≤ 1B)
   - `model.save_pretrained_gguf("kinetik-slm-v1", tokenizer, quantization_method="q4_k_m")` (pour 1.7B)
   - Export optionnel **ONNX INT4/INT8** via `optimum` pour les utilisateurs sans moteur Python local.

---

## 7. Dataset propriétaire Kinetik : formats & recettes

La qualité de `Kinetik-IA` dépend à **80 %** de son jeu de données. Voici la répartition cible pour **~15 000 exemples propres** (format JSONL `messages`).

| Catégorie | Volume cible | Part | Objectif |
| --- | --- | --- | --- |
| **1. Génération de blocs `.kntk` (JSON strict)** | 3 500 | 23 % | Créer paragraphes, Python, LaTeX, Mermaid, tables, callouts, checklists |
| **2. Transformations `Ctrl+J`** | 2 500 | 17 % | `polish`, `summarize`, `to_latex`, `to_bullets`, `explain_code`, `add_docstring`, `generate_tests` |
| **3. Débogage Python avec variables kernel** | 2 500 | 17 % | `traceback` réel + état mémoire → explication claire + `fixedCode` exécutable |
| **4. RAG sourcé + refus hors-contexte** | 3 000 | 20 % | 70 % avec citations `[docId:blockId]` + **30 % où le contexte ne suffit pas** |
| **5. Mode Mentor pédagogique (FR)** | 2 000 | 13 % | Maths, physique, chimie, Python : indices gradués + questions socratiques |
| **6. Cartes de révision FSRS** | 1 500 | 10 % | Extraire des paires `(question, answer)` concises depuis un cours `.kntk` |

### Exemples concrets de schémas JSONL

#### A. Génération de blocs `.kntk`
```json
{
  "messages": [
    {"role": "system", "content": "Tu es Kinetik-IA. Réponds uniquement en JSON conforme au schéma KinetikBlock[]."},
    {"role": "user", "content": "Crée un bloc LaTeX et un bloc Python pour tracer la dérivée de sin(x)*exp(-x/3)."},
    {"role": "assistant", "content": "{\"blocks\":[{\"type\":\"latex\",\"expression\":\"f'(x) = e^{-x/3}\\\\left(\\\\cos(x) - \\\\frac{1}{3}\\\\sin(x)\\\\right)\",\"caption\":\"Dérivée analytique de f(x)\"},{\"type\":\"python\",\"code\":\"import math\\nxs = [i * 0.1 for i in range(100)]\\nys = [math.exp(-x/3) * (math.cos(x) - math.sin(x)/3) for x in xs]\\nkinetik_plot(xs, ys, title=\\\"f'(x)\\\", color=\\\"#38BDF8\\\")\"}]}"}
  ]
}
```

#### B. Débogage Python avec variables actives
```json
{
  "messages": [
    {"role": "system", "content": "Tu es le débogueur Python de Kinetik. Réponds en JSON strict: {\"explanation\": string, \"fixedCode\": string}."},
    {"role": "user", "content": "Code:\nmoy = sum(latences) / len(latences)\n\nTraceback:\nNameError: name 'latences' is not defined\n\nVariables actives: latences_ms: list=[18, 24, 14]"},
    {"role": "assistant", "content": "{\"explanation\":\"La variable `latences` n'existe pas dans le kernel, mais `latences_ms` est définie et contient la liste de mesures.\",\"fixedCode\":\"moy = sum(latences_ms) / len(latences_ms)\"}"}
  ]
}
```

#### C. RAG avec refus honnête (crucial !)
```json
{
  "messages": [
    {"role": "system", "content": "Réponds uniquement à partir des passages [SOURCE_i]. Si l'information manque, indique-le clairement sans inventer."},
    {"role": "user", "content": "[SOURCE_1 doc=algos.kntk blk=blk-p1] Le tri fusion a une complexité O(n log n) dans le pire des cas.\n\nQuestion: Quelle est la date du partiel de physique ?"},
    {"role": "assistant", "content": "Tes notes locales fournies ne contiennent pas la date du partiel de physique. Je préfère te le signaler plutôt que d'inventer une réponse."}
  ]
}
```

### Bonnes pratiques de génération & contrôle qualité du dataset
- **Validation automatique** de **100 %** des exemples JSON avec un script Python (`json.loads` + vérification des champs requis de `KinetikBlock`).
- **Exécution réelle** des exemples Python dans un sandbox (AST valide + pas d'erreur runtime sur `kinetik_plot`).
- **Déduplication** (MinHash/LSH ou hash normalisé) pour éviter le sur-apprentissage sur des reformulations identiques.
- **Séparation stricte** : 90 % train / 5 % validation / 5 % test figé (jamais utilisé à l'entraînement).

---

## 8. RAG Hybride Local (`kinetik_rag.db`)

Le RAG est ce qui rend l'IA **personnellement utile** à chaque étudiant/utilisateur de Kinetik.

### 8.1 Schéma SQLite complet (fichier unique `workspace_docs/.kinetik_rag.db`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS documents (
    doc_id       TEXT PRIMARY KEY,
    filename     TEXT NOT NULL,
    title        TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    updated_iso  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chunks (
    chunk_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_id       TEXT NOT NULL REFERENCES documents(doc_id) ON DELETE CASCADE,
    block_id     TEXT NOT NULL,
    block_type   TEXT NOT NULL,
    heading_path TEXT DEFAULT '',
    text         TEXT NOT NULL,
    token_count  INTEGER NOT NULL
);

-- Index lexical BM25 natif SQLite
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
    text,
    heading_path,
    content='chunks',
    content_rowid='chunk_id',
    tokenize='unicode61 remove_diacritics 2'
);

-- Triggers de synchronisation automatique
CREATE TRIGGER IF NOT EXISTS chunks_ai AFTER INSERT ON chunks BEGIN
    INSERT INTO chunks_fts(rowid, text, heading_path)
    VALUES (new.chunk_id, new.text, new.heading_path);
END;

CREATE TRIGGER IF NOT EXISTS chunks_ad AFTER DELETE ON chunks BEGIN
    INSERT INTO chunks_fts(chunks_fts, rowid, text, heading_path)
    VALUES ('delete', old.chunk_id, old.text, old.heading_path);
END;

-- Index vectoriel dense (384 dims pour multilingual-e5-small)
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_vec USING vec0(
    chunk_id INTEGER PRIMARY KEY,
    embedding float[384]
);
```

### 8.2 Chunking sémantique adapté aux 16 blocs `.kntk`
Plutôt que de couper brutalement tous les 500 caractères :
- Maintenir la pile de titres actifs (`heading_path`, ex. `"Chapitre 2 > Intégrales"`).
- **Texte / callout / quote / listitem / checklist** : regrouper les petits blocs consécutifs jusqu'à ~250–350 tokens avec chevauchement d'un bloc.
- **Python / JavaScript / SQL** : garder **la cellule entière** + préfixer son `heading_path` + inclure `lastStdout` et `lastError` s'ils existent.
- **LaTeX / Mermaid** : combiner `expression` (ou `diagram`) + `caption` + la phrase précédente.
- **Table** : sérialiser en Markdown lisible (`| Col1 | Col2 |`).
- **Flashcard** : `Q: <question> | R: <answer>`.
- **Kanban** : une ligne par carte avec son statut (`À faire / En cours / Fait`).

### 8.3 Modèle d'embeddings recommandé
- **`intfloat/multilingual-e5-small`** (exporté en ONNX INT8 ≈ **45–50 Mo**) :
  - 94 langues dont français de très bonne qualité.
  - Dimension `384` (très compacte en base SQLite : 10 000 chunks = seulement ~15 Mo de vecteurs !).
  - *Règle obligatoire* : préfixer les requêtes avec `"query: "` et les passages indexés avec `"passage: "`.
- *Alternative haute précision* : `EmbeddingGemma` (~200 Mo quantifié, support MRL).

### 8.4 Fusion hybride par RRF (Reciprocal Rank Fusion)
À chaque requête :
1. Récupérer le top-20 via **FTS5 BM25** (excellent sur les noms de variables, formules, termes exacts).
2. Récupérer le top-20 via **`sqlite-vec`** (excellent sur les synonymes et paraphrases en français).
3. Fusionner :
   $$\text{RRF}(d) = \frac{1}{k + \text{rang}_{\text{BM25}}(d)} + \frac{1}{k + \text{rang}_{\text{vec}}(d)} \quad (k = 60)$$
4. **Détection explicite de confiance faible** :
   - Si le meilleur résultat n'a pas de correspondance BM25 **et** que sa similarité cosinus est sous le seuil calibré (ex. `< 0.52` pour `multilingual-e5-small`), retourner `confidence: "low"` et forcer la réponse à signaler que les notes ne suffisent pas.

---

## 9. Sorties structurées garanties par grammaire GBNF

Avec `llama-server` (ou `llama-cpp-python`), une grammaire **GBNF** masque mathématiquement les logits de tout token invalide. Résultat : **0 % d'erreurs de parsing JSON**, même sur un modèle de 0,6B !

### 9.1 `engine/python/src/kinetik_engine/grammars/debug.gbnf`
```gbnf
root   ::= "{" ws "\"explanation\"" ws ":" ws string "," ws "\"fixedCode\"" ws ":" ws string "}" ws
string ::= "\"" ( [^"\\\x7F\x00-\x1F] | "\\" (["\\/bfnrt] | "u" [0-9a-fA-F]{4}) )* "\""
ws     ::= [ \t\n\r]*
```

### 9.2 `engine/python/src/kinetik_engine/grammars/flashcards.gbnf`
```gbnf
root   ::= "{" ws "\"cards\"" ws ":" ws "[" ws card ("," ws card)* "]" ws "}" ws
card   ::= "{" ws "\"question\"" ws ":" ws string "," ws "\"answer\"" ws ":" ws string "}" ws
string ::= "\"" ( [^"\\\x7F\x00-\x1F] | "\\" (["\\/bfnrt] | "u" [0-9a-fA-F]{4}) )* "\""
ws     ::= [ \t\n\r]*
```

### 9.3 `engine/python/src/kinetik_engine/grammars/blocks.gbnf`
Permet de contraindre la génération à un tableau `blocks` contenant uniquement les champs valides de `KinetikBlock` (`paragraph`, `heading`, `python`, `latex`, `mermaid`, `callout`, `flashcard`). Ainsi, l'UI React peut insérer la réponse directement sans jamais casser la feuille `.kntk`.

---

## 10. Moteur d'inférence embarqué (sans Ollama)

### 10.1 Architecture Sidecar `llama-server` (recommandée pour Desktop / Engine)
Plutôt que d'embarquer des bindings C++/Python fragiles à compiler sur Mac Intel + Apple Silicon + Linux :
- On lance le binaire officiel **`llama-server`** (de `llama.cpp`) comme processus fils géré par `kinetik_engine` (ou sidecar Tauri) sur un port local libre `127.0.0.1:<port>`.
- **Avantages majeurs** :
  - Accélération **Metal** automatique sur Apple Silicon, **AVX2** sur Mac Intel / Linux.
  - Support natif **GBNF** dans le payload JSON (`"grammar": "..."`).
  - Streaming SSE natif.
  - Arrêt propre automatique quand Kinetik se ferme.
  - API REST simple compatible `urllib.request` (zéro dépendance Python lourde !).

### 10.2 Exécution navigateur pure (sans moteur Python)
Pour les utilisateurs du lanceur web sans moteur Python actif :
- **Embeddings RAG locaux** : **Transformers.js v3** (`ONNX Runtime Web`) avec `multilingual-e5-small` INT8 (< 50 Mo).
- **Génération texte optionnelle** :
  - **`WebLLM` (MLC)** si WebGPU est disponible (très rapide).
  - **`wllama`** (`llama.cpp` compilé en WASM) en fallback universel CPU pour lire **nos mêmes fichiers `.gguf`**.

### 10.3 Performances & mémoire attendues

| Matériel | Modèle | Quant | RAM modèle + KV | Vitesse estimée |
| --- | --- | --- | --- | --- |
| **Apple Silicon (M1–M4)** | `Kinetik-SLM-0.6B` | `Q8_0` | ~0,9 Go | 110–180 tok/s |
| **Apple Silicon (M1–M4)** | `Kinetik-SLM-1.7B` | `Q4_K_M` | ~1,4 Go | 70–130 tok/s |
| **Mac Intel / Linux x86 (CPU)** | `Kinetik-SLM-0.6B` | `Q8_0` | ~0,9 Go | 35–65 tok/s |
| **Mac Intel / Linux x86 (CPU)** | `Kinetik-SLM-1.7B` | `Q4_K_M` | ~1,4 Go | 20–40 tok/s |
| **Navigateur WASM (CPU)** | `Kinetik-SLM-0.6B` | `Q4_K_M` | ~0,6 Go | 8–18 tok/s |

*(En comptant le KV-cache à `n_ctx=4096`.)*

---

## 11. Couche Neuro-Symbolique (AST, SymPy, vérificateur)

C'est ce qui différencie une IA de **logiciel scientifique** d'un simple chatbot :

1. **Avant l'appel au modèle** :
   - **Détection de requête mathématique** (dérivée, intégrale, équation, développement, limite, système) → calcul exact par **SymPy** (qui est déjà dans l'écosystème scientifique). Le SLM reçoit la réponse *certifiée* et n'a plus qu'à l'expliquer pédagogiquement (ou la transformer en indices en Mode Mentor).
   - **Analyse AST Python** lors d'un débogage : extraction précise de la ligne en erreur, des symboles indéfinis, des variables actives du kernel les plus proches (`difflib`), des imports manquants et des types incompatibles.
2. **Après l'appel au modèle** :
   - **Vérification AST** : tout bloc `python` généré passe par `ast.parse(...)` avant d'être proposé à l'utilisateur.
   - **Vérification de schéma JSON** : validation stricte de chaque `KinetikBlock` généré (types, champs obligatoires, `sanitizeHref` sur les liens).
   - **Anti-boucle** : limite de retries automatique (max 1 auto-correction si `ast.parse` échoue).
3. **Boucle d'auto-correction de code** :
   - Si le code proposé par le SLM échoue à `ast.parse`, on renvoie l'erreur de syntaxe au SLM avec la ligne fautive pour obtenir un second essai propre.

---

## 12. Évaluation automatisée, qualité & sécurité

### 12.1 Suite de benchmarks dédiée : `engine/python/tests/eval_kinetik_ai.py`
À exécuter à chaque nouvelle version de dataset, de prompt ou de modèle :

| Métrique | Comment la mesurer | Seuil minimal cible |
| --- | --- | --- |
| **JSON valide** | % de réponses parsées sans erreur sur 100 prompts | **≥ 99 %** (avec GBNF) |
| **Python valide** | % de blocs `python` qui passent `ast.parse()` | **≥ 95 %** |
| **RAG Recall@3** | % de questions où le bon passage est dans le top-3 | **≥ 85 %** |
| **Taux de refus honnête** | % de questions hors-notes correctement refusées | **≥ 90 %** |
| **Debug résolu** | % de bugs Python synthétiques réparés et exécutés sans erreur | **≥ 75 %** (0.6B) / **≥ 88 %** (1.7B) |
| **Latence 1er token** | Temps avant le premier caractère affiché | **< 1,5 s** sur CPU |
| **RAM pic** | Empreinte maximale du processus d'inférence | **< 1,8 Go** |

### 12.2 Sécurité & confidentialité
- **100 % local** : aucune donnée de `workspace_docs/` ne quitte la machine en mode `kinetik-local` ou `kinetik-builtin`.
- **Défense contre l'injection de prompt dans les notes** : les passages RAG sont encadrés par des balises explicites (`[SOURCE_i] ... [/SOURCE_i]`) et traités comme des données non fiables, jamais comme des instructions système.
- **Aucune exécution automatique** : l'IA *propose* un bloc Python ou un `DiffLine` ; c'est toujours l'utilisateur qui clique sur **Insérer** ou **Appliquer**.
- **Vérification d'intégrité** : chaque modèle téléchargé par `scripts/prepare_ai.py` est vérifié par empreinte **SHA-256** avant activation.

---

## 13. Intégration UI/UX dans Kinetik

Améliorations ciblées dans [`apps/desktop/src/components/AiAssistantPanel.tsx`](file:///home/lestimegauthier/project/kinetik/apps/desktop/src/components/AiAssistantPanel.tsx) :

1. **Sélecteur de fournisseur enrichi** :
   - `Kinetik-IA Local (Embarqué — Hors-ligne)` (nouveau mode par défaut une fois téléchargé)
   - `Kinetik Local Rapide (AST + SymPy — 0 Mo)` (ancien `kinetik-builtin`, instantané)
   - `Ollama Local` / `Gemini` / `Claude` / `OpenAI` (inchangés en options)
2. **Gestionnaire de modèle intégré** (simple et rassurant) :
   - Badge d'état : *Non téléchargé / Prêt (~650 Mo) / Chargé*
   - Choix clair entre **Éco (650 Mo)** et **Qualité (1,1 Go)** + bouton *Supprimer le cache*.
3. **Citations RAG cliquables** :
   - Cliquer sur une source scrolle directement jusqu'au **`blockId`** concerné dans la feuille (et l'ouvre si c'est une autre note).
   - Badge discret de confiance (*Source solide / Partielle / Notes insuffisantes*).
4. **Streaming fluide + bouton Stop** : affichage progressif token par token via SSE.
5. **Action rapide « Créer des cartes de révision »** : transforme la section courante en blocs `flashcard` prêts pour le planning FSRS existant.

---

## 14. Feuille de route technique fichier par fichier

### Phase 1 — RAG Hybride Local & Évaluation (1–2 semaines)
- **Créer** `engine/python/src/kinetik_engine/rag.py` : `LocalHybridRag` (SQLite WAL + FTS5 BM25 + `sqlite-vec` + RRF + chunking des 16 blocs `.kntk` + seuil de confiance).
- **Modifier** `engine/python/src/kinetik_engine/ai.py` : brancher `LocalHybridRag` à la place de `LocalRagIndex`, enrichir `citations` avec `blockId` / `confidence`.
- **Modifier** `packages/shared/src/ai.ts` : étendre `RagCitation` et `AiProviderId` (`"kinetik-local"`).
- **Créer** `engine/python/tests/test_rag.py` : tests de recherche exacte, sémantique, chunking multi-blocs et détection de notes insuffisantes.
- **Critère de réussite** : passer le test n°20 de [`docs/roadmap.md`](file:///home/lestimegauthier/project/kinetik/docs/roadmap.md) (ouvrir le passage cité + indication explicite si les notes ne suffisent pas).

### Phase 2 — Inférence Embarquée (`llama-server` + GBNF) (1–2 semaines)
- **Créer** `engine/python/src/kinetik_engine/local_llm.py` : cycle de vie du processus sidecar `llama-server` (démarrage paresseux, port libre, streaming SSE, arrêt propre, retry).
- **Créer** `engine/python/src/kinetik_engine/grammars/{debug,blocks,flashcards}.gbnf`.
- **Créer** `scripts/prepare_ai.py` : téléchargement vérifié SHA-256 du binaire `llama-server` et du modèle choisi (modèle calqué sur `prepare_speech.py`).
- **Modifier** `engine/python/src/kinetik_engine/server.py` : ajouter `/api/v1/ai/models`, `/api/v1/ai/chat/stream`, `/api/v1/ai/rag/reindex`.
- **Modifier** `apps/desktop/src/components/AiAssistantPanel.tsx` : sélecteur `kinetik-local`, streaming, gestion du modèle et citations cliquables.
- **Critère de réussite** : générer des blocs Python/LaTeX et réparer une cellule en erreur **totalement hors-ligne et sans Ollama**, avec 99 %+ de JSON valides.

### Phase 3 — Entraînement de `Kinetik-SLM-v1` (2–4 semaines)
- **Créer** `ai_lab/dataset/` : scripts de construction, validation JSON/AST, déduplication et séparation train/val/test des ~15 000 exemples Kinetik.
- **Créer** `ai_lab/train_slm_lora.py` : notebook/script Unsloth + QLoRA + export GGUF (`Q8_0` / `Q4_K_M`).
- **Créer** `ai_lab/eval_kinetik_ai.py` : benchmark comparatif avant/après fine-tuning sur les 7 métriques de la section 12.1.
- **Critère de réussite** : `Kinetik-SLM-v1` bat nettement le modèle de base brut sur les tâches JSON `.kntk`, débogage Python, refus RAG et Mode Mentor.

### Phase 4 — Labo `Kinetik-Nano` *from scratch* (optionnel, 3–6 semaines)
- **Créer** `ai_lab/nano/` :
  - `tokenizer.py` (Byte-level BPE `16 384` tokens avec tokens spéciaux Kinetik)
  - `model.py` (Transformer moderne : RMSNorm + RoPE + GQA + SwiGLU + weight tying)
  - `train.py` (boucle PyTorch avec optimiseur hybride Muon + AdamW, WSD scheduler, checkpoints)
  - `export.py` (conversion ONNX/GGUF pour test Ghost Text ultra-rapide dans Kinetik)
- **Critère de réussite** : un modèle **100 % écrit et entraîné par Gauthier & Aubin**, capable de faire de la complétion contextuelle Python/LaTeX/`.kntk` en `< 30 ms`.

---

## Résumé exécutif

| Décision | Recommandation |
| --- | --- |
| **Stratégie globale** | **Hybride Neuro-Symbolique** (SymPy/AST + RAG hybride + SLM spécialisé + GBNF) |
| **Premier modèle embarqué** | **`Kinetik-SLM-0.6B` (`Q8_0`, ~650 Mo)** en défaut, option **`1.7B` (`Q4_K_M`, ~1,1 Go)** ou **`Pleias-RAG-1.2B`** |
| **Runtime desktop** | **`llama-server` sidecar** (Metal / AVX2, GBNF natif, zéro binding fragile) |
| **RAG local** | **SQLite (`FTS5` BM25 + `sqlite-vec` + `multilingual-e5-small` INT8 + RRF)** |
| **Projet *from scratch*** | **`Kinetik-Nano` (15M–45M)** en module dédié Ghost Text / routage, 100 % maîtrisé |
