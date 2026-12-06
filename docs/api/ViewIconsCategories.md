# ViewIconsCategories

Classe `ViewIconsCategories` hérite de `WComponent` · élément `<view-icons-categories>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le contenu du menu déroulant des catégories d'icônes : une case par catégorie, dans l'ordre alphabétique, de haut en
bas puis de gauche à droite, en colonnes de même largeur (cinq au plus sur PC, sans défilement ; deux sur téléphone, la liste défile), et
trois boutons : « Cocher tout » et « Décocher tout » changent les cases, « Appliquer » (ou `Enter`, hors d'une case)
enregistre le choix et ferme le menu. Un clic hors du menu, ou `Escape`, le ferme sans rien changer.

```html
<rc-dropdown icon="tags" content="view-icons-categories"></rc-dropdown>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `dropdownClose` | sortie | Après « Appliquer ». |
| item | `icon-filter-category` | entrée/sortie | Les catégories affichées, séparées par des espaces. |
