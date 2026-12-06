# SimuEvolutionBoard

Classe `SimuEvolutionBoard` hérite de `WComponent` · élément `<simu-evolution-board>` · groupe `simu-components` · source [`components/simu-components/simu-evolution.mjs`](../../components/simu-components/simu-evolution.mjs)

La grille : un canvas (cases, zone qui sauve, barrières, phéromones, créatures), redessiné à chaque image tant que
la simulation tourne ; un clic sur une créature l'observe. Elle fait aussi avancer le calcul (`tick`) : quitter la
vue arrête la simulation.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuEvolutionDraw` | entrée | Redessiner. |
| événement | `simuEvolutionState` | entrée | La lecture : l'animation tourne. |
| événement | `simuEvolutionSelect` | sortie | `{x, y}` : la case cliquée. |
