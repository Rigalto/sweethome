# Game421Home

Classe `Game421Home` hérite de `WComponent` · élément `<game-421-home>` · groupe `game-components` · source [`components/game-components/game-421.mjs`](../../components/game-components/game-421.mjs)

L'accueil du jeu de 421 (chemin `#gam/fto/table`) : le titre « 421 » se forme en particules, qui s'écartent du
pointeur (la souris, ou le doigt) ; un clic, ou un toucher, lance le jeu (chemin `#gam/fto/table/play`).

L'animation passe par celle de Ricochet (`setAnimationFrame`). Quand le pointeur n'est pas sur le canvas, elle
s'arrête dès que les particules sont en place, ou au plus tard au bout de dix secondes : les dernières sautent alors
à leur place (sans quoi des particules resteraient en chemin). Elle reprend quand le pointeur revient, et s'arrête
avec la vue.

```html
<game-421-home></game-421-home>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `gameHelp` | entrée | Ouvre l'aide (l'action de l'en-tête, ou `F1`). |
