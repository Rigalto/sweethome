# ModCalendar

Classe `ModCalendar` hérite de `WComponent` · élément `<mod-calendar>` · groupe `mod-components` · source [`components/mod-components/mod-calendar.mjs`](../../components/mod-components/mod-calendar.mjs)

Le module « Calendrier » : le mois de la date courante de l'application, et les moyens de la changer.

**La date courante** est l'item de configuration `calendar-date` (`JJ/MM/AAAA`) : elle est partagée par toute
l'application (un champ de date la reprend avec le raccourci `+`, une table la change par un clic sur une date). Le
module ne fait que changer cet item ; tout son affichage suit l'item, quelle que soit la source du changement.

- **Bandeau du haut** : mois précédent / suivant, la liste des mois, aujourd'hui, année précédente / suivante, le
  champ de l'année. Les calculs sont ceux des utilitaires de date de Ricochet (`addMonths`, `addYears` : le 31
  devient le dernier jour d'un mois plus court).
- **Le mois** : `<rc-month>` de Ricochet ; un clic sur un jour (événement `modCalendarDate {date}`) change l'item.
- **Bandeau du bas** : la date courante, et l'icône qui la copie (`data-paste`).
- **Clavier**, quand le module a le focus (clic sur son titre) : `←` `→` jour précédent / suivant, `↑` `↓` semaine,
  `Ctrl` + `←` `→` mois, `Maj` + `←` `→` année, `Début` aujourd'hui. Quand un jour de la grille a le focus (`Tab`),
  les flèches s'y déplacent et `Entrée` le choisit.

Seuls les nœuds qui changent sont réécrits : le mois et l'année des boutons, les attributs `month` et `value` de la
grille (qui ne déplace que sa mise en évidence dans un même mois), la date du bas.

```html
<mod-container header="Calendrier" module="calendar" content="mod-calendar"></mod-container>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `module` | entrée | `string` | Le nom du module (ses touches du clavier). |
| événement | `modCalendarDate` | entrée |  | `{date}` (ISO) : un jour cliqué dans la grille. |
| événement | `modCalendarStep` | entrée |  | `{unit, step}` : `unit` = `day`, `month` ou `year`, `step` positif ou négatif. |
| événement | `modCalendarToday` | entrée |  | La date du jour. |
| événement | `modCalendarMonth` | entrée |  | `{month}` (1 à 12) : un mois de la liste. |
| événement | `modCalendarYear` | entrée |  | `{value}` : l'année tapée. |
| item | `calendar-date` | entrée |  | La date courante. |
