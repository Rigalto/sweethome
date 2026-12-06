# ViewIconsEditTools

Classe `ViewIconsEditTools` hérite de `WComponent` · élément `<view-icons-edit-tools>` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

Les commandes de l'éditeur d'icône, par groupes : remplir la copie de travail (l'icône choisie dans la liste, la
sauvegarde), annuler et refaire, déplacer (le pas : item `view-icon-edit-step`), tourner et mirer, mettre à
l'échelle (facteur et centre) — l'icône entière ; une forme se transforme depuis son en-tête dans la table —,
nettoyer (arrondir, compacter, écrire en clair, nettoyer), écrire (copier, tout en absolu ou en relatif). Les transformations sont inactives quand le
chemin a une erreur.

```html
<view-icons-edit-tools></view-icons-edit-tools>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `iconEditChanged` | entrée | La copie de travail a changé. |
| item | `view-icon-magnify` | entrée | L'icône choisie dans la liste (le bouton « Copier »). |
| item | `view-icon-edit-step` | entrée/sortie | Le pas des déplacements. |
