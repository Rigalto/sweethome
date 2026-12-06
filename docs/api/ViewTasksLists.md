# ViewTasksLists

Classe `ViewTasksLists` hérite de `WComponent` · élément `<view-tasks-lists>` · groupe `view-components` · source [`components/view-components/view-tasks.mjs`](../../components/view-components/view-tasks.mjs)

Le choix des listes montrées : des cases sur PC (item `view-tasks-$-pc-lists`), des boutons radio sur téléphone
(item `view-tasks-$-phone-list`). Dans le bandeau de la vue (action `tasksLists`) et à gauche de l'en-tête (PC).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `tasksLoaded` | entrée | Les listes lues. |
| événement | `tasksListToggle` | entrée | (PC) Une case cliquée : l'item suit. |
| item | `view-tasks-$-pc-lists` | entrée/sortie | Les listes montrées sur PC. |
| item | `view-tasks-$-phone-list` | entrée/sortie | La liste montrée sur téléphone. |
