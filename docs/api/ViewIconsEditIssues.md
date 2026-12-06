# ViewIconsEditIssues

Classe `ViewIconsEditIssues` hérite de `WComponent` · élément `<view-icons-edit-issues>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Les écarts de la copie de travail aux règles de l'iconset (`checkIconsetPath` de Ricochet), en français : erreurs
puis avertissements (consignes), chacun avec le numéro et le texte de la commande en cause. Un clic sur une ligne
choisit la commande, mise en évidence sur le dessin ; un second clic la libère. L'erreur de lecture du chemin est
affichée sous le champ du chemin, pas ici.

```html
<view-icons-edit-issues></view-icons-edit-issues>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconEditChanged` | entrée | La copie de travail a changé. |
| événement | `iconEditSelect` | sortie | `{segment}` : la commande choisie. |
