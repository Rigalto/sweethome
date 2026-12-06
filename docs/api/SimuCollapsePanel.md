# SimuCollapsePanel

Classe `SimuCollapsePanel` hérite de `WComponent` · élément `<simu-collapse-panel>` · groupe `simu-components` · source [`components/simu-components/simu-collapse.mjs`](../../components/simu-components/simu-collapse.mjs)

Le panneau, à droite de l'image (dessous sur téléphone) : les commandes, la progression, le lot de tuiles (et ses
types gardés), les paramètres. Il ne connaît la simulation que par les items et les événements.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `simuCollapseState` | entrée | La progression. |
| événement | `simuCollapsePlay` | sortie | Poursuit (ou recommence elle est finie), arrête la construction. |
| événement | `simuCollapsePause` | sortie | Si elle est finie), arrête la construction. |
| événement | `simuCollapseStep` | sortie | Un seul pas (et arrête la construction). |
| événement | `simuCollapseNew` | sortie | Une nouvelle image, construite aussitôt. |
| événement | `simuCollapseClear` | sortie | Vide entièrement la grille. |
| événement | `simuCollapseCopy` | sortie | Copie l'image (un fichier SVG) dans le presse-papiers. |
| item | `simu-collapse-*` | entrée/sortie | Les réglages (`COLLAPSE_ITEMS`) et les types gardés de chaque lot (`simu-collapse-types-<lot>`). |
