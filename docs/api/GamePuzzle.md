# GamePuzzle

Classe `GamePuzzle` hérite de `WComponent` · élément `<game-puzzle>` · groupe `game-components` · source [`components/game-components/game-puzzle.mjs`](../../components/game-components/game-puzzle.mjs)

Le puzzle d'images (chemin `#gam/puz/table`, mode `puzzle`) : la grille de la partie (le contrôleur
`puzzleController`), la barre, l'aide.

- **En-tête** : `<view-title>` avec le niveau, la taille et le nombre d'images ; les actions : les réglages
  (l'engrenage, un menu `<game-puzzle-settings>`) et l'aide (`gameHelp`, ou `F1`).
- **Barre** : le talon (le dos d'une carte et le nombre de cartes), les images qui restent à faire, « Nouvelle
  partie », le temps (le `stopwatch` du contrôleur, récrit chaque seconde par une tâche planifiée ; à la fin, celui
  du message).
- **Grille** : un élément par morceau, gardé tant que le morceau est sur la grille ; sa case est donnée par les
  variables `--r` et `--c`, et il y glisse (propriété `translate`, avec une transition). Le fond est l'image entière
  (`background-size: 200% 200%`), décalée selon le quart du morceau. Les côtés soudés (attributs `jt`, `jr`, `jb`,
  `jl`, d'après `board.sides`) n'ont pas de bordure, et un coin n'est arrondi que si ses deux côtés sont libres.
- **Glisser-déposer** (événements du pointeur, souris ou doigt) : le groupe soudé du morceau pris suit le pointeur ;
  les cases visées sont entourées (en rouge hors de la grille) ; au relâchement, `puzzleMove`. Refusé, le groupe
  revient et tremble.
- **Animations** des étapes d'un déplacement accepté, l'une après l'autre : chaque étape anime, puis planifie la
  suivante (`schedule('puzzleStep')`) : les morceaux glissent (`MOVE_TIME`) ; l'image faite remplace ses quatre
  morceaux par l'image entière (son fichier, sans bordure ni joint, à sa taille d'origine de 320 × 480 pixels
  sauf écran trop petit), qui va au milieu de l'écran (`ZOOM_TIME`), y
  reste `SHOW_TIME` (une seconde) et s'efface (`FADE_TIME`) — un clic sur elle passe à la suite ; les cartes du
  talon arrivent dans les cases libérées. Pendant ce temps, la grille ne prend pas de nouveau glisser (attribut
  `busy`), et les bordures suivent les morceaux à l'écran (le modèle est déjà plus loin).
- **Nouvelle partie** (`puzzleNewAsked`) : pendant une partie commencée (`inProgress`), une confirmation
  (`showConfirm`) : l'abandon compte comme un échec ; sinon, tout de suite. **Mélanger** : `puzzleShuffle`, inactif
  quand la partie est gagnée.
- **Fin** : un message sous la grille, le temps et les déplacements.
- **Aide** : une fenêtre (`rc-dialog`), un seul texte, remplie à sa première ouverture.

**Téléphone** : les réglages du téléphone (niveaux et limites, `PUZZLE_LEVELS.phone`) ; la grille tient dans la
largeur et la hauteur de l'écran (pas de défilement pendant un glisser au doigt : `touch-action: none`) ; le groupe
pris grossit un peu ; la barre est plus compacte, « Nouvelle partie » n'a que son icône ; le titre ne garde que le
niveau et la taille ; les réglages sont dans le menu de l'en-tête (⋮), l'aide reste visible.

Les couleurs sont des variables de la vue (`--pz-…`), de jour et de nuit ; le reste vient de la palette `view`.

```html
<game-puzzle></game-puzzle>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `puzzleStarted` | entrée | Une nouvelle partie : la vue est refaite. |
| événement | `puzzleMoved` | entrée | Un déplacement accepté : ses étapes sont animées. |
| événement | `puzzleRefused` | entrée | Un déplacement refusé : le groupe revient et tremble. |
| événement | `puzzleEnded` | entrée | La fin de partie : le message. |
| événement | `puzzleTick` | entrée | (interne) Le chronomètre. |
| événement | `puzzleStep` | entrée | (interne) L'étape suivante d'une animation, planifiée. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `puzzleNewAsked` | entrée | Le bouton « Nouvelle partie » : confirmation, s'il y a une partie en cours. |
| événement | `puzzleNewConfirmed` | entrée | `{value}` : la réponse à la confirmation (`ok` : abandonner). |
| événement | `puzzleMove` | sortie | `{from, to}` : un groupe déposé. |
| événement | `puzzleNew` | sortie | Une nouvelle partie (confirmée s'il le fallait). |
| événement | `puzzleShuffle` | sortie | Le bouton « Mélanger ». |
