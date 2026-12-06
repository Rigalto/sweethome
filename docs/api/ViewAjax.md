# ViewAjax

Classe `ViewAjax` hérite de `WComponent` · élément `<view-ajax>` · groupe `view-components` · source [`components/view-components/view-ajax.mjs`](../../components/view-components/view-ajax.mjs)

La vue « Requêtes » : les dernières requêtes envoyées par l'application (journal `ajax` du débogage,
`$global.logs.ajax`, rempli par `logRequest` de Ricochet), les plus récentes en haut.

| Colonne | Contenu |
| --- | --- |
| Time | l'heure de la réponse |
| Source | où la donnée a été cherchée : `serveur` (le serveur de SweetHome), `api` (un autre site) ; plus tard `drive`, `cache` |
| Url | l'adresse de la requête |
| Status | le statut de la réponse |
| Durée | la durée, en millisecondes |
| Detail | les données envoyées |

Le filtre (item `view-ajax-filter`) garde les lignes dont la source, l'adresse ou les données contiennent le texte ;
un filtre qui commence par `!` les exclut. La liste n'est pas mise à jour toute seule : les actions « vider » et
« rafraîchir » sont dans l'en-tête de la vue et dans la zone de gauche de l'en-tête (PC). Sur téléphone, la source et
le statut ne sont pas affichés, pour que la table tienne dans la largeur.

```html
<view-ajax></view-ajax>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `viewAjaxClear` | entrée | Vide la liste des requêtes. |
| événement | `viewAjaxRefresh` | entrée | Refait la liste. |
| item | `view-ajax-filter` | entrée | Le texte du filtre. |

## Méthodes

### update()

Refait la liste, filtrée, et le compteur de l'en-tête.
