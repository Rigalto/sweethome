# TakuzuGame

Classe `TakuzuGame` hérite de `WController` · groupe `game-components` · source [`components/game-components/game-takuzu.mjs`](../../components/game-components/game-takuzu.mjs)

La partie de takuzu : l'énoncé et la partie (le modèle, `TakuzuGrid`), l'historique des coups, les marques des
indices, les dernières règles appliquées, la grille sauvegardée, et le brouillon de l'énoncé pendant sa saisie. Sans
DOM : la vue envoie des ordres, le contrôleur répond par des événements qui disent exactement ce qui change.

Le contrôleur est créé à l'import du module (`takuzuGame`) : la partie survit quand on quitte la vue et qu'on y
revient. À l'affichage, la vue lit l'état (`shown`, `editing`, `marks`, `tips`, `state`), puis suit les événements.

- **Énoncé et partie** : les chiffres de l'énoncé (`A`, `B`) ne changent pas pendant la partie ; les cases du
  joueur (`-`, `0`, `1`) sont remplies à la main ou par les indices.
- **Saisie de l'énoncé** : pendant que la route est en mode `takuzu-edit` (chemin `#gam/tkz/table/edit`), le
  contrôleur travaille sur un brouillon de l'énoncé, avec son propre historique ; la partie n'est pas touchée.
  « Valider l'énoncé » le contrôle : une règle enfreinte le refuse (cases fautives), un énoncé que les règles ne
  suffisent pas à résoudre donne un avertissement ; validé, il devient l'énoncé d'une nouvelle partie. Quitter la
  saisie sans valider (une autre route) jette le brouillon : la partie d'avant revient.
- **Origine** : une grille générée n'a pas de saisie de son énoncé ; l'item `game-takuzu-generated` le dit à
  l'en-tête.
- **Historique** : une grille par coup. Des clics successifs sur la même case (0, puis 1, puis vide) comptent pour
  un seul coup. « Recommencer » (retour à l'énoncé) est un coup, qu'on peut annuler. Une nouvelle grille repart d'un
  historique à une seule grille.
- **Marques** : les cases remplies par un indice ou par la résolution, entourées par la vue jusqu'à « Effacer les
  marques » ; une case marquée qui se vide perd sa marque.
- **Règles** : les `MAX_TIPS` dernières règles appliquées par les indices, effacées à chaque nouvelle grille et au
  retour à l'énoncé.
- **Presse-papiers** : il ne porte que l'énoncé, une ligne de texte par ligne de la grille (`0`, `1`, `-` ; `.` est
  aussi lu comme une case vide). Collé pendant la partie, l'énoncé est validé comme une saisie : s'il est refusé, il
  reste en brouillon et le contrôleur demande la saisie (`takuzuEditRequested`) ; collé pendant la saisie, il
  remplace le brouillon.
- **Partie en cours** : gardée dans la session de Ricochet (`session`, `sessionStorage`) après chaque action :
  l'historique, les marques, les règles, l'origine et le brouillon. Un rechargement reprend tout ; un nouvel onglet
  commence par une grille vide 8 × 8. La grille sauvegardée, elle, est un item de configuration : elle dure.
