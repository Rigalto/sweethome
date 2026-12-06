# AppThemeButton

Classe `AppThemeButton` hérite de `WComponent` · élément `<app-theme-button>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Le bouton du mode d'affichage, jour, nuit ou automatique (item `ricochet-theme` de Ricochet). Son icône montre le
mode choisi ; un clic ouvre, sous le bouton, un menu des trois modes, chacun sur une ligne avec son icône et son
explication (`rc-dropdown`). Un clic sur une ligne choisit le mode et ferme le menu ; un clic hors du menu ou
`Escape` le ferment sans rien changer.

```html
<app-theme-button></app-theme-button>
<app-theme-button label="Affichage"></app-theme-button>
```

Avec `label`, le bouton porte aussi un texte, suivi du mode : « Affichage : jour » (dans la liste du téléphone).
Un choix ferme tous les menus ouverts (`dropdownClose`).

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `label` | entrée | `string` | Texte du bouton, avant le mode. |
| événement | `dropdownClose` | sortie |  | Après un choix. |
| item | `ricochet-theme` | entrée/sortie |  | `system`, `day` ou `night`. |
