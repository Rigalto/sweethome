# ModEncyclopediaConfig

Classe `ModEncyclopediaConfig` hérite de `WComponent` · élément `<mod-encyclopedia-config>` · groupe `mod-components` · source [`components/mod-components/mod-encyclopedia.mjs`](../../components/mod-components/mod-encyclopedia.mjs)

La configuration du module « Encyclopédie », dans le menu de son en-tête : un site à la fois. On choisit le site (1 à
10), on tape son nom et son adresse, puis `Entrée` ou « Appliquer » enregistre et ferme le menu. Un nom ou une adresse
vide retire le site.

```html
<rc-dropdown icon="cog"><mod-encyclopedia-config></mod-encyclopedia-config></rc-dropdown>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modEncyclopediaSite` | entrée | `{value}` : le site choisi dans la liste. |
| événement | `modEncyclopediaApply` | entrée | Enregistrer le site affiché. |
| événement | `dropdownClose` | sortie | Le site est enregistré. |
| item | `modencyclopedia-label-<n>` | entrée | Le nom du site n. |
| item | `modencyclopedia-link-<n>` | entrée | L'adresse du site n. |
