# SimuCollapseBoard

Classe `SimuCollapseBoard` hérite de `WComponent` · élément `<simu-collapse-board>` · groupe `simu-components` · source [`components/simu-components/simu-collapse.mjs`](../../components/simu-components/simu-collapse.mjs)

L'image : un SVG à la taille de la place disponible, aux tuiles carrées (une `<use>` par case, vers les tuiles du
lot dans `<defs>`), mis à jour case par case.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuCollapseLayout` | entrée | Refaire l'image. |
| événement | `simuCollapseState` | entrée | La construction : l'animation tourne. |
