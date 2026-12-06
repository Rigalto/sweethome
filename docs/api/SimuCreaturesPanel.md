# SimuCreaturesPanel

Classe `SimuCreaturesPanel` hérite de `WComponent` · élément `<simu-creatures-panel>` · groupe `simu-components` · source [`components/simu-components/simu-creatures.mjs`](../../components/simu-components/simu-creatures.mjs)

Le panneau, à droite de l'image (dessous sur téléphone) : les commandes, les mesures, les réglages. Il ne connaît
la simulation que par les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuCreaturesState` | entrée | La lecture et les mesures. |
| événement | `simuCreaturesPlay` | sortie | Lance la simulation. |
| événement | `simuCreaturesPause` | sortie | Arrête la simulation. |
| événement | `simuCreaturesNew` | sortie | Une nouvelle population, tirée au hasard. |
| item | `simu-creatures-*` | entrée/sortie | Les réglages (`CREATURES_ITEMS`). |
