# ViewConfigHeader

Classe `ViewConfigHeader` hérite de `WComponent` · élément `<view-config-header>` · groupe `view-components` · source [`components/view-components/view-config.mjs`](../../components/view-components/view-config.mjs)

La zone de gauche de l'en-tête (PC) pour la vue « Items de configuration » : vider l'historique (en mode historique
seulement), rafraîchir, filtrer.

```html
<view-config-header></view-config-header>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewConfigClear` | sortie | Clic sur « vider ». |
| événement | `viewConfigRefresh` | sortie | Clic sur « rafraîchir ». |
| item | `view-config-static` | entrée | Le mode : « vider » n'apparaît qu'en mode historique (`no`). |
