# three r187 pour la brique STL

`three-stl.min.js` : [three.js](https://github.com/mrdoob/three.js) r187 (licence MIT, `LICENSE`), réduit aux
classes qu'utilise `components/view-components/view-stl.mjs` (`entry.js`) : `WebGLRenderer`, `Scene`,
`PerspectiveCamera`, les lumières, `MeshStandardMaterial`, `Box3`, ainsi que `OrbitControls` et `STLLoader` (les
compléments, `examples/jsm`). Un seul fichier, sans dépendance, chargé seulement par la brique STL.

## Le refaire (une autre version, une classe de plus)

1. Récupérer, au tag voulu du dépôt three.js : `build/three.core.js`, `build/three.module.js`,
   `examples/jsm/controls/OrbitControls.js`, `examples/jsm/loaders/STLLoader.js`, `LICENSE`.
2. Dans les deux compléments, remplacer `from 'three'` par `from './three.module.js'`.
3. Ajouter à `entry.js` les classes voulues, puis, dans le dossier de ces fichiers :
   `bun build entry.js --minify --format esm --outfile three-stl.min.js` (ou esbuild, rollup).
4. Remettre l'en-tête de licence en tête du fichier produit (le minifieur le retire).
