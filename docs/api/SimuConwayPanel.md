# SimuConwayPanel

Classe `SimuConwayPanel` hérite de `WComponent` · élément `<simu-conway-panel>` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

Le panneau, à droite de la zone de jeu (dessous sur téléphone) : les commandes, les mesures, les motifs, les
paramètres. Il ne connaît la simulation que par les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuConwayState` | entrée | Les mesures, la lecture, le moteur. |
| événement | `simuConwayPlay` | sortie | Lance la lecture. |
| événement | `simuConwayPause` | sortie | Arrête la lecture. |
| événement | `simuConwayStep` | sortie | Une génération (et arrête la lecture). |
| événement | `simuConwayNew` | sortie | Une nouvelle population, tirée au hasard (item `simu-conway-rate`). |
| événement | `simuConwayClear` | sortie | Toutes les cellules mortes. |
| événement | `simuConwayPlace` | sortie | Pose le motif choisi (item `simu-conway-pattern`) au centre. |
| item | `simu-conway-*` | entrée/sortie | Les réglages : `size`, `rate`, `speed`, `engine`, `pattern`. |
