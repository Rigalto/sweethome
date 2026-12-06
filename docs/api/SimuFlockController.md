# SimuFlockController

Classe `SimuFlockController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-flock.mjs`](../../components/simu-components/simu-flock.mjs)

Le contrôleur de la murmuration : la nuée (`flock`), les réglages (`settings`, lus dans les items), la lecture.
Créé à l'import du module : la nuée survit quand on quitte la vue (la lecture s'arrête).

| Événement reçu | Effet |
| --- | --- |
| `simuFlockPlay`, `simuFlockPause` | lance, arrête le vol |
| `simuFlockStep` | un seul pas (et arrête le vol) |
| `simuFlockNew` | une nouvelle population |
| `simuFlockDefaults` | tous les réglages à leur valeur par défaut |
| `simuFlockFollow {x, y}` | suit l'oiseau le plus proche du point (aucun : n'en suit plus) |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuFlockState` | sortie | `{playing, birds, followed, seen, fps, compute, draw}` : l'état, à chaque mesure ou changement. |
| événement | `simuFlockDraw` | sortie | La nuée a changé sans pas de vol : à redessiner. |

## Méthodes

### resize(width, height)

La taille de la zone de vol (celle du canvas) : la nuée garde ses positions, en proportion ; la première fois,
une population est tirée.

### announce()

Annonce l'état.
