# GameStats

Classe `GameStats` hérite de `WComponent` · élément `<game-stats>` · groupe `game-components` · source [`components/game-components/game-stats.mjs`](../../components/game-components/game-stats.mjs)

Les statistiques des jeux (route `#gam/gst/table`) : la période, l'onglet Général, un onglet par jeu.

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `gameStatsChanged` | entrée | `{game}` : une partie écrite ; ses lignes relues, la vue refaite ; `{game: null}` : tout est relu. |
| événement | `gameStatsCategory` | entrée | `{game, value}` : la catégorie choisie dans l'onglet d'un jeu. |
| item | `game-stats-tab` | entrée | L'onglet montré : `general` ou le nom d'un jeu. |
| item | `game-stats-period` | entrée | La période : `all` (défaut), `year`, `month`. |
