# SimuBrainTraining

Classe `SimuBrainTraining` hérite de `WComponent` · élément `<simu-brain-training>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

L'apprentissage : le bouton qui crée le réseau et le fait apprendre (ou l'arrête), la progression, l'erreur et la
structure du réseau.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainTraining` | entrée | L'apprentissage a commencé, avancé ou fini. |
| événement | `simuBrainTrain` | sortie | Crée un réseau et lance son apprentissage. |
| événement | `simuBrainStop` | sortie | Arrête l'apprentissage. |
