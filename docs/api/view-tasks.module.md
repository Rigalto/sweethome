# view-tasks

Module `view-tasks` · groupe `view-components` · source [`components/view-components/view-tasks.mjs`](../../components/view-components/view-tasks.mjs)

La brique Tâches (`tsk`, univers Bricolage/Électronique pour commencer) : les tâches de Google Tasks, lues et
cochées dans SweetHome. Google Tasks reste la référence : rien n'est gardé, sauf l'état replié des tâches mères.

- **Les listes** (les onglets de Google Tasks) : sur PC, celles cochées (item `view-tasks-$-pc-lists` : leurs
  identifiants, séparés par des espaces ; vide : toutes) ; sur téléphone, une seule (item `view-tasks-$-phone-list` ;
  vide : la première). Le choix : à gauche de l'en-tête sur PC, dans le bandeau de la vue (action `tasksLists`).
- **Les sous-tâches** : une tâche en retrait sous une autre dans Google Tasks (son `parent`) ; une tâche qui en a se
  replie et se déplie (item `view-tasks-$-folded` : les identifiants des tâches repliées, séparés par des espaces ;
  une tâche absente est dépliée ; à chaque lecture, les tâches disparues en sont retirées).
- **Cocher** une tâche la termine dans Google Tasks : ses sous-tâches encore à faire aussi (comme les applications
  de Google) ; la dernière sous-tâche à faire d'une tâche cochée, la tâche mère aussi. Les tâches terminées ne sont
  pas montrées.
- **Récurrence** : `↻ N j` à la fin des notes d'une tâche (réglé dans la fenêtre de la tâche, visible dans Google
  Tasks ; le retirer supprime la récurrence). Cochée dans SweetHome, une telle tâche est copiée aussitôt : même titre,
  mêmes notes, échéance aujourd'hui + N jours, même retrait (sous la même mère), sans sous-tâches.
- **Transverse** : un onglet de plus (`transverse`), les tâches datées de toutes les listes par échéance croissante,
  une barre « Aujourd'hui » entre les tâches en retard (au-dessus) et les autres. 12 lignes au plus
  (`transverseLimited`), mais toujours toutes les tâches en retard et celles d'aujourd'hui, de demain et
  d'après-demain.
- **Ajouter, modifier, supprimer** : le bouton + d'une liste, un clic sur le titre d'une tâche : une fenêtre (titre,
  notes, échéance, récurrence).
