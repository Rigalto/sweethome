# SimuParticlesPanel

Classe `SimuParticlesPanel` hérite de `WComponent` · élément `<simu-particles-panel>` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

Le panneau, à droite de la zone (dessous sur téléphone) : les commandes, les simulations mémorisées, les réglages en
direct, la matrice des forces (et sa saisie), le monde, les mesures. Il ne connaît la simulation que par les items et
les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuParticlesState` | entrée | Les mesures, la lecture, le moteur. |
| événement | `simuParticlesPlay` | sortie | Lance la simulation. |
| événement | `simuParticlesPause` | sortie | Arrête la simulation. |
| événement | `simuParticlesStep` | sortie | Une image (et arrête la simulation). |
| événement | `simuParticlesNew` | sortie | De nouvelles positions de départ, mêmes réglages. |
| événement | `simuParticlesRandomForces` | sortie | Une nouvelle matrice des forces, tirée au hasard. |
| événement | `simuParticlesLoad` | sortie | `{value}` : l'emplacement choisi. |
| événement | `simuParticlesSave` | sortie | `{slot, name}`. |
| événement | `simuParticlesClear` | sortie | `{slot}`. |
| item | `simu-particles-*` | entrée/sortie | Les réglages (`PARTICLES_ITEMS`) et les emplacements mémorisés (`simu-particles-slot-1` à `-12`). |
