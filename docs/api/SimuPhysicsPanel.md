# SimuPhysicsPanel

Classe `SimuPhysicsPanel` hérite de `WComponent` · élément `<simu-physics-panel>` · groupe `simu-components` · source [`components/simu-components/simu-physics.mjs`](../../components/simu-components/simu-physics.mjs)

Le panneau, à droite de la zone (dessous sur téléphone) : les commandes, le choix de la simulation, ses réglages
(seuls ceux de la simulation choisie sont visibles), les mesures. Il ne connaît les particules que par les items
et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuPhysicsState` | entrée | Les mesures, la lecture, la particule suivie. |
| événement | `simuPhysicsPlay` | sortie | Lance la simulation. |
| événement | `simuPhysicsPause` | sortie | Arrête la simulation. |
| événement | `simuPhysicsStep` | sortie | Un seul pas (et arrête la simulation). |
| événement | `simuPhysicsNew` | sortie | Une nouvelle population. |
| événement | `simuPhysicsDefaults` | sortie | Les réglages de la simulation choisie à leur valeur par défaut. |
| item | `simu-physics-*` | entrée/sortie | Les réglages (`PHYSICS_ITEMS`). |
