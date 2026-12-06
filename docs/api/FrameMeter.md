# FrameMeter

Classe `FrameMeter` · groupe `simu-components` · source [`components/simu-components/simu-kit.mjs`](../../components/simu-components/simu-kit.mjs)

Les images par seconde et les temps moyens de calcul et de dessin, sur la dernière seconde.

## Méthodes

### frame(now, compute, draw)

Compte une image.

| Paramètre | Type | Description |
| --- | --- | --- |
| `now` | number | L'heure (millisecondes). |
| `compute` | number | Son temps de calcul. |
| `draw` | number | Son temps de dessin. |

**Renvoie** `boolean` Une nouvelle mesure est prête (`result`).
