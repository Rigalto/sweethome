# ViewPlansPlantation

Classe `ViewPlansPlantation` hérite de `WComponent` · élément `<view-plans-plantation>` · groupe `view-components` · source [`components/view-components/view-plans.mjs`](../../components/view-components/view-plans.mjs)

Le plan des plantations (brique `pli`, mode `plantation`) : calculé (`plantationSvg`) à partir des plantations de la
brique `plt` du même univers (l'univers de la route), redessiné à chaque changement de leur table (`cardsChanged`,
`fieldsChanged`) et des cases du filtre.

- **Filtre** (action `plansLayers` du bandeau de la vue) : les balcons montrés (le plan se resserre sur eux) et la
  grille, avec l'échelle sous le bandeau.
- **Marque** : `#<univers>/pli/<étiquette>` (l'icône du centre d'une plantation) : le pot en jaune, bordé de rouge ;
  son balcon est montré même s'il est filtré ; la vue défile jusqu'à lui. `#<univers>/pli/plan` (l'icône de la
  brique) : aucun pot marqué.
- **Survol** : la bulle du pot (étiquette, plante, nature, note) ; **clic** : la fiche de la plantation.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée | `{scope: string, terms: string[]}` | La route : l'univers, l'étiquette du pot marqué. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Une table a changé : celle des plantations, le plan est redessiné. |
| événement | `fieldsChanged` | entrée | `{table: string}` | Un champ a changé (sur place) : idem. |
| item | `view-plans-$-loggia` | entrée |  | Un balcon montré (un item par balcon, voir `plansItem`). |
| item | `view-plans-$-grid` | entrée |  | La grille montrée. |
