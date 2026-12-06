# ViewIconsEditText

Classe `ViewIconsEditText` hérite de `WComponent` · élément `<view-icons-edit-text>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Le nom et le chemin de la copie de travail, modifiables : le dessin suit la saisie ; l'erreur de lecture du chemin
s'affiche dessous. Coller dans le champ (le navigateur) ajoute un morceau copié d'une autre icône.

```html
<view-icons-edit-text></view-icons-edit-text>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconEditChanged` | entrée | La copie de travail a changé. |
| événement | `iconEditName` | sortie | Le nom saisi. |
| événement | `iconEditPath` | sortie | Le chemin saisi. |
