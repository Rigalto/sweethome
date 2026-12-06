# GameTakuzuSize

Classe `GameTakuzuSize` hérite de `WComponent` · élément `<game-takuzu-size>` · groupe `game-components` · source [`components/game-components/game-takuzu.mjs`](../../components/game-components/game-takuzu.mjs)

Le choix de la taille d'une nouvelle grille, dans le menu d'une action de l'en-tête du jeu « Takuzu » : un
bouton par taille (6, 8, 10, 12) ; un clic émet l'événement de l'attribut `event` avec la taille, et ferme le menu.

```html
<game-takuzu-size event="takuzuGenerate"></game-takuzu-size>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `event` | entrée | `string` | L'événement émis, avec `{size}` : `takuzuNew` ou `takuzuGenerate`. |
| attribut | `path` | entrée | `string` | Le chemin où aller ensuite (la saisie de l'énoncé, pour une grille vide). |
| attribut | `label` | entrée | `string` | Le texte au-dessus des boutons. |
