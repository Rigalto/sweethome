# IconDraft

Classe `IconDraft` · groupe `view-components` · source [`components/view-components/view-icons.mjs`](../../components/view-components/view-icons.mjs)

La copie de travail de l'éditeur d'icône : un nom et un chemin (`d`), avec l'historique pour annuler et refaire.
Sans DOM (testée sous Node). Les transformations ne s'appliquent qu'à un chemin sans erreur de lecture ; le chemin
garde son écriture, compacte ou non. Une frappe dans le champ du chemin modifie l'état courant tant qu'aucune
autre action n'intervient : annuler revient avant toute la saisie.

## Méthodes

### get errors

Les erreurs de lecture du chemin.

### replace({name, d})

Remplace le nom et le chemin (copie d'une icône, restauration).

### type(d)

Le chemin saisi dans le champ : une suite de frappes ne fait qu'un pas d'historique.

### apply(transform)

Applique une transformation aux segments du chemin (fonction segments => segments) ; rien si le chemin a une
erreur de lecture ou ne change pas.

### write(compact)

Réécrit le chemin en compact (`.28`, `1.5.5`), ou en clair.

### get iconsetLine

La ligne à coller dans `iconset.mjs` de Ricochet.
