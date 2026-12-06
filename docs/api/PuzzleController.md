# PuzzleController

Classe `PuzzleController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-puzzle.mjs`](../../components/game-components/game-puzzle.mjs)

La partie de puzzle : la grille (le modèle, `PuzzleBoard`), les images tirées, les réglages, le temps de jeu et le
nombre de déplacements, gardés dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des
ordres, le contrôleur répond par des événements qui disent exactement ce qui change.

Le contrôleur est créé à l'import du module (`puzzleController`) : la partie survit quand on quitte la vue et qu'on
y revient. À l'affichage, la vue lit la partie (`board` : `rows`, `columns`, `cells`, `talon`, `remaining`, `sides`,
`groupOf`, `state` ; `files`, `imageUrl(image)`, `settings`, `stopwatch`), puis suit les événements.

- **Réglages** : un jeu d'items par appareil (`pc`, `phone`, selon `displayMode`) : le niveau, et les lignes, les
  colonnes et le nombre d'images du niveau personnalisé (`puzzleItems`, `puzzleSettings`). L'ordre `puzzleSettings`
  les corrige et les écrit ; quand la taille ou le nombre d'images changent, une nouvelle partie commence.
- **Images** : à chaque partie, des images du dossier tirées au hasard, toutes différentes (`files` : le numéro de
  fichier de chaque image de la partie).
- **Déplacement** (`puzzleMove`) : accepté, ses étapes (`puzzleMoved`) ; refusé, sa raison (`puzzleRefused`).
- **Mélange** (`puzzleShuffle`) : les morceaux de la grille changent de case, sans soudure ; ses étapes
  (`puzzleMoved`). Compté à part (`shuffles`). `inProgress` : une partie commencée et pas finie, que « Nouvelle
  partie » ferait abandonner (la vue demande alors confirmation).
- **Temps de jeu** (`stopwatch`, `duration`) : il part du premier déplacement accepté et ne compte que lorsque
  l'onglet est visible (`Stopwatch` de Ricochet) ; arrêté à la fin.
- **Partie en cours** : gardée dans la session après chaque action. Un rechargement la reprend ; un nouvel onglet
  commence une nouvelle partie.
- **Fin** : toutes les images faites, `puzzleEnded` pour la vue, `gameEnded` pour le futur module des statistiques ;
  une partie commencée et remplacée par une autre (nouvelle partie, autres réglages) est annoncée abandonnée.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `puzzleNew` | entrée | Une nouvelle partie, avec les réglages en cours. |
| événement | `puzzleMove` | entrée | `{from, to}` : le groupe du morceau de la case `from` est déposé, ce morceau sur la case `to`. |
| événement | `puzzleShuffle` | entrée | Les morceaux de la grille sont mélangés, sans soudure. |
| événement | `puzzleSettings` | entrée | `{level, rows, columns, images}` : les réglages, corrigés puis écrits dans les items. |
| événement | `puzzleStarted` | sortie | `{rows, columns, images}` : une nouvelle partie ; la vue repart de zéro. |
| événement | `puzzleMoved` | sortie | `{steps, remaining, talon}` : un déplacement accepté, ses étapes (`move`, puis `clear` et `deal` pour chaque image faite ; voir `PuzzleBoard.move`), les images qui restent et les cartes du talon. |
| événement | `puzzleRefused` | sortie | `{from, to, reason}` : un déplacement refusé (`outside`, `cut`, `blocked`…). |
| événement | `puzzleEnded` | sortie | `{duration, moves}` : toutes les images sont faites ; `duration` en secondes. |
| événement | `gameEnded` | sortie | `{game: 'puzzle', outcome, score, duration, at, device, details: {level, rows, columns, images, cleared, moves, shuffles}}` : pour les statistiques ; `won`, ou `abandoned` (une partie commencée remplacée par une autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone` (le jeu de réglages) ; `cleared` : les images faites ; `shuffles` : les mélanges. |
| item | `game-puzzle-pc-level` | entrée | Le niveau, sur PC : `beginner`, `intermediate`, `expert`, `custom`. |
| item | `game-puzzle-pc-rows` | entrée | Les lignes du niveau personnalisé, sur PC (3 à 6). |
| item | `game-puzzle-pc-columns` | entrée | Les colonnes du niveau personnalisé, sur PC (3 à 10). |
| item | `game-puzzle-pc-images` | entrée | Le nombre d'images du niveau personnalisé, sur PC. |
| item | `game-puzzle-phone-level` | entrée | Le niveau, sur téléphone. |
| item | `game-puzzle-phone-rows` | entrée | Les lignes du niveau personnalisé, sur téléphone (3 à 7). |
| item | `game-puzzle-phone-columns` | entrée | Les colonnes du niveau personnalisé, sur téléphone (3 à 5). |
| item | `game-puzzle-phone-images` | entrée | Le nombre d'images du niveau personnalisé, sur téléphone. |

## Méthodes

### constructor(device = displayMode === 'phone' ? 'phone' : 'pc')

| Paramètre | Type | Description |
| --- | --- | --- |
| `device` | string | `pc` ou `phone` : le jeu de réglages (par défaut, selon `displayMode`). |

### get duration

Le temps de jeu, en secondes (entières), depuis le premier déplacement ; onglet caché, il ne compte pas.

### imageUrl(image)

L'adresse du fichier d'une image de la partie.

| Paramètre | Type | Description |
| --- | --- | --- |
| `image` | number | Le rang de l'image dans la partie. |

**Renvoie** `string` L'adresse.

### get inProgress

Le joueur peut-il perdre quelque chose : une partie commencée (le temps tourne) et pas finie.
