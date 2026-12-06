# ModIncisesConfig

Classe `ModIncisesConfig` hérite de `WComponent` · élément `<mod-incises-config>` · groupe `mod-components` · source [`components/mod-components/mod-incises.mjs`](../../components/mod-components/mod-incises.mjs)

La configuration du module « Incises », dans le menu de son en-tête : l'identifiant de la feuille du calepin sur les
incises (`0` : aucune). `Entrée` l'enregistre (item `modincise-note`) et ferme le menu.

```html
<rc-dropdown icon="cog"><mod-incises-config></mod-incises-config></rc-dropdown>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modIncisesNote` | entrée | `{value}` : l'identifiant tapé. |
| événement | `dropdownClose` | sortie | L'identifiant est enregistré. |
| item | `modincise-note` | entrée | L'identifiant de la feuille. |
