# ModPaletteEditor

Classe `ModPaletteEditor` hérite de `WComponent` · élément `<mod-palette-editor>` · groupe `mod-components` · source [`components/mod-components/mod-palette-editor.mjs`](../../components/mod-components/mod-palette-editor.mjs)

Le module « Éditeur de palette » : trouver les deux nombres d'une palette de Ricochet (teinte et intensité), en
voyant ses trois nuances, de jour ou de nuit, puis copier la règle CSS de la palette.

- **Réglages** : la teinte (0 à 360) et l'intensité (0 à 0,15), items `modpaletteeditor-hue` et
  `modpaletteeditor-chroma`, communs à toute l'application. La liste « Partir de » reprend les nombres d'une palette
  définie dans la page (`definedPalettes()` de Ricochet : la page, `header`, `view`, `module`, et celles du CSS
  des modules chargés), et son nom ; elle est relue à chaque ouverture.
- **Aperçu** : trois bandes, `light`, `medium` et `deep`, avec un titre, du texte, un lien, un texte d'aide, un
  bouton, une case cochée et un champ. Le bloc de l'aperçu a un attribut `palette` qu'aucune règle ne définit, et
  les deux nombres en style : les jetons y sont calculés comme pour toute palette.
- **Jour / nuit** : un bouton de l'en-tête du module bascule l'aperçu seul ; le choix est gardé dans la session
  (`mod-palette-editor`). Sans choix, l'aperçu suit le thème de l'application.
- **Règle CSS** : le nom de la palette (item `modpaletteeditor-name`), la règle, et l'icône qui la copie.

```html
<mod-container header="Éditeur de palette" module="palette-editor" content="mod-palette-editor"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `modPaletteEditorFrom` | entrée | `{value}` : la palette choisie dans « Partir de ». |
| événement | `modPaletteEditorScheme` | entrée | Bascule jour / nuit de l'aperçu. |
| événement | `themeChanged` | entrée | Le thème de l'application, suivi par l'aperçu tant que rien n'est choisi. |
| item | `modpaletteeditor-hue` | entrée | La teinte, de 0 à 360. |
| item | `modpaletteeditor-chroma` | entrée | L'intensité, de 0 à 0,15. |
| item | `modpaletteeditor-name` | entrée | Le nom de la palette, dans la règle CSS. |
