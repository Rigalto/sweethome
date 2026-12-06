# NavigationHistory

Classe `NavigationHistory` hérite de `WController` · groupe `mod-components` · source [`components/mod-components/mod-navigation.mjs`](../../components/mod-components/mod-navigation.mjs)

L'historique des pages vues, pour le module « Navigation » : les dix dernières pages, de la plus récente à la plus
ancienne. Une page déjà dans la liste remonte en tête ; une page affichée exactement comme une autre (même libellé,
hors pages de fiches, dont l'étiquette peut changer) la remplace : `Pot/Plan` pour `#pot/pli/plan` et pour
`#pot/pli/<étiquette>` ; au-delà de dix, la plus ancienne sort.

Le contrôleur est créé à l'import du module : il suit les pages dès le démarrage de l'application, que le module soit
affiché ou non. L'historique est gardé dans la session de Ricochet (`session`, `sessionStorage`) : il survit à un
rechargement de la page, un nouvel onglet commence vide.

Une page est retenue à chaque route (`routeChanged`), sauf les pages de création, de duplication et de modification
d'une fiche. Une fiche (mode `cards-card`) est une page comme une autre : son étiquette vient de la vue de la fiche
(`cardLabel`). Elle a l'icône de sa brique, un libellé court (`Dom/Notes`, `Dom/Note/<étiquette de la fiche>`) et un
titre (l'infobulle).

**Étiquette des fiches** : elle arrive par l'événement `cardLabel {entid, label}`, qui met à jour toutes les pages de
cette fiche (aussi après un renommage) ; la vue des fiches l'émet à l'affichage d'une fiche.

Les événements émis disent exactement ce qui change, pour que le module ne touche qu'une ligne : la page qui arrive
en tête (avec son libellé et son titre), ou le libellé et le titre d'une page.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Une page de plus. |
| événement | `cardLabel` | entrée | L'étiquette d'une fiche. |
| événement | `navigationPageAdded` | sortie | `{page: {brick, path, label, title}, replaced}` : la page arrive en tête de la liste (si elle y était déjà, elle y remonte ; au-delà de dix, la dernière sort) ; `replaced` : le chemin de la page de même libellé qu'elle remplace, s'il y en a une. |
| événement | `navigationPageLabel` | sortie | `{path, label, title}` : le libellé et le titre d'une page changent. |
