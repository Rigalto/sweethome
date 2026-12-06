# GameWordle

Classe `GameWordle` hérite de `WComponent` · élément `<game-wordle>` · groupe `game-components` · source [`components/game-components/game-wordle.mjs`](../../components/game-components/game-wordle.mjs)

Le jeu « Wordle » : la grille des essais, le clavier de l'écran et la fin de partie, reliés au contrôleur
`wordleController`.

- **Grille** : six lignes de cinq cases, construites une fois ; les essais prennent leurs couleurs, la ligne de la
  saisie est encadrée. Un refus fait trembler la ligne et s'écrit dessous quelques secondes (pas de fenêtre).
- **Clavier de l'écran** (AZERTY) : les touches gardent la meilleure couleur de leur lettre ; un clic agit comme la
  touche du clavier, sans prendre le focus (sinon `Entrée` cliquerait la dernière touche cliquée).
- **Clavier** (touches de la vue) : lettres, `Retour arrière` (effacer), `Échap` (vider), `Entrée` (proposer ; après
  la fin, un nouveau mot).
- **Fin de partie** : gagnée, le mot **trouvé** et le nombre d'essais ; perdue, le mot **révélé** ; un bouton
  « Nouveau mot ».
- **Aide** : l'action `gameHelp` de l'en-tête, ou `F1` (touche de la vue), ouvre une fenêtre à deux onglets (la règle
  et les conseils, le mode d'emploi), remplie à sa première ouverture.

**Téléphone** : la grille, puis le clavier de l'écran, sur toute la largeur ; les cases suivent la largeur de l'écran,
les touches se partagent chaque ligne ; l'aide reste visible dans l'en-tête.

Les couleurs des lettres sont des variables de la vue (`--wrd-ok`, `--wrd-wrong`, `--wrd-not`), de jour et de nuit ;
le reste vient de la palette `view`.

```html
<game-wordle></game-wordle>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `wordleStarted` | entrée | Une nouvelle partie : tout est refait. |
| événement | `wordleInput` | entrée | Des cases de la saisie changent. |
| événement | `wordleGuess` | entrée | Un essai accepté. |
| événement | `wordleKeys` | entrée | Des touches changent de couleur. |
| événement | `wordleRejected` | entrée | Un essai refusé. |
| événement | `wordleEnded` | entrée | La fin de partie. |
| événement | `wordleMessageClear` | entrée | (interne) L'effacement du message d'un refus, planifié. |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
| événement | `wordleLetter` | sortie | `{letter}` : une touche du clavier de l'écran. |
| événement | `wordleErase` | sortie | La touche « effacer » de l'écran. |
| événement | `wordleSubmit` | sortie | La touche « Entrée » de l'écran, ou le bouton « Nouveau mot ». |
