# AppHeader

Classe `AppHeader` hérite de `WComponent` · élément `<app-header>` · groupe `app-components` · source [`components/app-components/app-header.mjs`](../../components/app-components/app-header.mjs)

L'en-tête de la fenêtre, dans la palette `header` de Ricochet, en trois zones :

- à gauche, les commandes en accès direct de la vue affichée (voir `AppHeaderLeft`) ; pas sur téléphone ;
- au centre, les briques de l'univers, le chemin de fer et, pour les romans, la ligne du roman courant (voir
  `AppHeaderCenter`) ;
- à droite, les actions globales (voir `AppHeaderRight`).

L'en-tête n'est pas imprimé (`not-printable`).

```html
<app-header></app-header>
```
