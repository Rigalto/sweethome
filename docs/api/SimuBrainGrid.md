# SimuBrainGrid

Classe `SimuBrainGrid` hérite de `WComponent` · élément `<simu-brain-grid>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

La grille d'entrée : un clic sur un pixel l'inverse.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainGrid` | entrée | La grille a changé. |
| événement | `simuBrainInvert` | sortie | `{index}` : le pixel cliqué. |
