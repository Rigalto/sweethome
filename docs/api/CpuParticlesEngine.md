# CpuParticlesEngine

Classe `CpuParticlesEngine` · groupe `simu-components` · source [`components/simu-components/simu-particles.mjs`](../../components/simu-components/simu-particles.mjs)

Le moteur du processeur : les passes par `ParticleLife`, le dessin des disques sur un canvas 2D net.

L'interface des deux moteurs : `load(life)`, `setMatrix(matrix)`, `configure(settings)`, `step(count, settings)`,
`resize(width, height)`, `draw()`, `read()`, `overlaps()`, `release()`.

## Méthodes

### constructor(canvas)

| Paramètre | Type | Description |
| --- | --- | --- |
| `canvas` | HTMLCanvasElement | Le canvas (neuf : un canvas ne change pas de type de contexte). |
