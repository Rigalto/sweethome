# AppHeaderNovel

Classe `AppHeaderNovel` hérite de `WComponent` · élément `<app-header-novel>` · groupe `app-components` · source [`components/app-components/app-header-center.mjs`](../../components/app-components/app-header-center.mjs)

La ligne des romans, sous le chemin de fer, dans l'univers des Livres : un pas par niveau de l'arbre (roman, tome,
chapitre, scènes), chacun montrant le niveau courant (items `current-novel`, `current-tome`, `current-chapter`, voir
`com-novels`), avec son numéro (sa place parmi ses frères, par rang : tome 2, chapitre 2.5).

| Pas | Visible | Texte | Un clic |
| --- | --- | --- | --- |
| Romans | toujours | le roman courant, sinon « Romans » | la liste des romans |
| Tomes | un roman courant | le tome courant, sinon « Tomes » | la liste des tomes du roman |
| Chapitres | un tome courant | le chapitre courant, sinon « Chapitres » | la liste des chapitres du tome |
| Scènes | un chapitre courant | « Scènes » | la liste des scènes du chapitre |

Dans ces listes, la ligne choisie est le niveau courant : en choisir une autre change le niveau (et fait apparaître
ou disparaître les pas suivants), la libérer le laisse sans courant ; un double clic ou « voir » affiche sa fiche.
Les scènes sont les feuilles de l'arbre : pas de scène courante. Le pas dont la liste est affichée est en gras.
Les briques des romans, tomes, chapitres et scènes n'ont pas d'icône dans la ligne des briques : c'est cette ligne.

Elle tient aussi à jour les étiquettes calculées des tomes, chapitres et scènes (`labelChanges` de `com-novels`) :
à chaque changement de ces tables (un rang, un parent, une date, la numérotation du roman), les étiquettes qui ne
correspondent plus à la place de leur fiche sont réécrites.

Les noms et les rangs viennent des tables des Livres (`rom-nov`, `rom-tom`, `rom-chp`). L'affichage est celui de
`rc-breadcrumb` de Ricochet : quand la place manque, les noms disparaissent depuis le roman, les numéros restent.

```html
<app-header-novel></app-header-novel>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| événement | `routeChanged` | entrée |  | L'univers ou la liste affichée ont peut-être changé. |
| événement | `cardsChanged` | entrée | `{scope: string}` | Les romans, les tomes, les chapitres ou les scènes ont changé (noms, rangs, dates) : la ligne, les étiquettes. |
| item | `current-novel` | entrée |  | Roman courant ; avec `current-tome` et `current-chapter`, les pas affichés. |

## Méthodes

### update()

Met à jour la ligne (le DOM n'est touché que si elle change).
