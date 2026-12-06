# SimuBrainStability

Classe `SimuBrainStability` hérite de `WComponent` · élément `<simu-brain-stability>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le test de stabilité : chaque chiffre est perturbé au hasard, plusieurs fois ; le pourcentage de bonnes réponses,
en tout et pour chaque chiffre.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainTraining` | entrée | Le test n'est possible qu'avec un réseau qui n'apprend pas. |
| événement | `simuBrainTested` | entrée | Le résultat. |
| événement | `simuBrainStability` | sortie | Lance le test de stabilité. |
| item | `simu-brain-noise` | entrée | Le nombre de pixels inversés. |
| item | `simu-brain-stability-tests` | entrée/sortie | Le nombre de tirages pour chaque chiffre. |
