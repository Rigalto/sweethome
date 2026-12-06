# ViewCardEnums

Classe `ViewCardEnums` hérite de `WComponent` · élément `<view-card-enums>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

La gestion des valeurs des énumérés de la brique courante, ouverte par l'action `cardsEnums` de l'en-tête de la vue
(le groupe compris) : le choix de l'énuméré, ses valeurs avec leur nombre de fiches, et, pour la valeur choisie d'un
clic, sa nouvelle valeur. « Remplacer » l'écrit dans toutes les fiches qui ont la valeur (`renameEnumValue`) ; une
nouvelle valeur déjà prise par d'autres fiches fusionne les deux valeurs, avec l'écriture de ces fiches (le bouton
devient « Fusionner », sans retour possible). Une valeur qui ne diffère que par les majuscules ou les accents unifie l'écriture des fiches. Les
valeurs sont refaites après chaque changement de la table ; le panneau reste ouvert. Il faut la liste lue dans
Google Drive (pas seulement sa copie locale). Pas de confirmation par une fenêtre : elle fermerait le panneau.
L'énuméré choisi est gardé dans un item, par univers et brique : il est repris à la prochaine ouverture.

```html
<view-card-enums></view-card-enums>
<view-card-enums lien></view-card-enums>
```

Avec `lien` : les énumérés de la table des liens (Nature, Catégorie), communs à tous les liens ; l'énuméré choisi
dans `view-links-$-enum`.

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | La brique (ses énumérés : `com-param-fields.mjs`) et l'univers de la table. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Les fiches ont changé : les valeurs sont refaites. |
| événement | `cardsEnumPicked` | entrée | `{value: string}` | Un clic sur une valeur. |
| événement | `cardsEnumTyped` | entrée | `{value: string}` | La nouvelle valeur, à chaque frappe. |
| événement | `cardsEnumRename` | entrée |  | Le bouton « Remplacer » (ou « Fusionner »). |
| item | `view-cards-$-enum` | entrée/sortie |  | L'énuméré choisi (son nom ; inconnu ou absent : le premier de la brique). |
