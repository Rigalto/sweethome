# ViewCardsHa

Classe `ViewCardsHa` hérite de `WComponent` · élément `<view-cards-ha>` · groupe `view-components` · source [`components/view-components/view-cards.mjs`](../../components/view-components/view-cards.mjs)

Les valeurs Home Assistant d'un dispositif, sous sa fiche et avant ses liens (`view-cards-card` lui dit la fiche
montrée) : ses grandeurs, formatées et colorées, puis ses autres entités telles quelles (`haValuesHtml`) ; refaites
à chaque changement des valeurs.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `haStatesChanged` | entrée | `{}` | Les valeurs de Home Assistant ont changé. |

## Méthodes

### show(scope, id)

Montre les valeurs d'une fiche.

| Paramètre | Type | Description |
| --- | --- | --- |
| `scope` | string | La table des dispositifs. |
| `id` | string | L'identifiant de la fiche. |
