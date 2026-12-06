# SimuPhysicsController

Classe `SimuPhysicsController` hérite de `WController` · groupe `simu-components` · source [`components/simu-components/simu-physics.mjs`](../../components/simu-components/simu-physics.mjs)

Le contrôleur de la physique : les particules (`physics`), les réglages de la simulation choisie (`settings`, lus
dans les items), la lecture. Créé à l'import du module : les particules survivent quand on quitte la vue (la
lecture s'arrête). Changer de simulation, de population, de nombre de couleurs ou de taille tire une nouvelle
population.

| Événement reçu | Effet |
| --- | --- |
| `simuPhysicsPlay`, `simuPhysicsPause` | lance, arrête la simulation |
| `simuPhysicsStep` | un seul pas (et arrête la simulation) |
| `simuPhysicsNew` | une nouvelle population |
| `simuPhysicsDefaults` | les réglages de la simulation choisie à leur valeur par défaut |
| `simuPhysicsFollow {x, y}` | suit la particule la plus proche du point (aucune : n'en suit plus) |

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuPhysicsState` | sortie | `{playing, mode, particles, energy, followed, fps, compute, draw}` : l'état, à chaque mesure ou changement (`followed` : `null`, ou `{index, radius, speed, seen}`). |
| événement | `simuPhysicsDraw` | sortie | `{clear}` : les particules ont changé sans pas : à redessiner (`clear` : effacer les traînées). |

## Méthodes

### resize(width, height)

La taille de la zone (celle du canvas) : les particules gardent leurs positions, en proportion ; la première
fois, une population est tirée.

### announce()

Annonce l'état.
