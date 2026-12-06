# ViewConfig

Classe `ViewConfig` hérite de `WComponent` · élément `<view-config>` · groupe `view-components` · source [`components/view-components/view-config.mjs`](../../components/view-components/view-config.mjs)

La vue « Items de configuration », en deux modes (item `view-config-static`) :

- **valeurs** (`yes`, par défaut) : chaque item et sa valeur, triés par nom. Une ligne se choisit d'un clic
  (événement `configRowSelected`) ; un bouton flottant (`rc-floating-button`, touche Suppr) permet alors de supprimer
  l'item (`viewConfigDelete`) ;
- **historique** (`no`) : les derniers changements d'items (`$global.logs.items`), les plus récents en haut, avec la
  valeur précédente et la nouvelle (sur téléphone, dans une seule colonne : avant ⇒ après) ; l'action « vider »
  efface cet historique.

Le changement de mode est une action de l'en-tête, à droite des autres sur PC, toujours visible sur téléphone. Le
filtre (item `view-config-filter`) garde les items dont le nom contient le texte ; un filtre qui commence par `!`
les exclut. La liste est refaite par l'action « rafraîchir » et après un rechargement des items (`configRefreshed`).

```html
<view-config></view-config>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `configRowSelected` | entrée | `{selected: string}` | Une ligne est choisie (`''` : aucune) ; un second clic la libère. |
| événement | `viewConfigDelete` | entrée |  | Supprime l'item choisi. |
| événement | `viewConfigClear` | entrée |  | Vide l'historique des changements. |
| événement | `viewConfigRefresh` | entrée |  | Refait la liste. |
| événement | `configRefreshed` | entrée |  | Les items ont été rechargés : la liste est refaite. |
| événement | `configRowSelected` | sortie | `{selected: string}` | Aucune ligne choisie : au montage, au démontage, au changement de mode. |
| item | `view-config-static` | entrée |  | Le mode : `yes` (valeurs) ou `no` (historique). |
| item | `view-config-filter` | entrée |  | Le texte du filtre. |

## Méthodes

### configRowSelectedDispatched({selected})

Un clic sur une ligne : elle devient la ligne choisie ; un clic sur la ligne déjà choisie la libère.

| Paramètre | Type | Description |
| --- | --- | --- |
| `payload` | {selected: string} | Le nom de l'item, `''` : aucun. |

### update()

Refait la liste du mode courant, filtrée, et le compteur de l'en-tête.
