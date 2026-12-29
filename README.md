# Anunnaki : les posts d’En Büyük Sır

Lien : https://passcool17.github.io/anunnaki-enbuyuksir/
Version 1.0.0 figée : https://passcool17.github.io/anunnaki-enbuyuksir-v100/

## État
Version 1.2.0 (29 déc. 2026). PWA en HTML, CSS et JavaScript simples, sans build. Service worker `anunnaki-app-1.2.0`, images dans `anunnaki-img-v1` (gardé depuis la 1.0.0). Données dans localStorage `anunnaki.v1`. Français par défaut, anglais dans « À propos ».

Nouveau en 1.2.0 : onglet Explorer (Lexique de 24 personnages, 29 relations, carte de 10 lieux, 23 sources, 55 questions de quiz), partage d’une citation en image (1080×1350 et 1200×630), barre de lecture repliable, accueil plus compact. Données dans `data/explore.json` et `data/explore.{fr,en}.json`.

Nouveau en 1.1.0 : ambiance sumérienne et cosmique (fond nuit lapis, étoiles fixes, or, disque ailé), grande image par chapitre (`hero` dans `data/story.json`), citations sur tablettes d’argile, rail de chronologie lumineux, narration par la voix du navigateur. Polices Cinzel et EB Garamond (OFL, `fonts/OFL.txt`).

## Source et crédit
- Posts publics du compte X [@enbuyuksir](https://x.com/enbuyuksir) (« En Büyük Sır »), recherche `from:enbuyuksir Anunnaki` : https://x.com/search?q=from%3Aenbuyuksir%20Anunnaki
- Recueillis le 29 décembre 2026 : 293 posts trouvés, 203 gardés (75 doublons ou traductions du même texte, 2 repartages et 13 réponses trop courtes écartés).
- Résumés et courtes citations traduits du turc (et de l’anglais pour quelques réponses). Les blocs « Récit » sont écrits pour cette app afin de relier les posts.
- Ce sont les croyances et les affirmations de l’auteur et des écrivains qu’il cite, pas des faits établis.
- **Images** : les images appartiennent à @enbuyuksir. Elles sont chargées depuis pbs.twimg.com, ne sont pas copiées dans ce dépôt, et seraient retirées sur demande.

## Fonctions
- **L’histoire** (onglet principal) : 11 chapitres dans l’ordre des événements racontés, table des matières, précédent/suivant, progression et reprise de lecture.
- **Posts** : recherche, filtres par thème, tri par date (plus récents ou plus anciens), vue Fiches ou Chronologie.
- **Favoris** gardés sur l’appareil.
- Fiche d’un post dans un tiroir du bas, lien « Voir sur X ».
- **Narration** : la voix du navigateur (speechSynthesis) lit chaque chapitre (titre, récit, citations) avec surlignage et défilement, pause, arrêt, vitesse et passage au chapitre suivant. Un bouton d’écoute sur chaque fiche. Choix de la voix dans « À propos » (fr-CA d’abord). S’arrête quand on change de chapitre ou d’onglet, quand on ouvre « À propos », ou quand l’app passe en arrière-plan.
- **Explorer** : Lexique avec recherche, schéma des relations (parent, fratrie, rival, allié ; « selon l’auteur » ou « tradition »), carte SVG de la Mésopotamie (positions approximatives), sources citées et quiz par chapitre (meilleur score gardé dans `anunnaki.v1`, champ `quiz`).
- **Partage** : une citation devient une image avec le crédit @enbuyuksir, le lien du post et celui de l’app. Partage natif ou téléchargement.
- Hors ligne : textes de l’app et images déjà vues (cache limité à 80 images).
- Installable sur Android et iPhone.

## Chapitres
1. Avant tout : la vraie Source : 5 posts (5 cités dans le récit)
2. Avant l’arrivée des Anunnaki : 5 posts (5 cités dans le récit)
3. Ceux qui sont descendus du ciel : 22 posts (8 cités dans le récit)
4. Enki, Enlil et la fabrication des humains : 30 posts (9 cités dans le récit)
5. Les Veilleurs et le savoir interdit : 12 posts (6 cités dans le récit)
6. Lémurie, Atlantide, Déluge et vies plus courtes : 12 posts (8 cités dans le récit)
7. La royauté est descendue du ciel : 25 posts (10 cités dans le récit)
8. Yahvé et le retrait : 22 posts (6 cités dans le récit)
9. Jésus et l’issue : 18 posts (6 cités dans le récit)
10. La matrice cachée : 30 posts (7 cités dans le récit)
11. Aujourd’hui et le retour annoncé : 22 posts (8 cités dans le récit)

## Vérification
`node tests/check.mjs [URL] [--shots DOSSIER]`, `node tests/explore.mjs [URL] [--shots DOSSIER] [--lang fr|en]`, `node tests/narration.mjs [URL] [--lang fr|en]` (voix simulée) et `node tests/update.mjs`. playwright-core et Chrome.

## Nouveaux posts
`tools/update-posts.mjs` prépare un aperçu sans rien publier. Marche à suivre : `tools/README-update.md`.

## Prochaines étapes
- Ajouter les nouveaux posts de @enbuyuksir après le go de Pascal (voir `tools/README-update.md`).
- Relecture des traductions par une personne qui parle turc.
- Textes alternatifs propres à chaque image.
- Essayer la narration sur un vrai S20 FE.
