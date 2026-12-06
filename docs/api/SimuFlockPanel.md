# SimuFlockPanel

Classe `SimuFlockPanel` hérite de `WComponent` · élément `<simu-flock-panel>` · groupe `simu-components` · source [`components/simu-components/simu-flock.mjs`](../../components/simu-components/simu-flock.mjs)

Le panneau, à droite de la zone de vol (dessous sur téléphone) : les commandes, les mesures, les règles, les
voisins, le vol, le monde. Il ne connaît la nuée que par les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFlockState` | entrée | Les mesures, la lecture, l'oiseau suivi. |
| événement | `simuFlockPlay` | sortie | Lance le vol. |
| événement | `simuFlockPause` | sortie | Arrête le vol. |
| événement | `simuFlockStep` | sortie | Un seul pas (et arrête le vol). |
| événement | `simuFlockNew` | sortie | Une nouvelle population. |
| événement | `simuFlockDefaults` | sortie | Tous les réglages à leur valeur par défaut. |
| item | `simu-flock-*` | entrée/sortie | Les réglages (`FLOCK_ITEMS`). |
