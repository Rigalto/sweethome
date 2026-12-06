# ViewCardColumns

Classe `ViewCardColumns` hérite de `WComponent` · élément `<view-card-columns>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

Le choix des colonnes de la liste des fiches de la brique courante, ouvert par l'action `cardsColumns` de l'en-tête
de la vue : une case par champ de la liste, appliquée aussitôt. Le choix est gardé par appareil (PC, téléphone) ;
tant que l'utilisateur n'a rien choisi, les colonnes sont celles de la définition (`visible`).

```html
<view-card-columns></view-card-columns>
<view-card-columns lien></view-card-columns>
```

Avec `lien` : les colonnes de la liste des liens d'une fiche (items `view-links-$-…`).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | La brique de la table. |
| événement | `cardsColumnToggled` | entrée | `{name: string}` | Une case cochée ou décochée. |
| item | `view-cards-$-pc-columns` | entrée/sortie |  | Les colonnes affichées sur PC (`view-cards-$-phone-columns` sur téléphone). |
