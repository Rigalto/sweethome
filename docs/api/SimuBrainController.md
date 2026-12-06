# SimuBrainController

Classe `SimuBrainController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le contrôleur du réseau de neurones : il garde le laboratoire (`lab`) et les réglages (`settings`, lus dans les
items). Créé à l'import du module (`simuBrainController`) : le réseau survit quand on quitte la vue.

L'apprentissage avance par tranches de 25 ms, l'interface reste fluide ; la progression est annoncée au plus dix
fois par seconde.

| Événement reçu | Effet |
| --- | --- |
| `simuBrainDigit {digit}` | pose le chiffre sur la grille |
| `simuBrainInvert {index}` | inverse un pixel |
| `simuBrainNoise` | inverse des pixels au hasard (item `simu-brain-noise`) |
| `simuBrainTrain` | crée un réseau et lance son apprentissage |
| `simuBrainStop` | arrête l'apprentissage |
| `simuBrainStability` | lance le test de stabilité |
| `simuBrainSpread` | lance le test de répartition |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainGrid` | sortie | La grille, ou la réponse du réseau, a changé. |
| événement | `simuBrainTraining` | sortie | L'apprentissage a commencé, avancé ou fini. |
| événement | `simuBrainTested` | sortie | Un test a donné son résultat (`lab.stability`, `lab.spread`). |