- **Statistiques** : la première fois que la partie est vérifiée complète et valide, `gameEnded` l'annonce aux
  statistiques (`game-stats` ; score : le temps de jeu d'une partie gagnée, `null` sinon ; temps de jeu, taille, origine, indices et résolutions utilisés) ; une
  partie commencée et remplacée par une autre avant d'être gagnée est annoncée abandonnée, avec sa durée.
- **Vérification automatique** : deux secondes après le dernier coup qui remplit la grille, le contrôleur la vérifie
  (une tâche planifiée, `schedule()`, relancée à chaque coup).

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `routeChanged` | entrée | Le mode `takuzu-edit` ouvre la saisie de l'énoncé ; un autre mode la referme sans valider. |
| événement | `takuzuToggle` | entrée | `{index}` : la case change (vide → 0 → 1 → vide) ; sans effet sur un chiffre de l'énoncé. |
| événement | `takuzuSet` | entrée | `{index, value}` : la case prend la valeur `'0'`, `'1'` ou `'-'` (vide) ; sans effet sur un chiffre de l'énoncé. |
| événement | `takuzuNew` | entrée | `{size}` : un brouillon d'énoncé vide (6, 8, 10 ou 12), pour la saisie. |
| événement | `takuzuGenerate` | entrée | `{size}` : une grille générée, à une seule solution. |
| événement | `takuzuValidate` | entrée | La saisie : le brouillon devient l'énoncé d'une nouvelle partie, s'il respecte les règles. |
| événement | `takuzuClear` | entrée | La saisie : le brouillon est vidé. |
| événement | `takuzuSave` | entrée | La partie devient la grille sauvegardée. |
| événement | `takuzuLoad` | entrée | La grille sauvegardée devient la partie. |
| événement | `takuzuCopy` | entrée | L'énoncé (le brouillon pendant la saisie) dans le presse-papiers. |
| événement | `takuzuPaste` | entrée | L'énoncé du presse-papiers. |
| événement | `takuzuReset` | entrée | Retour à l'énoncé seul. |
| événement | `takuzuUndo` | entrée | Annule le dernier coup (de la partie, ou de la saisie). |
| événement | `takuzuHint` | entrée | Applique une déduction tirée au hasard parmi celles possibles, et ajoute sa règle. |
| événement | `takuzuSolve` | entrée | Applique toutes les déductions, tant qu'il y en a. |
| événement | `takuzuErase` | entrée | Efface les marques des indices. |
| événement | `takuzuCheck` | entrée | Vérifie la grille affichée. |
| événement | `takuzuAutoCheck` | entrée | (interne) La vérification automatique, planifiée. |
| événement | `takuzuGrid` | sortie | `{size, editing}` : la grille affichée change entièrement (taille, entrée ou sortie de la saisie) ; la vue la redessine (`shown`, `marks`). |
| événement | `takuzuCells` | sortie | `{cells}` : des cases changent, `[{index, value, mark}]` (valeur `-`, `0`, `1`, `A`, `B`). |
| événement | `takuzuState` | sortie | `{undoable, saved, marked}` : un coup à annuler, une grille sauvegardée, des marques ; émis quand l'un d'eux change. |
| événement | `takuzuTipAdded` | sortie | `{tip}` : une règle s'ajoute à la fin de la liste (au-delà de `MAX_TIPS`, la plus ancienne sort). |
| événement | `takuzuTipsCleared` | sortie | La liste des règles est vidée. |
| événement | `takuzuChecked` | sortie | `{ok, complete, message, cells}` : le résultat d'une vérification ; `cells` : les cases fautives. |
| événement | `takuzuMessage` | sortie | `{message}` : un échec ou un avertissement (génération, presse-papiers, énoncé). |
| événement | `takuzuValidated` | sortie | L'énoncé est validé : la partie commence (la vue revient au chemin du jeu). |
| événement | `takuzuEditRequested` | sortie | Un énoncé collé est refusé : il attend dans la saisie (la vue va au chemin de la saisie). |
| événement | `gameEnded` | sortie | `{game: 'takuzu', outcome, score, duration, at, device, details: {size, origin, hints, solves}}` : pour les statistiques ; `won` la première fois que la partie est vérifiée complète et valide (vérification demandée ou automatique), `abandoned` quand une autre grille remplace une partie commencée (un coup joué) et pas gagnée (grille générée, énoncé validé ou collé, grille sauvegardée reprise) ; `device` : `pc` ou `phone` ; `origin` : `generated` ou `statement` (énoncé saisi ou collé) ; `hints`, `solves` : le nombre d'indices et de « Tout résoudre » utilisés ; la durée est le temps de jeu, depuis le premier coup, onglet visible seulement (`Stopwatch` de Ricochet). |
| item | `game-takuzu-grid` | entrée | La grille sauvegardée (énoncé et partie ; `g:` devant pour une grille générée). |
| item | `game-takuzu-generated` | sortie | `yes` si la partie vient d'une grille générée, `no` sinon. |

## Méthodes

### get editing

`true` pendant la saisie de l'énoncé.

### get shown

La grille affichée : le brouillon pendant la saisie, la partie sinon.
