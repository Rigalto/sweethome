# SimuEvolutionPanel

Classe `SimuEvolutionPanel` hérite de `WComponent` · élément `<simu-evolution-panel>` · groupe `simu-components` · source [`components/simu-components/simu-evolution.mjs`](../../components/simu-components/simu-evolution.mjs)

Le panneau, à droite de la grille (dessous sur téléphone) : les commandes, les mesures, la courbe, la créature
observée, la sélection, le monde, l'affichage. Il ne connaît la simulation que par les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuEvolutionState` | entrée | L'état (lecture, génération, pas, mesures). |
| événement | `simuEvolutionHistory` | entrée | Les générations terminées : la courbe. |
| événement | `simuEvolutionCreature` | entrée | La créature observée, ou aucune. |
| événement | `simuEvolutionValues` | entrée | Les valeurs du moment de la créature observée (capteurs, neurones, actions). |
| événement | `simuEvolutionPlay` | sortie | Lance (à l'item `simu-evolution-speed` pas par image). |
| événement | `simuEvolutionPause` | sortie | Arrête. |
| événement | `simuEvolutionStep` | sortie | Un pas. |
| événement | `simuEvolutionGeneration` | sortie | Jusqu'à la fin de la génération, aussi vite que possible. |
| événement | `simuEvolutionGenerations` | sortie | `n` générations (item `simu-evolution-generations`), aussi vite que possible. |
| événement | `simuEvolutionNew` | sortie | Une nouvelle population, tirée au hasard. |
| item | `simu-evolution-*` | entrée/sortie | Les réglages (`EVOLUTION_ITEMS`). |
