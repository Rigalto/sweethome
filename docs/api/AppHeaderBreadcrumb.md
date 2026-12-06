# AppHeaderBreadcrumb

Classe `AppHeaderBreadcrumb` hérite de `WComponent` · élément `<app-header-breadcrumb>` · groupe `app-components` · source [`components/app-components/app-header-center.mjs`](../../components/app-components/app-header-center.mjs)

Le chemin de fer de l'en-tête : où l'on est dans l'arborescence, chaque étape ramenant à son niveau.

| Étape | Affichée | Un clic affiche |
| --- | --- | --- |
| icône de SweetHome | toujours | la liste des univers, sous le nom de l'application |
| univers | toujours | la page par défaut de l'univers |
| brique | toujours | la table de la brique |
| fiche, avec son identifiant | sur une fiche | la fiche |
| liens | sur les liens d'une fiche | la fiche |
| groupes | sur les groupes | la liste des groupes |
| action | création, duplication, modification | (rien) |

Sur téléphone (`displayMode` de Ricochet), la rangée des briques n'est pas affichée : l'univers est une icône qui
ouvre la liste des briques (`<app-header-brick list>`), et le chemin de fer commence par les deux listes.

L'affichage est celui de `rc-breadcrumb` de Ricochet : quand la place manque, les libellés disparaissent un à un
depuis le début, les icônes restent. La liste des univers est un `rc-dropdown` : elle se ferme sur un clic dehors,
sur `Escape` et après le choix d'un univers. Les clics passent par les actions `data-*` de Ricochet (`data-path`).

```html
<app-header-breadcrumb></app-header-breadcrumb>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Le chemin a changé : les étapes suivent. |
