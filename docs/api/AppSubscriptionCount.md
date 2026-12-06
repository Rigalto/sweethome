# AppSubscriptionCount

Classe `AppSubscriptionCount` hérite de `WComponent` · élément `<app-subscription-count>` · groupe `app-components` · source [`components/app-components/app-header-right.mjs`](../../components/app-components/app-header-right.mjs)

Le compteur de débogage de l'en-tête : toutes les secondes, il affiche le nombre d'erreurs, ou, s'il n'y en a pas,
le nombre d'abonnements vivants, pour repérer les fuites (voir `docs/DEBUG.md` de Ricochet).

- **Erreurs** : `console.error`, `console.assert` en échec et erreurs non capturées (`$global.errors`). Le nombre
  devient orange ; le bouton de rafraîchissement de l'en-tête remet les compteurs à 0.
- **Abonnements** : la somme des compteurs de `$global.memoryLeak`, sauf `attached` (les composants). Un compteur
  ajouté par l'application avec `countLeak()` serait compté comme ceux du kernel.

Un clic sur le nombre ouvre le détail, un compteur par ligne (le même texte est aussi le titre du bouton, au survol).

```html
<app-subscription-count></app-subscription-count>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `error` | sortie | `boolean` | Il y a au moins une erreur. |
| événement | `appSubscriptionCountTick` | entrée |  | Toutes les secondes (tâche programmée par le composant lui-même). |

## Méthodes

### update()

Met à jour le nombre et le détail, puis programme la mise à jour suivante.
