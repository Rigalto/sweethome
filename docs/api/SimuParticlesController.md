# SimuParticlesController

Classe `SimuParticlesController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

Le contrôleur de la vie des particules : les particules (`life`), les réglages (`settings`, lus dans les items), la
lecture ; le moteur, fourni par la zone (`attachEngine`). Créé à l'import du module : la simulation survit quand on
quitte la vue (la lecture s'arrête).

Les réglages en direct (accélération, portée, passes, bords, forces) s'appliquent à la simulation en cours ; la
population et le nombre d'espèces la relancent. Un nouveau nombre d'espèces tire une nouvelle matrice.

| Événement reçu | Effet |
| --- | --- |
| `simuParticlesPlay`, `simuParticlesPause` | lance, arrête la simulation |
| `simuParticlesStep` | une image (et arrête la simulation) |
| `simuParticlesNew` | de nouvelles positions de départ, mêmes réglages |
| `simuParticlesRandomForces` | une nouvelle matrice des forces, tirée au hasard |
| `simuParticlesLoad {value}` | charge la simulation mémorisée de l'emplacement `value` |
| `simuParticlesSave {slot, name}` | mémorise les réglages dans l'emplacement `slot`, sous le nom `name` |
| `simuParticlesClear {slot}` | vide l'emplacement `slot` |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuParticlesState` | sortie | `{playing, count, max, iterations, overlaps, fps, compute, draw, engine, gpuError}`. |
| événement | `simuParticlesDraw` | sortie | Les particules ont changé sans pas de simulation : à redessiner. |
| événement | `simuParticlesRebuild` | sortie | Le moteur a changé : la zone refait son moteur. |

## Méthodes

### get count

La population retenue : celle des réglages, bornée par la taille de la zone.

### wantedEngine()

Le moteurs choisi : toujours le processeur sur téléphone.

### resize(width, height)

La taille de la zone (celle du canvas) : les particules gardent leurs positions, en proportion ; la première fois,
une population est tirée et la simulation lancée.

### attachEngine(engine, gpuError)

Le moteur de la zone, et la raison de ne pas utiliser la carte graphique.

### measured(count)

Les chevauchements mesurés.

### announce()

Annonce l'état.
