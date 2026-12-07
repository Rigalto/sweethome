# ViewTitle

Classe `ViewTitle` hérite de `WComponent` · élément `<view-title>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

L'en-tête d'une vue : l'icône de la brique, le titre, le nombre de lignes affichées sur le total, et les actions de
la vue à droite. Il est dans la palette `view` de Ricochet, nuance `deep` : il suit le jour et la nuit.

| Attribut | Rôle |
| --- | --- |
| `brick` | la brique dont l'icône est affichée ; par défaut, celle de la route |
| `label` | le titre ; par défaut, celui de la brique (`paramText.viewUpperSingularLong`) |
| `displayed`, `total` | le compteur « (affichées/total) », affiché quand les deux sont donnés |
| `actions` | les noms des actions, séparés par des espaces : voir `viewActions` dans `com-param-brick.mjs` |
| `disabled` | toutes les actions inactives (la vue charge ses données, par exemple) |

Une action est affichée si sa fonction `visible({route, items, phone})` le permet, inactive si sa fonction
`disabled({route, items, phone})` le dit (le bouton de la page courante, par exemple) ; l'en-tête refait ses boutons quand la
route ou un item dont elles dépendent change. Ses clics passent par les actions `data-*` de Ricochet ; une action
avec `content` ouvre ce composant dans un menu déroulant.

Sur téléphone (`displayMode` de Ricochet), les actions sont dans un menu (⋮), chacune avec son titre, sauf les
actions épinglées (`pinned: true`, un changement de mode de la vue par exemple), qui restent visibles à gauche du menu ; le titre de
la vue est coupé (…) quand la place manque. Les actions ne sont pas imprimées.

Une vue place son en-tête et son contenu dans un cadre `<div class="view-frame" palette="view">` (la palette des
tables `rc-table` de Ricochet, qui prennent les coins arrondis du cadre) : une seule ombre pour les deux,
les mêmes coins arrondis (le contenu ne porte pas d'ombre). La police est celle de la palette `view`.

```html
<div class="view-frame" palette="view">
  <view-title brick="tml"></view-title>
  <table class="rc-table rc-table-grid rc-table-striped">…</table>
</div>
<view-title actions="columns filter enums"></view-title>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `brick` | entrée | `string` | Brique de l'icône. |
| attribut | `icon` | entrée | `string` | Icône, à la place de celle de la brique. |
| attribut | `label` | entrée | `string` | Titre. |
| attribut | `displayed` | entrée | `number` | Nombre de lignes affichées. |
| attribut | `total` | entrée | `number` | Nombre total de lignes. |
| attribut | `actions` | entrée | `string` | Noms des actions. |
| attribut | `disabled` | entrée | `boolean` | Toutes les actions inactives. |
| événement | `routeChanged` | entrée |  | La brique et les actions visibles en dépendent. |