- **Indicateur** (action `tasksStats`, et à gauche de l'en-tête) : les tâches terminées par jour (30 derniers jours)
  et par semaine (toutes), en barres (`rc-bar-chart`), d'après le tableur `SweetHome/data/<univers>/tsk/indicateur`
  (onglets `jours` : `Date | Nombre`, une ligne par jour, 0 compris, 40 jours au moins ; `semaines` :
  `Lundi | Total`, toutes les semaines). À chaque lecture, les jours depuis le dernier noté sont comptés dans Google
  Tasks (les tâches terminées, où qu'elles l'aient été) ; les semaines complètes plus vieilles que 40 jours passent
  dans `semaines`. La première fois, tout l'historique de Google Tasks est compté.
- **Relire** (action `tasksReload`, et à gauche de l'en-tête) : les listes et les tâches relues dans Google Tasks.
- **Accès** : l'autorisation Google Tasks (`GOOGLE_TASKS`) est demandée par un bouton de la vue, une fois.

## Exports

| Nom | Type | Description |
| --- | --- | --- |
| `TRANSVERSE` | const | L'onglet Transverse : les tâches datées de toutes les listes (pas une liste de Google). |
| `itemIds` | function | Les identifiants d'un item (séparés par des espaces). |
| `shownLists` | function | Les listes montrées : sur téléphone, une seule (celle de l'item, sinon la première) ; sur PC, celles de l'item (aucune réglée : toutes), dans l'ordre de Google. |
| `parentsOf` | function | Les tâches mères (qui ont des sous-tâches parmi les tâches à faire). |
| `keptFolded` | function | Les tâches repliées encore présentes (une tâche disparue de Google Tasks, terminée ou supprimée, est oubliée). |
| `shownTasks` | function | Les tâches montrées d'une liste : les sous-tâches d'une tâche repliée sont cachées. |
| `tasksToComplete` | function | Les tâches à terminer quand une tâche est cochée : ses sous-tâches à faire, elle-même ; si c'était la dernière sous-tâche à faire de sa mère, la mère aussi (en dernier). |
| `recurrenceOf` | function | La récurrence d'une tâche (`↻ N j` à la fin de ses notes) : N jours ; 0 sans récurrence. |
| `notesWithout` | function | Les notes sans leur récurrence (`↻ N j` retiré). |
| `withRecurrence` | function | Les notes avec une récurrence : `↻ N j` sur une dernière ligne (remplace l'ancienne) ; 0 ou vide : sans. |
| `localDay` | const | Le jour, ici (AAAA-MM-JJ). |
| `addDays` | function | Un jour plus N jours (AAAA-MM-JJ). |
| `isoDay` | function | Une date JJ/MM/AAAA en AAAA-MM-JJ ; `''` pour une date vide ou invalide. |
| `transverseTasks` | function | Les tâches de l'onglet Transverse : celles qui ont une échéance, de toutes les listes, par échéance croissante (à échéance égale, dans l'ordre des listes). |
| `TRANSVERSE_LINES` | const | Les lignes de l'onglet Transverse, au plus (voir `transverseLimited`). |
| `TRANSVERSE_DAYS` | const | Les jours de l'onglet Transverse toujours montrés, aujourd'hui compris. |
| `transverseLimited` | function | Les tâches montrées dans l'onglet Transverse : toujours celles en retard et celles des `days` prochains jours (aujourd'hui compris), même au-delà de `lines` lignes ; puis les suivantes, jusqu'à `lines` lignes. |
| `frenchDue` | function | Une échéance en JJ/MM/AAAA ; `''` sans échéance. |
| `KEPT_DAYS` | const | Les jours gardés dans l'onglet `jours` ; au-delà, les semaines complètes passent dans `semaines`. |
| `mondayOf` | function | Le lundi de la semaine d'un jour (AAAA-MM-JJ). |
| `countByDay` | function | Les tâches terminées comptées par jour, ici (le jour local de leur `completed`). |
| `updatedIndicator` | function | L'indicateur mis à jour : les jours de `from` à `today` comptés (0 sans tâche terminée ; un jour déjà noté est recompté), puis les semaines complètes plus vieilles que `KEPT_DAYS` jours additionnées dans les semaines (et retirées des jours). |
| `dayBars` | function | Les barres des 30 derniers jours (jusqu'à aujourd'hui) : le numéro du jour sous chaque lundi, le mois au 1er du mois. |
| `weekBars` | function | Les barres des semaines : celles de l'onglet `semaines`, puis celles des jours encore gardés (la semaine en cours comprise), de la première à la dernière, sans trou ; la première semaine de chaque mois marquée (le mois, l'année en janvier et à la première barre). |
| `indicatorTotals` | function | Les totaux montrés au-dessus des barres : aujourd'hui, les 7 et les 30 derniers jours. |
| `listPalette` | function | La palette d'une liste : `tasks-<n>`, d'après son identifiant (stable). |

## Détails

### itemIds()

Les identifiants d'un item (séparés par des espaces).

| Paramètre | Type | Description |
| --- | --- | --- |
| `value` | string | La valeur de l'item. |

**Renvoie** `string[]` 

### shownLists()

Les listes montrées : sur téléphone, une seule (celle de l'item, sinon la première) ; sur PC, celles de l'item
(aucune réglée : toutes), dans l'ordre de Google.

| Paramètre | Type | Description |
| --- | --- | --- |
| `lists` | {id: string}[] | Les listes de Google Tasks. |
| `choice` | {phone: boolean, pc?: string, single?: string} | Le mode, les items. |

**Renvoie** `{id: string}[]` 

### parentsOf()

Les tâches mères (qui ont des sous-tâches parmi les tâches à faire).

| Paramètre | Type | Description |
| --- | --- | --- |
| `tasks` | {parent?: string}[] | Les tâches. |

**Renvoie** `Set<string>` 

### keptFolded()

Les tâches repliées encore présentes (une tâche disparue de Google Tasks, terminée ou supprimée, est oubliée).

| Paramètre | Type | Description |
| --- | --- | --- |
| `folded` | string[] | Les identifiants repliés (l'item). |
| `tasks` | {id: string}[] | Toutes les tâches lues. |

**Renvoie** `string[]` 

### shownTasks()

Les tâches montrées d'une liste : les sous-tâches d'une tâche repliée sont cachées.

| Paramètre | Type | Description |
| --- | --- | --- |
| `tasks` | {id: string, parent?: string}[] | Les tâches de la liste, dans l'ordre de Google. |
| `folded` | Set<string> | Les tâches repliées. |

**Renvoie** `object[]` 

### tasksToComplete()

Les tâches à terminer quand une tâche est cochée : ses sous-tâches à faire, elle-même ; si c'était la dernière
sous-tâche à faire de sa mère, la mère aussi (en dernier).

| Paramètre | Type | Description |
| --- | --- | --- |
| `tasks` | {id: string, parent?: string}[] | Les tâches à faire de la liste. |
| `id` | string | La tâche cochée. |

**Renvoie** `string[]` Les identifiants, dans l'ordre où les terminer.

### recurrenceOf()

La récurrence d'une tâche (`↻ N j` à la fin de ses notes) : N jours ; 0 sans récurrence.

| Paramètre | Type | Description |
| --- | --- | --- |
| `notes` | string | Les notes. |

**Renvoie** `number` 

### notesWithout()

Les notes sans leur récurrence (`↻ N j` retiré).

| Paramètre | Type | Description |
| --- | --- | --- |
| `notes` | string | Les notes. |

**Renvoie** `string` 

### withRecurrence()

Les notes avec une récurrence : `↻ N j` sur une dernière ligne (remplace l'ancienne) ; 0 ou vide : sans.

| Paramètre | Type | Description |
| --- | --- | --- |
| `notes` | string | Les notes (avec ou sans récurrence). |
| `days` | number | Les jours. |

**Renvoie** `string` 

### localDay

Le jour, ici (AAAA-MM-JJ).

| Paramètre | Type | Description |
| --- | --- | --- |
| `now` | Date | (tests) Le moment. |

**Renvoie** `string` 

### addDays()

Un jour plus N jours (AAAA-MM-JJ).

| Paramètre | Type | Description |
| --- | --- | --- |
| `day` | string | Le jour. |
| `days` | number | Les jours ajoutés. |

**Renvoie** `string` 

### isoDay()

Une date JJ/MM/AAAA en AAAA-MM-JJ ; `''` pour une date vide ou invalide.

| Paramètre | Type | Description |
| --- | --- | --- |
| `text` | string | La date saisie. |

**Renvoie** `string` 

### transverseTasks()

Les tâches de l'onglet Transverse : celles qui ont une échéance, de toutes les listes, par échéance croissante (à
échéance égale, dans l'ordre des listes).

| Paramètre | Type | Description |
| --- | --- | --- |
| `lists` | {id: string, title: string}[] | Les listes de Google. |
| `tasks` | Map<string, object[]> | Les tâches à faire, par liste. |

**Renvoie** `{task: object, list: {id: string, title: string}}[]` 

### transverseLimited()

Les tâches montrées dans l'onglet Transverse : toujours celles en retard et celles des `days` prochains jours
(aujourd'hui compris), même au-delà de `lines` lignes ; puis les suivantes, jusqu'à `lines` lignes.

| Paramètre | Type | Description |
| --- | --- | --- |
| `entries` | {task: object, list: object}[] | Les tâches datées, par échéance croissante (`transverseTasks`). |
| `today` | string | Aujourd'hui (AAAA-MM-JJ). |
| `lines` | number | Les lignes au plus. |
| `days` | number | Les jours toujours montrés. |

**Renvoie** `{task: object, list: object}[]` 

### frenchDue()

Une échéance en JJ/MM/AAAA ; `''` sans échéance.

| Paramètre | Type | Description |
| --- | --- | --- |
| `task` | {due?: string} | La tâche. |

**Renvoie** `string` 

### mondayOf()

Le lundi de la semaine d'un jour (AAAA-MM-JJ).

| Paramètre | Type | Description |
| --- | --- | --- |
| `day` | string | Le jour. |

**Renvoie** `string` 

### countByDay()

Les tâches terminées comptées par jour, ici (le jour local de leur `completed`).

| Paramètre | Type | Description |
| --- | --- | --- |
| `tasks` | {completed?: string}[] | Les tâches terminées. |

**Renvoie** `Map<string, number>` 

### updatedIndicator()

L'indicateur mis à jour : les jours de `from` à `today` comptés (0 sans tâche terminée ; un jour déjà noté est
recompté), puis les semaines complètes plus vieilles que `KEPT_DAYS` jours additionnées dans les semaines (et
retirées des jours).

| Paramètre | Type | Description |
| --- | --- | --- |
| `indicator` | {days: Map<string, number>, weeks: Map<string, number>} | Les jours, les semaines (par lundi). |
| `counts` | Map<string, number> | Les tâches terminées par jour (`countByDay`), depuis `from`. |
| `period` | {from: string, today: string} | Le premier jour compté, aujourd'hui. |

**Renvoie** `{days: Map<string, number>, weeks: Map<string, number>}` De nouvelles tables.

### dayBars()

Les barres des 30 derniers jours (jusqu'à aujourd'hui) : le numéro du jour sous chaque lundi, le mois au 1er du mois.

| Paramètre | Type | Description |
| --- | --- | --- |
| `days` | Map<string, number> | Les jours. |
| `today` | string | Aujourd'hui. |

**Renvoie** `{value: number, label: string, title: string, mark?: string}[]` 

### weekBars()

Les barres des semaines : celles de l'onglet `semaines`, puis celles des jours encore gardés (la semaine en cours
comprise), de la première à la dernière, sans trou ; la première semaine de chaque mois marquée (le mois, l'année
en janvier et à la première barre).

| Paramètre | Type | Description |
| --- | --- | --- |
| `indicator` | {days: Map<string, number>, weeks: Map<string, number>} | Les jours, les semaines. |

**Renvoie** `{value: number, label: string, title: string, mark?: string}[]` 

### indicatorTotals()

Les totaux montrés au-dessus des barres : aujourd'hui, les 7 et les 30 derniers jours.

| Paramètre | Type | Description |
| --- | --- | --- |
| `days` | Map<string, number> | Les jours. |
| `today` | string | Aujourd'hui. |

**Renvoie** `{today: number, week: number, month: number}` 

### listPalette()

La palette d'une liste : `tasks-<n>`, d'après son identifiant (stable).

| Paramètre | Type | Description |
| --- | --- | --- |
| `id` | string | L'identifiant de la liste. |

**Renvoie** `string` 
