# ModContainer

Classe `ModContainer` hérite de `WComponent` · élément `<mod-container>` · groupe `mod-components` · source [`components/mod-components/mod-container.mjs`](../../components/mod-components/mod-container.mjs)

Le cadre d'un module de la zone de droite : un titre et le contenu du module, dans la palette `module` de Ricochet
(titre en nuance `deep`, contenu en nuance `light` ; la zone elle-même est en `medium`).

| Attribut | Rôle |
| --- | --- |
| `header` | le titre du module |
| `module` | le nom du module : il repère le module (focus du clavier) et nomme son item d'ouverture |
| `content` | la balise du composant du module, créée dans le cadre avec l'attribut `module` |

- **Replier** : la flèche du titre replie ou déplie le module ; l'état est l'item `module-<module>-$-closed`, propre à
  chaque brique (`$`) : `yes` quand le module est replié.
- **Actions du module** : un module ajoute lui-même ses boutons à l'en-tête. Il écrit, dans son propre contenu, un
  élément `slot="module-actions"` qui contient ses boutons ; au montage, le cadre le déplace dans son titre, avant la
  flèche (un élément déplacé garde ses composants, et le module garde ses références). Les boutons agissent par leurs
  attributs `data-*` ou par les événements que le module écoute.

  ```html
  <span slot="module-actions"><rc-icon-button flat size="18" icon="copy" data-paste="…"></rc-icon-button></span>
  ```
- **Focus du clavier** : un clic sur le titre donne le clavier au module (événement `moduleFocus` de Ricochet, qui
  envoie au module les touches qu'il a déclarées) ; un nouveau clic, ou `Escape`, le lui retire. Le titre du module
  qui a le focus est en `--rc-selected`. Un module retiré de la page alors qu'il a le focus le rend.

```html
<mod-container header="Navigation" module="navigation" content="mod-navigation"></mod-container>
```

## Interface

| Type | Nom | Sens | Contenu | Description |
| --- | --- | --- | --- | --- |
| attribut | `header` | entrée | `string` | Titre du module. |
| attribut | `module` | entrée | `string` | Nom du module. |
| attribut | `content` | entrée | `string` | Balise du composant du module. |
| événement | `moduleFocus` | entrée |  | Le module qui a le clavier. |
| événement | `moduleFocus` | sortie |  | Clic sur le titre ; module retiré alors qu'il a le focus. |
| item | `module-<module>-$-closed` | entrée |  | `yes` : le module est replié ; absent ou `no` : il est ouvert. |
