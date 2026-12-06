# ModPaletteAttributes

Classe `ModPaletteAttributes` hérite de `WComponent` · élément `<mod-palette-attributes>` · groupe `mod-components` · source [`components/mod-components/mod-palette-attributes.mjs`](../../components/mod-components/mod-palette-attributes.mjs)

Le module « Attributs » : pour un élément de l'interface, choisir ses attributs et classes de Ricochet (palette,
nuance, apparence, ombres, états), le voir sur un fond donné, de jour ou de nuit, puis copier la balise.

- **Élément** : bloc, bouton texte, bouton icône, champ, liste, case à cocher, curseur, tableau (item
  `modpaletteattr-element`).
- **Fond** : la palette et la nuance du bloc où l'élément est posé (`modpaletteattr-bg-palette`, `-bg-shade`) ; la
  page prend ses nombres en style, sur une palette sans règle.
- **Réglages** : des listes et des cases à cocher, un item `modpaletteattr-<réglage>` chacun, partagés par tous les
  éléments ; seuls ceux de l'élément choisi sont affichés (masqués, pas reconstruits). Palette et nuance propres
  seulement pour un bloc, un bouton texte normal ou un bouton icône non plat. Les listes de palettes viennent de
  `definedPalettes()` de Ricochet, relues à chaque ouverture.
- **Aperçu** : l'élément réel, recréé seulement au changement d'élément ; ensuite seuls ses attributs et classes
  changent. Jour / nuit par le bouton de l'en-tête, gardé dans la session (`mod-palette-attributes`), sinon le thème.
- **Résultat** : la balise complète, et l'icône qui la copie.

```html
<mod-container header="Attributs" module="palette-attributes" content="mod-palette-attributes"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modPaletteAttributesScheme` | entrée | Bascule jour / nuit de l'aperçu. |
| événement | `themeChanged` | entrée | Le thème de l'application, suivi par l'aperçu tant que rien n'est choisi. |
| item | `modpaletteattr-element` | entrée | L'élément : `block`, `text`, `icon`, `input`, `select`, `checkbox`, `slider`, `table`. |
| item | `modpaletteattr-bg-palette` | entrée | La palette du fond ; `:root` pour la page. |
| item | `modpaletteattr-bg-shade` | entrée | La nuance du fond. |
| item | `modpaletteattr-<réglage>` | entrée | Un réglage : palette, shade, appearance, icon, size, shadow, panel, textshadow, flat, checked, readonly, required, novalue, disabled, grid, striped, hover, select, sticky. |
