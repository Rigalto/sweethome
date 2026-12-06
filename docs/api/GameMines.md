# GameMines

Classe `GameMines` hérite de `WComponent` · élément `<game-mines>` · groupe `game-components` · source [`components/game-components/game-mines.mjs`](../../components/game-components/game-mines.mjs)

Le démineur (chemin `#gam/min/table`, mode `mines`) : la grille de la partie (le contrôleur `minesController`), la
barre, l'aide.

- **En-tête** : `<view-title>` avec le niveau et la taille ; les actions : les réglages (l'engrenage, un menu
  `<game-mines-settings>`) et l'aide (`gameHelp`, ou `F1`).
- **Barre** : les bombes restantes (en rouge s'il y a trop de drapeaux), le mode du clic (pioche ou drapeau, deux
  boutons dont l'un est actif), « Nouvelle partie » (pendant une partie commencée, `inProgress` du contrôleur, une
  confirmation : `showConfirm`), le temps (le `stopwatch` du contrôleur, récrit chaque seconde
  par une tâche planifiée).
- **Grille** : un bouton par case, construits à chaque nouvelle grille ; ensuite, seules les cases qui changent sont
  récrites (attribut `v` : la valeur de la case, d'où la couleur). Les cases cachées sont en relief, les cases
  dévoilées à plat, les chiffres de couleurs classiques. Clic : `minesClick` ; clic droit : `minesFlag` (le menu du
  navigateur est retenu). Les boutons ne prennent pas le focus.
- **Taille des cases** : la grille tient dans la vue (largeur et hauteur de la fenêtre), entre 1,3 et 2,3 rem par
  case (variable `--mn-cell`, calculée par le CSS d'après `--mn-width` et `--mn-height`, posées sur la vue).
- **Doigt** : un toucher vaut un clic ; un appui long (450 ms, sans bouger de plus de 10 px) pose ou retire un
  drapeau (`minesFlag`), avec une vibration si le téléphone le permet ; le clic qui suit, quand le doigt se relève,
  est ignoré, et le menu que certains téléphones ouvrent sur un appui long est retenu.
- **Fin** : perdue, la grille tremble ; la bombe qui a explosé est sur fond rouge, les drapeaux justes sur fond
  vert, les drapeaux faux barrés ; un message sous la grille donne le résultat et le temps.
- **Aide** : une fenêtre (`rc-dialog`), un seul texte, remplie à sa première ouverture.

**Téléphone** : les réglages du téléphone (niveaux et limites, `MINES_LEVELS.phone`) ; la grille prend la largeur
de l'écran (cases jusqu'à 2,6 rem) et peut défiler en hauteur ; le titre ne garde que le niveau et la taille ; la
barre est plus compacte, « Nouvelle partie » n'a que son icône ; les actions de l'en-tête sont dans son menu (⋮), sauf l'aide.

Les couleurs sont des variables de la vue (`--mn-…`), de jour et de nuit ; le reste vient de la palette `view`.

```html
<game-mines></game-mines>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `minesStarted` | entrée | Une nouvelle grille : la vue est refaite. |
| événement | `minesCells` | entrée | Des cases changent, et les bombes restantes. |
| événement | `minesEnded` | entrée | La fin de partie : tremblement, message. |
| événement | `minesModeChanged` | entrée | Le mode du clic. |
| événement | `minesTick` | entrée | (interne) Le chronomètre. |
| événement | `minesPress` | entrée | (interne) `{index}` : l'appui long d'un doigt, planifié. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `minesNewAsked` | entrée | Le bouton « Nouvelle partie » : confirmation, s'il y a une partie en cours. |
| événement | `minesNewConfirmed` | entrée | `{value}` : la réponse à la confirmation (`ok` : abandonner). |
| événement | `minesClick` | sortie | `{index}` : un clic sur une case. |
| événement | `minesFlag` | sortie | `{index}` : un clic droit, ou un appui long, sur une case. |
| événement | `minesNew` | sortie | Une nouvelle partie (confirmée s'il le fallait). |
