# SimuBrainKeyboard

Classe `SimuBrainKeyboard` hérite de `WComponent` · élément `<simu-brain-keyboard>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le clavier : un chiffre pose son dessin sur la grille ; « Aléa » inverse quelques pixels au hasard.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuBrainDigit` | sortie | `{digit}`. |
| événement | `simuBrainNoise` | sortie | Inverse des pixels au hasard (item `simu-brain-noise`). |
| item | `simu-brain-noise` | entrée | Le nombre de pixels inversés (dans le titre du bouton). |
