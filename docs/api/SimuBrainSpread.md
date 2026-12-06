# SimuBrainSpread

Classe `SimuBrainSpread` hérite de `WComponent` · élément `<simu-brain-spread>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le test de répartition : une grille tirée au hasard, dont un pixel change à chaque pas ; combien de fois chaque
chiffre est reconnu.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainTraining` | entrée | Le test n'est possible qu'avec un réseau qui n'apprend pas. |
| événement | `simuBrainTested` | entrée | Le résultat. |
| événement | `simuBrainSpread` | sortie | Lance le test de répartition. |
| item | `simu-brain-spread-tests` | entrée/sortie | Le nombre de pas. |
