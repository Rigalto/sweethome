# GamePuzzleSettings

Classe `GamePuzzleSettings` hérite de `WComponent` · élément `<game-puzzle-settings>` · groupe `game-components` · source [`components/game-components/game-puzzle.mjs`](../../components/game-components/game-puzzle.mjs)

Les réglages du puzzle, dans le menu de l'engrenage de l'en-tête : un bouton par niveau tout fait (avec sa taille
et son nombre d'images ; le niveau en cours est encadré), puis le niveau personnalisé : lignes, colonnes et nombre
d'images, dans les limites de l'appareil, et « Jouer ». Un clic émet `puzzleSettings` et ferme le menu ; le
contrôleur corrige les valeurs, les écrit dans les items et commence une nouvelle partie si elles changent.

```html
<game-puzzle-settings></game-puzzle-settings>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `puzzleSettings` | sortie | `{level}`, ou `{level: 'custom', rows, columns, images}`. |
