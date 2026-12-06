# SimuConway

Classe `SimuConway` hérite de `WComponent` · élément `<simu-conway>` · groupe `simu-components` · source [`components/simu-components/simu-conway.mjs`](../../components/simu-components/simu-conway.mjs)

Le jeu de la vie (chemin `#…/gol`, mode `conway`) : l'en-tête, la zone de jeu et, à sa droite (dessous sur
téléphone), le panneau.

L'aide (action `gameHelp` de l'en-tête, ou `F1`) : une fenêtre modale (`rc-dialog`) à deux onglets, le principe et
le mode d'emploi, remplie à sa première ouverture.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `gameHelp` | entrée | Ouvre l'aide. |
