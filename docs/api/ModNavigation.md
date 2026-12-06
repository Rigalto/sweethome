# ModNavigation

Classe `ModNavigation` hérite de `WComponent` · élément `<mod-navigation>` · groupe `mod-components` · source [`components/mod-components/mod-navigation.mjs`](../../components/mod-components/mod-navigation.mjs)

Le module « Navigation » : les dix dernières pages vues (voir `NavigationHistory`), de la plus récente à la plus
ancienne ; un clic y retourne. La première ligne, la page courante, est en évidence (`--rc-selected`, par CSS).

La liste est construite une fois, au montage ; ensuite, chaque événement ne touche qu'une ligne :
- une page qui arrive : sa ligne, si elle existe, est déplacée en tête (le composant du bouton est gardé), sinon une
  ligne est créée en tête ; la ligne de la page qu'elle remplace (même libellé) est retirée ; au-delà de dix, la
  dernière est retirée ;
- un libellé qui change : les attributs `label` et `title` de cette seule ligne.

```html
<mod-container header="Navigation" module="navigation" content="mod-navigation"></mod-container>
```

## Interface

| Type | Nom | Sens | Description |
| --- | --- | --- | --- |
| événement | `navigationPageAdded` | entrée | Une page arrive en tête. |
| événement | `navigationPageLabel` | entrée | Le libellé d'une page change. |
