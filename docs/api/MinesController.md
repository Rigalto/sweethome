# MinesController

Classe `MinesController` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-mines.mjs`](../../components/game-components/game-mines.mjs)

La partie de démineur : la grille (le modèle, `MinesGrid`), les réglages, le mode du clic, le temps de jeu, gardés
dans la session, reliés aux vues par des événements. Sans DOM : la vue envoie des ordres, le contrôleur répond par
des événements qui disent exactement ce qui change.

Le contrôleur est créé à l'import du module (`minesController`) : la partie survit quand on quitte la vue et qu'on
y revient. À l'affichage, la vue lit la partie (`grid` : `width`, `height`, `value(index)`, `remaining`, `state` ;
`mode`, `settings`, `stopwatch`), puis suit les événements.

- **Réglages** : un jeu d'items par appareil (`pc`, `phone`, selon `displayMode`) : le niveau, et la largeur, la
  hauteur et le nombre de bombes du niveau personnalisé (`minesItems`, `minesSettings`). L'ordre `minesSettings`
  les corrige et les écrit ; quand la taille ou le nombre de bombes changent, une nouvelle partie commence.
- **Clic** (`minesClick`) : sur une case cachée, la dévoiler (mode `dig`) ou y poser un drapeau (mode `flag`) ; sur
  un chiffre, l'ouverture rapide. **Drapeau** (`minesFlag`, le clic droit ou l'appui long) : posé ou retiré, quel
  que soit le mode.
- **Temps de jeu** (`stopwatch`, `duration`) : il part du premier dévoilement et ne compte que lorsque l'onglet est
  visible (`Stopwatch` de Ricochet) ; arrêté à la fin.
- **Partie en cours** : gardée dans la session après chaque action (la grille, le temps, le mode). Un rechargement
  la reprend ; un nouvel onglet commence une nouvelle partie.
- **Fin** : gagnée ou perdue, `minesEnded` pour la vue, `gameEnded` pour le futur module des statistiques ; une
  partie commencée et remplacée par une autre (nouvelle partie, autres réglages) est annoncée abandonnée.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `minesNew` | entrée | Une nouvelle partie, avec les réglages en cours. |
| événement | `minesClick` | entrée | `{index}` : le clic d'une case, selon le mode. |
| événement | `minesFlag` | entrée | `{index}` : un drapeau posé ou retiré. |
| événement | `minesMode` | entrée | `{mode}` : `dig` ou `flag` ; sans `mode`, l'autre. |
| événement | `minesSettings` | entrée | `{level, width, height, bombs}` : les réglages, corrigés puis écrits dans les items. |
| événement | `minesStarted` | sortie | `{width, height, bombs}` : une nouvelle grille ; la vue repart de zéro. |
| événement | `minesCells` | sortie | `{cells, remaining}` : les cases qui changent, `[{index, value}]` (voir `MinesGrid.value`), et les bombes restantes (bombes moins drapeaux). |
| événement | `minesEnded` | sortie | `{state, duration}` : la fin, `won` ou `lost` ; `duration` en secondes. |
| événement | `minesModeChanged` | sortie | `{mode}` : le mode du clic change. |
| événement | `gameEnded` | sortie | `{game: 'mines', outcome, score, duration, at, device, details: {level, width, height, bombs, revealed, safe}}` : pour les statistiques ; `won`, `lost`, ou `abandoned` (une partie commencée remplacée par une autre) ; score : le temps de jeu en secondes d'une partie gagnée, `null` sinon ; `device` : `pc` ou `phone` (le jeu de réglages) ; `revealed` : les cases dévoilées sur `safe`, les cases sans bombe. |
| item | `game-mines-pc-level` | entrée | Le niveau, sur PC : `beginner`, `intermediate`, `expert`, `custom`. |
| item | `game-mines-pc-width` | entrée | La largeur du niveau personnalisé, sur PC (5 à 30). |
| item | `game-mines-pc-height` | entrée | La hauteur du niveau personnalisé, sur PC (5 à 20). |
| item | `game-mines-pc-bombs` | entrée | Le nombre de bombes du niveau personnalisé, sur PC (au plus un tiers des cases). |
| item | `game-mines-phone-level` | entrée | Le niveau, sur téléphone. |
| item | `game-mines-phone-width` | entrée | La largeur du niveau personnalisé, sur téléphone (5 à 12). |
| item | `game-mines-phone-height` | entrée | La hauteur du niveau personnalisé, sur téléphone (5 à 20). |
| item | `game-mines-phone-bombs` | entrée | Le nombre de bombes du niveau personnalisé, sur téléphone. |

## Méthodes

### constructor(device = displayMode === 'phone' ? 'phone' : 'pc')

| Paramètre | Type | Description |
| --- | --- | --- |
| `device` | string | `pc` ou `phone` : le jeu de réglages (par défaut, selon `displayMode`). |

### get duration

Le temps de jeu, en secondes (entières), depuis le premier dévoilement ; onglet caché, il ne compte pas.

### get inProgress

Une partie commencée (le temps tourne) et pas finie : « Nouvelle partie » la ferait abandonner.
