# AppCardGoto

Classe `AppCardGoto` hérite de `WComponent` · élément `<app-card-goto>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Le bouton qui affiche une fiche dont on connaît l'identifiant : un clic ouvre, sous le bouton, un champ ; un
identifiant (`prgnotmwl2xaagx2`) suivi d'`Entrée` affiche la fiche (`#card/<id>`) et ferme le menu. Un clic hors du menu ou `Escape` le ferment.

```html
<app-card-goto></app-card-goto>
<app-card-goto label="Afficher une fiche par son identifiant"></app-card-goto>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `label` | entrée | `string` | Texte du bouton (dans la liste du téléphone). |
| événement | `appCardGoto` | entrée | `{from: number, value: string}` | L'identifiant tapé, validé par `Entrée`, et l'exemplaire du composant qui l'a reçu. |
| événement | `dropdownClose` | sortie |  | Ferme tous les menus ouverts après le choix. |
