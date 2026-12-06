# SimuBrainParam

Classe `SimuBrainParam` hérite de `WComponent` · élément `<simu-brain-param>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Les paramètres : la perturbation, l'apprentissage (passages, erreur visée), la structure du réseau (couches
cachées et leurs neurones). La structure sert au prochain apprentissage.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| item | `simu-brain-*` | entrée/sortie | Les réglages : `noise`, `iterations`, `error`, `layers`, `neurons-1` (`-2`, `-3`). |
