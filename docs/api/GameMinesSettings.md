# GameMinesSettings

Classe `GameMinesSettings` hérite de `WComponent` · élément `<game-mines-settings>` · groupe `game-components` · source [`components/game-components/game-mines.mjs`](../../components/game-components/game-mines.mjs)

Les réglages du démineur, dans le menu de l'engrenage de l'en-tête : un bouton par niveau tout fait (avec sa taille
et ses bombes ; le niveau en cours est encadré), puis le niveau personnalisé : largeur, hauteur et nombre de bombes,
dans les limites de l'appareil, et « Jouer ». Un clic émet `minesSettings` et ferme le menu ; le contrôleur corrige
les valeurs, les écrit dans les items et commence une nouvelle partie si la taille ou les bombes changent.

```html
<game-mines-settings></game-mines-settings>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `minesSettings` | sortie | `{level}`, ou `{level: 'custom', width, height, bombs}`. |
