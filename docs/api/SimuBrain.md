# SimuBrain

Classe `SimuBrain` hérite de `WComponent` · élément `<simu-brain>` · groupe `simu-components` · source [`components/simu-components/simu-brain.mjs`](../../components/simu-components/simu-brain.mjs)

Le réseau de neurones (chemin `#…/bra`, mode `brain`) : l'en-tête et les sept panneaux, sur quatre colonnes
(une seule sur téléphone) : la grille et le clavier ; le résultat et l'apprentissage ; les tests de stabilité et
de répartition ; les paramètres.

L'aide (action `gameHelp` de l'en-tête, ou `F1`) : une fenêtre modale (`rc-dialog`) à trois onglets, le principe,
le mode d'emploi et les paramètres, remplie à sa première ouverture.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `gameHelp` | entrée | Ouvre l'aide. |
