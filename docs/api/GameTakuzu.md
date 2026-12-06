# GameTakuzu

Classe `GameTakuzu` hérite de `WComponent` · élément `<game-takuzu>` · groupe `game-components` · source [`components/game-components/game-takuzu.mjs`](../../components/game-components/game-takuzu.mjs)

Le jeu « Takuzu » : la grille de la partie (le contrôleur `takuzuGame`), les règles appliquées par les indices, les
boutons de jeu, le clavier et l'aide.

Deux modes, selon la route (la vue est remontée quand il change) :

- **La partie** (`#gam/tkz/table`, mode `takuzu`) : l'énoncé est fixe, le joueur remplit les autres cases.
- **La saisie de l'énoncé** (`#gam/tkz/table/edit`, mode `takuzu-edit`) : un brouillon, encadré de pointillés ; le
  valider commence une partie (retour au chemin de la partie), l'abandonner rend la partie d'avant.

- **En-tête** : `<view-title>` avec la taille de la grille, et les actions (`viewActions`). La partie : grille vide
  (la taille se choisit dans un menu, puis la saisie s'ouvre), grille générée, sauvegarder, reprendre (s'il y a une
  grille sauvegardée), copier, coller, modifier l'énoncé (sauf pour une grille générée). La saisie : copier, coller.
  Dans les deux modes, en dernier, l'aide (`F1`).
- **Grille** : construite une fois par taille ; ensuite, seules les cases qui changent sont modifiées. Un clic sur
  une case la fait tourner (vide → 0 → 1 → vide), sauf sur un chiffre verrouillé ; une case remplie par un indice
  est entourée de rouge jusqu'à « Effacer les marques » ; après une vérification, les cases fautives sont soulignées
  en pointillés rouges jusqu'au coup suivant.
- **Boutons flottants**, à droite. La partie : recommencer (`R`), annuler (`Ctrl-z`), un indice (`I`), tout résoudre
  (`S`), effacer les marques (`E`), vérifier (`V`). La saisie : abandonner (`Échap`), annuler (`Ctrl-z`), vider
  l'énoncé (`Ctrl-Suppr`), vérifier (`V`), valider (`Ctrl-Entrée`). Annuler et effacer
  sont inactifs quand il n'y a rien à faire. La touche est rappelée dans le titre de chaque bouton.
- **Clavier** (touches de la vue) : les flèches déplacent un curseur, montré dès la première touche ; `0` et `1`
  posent un chiffre, `Espace` fait tourner la case, `Suppr` et `Retour arrière` la vident. Un clic sur une case y
  amène le curseur. Une touche du jeu retire le focus du bouton qui l'a (sinon \`Espace\` cliquerait ce bouton).
- **Aide** : l'action `gameHelp` de l'en-tête, ou `F1` (touche de la vue), ouvre une fenêtre modale (`rc-dialog`) à
  deux onglets, la règle et les conseils, et le mode d'emploi (textes plus haut dans ce fichier), remplie à sa
  première ouverture.
- **Messages** : le résultat d'une vérification et les échecs (génération, presse-papiers), par `showAlert()`.

**Téléphone** : la grille prend toute la largeur (cases carrées, chiffres à leur taille), les règles et le texte de la
saisie passent sous la grille, les boutons flottants sont plus petits (`size="22"`) ; les actions de l'en-tête sont
dans son menu (⋮), sauf l'aide. Un toucher sur une case la fait tourner, comme un clic.

Les couleurs des chiffres sont des variables de la vue (`--tkz-zero`, `--tkz-one`), de jour et de nuit ; le reste
vient de la palette `view`.

```html
<game-takuzu></game-takuzu>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `takuzuGrid` | entrée | La grille affichée change entièrement : elle est reconstruite. |
| événement | `takuzuCells` | entrée | Des cases changent. |
| événement | `takuzuState` | entrée | Un coup à annuler, des marques. |
| événement | `takuzuTipAdded` | entrée | Une règle de plus. |
| événement | `takuzuTipsCleared` | entrée | Plus de règles. |
| événement | `takuzuChecked` | entrée | Le résultat d'une vérification : message et cases fautives. |
| événement | `takuzuMessage` | entrée | Un échec. |
| événement | `takuzuKey` | entrée | `{move}`, `{value}` ou `{toggle}` : une touche du jeu. |
| événement | `takuzuValidated` | entrée | L'énoncé est validé : retour au chemin de la partie. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `takuzuEditRequested` | entrée | Un énoncé collé est refusé : chemin de la saisie. |
| événement | `takuzuToggle` | sortie | `{index}` : clic sur une case, ou `Espace`. |
| événement | `takuzuSet` | sortie | `{index, value}` : `0`, `1`, `Suppr`. |
