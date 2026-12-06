# ViewTextFilter

Classe `ViewTextFilter` hérite de `WComponent` · élément `<view-text-filter>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

Le champ de filtrage d'une liste par un texte : la valeur est un item de configuration, que la vue observe. Placé
dans la zone de gauche de l'en-tête (PC) et dans le menu des actions de la vue (action `content: 'view-text-filter'`,
avec `contentAttr: 'item="…"'`), les deux restent synchronisés par l'item.

Par convention, un filtre qui commence par `!` exclut les lignes qui contiennent le texte. Dans un menu déroulant,
`Enter` ferme les menus (`dropdownClose`) : le filtre est déjà appliqué à chaque frappe.

```html
<view-text-filter item="view-timeline-filter"></view-text-filter>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `item` | entrée | `string` | L'item de configuration du filtre. |
| événement | `dropdownClose` | sortie |  | `Enter` dans un menu déroulant. |
