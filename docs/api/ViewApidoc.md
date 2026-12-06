# ViewApidoc

Classe `ViewApidoc` hérite de `WComponent` · élément `<view-apidoc>` · groupe `view-components` · source [`components/view-components/view-apidoc.mjs`](../../components/view-components/view-apidoc.mjs)

La liste de la documentation générée d'un dépôt : ses classes, ses modules et ses guides, lus dans
`<docs>index.json`.

- **Tri** : un clic sur le titre d'une colonne trie par cette colonne ; un second clic inverse l'ordre ; les entrées
  de même valeur sont rangées par nom.
- **Filtres** : un texte (`!` au début exclut), le type, le groupe ; dans la zone de gauche de l'en-tête (PC) et dans
  le menu des actions de la vue.
- **Ligne choisie** : un clic la choisit, un second clic ou `Échap` la libère ; un double-clic, ou le bouton flottant
  (`Ctrl-Entrée`), ouvre sa page.
- **Page** (chemin `…/page/<page>`) : le fichier Markdown, converti ; ses liens vers les autres pages restent dans
  l'application, les autres (sources, démos) mènent à GitHub. Boutons flottants : retour à la liste (`Retour
  arrière`, à droite), où la ligne de la page est choisie et visible ; page précédente et suivante de la liste
  affichée (`Ctrl-←`, `Ctrl-→`, à gauche).

Sur téléphone, seules les colonnes du nom et du type sont affichées.

```html
<view-apidoc docs="ricochet-docs/api/" source="https://github.com/Rigalto/ricochet/blob/main/"></view-apidoc>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `docs` | entrée | `string` | Le dossier de la documentation générée : une adresse, ou un chemin résolu par la carte des imports (`ricochet-docs/api/`). |
| attribut | `source` | entrée | `string` | L'adresse des fichiers du dépôt sur GitHub. |
| événement | `routeChanged` | entrée |  | La liste ou une page (`rest` : `['table']`, `['page', <page>]`). |
| événement | `apidocRowSelected` | entrée | `{selected: string}` | Une ligne est choisie (`''` : aucune) ; un second clic la libère. |
| événement | `apidocSort` | entrée | `{key: string}` | Un clic sur le titre d'une colonne. |
| événement | `apidocRowOpened` | entrée | `{selected: string}` | Un double-clic sur une ligne : elle est choisie et sa page ouverte. |
| événement | `apidocOpen` | entrée |  | Ouvre la page de la ligne choisie. |
| événement | `apidocBack` | entrée |  | Revient à la liste. |
| événement | `apidocGo` | entrée | `{page: string}` | Ouvre une autre page (précédente, suivante). |
| événement | `apidocLoaded` | sortie | `{groups: object[]}` | L'index est chargé : ses groupes, pour les filtres. |
| item | `view-apidoc-$-filter` | entrée |  | Le texte du filtre. |
| item | `view-apidoc-$-kind` | entrée |  | Le type gardé (`''` : tous). |
| item | `view-apidoc-$-group` | entrée |  | Le groupe gardé (`''` : tous). |
| item | `view-apidoc-$-sort` | entrée/sortie |  | Le tri (`$` : l'univers et la brique de la route). |

## Méthodes

### entryOf(key)

L'entrée d'une page (par son nom dans le chemin), si l'index est chargé.

### update()

Refait les lignes, filtrées et triées, et le compteur de l'en-tête.
