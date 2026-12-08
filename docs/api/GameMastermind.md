# GameMastermind

Classe `GameMastermind` hérite de `WComponent` · élément `<game-mastermind>` · groupe `game-components` · source [`components/game-components/game-mastermind.mjs`](../../components/game-components/game-mastermind.mjs)

Le jeu « Mastermind » : les lignes des essais, la palette en bas de l'écran et la fin de partie, reliés au
contrôleur `mastermindController`.

- **Plateau** : une ligne par essai, plus la ligne en cours (surlignée) ; les lignes s'ajoutent sans limite, la vue
  défile. Une ligne : ses pions (un cercle gris pour une case vide, la couleur et son chiffre sinon ; le curseur
  encerclé), puis le résultat, de petits cercles sur deux rangées : verts (bien placés), orange (mal placés), gris.
- **Palette** (`rc-floating-bar`, toujours visible en bas de l'écran) : un bouton par couleur, avec son chiffre
  (sa touche), puis la coche (`Entrée`).
- **Clavier** (touches de la vue) : `1` à `8` posent une couleur, `Entrée` propose la ligne, `←` `→` déplacent le
  curseur, `⌫` et `Suppr` vident une case, `F1` l'aide.
- **Fin de partie** : le secret, au-dessus du plateau, avec le nombre d'essais et « Nouvelle partie ».
- **En-tête** : les réglages de la partie en cours ; les actions : nouvelle partie, réglages (l'engrenage), aide.

Les couleurs des pions sont fixes (`MASTERMIND_COLORS`) ; celles du résultat sont des variables de la vue
(`--mmd-ok`, `--mmd-wrong`, `--mmd-empty`), de jour et de nuit.

```html
<game-mastermind></game-mastermind>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `mastermindStarted` | entrée | Une nouvelle partie : tout est refait. |
| événement | `mastermindInput` | entrée | La saisie ou le curseur de la ligne en cours changent. |
| événement | `mastermindGuess` | entrée | Un essai accepté : une ligne de plus. |
| événement | `mastermindRejected` | entrée | Un essai refusé. |
| événement | `mastermindEnded` | entrée | La fin de partie. |
| événement | `mastermindMessageClear` | entrée | (interne) L'effacement du message d'un refus, planifié. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `mastermindColor` | sortie | `{color}` : un bouton de la palette. |
| événement | `mastermindSelect` | sortie | `{index}` : un clic sur une case de la ligne en cours. |
| événement | `mastermindSubmit` | sortie | La coche, ou le bouton « Nouvelle partie ». |
