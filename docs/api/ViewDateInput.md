# ViewDateInput

Classe `ViewDateInput` hérite de `RcInput` · élément `<view-date-input>` · groupe `view-components` · source [`components/view-components/view-shared.mjs`](../../components/view-components/view-shared.mjs)

Un champ de saisie d'une date au format `JJ/MM/AAAA` (un `rc-input` de Ricochet), avec les raccourcis de l'ancien
champ de date de SweetHome : le champ ne contenant que le caractère tapé est remplacé par une date.

| Tapé | Date |
| --- | --- |
| `-` | la date du jour |
| `+` | la date courante du module Calendrier (item `calendar-date`) |
| `*` | la date de l'attribut `datemin`, s'il est donné |

Une date qui n'existe pas (`31/02/2026`) est invalide ; un champ vide est valide, sauf avec `required`. Les autres
attributs et la valeur (`element._component.value`, `null` si elle est invalide) sont ceux de `rc-input`.

Avec `data-item` ou `data-field` (une date du tableur, modifiée dans la liste), la date gardée est au format
`AAAA-MM-JJ` : montrée `JJ/MM/AAAA` (`fromKept`), gardée `AAAA-MM-JJ` (`toKept`, aussi la valeur de `data-event`).

```html
<view-date-input name="date" label="Date" required></view-date-input>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `datemin` | entrée | `string` | La date (`JJ/MM/AAAA`) mise par le raccourci `*`. |
| item | `calendar-date` | entrée |  | La date courante du module Calendrier (raccourci `+`). |
