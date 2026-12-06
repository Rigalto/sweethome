# ModEpoc

Classe `ModEpoc` hérite de `WComponent` · élément `<mod-epoc>` · groupe `mod-components` · source [`components/mod-components/mod-epoc.mjs`](../../components/mod-components/mod-epoc.mjs)

Le module « Epoc » : un nombre converti en instant (epoc en secondes ou en millisecondes, « quarter » des données
historisées) ou en durée (en secondes ou en millisecondes, le temps depuis la mise sous tension par exemple).

- **Conversion** : une liste ; le choix est l'item `modepoc-conversion-$`, propre à chaque brique.
- **Nombre** : un entier positif ; il est gardé dans la session de Ricochet (`mod-epoc`, un nombre par brique, comme
  la conversion : un nombre n'a de sens qu'avec son unité) ; il survit à un rechargement de la page.
- **Résultat** : un instant en heure locale (avec sa valeur UTC dessous), ou une durée en toutes lettres (avec son
  écriture courte) ; l'icône de droite le copie (`data-paste`).
- **Maintenant** : un bouton de l'en-tête du module met l'instant présent dans le nombre, dans l'unité de la
  conversion (masqué pour une durée).

Seuls les nœuds qui changent sont réécrits.

```html
<mod-container header="Epoc" module="epoc" content="mod-epoc"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modEpocValue` | entrée | `{value}` : le nombre tapé, valide. |
| événement | `modEpocNow` | entrée | L'instant présent. |
| événement | `routeChanged` | entrée | La brique : son nombre. |
| item | `modepoc-conversion-$` | entrée | La conversion : `epoc`, `epocms`, `quarter`, `time`, `timems`. |
