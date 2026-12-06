# ViewTasks

Classe `ViewTasks` hérite de `WComponent` · élément `<view-tasks>` · groupe `view-components` · source [`components/view-components/view-tasks.mjs`](../../components/view-components/view-tasks.mjs)

Les tâches de Google Tasks : un bloc par liste montrée (sa palette, `listPalette` ; côte à côte, entre 20 et 30
caractères de large : trois par ligne sur un PC), ses tâches à faire dans l'ordre de Google, les sous-tâches en
retrait ; l'onglet Transverse en premier. Une tâche : une flèche pour la replier (si elle a des sous-tâches), une case
pour la terminer, son titre (un clic : la fenêtre de la tâche), ses notes (Markdown : un lien `[…](#card/<id>)`
ouvre la fiche), son échéance. Le + d'une liste : une nouvelle tâche, en tête de la liste.

```html
<view-tasks></view-tasks>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `tasksReload` | entrée | Les tâches relues. |
| événement | `tasksDone` | entrée | Une case cochée : la tâche terminée (`tasksToComplete`), une tâche récurrente copiée. |
| événement | `tasksFold` | entrée | Une tâche repliée ou dépliée. |
| événement | `tasksEdit` | entrée | La fenêtre d'une tâche (`{list, id}`), ou d'une nouvelle (`{list}`). |
| événement | `tasksEditClosed` | entrée | La fenêtre fermée : la tâche enregistrée, supprimée (après confirmation), ou rien. |
| événement | `tasksDeleteConfirmed` | entrée | La suppression confirmée. |
| événement | `tasksAuthorize` | entrée | Le bouton d'accès : l'autorisation Google Tasks demandée. |
| événement | `googleConnected` | entrée | Connecté : les tâches lues. |
| événement | `tasksLoaded` | sortie | Les listes et les tâches lues. |
| événement | `tasksIndicator` | sortie | L'indicateur mis à jour (après la lecture, une tâche terminée). |
| item | `view-tasks-$-pc-lists` | entrée | Les listes montrées sur PC. |
| item | `view-tasks-$-phone-list` | entrée | La liste montrée sur téléphone. |
| item | `view-tasks-$-folded` | entrée/sortie | Les tâches repliées. |
