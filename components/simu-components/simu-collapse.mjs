import {WComponent, WController, css, keyboard, markdownToHtml, writeClipboard} from 'ricochet/ricochet.mjs'
import {Random, formatNumber, toInteger} from 'ricochet/ricochet-utils.mjs'
import {commandsHtml} from '/components/simu-components/simu-kit.mjs'
import '/components/view-components/view-shared.mjs'

// Wave Function Collapse (brique 'wfc', mode 'collapse') : une image faite de tuiles carrées dont les bords doivent se
// raccorder, construite case par case en tirant au hasard la tuile de la case la plus contrainte. En quatre parties :
// 1. les lots de tuiles (les données) ;
// 2. le cœur, sans DOM ni bus (testé sous Node) : les réglages lus dans les items, la grille et l'algorithme
//    (CollapseGrid : entropie pondérée, propagation des contraintes, reprise après une contradiction) ;
// 3. le contrôleur (simuCollapseController) : la grille, la lecture, l'export ;
// 4. la vue (<simu-collapse>) : l'image (<simu-collapse-board>), qui prend la place disponible avec des tuiles
//    carrées, et, à sa droite, le panneau (<simu-collapse-panel>), qui ne parle qu'à travers les items et les
//    événements ; l'aide.

// ////////////////////////////////////////////
// 1. Les lots de tuiles
// ////////////////////////////////////////////

// Chaque tuile : un nom (unique dans son lot), un type (les tuiles d'un même type sont gardées ou exclues ensemble),
// un poids (sa fréquence relative), son dessin (SVG, 24 × 24) et ses quatre bords (haut, droite, bas, gauche) : deux
// tuiles voisines ont le même bord de part et d'autre de leur côté commun.

/** Les lots de tuiles. */
export const tileSets = []

// haut/bas : S = bleu, G = marron, XCL = bleu-marron, XCR : marron-brun-bleu
// gauche/droit : S = bleu, G = marron, YC = bleu-marron
const tileSetLandscape = {
  name: 'Paysage',
  item: 'landscape',
  tiles: [
    {
      name: 'sky',
      type: 'sky',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'S']
    }, {
      name: 'sky-bird',
      type: 'sky',
      weight: 2,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path></path><path d="M6 6a4 4 0 0 1 4 4 4 4 0 0 1 5-3 6 6 0 0 0-5 4 7 7 0 0 0-4-5z" fill="#5E6D8A" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'S']
    }, {
      name: 'sky-cloud-1',
      type: 'sky',
      weight: 2,
      svg: '<path d="M0 24h24v-24h-24z" fill="#87CDEC" stroke="none"></path><path d="M4 12a3 3 0 0 0 4 5 8 8 0 0 0 11-1 4 4 0 0 0-1-8 7 5 0 1 0-14 4" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'S']
    }, {
      name: 'sky-cloud-2',
      type: 'sky',
      weight: 2,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M4 12a3 3 0 0 1 4-5 8 8 0 0 1 11 1 4 4 0 0 1-1 8 7 5 0 1 1-14-4" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'S']
    }, {
      name: 'cloud-left-1',
      type: 'cloud',
      weight: 1,
      svg: '<path d="M24 24h-24v-24h24z" fill="#87CDEC" stroke="none"></path><path d="M24 18a5 4 0 0 1-8 2 4 4 0 1 1-7-4 5 5 0 0 1-5-5 2 2 0 0 1 2-2 4 3 0 0 1 8 0 5 3 0 0 1 10-3" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'cloud', 'S', 'S']
    }, {
      name: 'cloud-left-2',
      type: 'cloud',
      weight: 1,
      svg: '<path d="M24 24h-24v-24h24z" fill="#87CDEC" stroke="none"></path><path d="M24 6a5 4 0 0 0-8-2 4 4 0 1 0-7 4 5 5 0 0 0-5 5 2 2 0 0 0 2 2 4 3 0 0 0 8 0 5 3 0 0 0 10 3" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'cloud', 'S', 'S']
    }, {
      name: 'cloud-right-1',
      type: 'cloud',
      weight: 1,
      svg: '<path d="M24 24h-24v-24h24z" fill="#87CDEC" stroke="none"></path><path d="M0 6a5 4 0 0 1 8-2 4 4 0 1 1 7 4 5 5 0 0 1 5 5 2 2 0 0 1-2 2 4 3 0 0 1-8 0 5 3 0 0 1-10 3" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'cloud']
    }, {
      name: 'cloud-right-2',
      type: 'cloud',
      weight: 1,
      svg: '<path d="M24 24h-24v-24h24z" fill="#87CDEC" stroke="none"></path><path d="M0 18a5 4 0 0 0 8 2 4 4 0 1 0 7-4 5 5 0 0 0 5-5 2 2 0 0 0-2-2 4 3 0 0 0-8 0 5 3 0 0 0-10-3" fill="#F2EFE8" stroke="none"></path>',
      edge: ['S', 'S', 'S', 'cloud']
    }, {
      name: 'clif-top-left',
      type: 'clif-top-left',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 24v-4a8 8 0 0 1 8-8h4v12z" fill="#8C5451" stroke="none"></path>',
      edge: ['S', 'YC', 'XCL', 'S']
    }, {
      name: 'clif-top-left-1',
      type: 'clif-top-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 24v-4a8 8 0 0 1 8-8h4v12z" fill="#8C5451" stroke="none"></path><path d="M20 12a1 5 350 1 1 4 0z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['S', 'YC', 'XCL', 'S']
    }, {
      name: 'clif-top-left-2',
      type: 'clif-top-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 24v-4a8 8 0 0 1 8-8h4v12z" fill="#8C5451" stroke="none"></path><path d="M20 12a2 3 0 0 1 4 0" fill="#A4D9A6" stroke="none"></path>',
      edge: ['S', 'YC', 'XCL', 'S']
    }, {
      name: 'clif-top-center',
      type: 'clif-top-center',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path>',
      edge: ['S', 'YC', 'G', 'YC']
    }, {
      name: 'clif-top-center-1',
      type: 'clif-top-center',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12a3 3 0 0 1 2-4 2.5 2.5 0 0 1 4-1 3 3 0 0 1 4 1 2 2 0 0 0 2 2 4 4 0 0 1 4 2z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['S', 'YC', 'G', 'YC']
    }, {
      name: 'clif-top-center-2',
      type: 'clif-top-center',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M3 12a3 3 0 0 1 2-4 2.5 2.5 0 0 1 4-1 3 3 0 0 1 4 1 2 2 0 0 0 2 2 5 5 0 0 1 7 2z" fill="#4C9FAE" stroke="none"></path><path d="M6 12a6 6 0 0 1 2-6 0.5 0.5 0 1 1 2 0 4 4 0 0 1 2 4 1 1 0 0 0 2-1 4 4 0 0 1 4-1 3 3 0 0 1 2 4z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['S', 'YC', 'G', 'YC']
    }, {
      name: 'clif-top-center-3',
      type: 'clif-top-center',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12l1-2a2 2 0 1 1 4-2 5 5 0 0 0 3 4zM14 12a4 5 0 1 1 5 0" fill="#A4D9A6" stroke="none"></path>',
      edge: ['S', 'YC', 'G', 'YC']
    }, {
      name: 'clif-top-right',
      type: 'clif-top-right',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h4a8 8 0 0 1 8 8v4h-12z" fill="#8C5451" stroke="none"></path><path d="M2 12h2a8 8 0 0 1 8 8v4h-4v-6a6 6 0 0 0-6-6z" fill="#6B3B40" stroke="none"></path>',
      edge: ['S', 'S', 'XCR', 'YC']
    }, {
      name: 'clif-top-right-1',
      type: 'clif-top-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h4a8 8 0 0 1 8 8v4h-12z" fill="#8C5451" stroke="none"></path><path d="M2 12h2a8 8 0 0 1 8 8v4h-4v-6a6 6 0 0 0-6-6z" fill="#6B3B40" stroke="none"></path><path d="M0.5 12a3 2-50 1 1 3 0z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['S', 'S', 'XCR', 'YC']
    }, {
      name: 'clif-top-right-2',
      type: 'clif-top-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 12h4a8 8 0 0 1 8 8v4h-12z" fill="#8C5451" stroke="none"></path><path d="M2 12h2a8 8 0 0 1 8 8v4h-4v-6a6 6 0 0 0-6-6z" fill="#6B3B40" stroke="none"></path><path d="M0.5 12a2 4 5 1 1 3 0z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['S', 'S', 'XCR', 'YC']
    }, {
      name: 'clif-middle-left',
      type: 'clif-middle-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 0h12v24h-12z" fill="#8C5451" stroke="none"></path>',
      edge: ['XCL', 'G', 'XCL', 'S']
    }, {
      name: 'clif-center',
      type: 'clif-center',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="#8C5451" stroke="none">',
      edge: ['G', 'G', 'G', 'G']
    }, {
      name: 'clif-middle-right',
      type: 'clif-middle-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 0h12v24h-12z" fill="#8C5451" stroke="none"></path><path d="M8 0h4v24h-4z" fill="#6B3B40" stroke="none"></path>',
      edge: ['XCR', 'S', 'XCR', 'G']
    }, {
      name: 'clif-bottom-left',
      type: 'clif-bottom-left',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 0h12v24h-24v-12h12z" fill="#8C5451" stroke="none"></path>',
      edge: ['XCL', 'G', 'G', 'YC']
    }, {
      name: 'clif-bottom-left-1',
      type: 'clif-bottom-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 0h12v24h-24v-12h12z" fill="#8C5451" stroke="none"></path><path d="M4 12a5 2 0 0 1 6-3 9 12 0 0 1 9 0 2.5 2.5 0 0 1 3 3z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XCL', 'G', 'G', 'YC']
    }, {
      name: 'clif-bottom-left-2',
      type: 'clif-bottom-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M12 0h12v24h-24v-12h12z" fill="#8C5451" stroke="none"></path><path d="M20 12a5 2 0 0 0-6-3 9 12 0 0 0-9 0 2.5 2.5 0 0 0-3 3z" fill="#4C9FAE" stroke="none"></path><path d="M13 12a2 7 0 1 1 3.5 0" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XCL', 'G', 'G', 'YC']
    }, {
      name: 'clif-bottom-right',
      type: 'clif-bottom-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 0h12v12h12v12h-24z" fill="#8C5451" stroke="none"></path><path d="M8 0h4v12h-4z" fill="#6B3B40" stroke="none"></path>',
      edge: ['XCR', 'YC', 'G', 'G']
    }, {
      name: 'clif-bottom-right-1',
      type: 'clif-bottom-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 0h12v12h12v12h-24z" fill="#8C5451" stroke="none"></path><path d="M8 0h4v12h-4z" fill="#6B3B40" stroke="none"></path><path d="M3 12a5 4 0 0 1 5-4 2 2 0 0 1 2-2 4 4 0 0 1 4 4 2.5 2 0 0 1 5 1 1.8 2 0 0 1 3 1z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XCR', 'YC', 'G', 'G']
    }, {
      name: 'clif-bottom-right-2',
      type: 'clif-bottom-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M0 0h12v12h12v12h-24z" fill="#8C5451" stroke="none"></path><path d="M8 0h4v12h-4z" fill="#6B3B40" stroke="none"></path><path d="M3 12a5 4 0 0 1 5-4 2 2 0 0 1 2-2 4 4 0 0 1 4 4 6 2 0 0 1 6 2z" fill="#4C9FAE" stroke="none"></path><path d="M15 12a3 6 10 1 1 3 0z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XCR', 'YC', 'G', 'G']
    }, {
      name: 'tower-top',
      type: 'tower-top',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M8 24v-14a2 2 0 0 1 2-2h1.5v-2h1v2h1.5a2 2 0 0 1 2 2v14zM9 4a3 3 0 0 1 6 0 3 3 0 0 1-6 0z" fill="#F8EEDC" stroke="none"></path><path d="M9.5 18.5h1v1h-1zM11.5 18.5h1v1h-1zM13.5 18.5h1v1h-1zM9.5 13.5h1v1h-1zM11.5 13.5h1v1h-1zM13.5 13.5h1v1h-1zM11 4a1 1 0 0 1 2 0 1 1 0 0 1-2 0z" fill="#C5B09C" stroke="none"></path>',
      edge: ['S', 'S', 'TW', 'S']
    }, {
      name: 'tower-bottom',
      type: 'tower-bottom',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M8 12v-12h8v12z" fill="#F8EEDC" stroke="none"></path><path d="M9.5 6.5h1v1h-1zM11.5 6.5h1v1h-1zM13.5 6.5h1v1h-1zM8 10h8v2h-8zM8 3h8v1h-8z" fill="#C5B09C" stroke="none"></path><path d="M6 24v-11a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v11z" fill="#B29167" stroke="none"></path><path d="M17 12a1 1 0 0 1 1 1v11h-1v-11.25a0.75 0.75 0 0 0-0.75-0.75" fill="#B97E5F" stroke="none"></path>',
      edge: ['TW', 'S', 'XR', 'S']
    }, {
      name: 'roof',
      type: 'roof',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 24v-9a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v9z" fill="#B29167" stroke="none"></path><path d="M17 14a1 1 0 0 1 1 1v9h-1v-9.25a0.75 0.75 0 0 0-0.75-0.75" fill="#B97E5F" stroke="none"></path><path d="M7.5 18h1v1h-1zM10 18h1v1h-1zM12.5 18h1v1h-1zM15 18h1v1h-1z" fill="#C5B09C" stroke="none"></path>',
      edge: ['S', 'S', 'XR', 'S']
    }, {
      name: 'ground-single',
      type: 'ground-single',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h12v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YC']
    }, {
      name: 'ground-single-1',
      type: 'ground-single',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h12v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M3 12a4 4 0 0 1 4-3 5 3 0 0 1 5-3 2 2 0 0 1 2 2 3 3 0 0 1 3-3 4 7 0 0 1 4 7z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YC']
    }, {
      name: 'ground-single-2',
      type: 'ground-single',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h12v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M3 12a4 4 0 0 1 4-3 5 3 0 0 1 5-3 2 2 0 0 1 2 2 3 3 0 0 1 3-3 4 7 0 0 1 4 7z" fill="#4C9FAE" stroke="none"></path><path d="M2 12a2.5 5-10 1 1 3 0zM19 12a2 5 10 1 1 3 0z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YC']
    }, {
      name: 'ground-left',
      type: 'ground-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YC']
    }, {
      name: 'ground-left-1',
      type: 'ground-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12a2 6 0 0 1 2-6 2 4 0 0 1 2 4 2 6 0 0 1 2-6 3 7 0 0 1 3 7 5 3 0 0 1 5-3 3 4 0 0 1 3 4z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YC']
    }, {
      name: 'ground-left-2',
      type: 'ground-left',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M6 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12a2 6 0 0 1 2-6 2 4 0 0 1 2 4 2 6 0 0 1 2-6 3 7 0 0 1 3 7 5 3 0 0 1 5-3 3 4 0 0 1 3 4z" fill="#4C9FAE" stroke="none"></path><path d="M1 12a2 3 0 0 1 4 0zM15 12a2 5 0 1 1 1.5 0" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YC']
    }, {
      name: 'ground-middle',
      type: 'ground-middle',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h24v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YG']
    }, {
      name: 'ground-middle-1',
      type: 'ground-middle',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h24v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M2 12a2 5-10 1 1 2 0zM12 12a2 2 0 0 1 2-2 3 3 0 0 1 3-3 2 2 0 0 1 4 0 1 5 0 0 1 1 5z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YG']
    }, {
      name: 'ground-middle-2',
      type: 'ground-middle',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h24v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M22 12a2 5-10 1 0-2 0zM12 12a2 2 0 0 0-2-2 3 3 0 0 0-3-3 2 2 0 0 0-4 0 1 5 0 0 0-1 5z" fill="#4C9FAE" stroke="none"></path><path d="M12 12a3 6 0 1 1 5-3 2 3 0 0 1 2 3z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XR', 'YG', 'G', 'YG']
    }, {
      name: 'ground-right',
      type: 'ground-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YG']
    }, {
      name: 'ground-right-1',
      type: 'ground-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12a3.5 5-10 1 1 6-2 4 3 10 0 1 8 0 4 2 50 0 1 4 2z" fill="#4C9FAE" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YG']
    }, {
      name: 'ground-right-2',
      type: 'ground-right',
      weight: 40,
      svg: '<path d="M0 0h24v24h-24z" fill="#87CDEC" stroke="none"></path><path d="M6 0h12v3h-12z" fill="#B29167" stroke="none"></path><path d="M17 0h1v3h-1z" fill="#B97E5F" stroke="none"></path><path d="M0 12v-9h18v9z" fill="#90795D" stroke="none"></path><path d="M0 12h24v12h-24z" fill="#8C5451" stroke="none"></path><path d="M4 12a3.5 5-10 1 1 6-2 4 3 10 0 1 8-4v6z" fill="#4C9FAE" stroke="none"></path><path d="M20 12a3.5 5-10 1 0-6-2 4 3 10 0 0-8 0 4 2 50 0 0-4 2z" fill="#A4D9A6" stroke="none"></path>',
      edge: ['XR', 'YC', 'G', 'YG']
    }
  ]
}
tileSets.push(tileSetLandscape)

const tileSetCastle = {
  name: 'Château',
  item: 'castle',
  tiles: [
    {
      name: 'bridge-horizontal',
      type: 'bridge',
      svg: '<path d="M0 24v-24h24v24z" fill="gold"></path><path d="M0 0h4v4h-4zM20 0h4v4h-4zM0 20h4v4h-4zM20 20h4v4h-4z" fill="lawngreen"></path><path d="M4 0h16v4h-16zM4 20h16v4h-16z" fill="aqua"></path><path d="M0 4h24v2h-24zM0 18h24v2h-24z" fill="orange"></path>',
      edge: ['R', 'C', 'R', 'C']
    }, {
      name: 'bridge-vertical',
      type: 'bridge',
      svg: '<path d="M0 0h24v24h-24z" fill="gold"></path><path d="M24 0v4h-4v-4zM24 20v4h-4v-4zM4 0v4h-4v-4zM4 20v4h-4v-4z" fill="lawngreen"></path><path d="M24 4v16h-4v-16zM4 4v16h-4v-16z" fill="aqua"></path><path d="M20 0v24h-2v-24zM6 0v24h-2v-24z" fill="orange"></path>',
      edge: ['C', 'R', 'C', 'R']
    }, {
      name: 'ground',
      type: 'ground',
      weight: 60,
      svg: '<path d="M0 24v-24h24v24z" fill="lawngreen"></path>',
      edge: ['G', 'G', 'G', 'G']
    }, {
      name: 'river-horizontal',
      type: 'river',
      weight: 4,
      svg: '<path d="M0 0h24v4h-24zM0 20h24v4h-24z" fill="lawngreen"></path><path d="M0 4h24v16h-24z" fill="aqua"></path>',
      edge: ['G', 'R', 'G', 'R']
    }, {
      name: 'river-vertical',
      type: 'river',
      weight: 4,
      svg: '<path d="M24 0v24h-4v-24zM4 0v24h-4v-24z" fill="lawngreen"></path><path d="M20 0v24h-16v-24z" fill="aqua"></path>',
      edge: ['R', 'G', 'R', 'G']
    }, {
      name: 'river-turn-top-right',
      type: 'river-turn',
      weight: 2,
      svg: '<path d="M0 0h4v10l10 10h10v4h-24zM20 0h4v4h-4z" fill="lawngreen"></path><path d="M4 0h16v4h4v16h-10l-10-10z" fill="aqua"></path>',
      edge: ['R', 'R', 'G', 'G']
    }, {
      name: 'river-turn-right-bottom',
      type: 'river-turn',
      weight: 2,
      svg: '<path d="M24 0v4h-10l-10 10v10h-4v-24zM24 20v4h-4v-4z" fill="lawngreen"></path><path d="M24 4v16h-4v4h-16v-10l10-10z" fill="aqua"></path>',
      edge: ['G', 'R', 'R', 'G']
    }, {
      name: 'river-turn-bottom-left',
      type: 'river-turn',
      weight: 2,
      svg: '<path d="M24 24h-4v-10l-10-10h-10v-4h24zM4 24h-4v-4h4z" fill="lawngreen"></path><path d="M20 24h-16v-4h-4v-16h10l10 10z" fill="aqua"></path>',
      edge: ['G', 'G', 'R', 'R']
    }, {
      name: 'river-turn-left-top',
      type: 'river-turn',
      weight: 2,
      svg: '<path d="M0 24v-4h10l10-10v-10h4v24zM0 4v-4h4v4z" fill="lawngreen"></path><path d="M0 20v-16h4v-4h16v10l-10 10z" fill="aqua"></path>',
      edge: ['R', 'G', 'G', 'R']
    }, {
      name: 'road-horizontal',
      type: 'road',
      weight: 8,
      svg: '<path d="M0 0h24v6h-24zM0 18h24v6h-24z" fill="lawngreen"></path><path d="M0 6h24v12h-24z" fill="gold"></path>',
      edge: ['G', 'C', 'G', 'C']
    }, {
      name: 'road-vertical',
      type: 'road',
      weight: 8,
      svg: '<path d="M24 0v24h-6v-24zM6 0v24h-6v-24z" fill="lawngreen"></path><path d="M18 0v24h-12v-24z" fill="gold"></path>',
      edge: ['C', 'G', 'C', 'G']
    }, {
      name: 'road-turn-top-right',
      type: 'road-turn',
      weight: 4,
      svg: '<path d="M0 0h6v12l6 6h12v6h-24zM18 0h6v6h-6z" fill="lawngreen"></path><path d="M6 0h12v6h6v12h-12l-6-6zz" fill="gold"></path>',
      edge: ['C', 'C', 'G', 'G']
    }, {
      name: 'road-turn-right-bottom',
      type: 'road-turn',
      weight: 4,
      svg: '<path d="M24 0v6h-12l-6 6v12h-6v-24zM24 18v6h-6v-6z" fill="lawngreen"></path><path d="M24 6v12h-6v6h-12v-12l6-6zz" fill="gold"></path>',
      edge: ['G', 'C', 'C', 'G']
    }, {
      name: 'road-turn-bottom-left',
      type: 'road-turn',
      weight: 4,
      svg: '<path d="M24 24h-6v-12l-6-6h-12v-6h24zM6 24h-6v-6h6z" fill="lawngreen"></path><path d="M18 24h-12v-6h-6v-12h12l6 6zz" fill="gold"></path>',
      edge: ['G', 'G', 'C', 'C']
    }, {
      name: 'road-turn-left-top',
      type: 'road-turn',
      weight: 4,
      svg: '<path d="M0 24v-6h12l6-6v-12h6v24zM0 6v-6h6v6z" fill="lawngreen"></path><path d="M0 18v-12h6v-6h12v12l-6 6zz" fill="gold"></path>',
      edge: ['C', 'G', 'G', 'C']
    }, {
      name: 't-bottom',
      type: 't',
      weight: 2,
      svg: '<path d="M0 0h6v6h-6zM18 0h6v6h-6zM0 18h24v6h-24z" fill="lawngreen"></path><path d="M6 0h12v6h6v12h-24v-12h6z" fill="gold"></path>',
      edge: ['C', 'C', 'G', 'C']
    }, {
      name: 't-left',
      type: 't',
      weight: 2,
      svg: '<path d="M24 0v6h-6v-6zM24 18v6h-6v-6zM6 0v24h-6v-24z" fill="lawngreen"></path><path d="M24 6v12h-6v6h-12v-24h12v6z" fill="gold"></path>',
      edge: ['C', 'C', 'C', 'G']
    }, {
      name: 't-top',
      type: 't',
      weight: 2,
      svg: '<path d="M24 24h-6v-6h6zM6 24h-6v-6h6zM24 6h-24v-6h24z" fill="lawngreen"></path><path d="M18 24h-12v-6h-6v-12h24v12h-6z" fill="gold"></path>',
      edge: ['G', 'C', 'C', 'C']
    }, {
      name: 't-right',
      type: 't',
      weight: 2,
      svg: '<path d="M0 24v-6h6v6zM0 6v-6h6v6zM18 24v-24h6v24z" fill="lawngreen"></path><path d="M0 18v-12h6v-6h12v24h-12v-6z" fill="gold"></path>',
      edge: ['C', 'G', 'C', 'C']
    }, {
      name: 'tower-top-right',
      type: 'tower',
      svg: '<path d="M0 24v-24h24v24z" fill="grey"></path><path d="M0 0h6v3h-3v3h-3zM10 0h4v3h-4zM24 0v6h-3v-3h-3v-3zM24 10v4h-3v-4zM24 24h-6v-3h3v-3h3zM14 24h-4v-3h4zM0 24v-6h3v3h3v3zM0 14v-4h3v4z" fill="darkslategrey"></path>',
      edge: ['WT', 'WR', 'G', 'G']
    }, {
      name: 'tower-right-bottom',
      type: 'tower',
      svg: '<path d="M0 24v-24h24v24z" fill="grey"></path><path d="M0 0h6v3h-3v3h-3zM10 0h4v3h-4zM24 0v6h-3v-3h-3v-3zM24 10v4h-3v-4zM24 24h-6v-3h3v-3h3zM14 24h-4v-3h4zM0 24v-6h3v3h3v3zM0 14v-4h3v4z" fill="darkslategrey"></path>',
      edge: ['G', 'WR', 'WB', 'G']
    }, {
      name: 'tower-bottom-left',
      type: 'tower',
      svg: '<path d="M0 24v-24h24v24z" fill="grey"></path><path d="M0 0h6v3h-3v3h-3zM10 0h4v3h-4zM24 0v6h-3v-3h-3v-3zM24 10v4h-3v-4zM24 24h-6v-3h3v-3h3zM14 24h-4v-3h4zM0 24v-6h3v3h3v3zM0 14v-4h3v4z" fill="darkslategrey"></path>',
      edge: ['G', 'G', 'WB', 'WL']
    }, {
      name: 'tower-left-top',
      type: 'tower',
      svg: '<path d="M0 24v-24h24v24z" fill="grey"></path><path d="M0 0h6v3h-3v3h-3zM10 0h4v3h-4zM24 0v6h-3v-3h-3v-3zM24 10v4h-3v-4zM24 24h-6v-3h3v-3h3zM14 24h-4v-3h4zM0 24v-6h3v3h3v3zM0 14v-4h3v4z" fill="darkslategrey"></path>',
      edge: ['WT', 'G', 'G', 'WL']
    }, {
      name: 'wall-horizontal',
      type: 'wall',
      svg: '<path d="M24 0v4h-24v-4zM24 20v4h-24v-4z" fill="lawngreen"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M24 4v3h-4v-3M14 4v3h-4v-3M4 4v3h-4v-3M24 17v3h-4v-3M14 17v3h-4v-3M4 17v3h-4v-3" fill="darkslategrey"></path>',
      edge: ['G', 'WL', 'G', 'WR']
    }, {
      name: 'wall-horizontal-follow',
      type: 'wall',
      svg: '<path d="M24 0v4h-24v-4zM24 20v4h-24v-4z" fill="lawngreen"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M24 4v3h-4v-3M14 4v3h-4v-3M4 4v3h-4v-3M24 17v3h-4v-3M14 17v3h-4v-3M4 17v3h-4v-3" fill="darkslategrey"></path>',
      edge: ['G', 'WL', 'G', 'WL']
    }, {
      name: 'wall-vertical',
      type: 'wall',
      svg: '<path d="M0 0h4v24h-4zM20 0h4v24h-4z" fill="lawngreen"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 0h3v4h-3M4 10h3v4h-3M4 20h3v4h-3M17 0h3v4h-3M17 10h3v4h-3M17 20h3v4h-3" fill="darkslategrey"></path>',
      edge: ['WB', 'G', 'WT', 'G']
    }, {
      name: 'wall-vertical-follow',
      type: 'wall',
      svg: '<path d="M0 0h4v24h-4zM20 0h4v24h-4z" fill="lawngreen"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 0h3v4h-3M4 10h3v4h-3M4 20h3v4h-3M17 0h3v4h-3M17 10h3v4h-3M17 20h3v4h-3" fill="darkslategrey"></path>',
      edge: ['WT', 'G', 'WT', 'G']
    }, {
      name: 'wallriver-horizontal',
      type: 'wallriver',
      svg: '<path d="M24 0v4h-4v-4zM24 20v4h-4v-4zM4 0v4h-4v-4zM4 20v4h-4v-4z" fill="lawngreen"></path><path d="M20 0v4h-16v-4zM20 20v4h-16v-4z" fill="aqua"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M20 4v3h-6v-3zM10 4v3h-6v-3zM20 17v3h-6v-3zM10 17v3h-6v-3z" fill="darkslategrey"></path>',
      edge: ['R', 'WL', 'R', 'WR']
    }, {
      name: 'wallriver-horizontal-follow',
      type: 'wallriver',
      svg: '<path d="M24 0v4h-4v-4zM24 20v4h-4v-4zM4 0v4h-4v-4zM4 20v4h-4v-4z" fill="lawngreen"></path><path d="M20 0v4h-16v-4zM20 20v4h-16v-4z" fill="aqua"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M20 4v3h-6v-3zM10 4v3h-6v-3zM20 17v3h-6v-3zM10 17v3h-6v-3z" fill="darkslategrey"></path>',
      edge: ['R', 'WL', 'R', 'WL']
    }, {
      name: 'wallriver-vertical',
      type: 'wallriver',
      svg: '<path d="M0 0h4v4h-4zM20 0h4v4h-4zM0 20h4v4h-4zM20 20h4v4h-4z" fill="lawngreen"></path><path d="M0 4h4v16h-4zM20 4h4v16h-4z" fill="aqua"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 4h3v6h-3zM4 14h3v6h-3zM17 4h3v6h-3zM17 14h3v6h-3z" fill="darkslategrey"></path>',
      edge: ['WB', 'R', 'WT', 'R']
    }, {
      name: 'wallriver-vertical-follow',
      type: 'wallriver',
      svg: '<path d="M0 0h4v4h-4zM20 0h4v4h-4zM0 20h4v4h-4zM20 20h4v4h-4z" fill="lawngreen"></path><path d="M0 4h4v16h-4zM20 4h4v16h-4z" fill="aqua"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 4h3v6h-3zM4 14h3v6h-3zM17 4h3v6h-3zM17 14h3v6h-3z" fill="darkslategrey"></path>',
      edge: ['WT', 'R', 'WT', 'R']
    }, {
      name: 'wallroad-horizontal',
      type: 'wallroad',
      svg: '<path d="M24 0v4h-4v-4zM24 20v4h-4v-4zM4 0v4h-4v-4zM4 20v4h-4v-4z" fill="lawngreen"></path><path d="M20 0v4h-16v-4zM20 20v4h-16v-4z" fill="gold"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M24 4v3h-4v-3M14 4v3h-4v-3M4 4v3h-4v-3M24 17v3h-4v-3M14 17v3h-4v-3M4 17v3h-4v-3" fill="darkslategrey"></path>',
      edge: ['C', 'WL', 'C', 'WR']
    }, {
      name: 'wallroad-horizontal-follow',
      type: 'wallroad',
      svg: '<path d="M24 0v4h-4v-4zM24 20v4h-4v-4zM4 0v4h-4v-4zM4 20v4h-4v-4z" fill="lawngreen"></path><path d="M20 0v4h-16v-4zM20 20v4h-16v-4z" fill="gold"></path><path d="M24 4v16h-24v-16z" fill="grey"></path><path d="M24 4v3h-4v-3M14 4v3h-4v-3M4 4v3h-4v-3M24 17v3h-4v-3M14 17v3h-4v-3M4 17v3h-4v-3" fill="darkslategrey"></path>',
      edge: ['C', 'WL', 'C', 'WL']
    }, {
      name: 'wallroad-vertical',
      type: 'wallroad',
      svg: '<path d="M0 0h4v4h-4zM20 0h4v4h-4zM0 20h4v4h-4zM20 20h4v4h-4z" fill="lawngreen"></path><path d="M0 4h4v16h-4zM20 4h4v16h-4z" fill="gold"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 0h3v4h-3M4 10h3v4h-3M4 20h3v4h-3M17 0h3v4h-3M17 10h3v4h-3M17 20h3v4h-3" fill="darkslategrey"></path>',
      edge: ['WB', 'C', 'WT', 'C']
    }, {
      name: 'wallroad-vertical-follow',
      type: 'wallroad',
      svg: '<path d="M0 0h4v4h-4zM20 0h4v4h-4zM0 20h4v4h-4zM20 20h4v4h-4z" fill="lawngreen"></path><path d="M0 4h4v16h-4zM20 4h4v16h-4z" fill="gold"></path><path d="M4 0h16v24h-16z" fill="grey"></path><path d="M4 0h3v4h-3M4 10h3v4h-3M4 20h3v4h-3M17 0h3v4h-3M17 10h3v4h-3M17 20h3v4h-3" fill="darkslategrey"></path>',
      edge: ['WT', 'C', 'WT', 'C']
    }
  ]
}
tileSets.push(tileSetCastle)

const tileSetTube = {
  name: 'Tubes',
  item: 'tube',
  tiles: [
    {
      name: 'empty',
      type: 'empty',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2" display="none"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'large-1',
      type: 'large',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2" display="none"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'large-2',
      type: 'large',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2" display="none"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'large-3',
      type: 'large',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2" display="none"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'large-4',
      type: 'large',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2" display="none"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'bar-horizontal',
      type: 'bar',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M0 8h24v8h-24z" fill="limegreen" stroke="none"></path><path d="M0 12h24" fill="none" stroke="lime" stroke-width="2"></path><path d="M0 8h24M0 16h24" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['A', 'B', 'A', 'B']
    }, {
      name: 'bar-vertical',
      type: 'bar',
      svg: '<path d="M24 0v24h-24v-24z" fill="lightgrey" stroke="none"></path><path d="M16 0v24h-8v-24z" fill="limegreen" stroke="none"></path><path d="M12 0v24" fill="none" stroke="lime" stroke-width="2"></path><path d="M16 0v24M8 0v24" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'A', 'B', 'A']
    }, {
      name: 'cross-horizontal',
      type: 'cross',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M0 8h8v-8h8v8h8v8h-8v8h-8v-8h-8z" fill="limegreen" stroke="none"></path><path d="M12 0v8M12 16v8M0 12h24" fill="none" stroke="lime" stroke-width="2"></path><path d="M0 8h24M0 16h24M8 0v8M16 0v8M8 16v8M16 16v8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'cross-vertical',
      type: 'cross',
      svg: '<path d="M24 0v24h-24v-24z" fill="lightgrey" stroke="none"></path><path d="M16 0v8h8v8h-8v8h-8v-8h-8v-8h8v-8z" fill="limegreen" stroke="none"></path><path d="M24 12h-8M8 12h-8M12 0v24" fill="none" stroke="lime" stroke-width="2"></path><path d="M16 0v24M8 0v24M24 8h-8M24 16h-8M8 8h-8M8 16h-8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'corner-right-bottom',
      type: 'corner',
      svg: '<path d="M24 0v24h-24v-24z" fill="lightgrey" stroke="none"></path><path d="M8 8h16v8h-8v8h-8z" fill="limegreen" stroke="none"></path><path d="M12 24v-12h12" fill="none" stroke="lime" stroke-width="2"></path><path d="M8 24v-16h16M16 24v-8h8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['A', 'B', 'B', 'A']
    }, {
      name: 'corner-bottom-left',
      type: 'corner',
      svg: '<path d="M24 24h-24v-24h24z" fill="lightgrey" stroke="none"></path><path d="M16 8v16h-8v-8h-8v-8z" fill="limegreen" stroke="none"></path><path d="M0 12h12v12" fill="none" stroke="lime" stroke-width="2"></path><path d="M0 8h16v16M0 16h8v8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['A', 'A', 'B', 'B']
    }, {
      name: 'corner-right-top',
      type: 'corner',
      svg: '<path d="M0 24v-24h24v24z" fill="lightgrey" stroke="none"></path><path d="M16 16h-16v-8h8v-8h8z" fill="limegreen" stroke="none"></path><path d="M12 0v12h-12" fill="none" stroke="lime" stroke-width="2"></path><path d="M16 0v16h-16M8 0v8h-8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'A', 'A', 'B']
    }, {
      name: 'corner-top-right',
      type: 'corner',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M8 16v-16h8v8h8v8z" fill="limegreen" stroke="none"></path><path d="M24 12h-12v-12" fill="none" stroke="lime" stroke-width="2"></path><path d="M24 16h-16v-16M24 8h-8v-8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'B', 'A', 'A']
    }, {
      name: 'junction-top',
      type: 'junction',
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path><path d="M0 8h24v8h-8v8h-8v-8h-8z" fill="limegreen" stroke="none"></path><path d="M0 12h24M12 12v12" fill="none" stroke="lime" stroke-width="2"></path><path d="M0 8h24M0 16h8v8M16 24v-8h8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['A', 'B', 'B', 'B']
    }, {
      name: 'junction-right',
      type: 'junction',
      svg: '<path d="M24 0v24h-24v-24z" fill="lightgrey" stroke="none"></path><path d="M16 0v24h-8v-8h-8v-8h8v-8z" fill="limegreen" stroke="none"></path><path d="M12 0v24M12 12h-12" fill="none" stroke="lime" stroke-width="2"></path><path d="M16 0v24M8 0v8h-8M0 16h8v8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'A', 'B', 'B']
    }, {
      name: 'junction-bottom',
      type: 'junction',
      svg: '<path d="M24 24h-24v-24h24z" fill="lightgrey" stroke="none"></path><path d="M24 16h-24v-8h8v-8h8v8h8z" fill="limegreen" stroke="none"></path><path d="M24 12h-24M12 12v-12" fill="none" stroke="lime" stroke-width="2"></path><path d="M24 16h-24M24 8h-8v-8M8 0v8h-8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'B', 'A', 'B']
    }, {
      name: 'junction-left',
      type: 'junction',
      svg: '<path d="M0 24v-24h24v24z" fill="lightgrey" stroke="none"></path><path d="M8 24v-24h8v8h8v8h-8v8z" fill="limegreen" stroke="none"></path><path d="M12 24v-24M12 12h12" fill="none" stroke="lime" stroke-width="2"></path><path d="M8 24v-24M16 24v-8h8M24 8h-8v-8" fill="none" stroke="forestgreen" stroke-width="2"></path>',
      edge: ['B', 'B', 'B', 'A']
    }
  ]
}
tileSets.push(tileSetTube)

const tileSetPipeline = {
  name: 'Pipeline',
  item: 'pipeline',
  tiles: [
    {
      name: 'empty',
      type: 'empty',
      svg: '',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'horizontal',
      type: 'bar',
      svg: '<path d="M2 8h20v8h-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'A', 'B']
    }, {
      type: 'bar',
      name: 'vertical',
      svg: '<path d="M16 2v20h-8v-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'B', 'A']
    }, {
      name: 'corner-left-bottom',
      type: 'corner',
      svg: '<path d="M2 8h4a10 10 0 0 1 10 10v4h-8v-4a2 2 0 0 0-2-2h-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'A', 'B', 'B']
    }, {
      name: 'corner-left-top',
      type: 'corner',
      svg: '<path d="M16 2v4a10 10 0 0 1-10 10h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'A', 'B']
    }, {
      name: 'corner-right-top',
      type: 'corner',
      svg: '<path d="M22 16h-4a10 10 0 0 1-10-10v-4h8v4a2 2 0 0 0 2 2h4z" fill="green" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'A', 'A']
    }, {
      name: 'corner-right-bottom',
      type: 'corner',
      svg: '<path d="M8 22v-4a10 10 0 0 1 10-10h4v8h-4a2 2 0 0 0-2 2v4z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'B', 'A']
    }, {
      name: 'junction-bottom',
      type: 'junction',
      svg: '<path d="M22 8v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h20z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'B', 'B']
    }, {
      name: 'junction-left',
      type: 'junction',
      svg: '<path d="M16 22h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4h8v20z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'B', 'B']
    }, {
      name: 'junction-top',
      type: 'junction',
      svg: '<path d="M2 16v-8h4a2 2 0 0 0 2-2v-4h8v4a2 2 0 0 0 2 2h4v8h-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'A', 'B']
    }, {
      name: 'junction-right',
      type: 'junction',
      svg: '<path d="M8 2h8v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'A']
    }, {
      name: 'connect',
      type: 'connect',
      svg: '<path d="M16 2v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'cross-vertical',
      type: 'cross',
      svg: '<path d="M16 2v20h-8v-20zM2 8h6v8h-6zM16 8h6v8h-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'cross-horizontal',
      type: 'cross',
      svg: '<path d="M22 16h-20v-8h20zM16 2v6h-8v-6zM16 16v6h-8v-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }
  ]
}
tileSets.push(tileSetPipeline)

const tileSetBicolorPipeline = {
  name: 'Pipeline bicolore',
  item: 'pipeline-bicolore',
  tiles: [
    {
      name: 'empty',
      type: 'empty',
      svg: '',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'horizontal-green',
      type: 'bar-green',
      svg: '<path d="M2 8h20v8h-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'A', 'B']
    }, {
      name: 'vertical-green',
      type: 'bar-green',
      svg: '<path d="M16 2v20h-8v-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'B', 'A']
    }, {
      name: 'corner-left-bottom-green',
      type: 'corner-green',
      svg: '<path d="M2 8h4a10 10 0 0 1 10 10v4h-8v-4a2 2 0 0 0-2-2h-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'A', 'B', 'B']
    }, {
      name: 'corner-left-top-green',
      type: 'corner-green',
      svg: '<path d="M16 2v4a10 10 0 0 1-10 10h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'A', 'B']
    }, {
      name: 'corner-right-top-green',
      type: 'corner-green',
      svg: '<path d="M22 16h-4a10 10 0 0 1-10-10v-4h8v4a2 2 0 0 0 2 2h4z" fill="green" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'A', 'A']
    }, {
      name: 'corner-right-bottom-green',
      type: 'corner-green',
      svg: '<path d="M8 22v-4a10 10 0 0 1 10-10h4v8h-4a2 2 0 0 0-2 2v4z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'B', 'A']
    }, {
      name: 'junction-bottom-green',
      type: 'junction-green',
      svg: '<path d="M22 8v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h20z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'B', 'B', 'B']
    }, {
      name: 'junction-left-green',
      type: 'junction-green',
      svg: '<path d="M16 22h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4h8v20z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'A', 'B', 'B']
    }, {
      name: 'junction-top-green',
      type: 'junction-green',
      svg: '<path d="M2 16v-8h4a2 2 0 0 0 2-2v-4h8v4a2 2 0 0 0 2 2h4v8h-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'A', 'B']
    }, {
      name: 'junction-right-green',
      type: 'junction-green',
      svg: '<path d="M8 2h8v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'A']
    }, {
      name: 'connect-green',
      type: 'connect-green',
      svg: '<path d="M16 2v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'cross-vertical-green',
      type: 'cross-green',
      svg: '<path d="M16 2v20h-8v-20zM2 8h6v8h-6zM16 8h6v8h-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'cross-horizontal-green',
      type: 'cross-green',
      svg: '<path d="M22 16h-20v-8h20zM16 2v6h-8v-6zM16 16v6h-8v-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'horizontal-blue',
      type: 'bar-blue',
      svg: '<path d="M2 8h20v8h-20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'C', 'A', 'C']
    }, {
      name: 'vertical-blue',
      type: 'bar-blue',
      svg: '<path d="M16 2v20h-8v-20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'A', 'C', 'A']
    }, {
      name: 'corner-left-bottom-blue',
      type: 'corner-blue',
      svg: '<path d="M2 8h4a10 10 0 0 1 10 10v4h-8v-4a2 2 0 0 0-2-2h-4z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'A', 'C', 'C']
    }, {
      name: 'corner-left-top-blue',
      type: 'corner-blue',
      svg: '<path d="M16 2v4a10 10 0 0 1-10 10h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="blue" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'A', 'A', 'C']
    }, {
      name: 'corner-right-top-blue',
      type: 'corner-blue',
      svg: '<path d="M22 16h-4a10 10 0 0 1-10-10v-4h8v4a2 2 0 0 0 2 2h4z" fill="blue" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'A', 'A']
    }, {
      name: 'corner-right-bottom-blue',
      type: 'corner-blue',
      svg: '<path d="M8 22v-4a10 10 0 0 1 10-10h4v8h-4a2 2 0 0 0-2 2v4z" fill="blue" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'C', 'C', 'A']
    }, {
      name: 'junction-bottom-blue',
      type: 'junction-blue',
      svg: '<path d="M22 8v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['A', 'C', 'C', 'C']
    }, {
      name: 'junction-left-blue',
      type: 'junction-blue',
      svg: '<path d="M16 22h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4h8v20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'A', 'C', 'C']
    }, {
      name: 'junction-top-blue',
      type: 'junction-blue',
      svg: '<path d="M2 16v-8h4a2 2 0 0 0 2-2v-4h8v4a2 2 0 0 0 2 2h4v8h-20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'A', 'C']
    }, {
      name: 'junction-right-blue',
      type: 'junction-blue',
      svg: '<path d="M8 2h8v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'C', 'A']
    }, {
      name: 'connect-blue',
      type: 'connect-blue',
      svg: '<path d="M16 2v4a2 2 0 0 0 2 2h4v8h-4a2 2 0 0 0-2 2v4h-8v-4a2 2 0 0 0-2-2h-4v-8h4a2 2 0 0 0 2-2v-4z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'C', 'C']
    }, {
      name: 'cross-vertical-blue-blue',
      type: 'connect-blue',
      svg: '<path d="M16 2v20h-8v-20zM2 8h6v8h-6zM16 8h6v8h-6z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'C', 'C']
    }, {
      name: 'cross-horizontal-blue-blue',
      type: 'connect-blue',
      svg: '<path d="M22 16h-20v-8h20zM16 2v6h-8v-6zM16 16v6h-8v-6z" fill="blue" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'C', 'C', 'C']
    }, {
      name: 'cross-vertical-blue-green',
      type: 'cross-vertical',
      svg: '<path d="M16 2v20h-8v-20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M2 8h6v8h-6zM16 8h6v8h-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'B', 'C', 'B']
    }, {
      name: 'cross-vertical-green-blue',
      type: 'cross-vertical',
      svg: '<path d="M16 2v20h-8v-20z" fill="green" stroke="black" stroke-width="1"></path><path d="M2 8h6v8h-6zM16 8h6v8h-6z" fill="blue" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'C', 'B', 'C']
    }, {
      name: 'cross-horizontal-green-blue',
      type: 'cross-horizontal',
      svg: '<path d="M22 16h-20v-8h20z" fill="blue" stroke="black" stroke-width="1"></path><path d="M16 2v6h-8v-6zM16 16v6h-8v-6z" fill="green" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="orange" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="yellow" stroke="black" stroke-width="1"></path>',
      edge: ['B', 'C', 'B', 'C']
    }, {
      name: 'cross-horizontal-blue-green',
      type: 'cross-horizontal',
      svg: '<path d="M22 16h-20v-8h20z" fill="green" stroke="black" stroke-width="1"></path><path d="M16 2v6h-8v-6zM16 16v6h-8v-6z" fill="blue" stroke="black" stroke-width="1"></path><path d="M0 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2" fill="orange" stroke="black" stroke-width="1"></path><path d="M20 0a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M4 24a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2" fill="yellow" stroke="black" stroke-width="1"></path><path d="M24 20a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2" fill="orange" stroke="black" stroke-width="1"></path>',
      edge: ['C', 'B', 'C', 'B']
    }
  ]
}
tileSets.push(tileSetBicolorPipeline)

const tileSetCercles = {
  name: 'Cercles',
  item: 'cercles',
  tiles: [
    {
      name: 'black',
      type: 'black',
      svg: '<path d="M0 0h24v24h-24z" fill="black" stroke="none"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'white',
      type: 'white',
      svg: '<path d="M0 0h24v24h-24z" fill="white" stroke="none"></path>',
      edge: ['W', 'W', 'W', 'W']
    }, {
      name: 'half-black-top',
      type: 'half-black',
      svg: '<path d="M0 0a12 12 0 0 0 24 0z" fill="black" stroke="none"></path><path d="M0 0a12 12 0 0 0 24 0v24h-24z" fill="white" stroke="none"></path>',
      edge: ['B', 'W', 'W', 'W']
    }, {
      name: 'half-black-right',
      type: 'half-black',
      svg: '<path d="M24 0a12 12 0 0 0 0 24z" fill="black" stroke="none"></path><path d="M24 0a12 12 0 0 0 0 24h-24v-24z" fill="white" stroke="none"></path>',
      edge: ['W', 'B', 'W', 'W']
    }, {
      name: 'half-black-bottom',
      type: 'half-black',
      svg: '<path d="M24 24a12 12 0 0 0-24 0z" fill="black" stroke="none"></path><path d="M24 24a12 12 0 0 0-24 0v-24h24z" fill="white" stroke="none"></path>',
      edge: ['W', 'W', 'B', 'W']
    }, {
      name: 'half-black-left',
      type: 'half-black',
      svg: '<path d="M0 24a12 12 0 0 0 0-24z" fill="black" stroke="none"></path><path d="M0 24a12 12 0 0 0 0-24h24v24z" fill="white" stroke="none"></path>',
      edge: ['W', 'W', 'W', 'B']
    }, {
      name: 'half-white-top',
      type: 'half-white',
      svg: '<path d="M0 0a12 12 0 0 0 24 0z" fill="white" stroke="none"></path><path d="M0 0a12 12 0 0 0 24 0v24h-24z" fill="black" stroke="none"></path>',
      edge: ['W', 'B', 'B', 'B']
    }, {
      name: 'half-white-right',
      type: 'half-white',
      svg: '<path d="M24 0a12 12 0 0 0 0 24z" fill="white" stroke="none"></path><path d="M24 0a12 12 0 0 0 0 24h-24v-24z" fill="black" stroke="none"></path>',
      edge: ['B', 'W', 'B', 'B']
    }, {
      name: 'half-white-bottom',
      type: 'half-white',
      svg: '<path d="M24 24a12 12 0 0 0-24 0z" fill="white" stroke="none"></path><path d="M24 24a12 12 0 0 0-24 0v-24h24z" fill="black" stroke="none"></path>',
      edge: ['B', 'B', 'W', 'B']
    }, {
      name: 'half-white-left',
      type: 'half-white',
      svg: '<path d="M0 24a12 12 0 0 0 0-24z" fill="white" stroke="none"></path><path d="M0 24a12 12 0 0 0 0-24h24v24z" fill="black" stroke="none"></path>',
      edge: ['B', 'B', 'B', 'W']
    }, {
      name: 'quarter-black-tr',
      type: 'quarter-black',
      svg: '<path d="M0 0a24 24 0 0 0 24 24v-24z" fill="black" stroke="none"></path><path d="M0 0a24 24 0 0 0 24 24h-24z" fill="white" stroke="none"></path>',
      edge: ['B', 'B', 'W', 'W']
    }, {
      name: 'quarter-black-rb',
      type: 'quarter-black',
      svg: '<path d="M24 0a24 24 0 0 0-24 24h24z" fill="black" stroke="none"></path><path d="M24 0a24 24 0 0 0-24 24v-24z" fill="white" stroke="none"></path>',
      edge: ['W', 'B', 'B', 'W']
    }, {
      name: 'quarter-black-bl',
      type: 'quarter-black',
      svg: '<path d="M24 24a24 24 0 0 0-24-24v24z" fill="black" stroke="none"></path><path d="M24 24a24 24 0 0 0-24-24h24z" fill="white" stroke="none"></path>',
      edge: ['W', 'W', 'B', 'B']
    }, {
      name: 'quarter-black-lt',
      type: 'quarter-black',
      svg: '<path d="M0 24a24 24 0 0 0 24-24h-24z" fill="black" stroke="none"></path><path d="M0 24a24 24 0 0 0 24-24v24z" fill="white" stroke="none"></path>',
      edge: ['B', 'W', 'W', 'B']
    }, {
      name: 'quarter-white-tr',
      type: 'quarter-white',
      svg: '<path d="M0 0a24 24 0 0 0 24 24v-24z" fill="white" stroke="none"></path><path d="M0 0a24 24 0 0 0 24 24h-24z" fill="black" stroke="none"></path>',
      edge: ['W', 'W', 'B', 'B']
    }, {
      name: 'quarter-white-rb',
      type: 'quarter-white',
      svg: '<path d="M24 0a24 24 0 0 0-24 24h24z" fill="white" stroke="none"></path><path d="M24 0a24 24 0 0 0-24 24v-24z" fill="black" stroke="none"></path>',
      edge: ['B', 'W', 'W', 'B']
    }, {
      name: 'quarter-white-bl',
      type: 'quarter-white',
      svg: '<path d="M24 24a24 24 0 0 0-24-24v24z" fill="white" stroke="none"></path><path d="M24 24a24 24 0 0 0-24-24h24z" fill="black" stroke="none"></path>',
      edge: ['B', 'B', 'W', 'W']
    }, {
      name: 'quarter-white-lt',
      type: 'quarter-white',
      svg: '<path d="M0 24a24 24 0 0 0 24-24h-24z" fill="white" stroke="none"></path><path d="M0 24a24 24 0 0 0 24-24v24z" fill="black" stroke="none"></path>',
      edge: ['W', 'B', 'B', 'W']
    }, {
      name: 'diabolo-black-top',
      type: 'diabolo-black',
      svg: '<path d="M0 0a12 12 0 0 0 24 0zM0 24a12 12 0 0 1 24 0z" fill="black" stroke="none"></path><path d="M0 0a12 12 0 0 0 12 12 12 12 0 0 0-12 12zM24 24a12 12 0 0 0-12-12 12 12 0 0 0 12-12z" fill="white" stroke="none"></path>',
      edge: ['B', 'W', 'B', 'W']
    }, {
      name: 'diabolo-black-right',
      type: 'diabolo-black',
      svg: '<path d="M24 0a12 12 0 0 0 0 24zM0 0a12 12 0 0 1 0 24z" fill="black" stroke="none"></path><path d="M24 0a12 12 0 0 0-12 12 12 12 0 0 0-12-12zM0 24a12 12 0 0 0 12-12 12 12 0 0 0 12 12z" fill="white" stroke="none"></path>',
      edge: ['W', 'B', 'W', 'B']
    }, {
      name: 'diabolo-white-top',
      type: 'diabolo-white',
      svg: '<path d="M0 0a12 12 0 0 0 24 0zM0 24a12 12 0 0 1 24 0z" fill="white" stroke="none"></path><path d="M0 0a12 12 0 0 0 12 12 12 12 0 0 0-12 12zM24 24a12 12 0 0 0-12-12 12 12 0 0 0 12-12z" fill="black" stroke="none"></path>',
      edge: ['W', 'B', 'W', 'B']
    }, {
      name: 'diabolo-white-right',
      type: 'diabolo-white',
      svg: '<path d="M24 0a12 12 0 0 0 0 24zM0 0a12 12 0 0 1 0 24z" fill="white" stroke="none"></path><path d="M24 0a12 12 0 0 0-12 12 12 12 0 0 0-12-12zM0 24a12 12 0 0 0 12-12 12 12 0 0 0 12 12z" fill="black" stroke="none"></path>',
      edge: ['B', 'W', 'B', 'W']
    }
  ]
}
tileSets.push(tileSetCercles)

const tileSetWall = {
  name: 'Briques',
  item: 'wall',
  tiles: [
    {
      name: 'one-one',
      type: 'one',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 8h24v-8M8 8v16M0 24h24" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['AAE', 'DCB', 'GGG', 'BCB']
    }, {
      name: 'two-one',
      type: 'one',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 24v-16h16v-8M16 8h8M0 24h24" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['AEF', 'BCB', 'GGG', 'BDD']
    }, {
      name: 'three-one',
      type: 'one',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 8h24v16M8 0v8M0 24h24" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['EFA', 'BDD', 'GGG', 'BCB']
    }, {
      name: 'four-one',
      type: 'one',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 0v8h24M16 8v16M0 24h24" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['FAA', 'BCB', 'GGG', 'DCB']
    }, {
      name: 'one-four',
      type: 'four',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 0h24v16h-24M8 16v8" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['GGG', 'DDC', 'EFA', 'CBC']
    }, {
      name: 'two-four',
      type: 'four',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 0h24M16 0v16M0 24v-8h24" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['GGG', 'CBC', 'FAA', 'CBD']
    }, {
      name: 'three-four',
      type: 'four',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M0 0h24M0 16h24v8M8 0v16" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['GGG', 'CBD', 'AAE', 'CBC']
    }, {
      name: 'four-four',
      type: 'four',
      svg: '<path d="M0 0h24v24h-24z" fill="brown" stroke="none"></path><path d="M24 0h-24v16h24M16 16v8" fill="none" stroke="blue" stroke-width="2"></path>',
      edge: ['GGG', 'CBC', 'AEF', 'DDC']
    }
  ]
}
tileSets.push(tileSetWall)

const tileSetTissu = {
  name: 'Tissu',
  item: 'tissu',
  tiles: [
    {
      name: 'empty',
      type: 'empty',
      svg: '<path d="M0 0h24v24h-24z" fill="white" stroke="none"></path>',
      edge: ['B', 'B', 'B', 'B']
    }, {
      name: 'horizontal',
      type: 'bar',
      svg: '<path d="M0 8h24v8h-24" fill="grey" stroke="none"></path><path d="M0 8h24M0 16h24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['B', 'A', 'B', 'A']
    }, {
      name: 'vertical',
      type: 'bar',
      svg: '<path d="M16 0v24h-8v-24" fill="grey" stroke="none"></path><path d="M16 0v24M8 0v24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['A', 'B', 'A', 'B']
    }, {
      name: 'cross-horizontal',
      type: 'cross',
      svg: '<path d="M24 16h-24v-8h24M8 0h8v5h-8M8 19h8v5h-8" fill="grey" stroke="none"></path><path d="M24 16h-24M24 8h-24M8 0v5M16 0v5M8 19v5M16 19v5" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['A', 'A', 'A', 'A']
    }, {
      name: 'cross-vertical',
      type: 'cross',
      svg: '<path d="M8 24v-24h8v24M24 8v8h-5v-8M5 8v8h-5v-8" fill="grey" stroke="none"></path><path d="M8 24v-24M16 24v-24M24 8h-5M24 16h-5M5 8h-5M5 16h-5" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['A', 'A', 'A', 'A']
    }
  ]
}
tileSets.push(tileSetTissu)

const tileSetTown = {
  name: 'Pièces',
  item: 'rooms',
  tiles: [
    {
      name: 'empty-white',
      type: 'empty',
      weight: 4,
      svg: '<path d="M0 0h24v24h-24z" fill="lightgrey" stroke="none"></path>',
      edge: ['BBB', 'BBB', 'BBB', 'BBB']
    }, {
      name: 'empty-green',
      type: 'wall',
      weight: 4,
      svg: '<path d="M0 0h24v24h-24z" fill="green" stroke="none"></path>',
      edge: ['VVV', 'VVV', 'VVV', 'VVV']
    }, {
      name: 'horizontal',
      type: 'corridor',
      weight: 4,
      svg: '<path d="M0 0h24v8h-24M0 16h24v8h-24" fill="green" stroke="none"></path><path d="M0 8h24v8h-24" fill="lightgrey" stroke="none"></path><path d="M0 8h24M0 16h24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VBV', 'VVV', 'VBV']
    }, {
      name: 'vertical',
      type: 'corridor',
      weight: 4,
      svg: '<path d="M24 0v24h-8v-24M8 0v24h-8v-24" fill="green" stroke="none"></path><path d="M16 0v24h-8v-24" fill="lightgrey" stroke="none"></path><path d="M16 0v24M8 0v24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VVV', 'VBV', 'VVV']
    }, {
      name: 'side-right',
      type: 'side',
      weight: 8,
      svg: '<path d="M0 0h16v24h-16z" fill="green" stroke="none"></path><path d="M16 0v24h8v-24z" fill="lightgrey" stroke="none"></path><path d="M16 0v24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVB', 'BBB', 'VVB', 'VVV']
    }, {
      name: 'side-bottom',
      type: 'side',
      weight: 8,
      svg: '<path d="M24 0v16h-24v-16z" fill="green" stroke="none"></path><path d="M24 16h-24v8h24z" fill="lightgrey" stroke="none"></path><path d="M24 16h-24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VVB', 'BBB', 'VVB']
    }, {
      name: 'side-left',
      type: 'side',
      weight: 8,
      svg: '<path d="M24 24h-16v-24h16z" fill="green" stroke="none"></path><path d="M8 24v-24h-8v24z" fill="lightgrey" stroke="none"></path><path d="M8 24v-24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BVV', 'VVV', 'BVV', 'BBB']
    }, {
      name: 'side-top',
      type: 'side',
      weight: 8,
      svg: '<path d="M0 24v-16h24v16z" fill="green" stroke="none"></path><path d="M0 8h24v-8h-24z" fill="lightgrey" stroke="none"></path><path d="M0 8h24" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BBB', 'BVV', 'VVV', 'BVV']
    }, {
      name: 'dot-top-right',
      type: 'corner',
      weight: 2,
      svg: '<path d="M0 0h16v8h8v16h-24z" fill="green" stroke="none"></path><path d="M16 0h8v8h-8z" fill="lightgrey" stroke="none"></path><path d="M16 0v8h8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVB', 'BVV', 'VVV', 'VVV']
    }, {
      name: 'dot-right-bottom',
      type: 'corner',
      weight: 2,
      svg: '<path d="M24 0v16h-8v8h-16v-24z" fill="green" stroke="none"></path><path d="M24 16v8h-8v-8z" fill="lightgrey" stroke="none"></path><path d="M24 16h-8v8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VVB', 'VVB', 'VVV']
    }, {
      name: 'dot-bottom-left',
      type: 'corner',
      weight: 2,
      svg: '<path d="M24 24h-16v-8h-8v-16h24z" fill="green" stroke="none"></path><path d="M8 24h-8v-8h8z" fill="lightgrey" stroke="none"></path><path d="M8 24v-8h-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VVV', 'BVV', 'VVB']
    }, {
      name: 'dot-left-top',
      type: 'corner',
      weight: 2,
      svg: '<path d="M0 24v-16h8v-8h16v24z" fill="green" stroke="none"></path><path d="M0 8v-8h8v8z" fill="lightgrey" stroke="none"></path><path d="M0 8h8v-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BVV', 'VVV', 'VVV', 'BVV']
    }, {
      name: 'turn-right-bottom',
      type: 'turn',
      weight: 1,
      svg: '<path d="M8 24v-16h16v8h-8v8z" fill="lightgrey" stroke="none"></path><path d="M0 0h24v8h-16v16h-8zM16 16h8v8h-8z" fill="green" stroke="none"></path><path d="M8 24v-16h16M16 24v-8h8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VBV', 'VBV', 'VVV']
    }, {
      name: 'turn-bottom-left',
      type: 'turn',
      weight: 1,
      svg: '<path d="M0 8h16v16h-8v-8h-8z" fill="lightgrey" stroke="none"></path><path d="M24 0v24h-8v-16h-16v-8zM8 16v8h-8v-8z" fill="green" stroke="none"></path><path d="M0 8h16v16M0 16h8v8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VVV', 'VBV', 'VBV']
    }, {
      name: 'turn-left-top',
      type: 'turn',
      weight: 1,
      svg: '<path d="M16 0v16h-16v-8h8v-8z" fill="lightgrey" stroke="none"></path><path d="M24 24h-24v-8h16v-16h8zM8 8h-8v-8h8z" fill="green" stroke="none"></path><path d="M16 0v16h-16M8 0v8h-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VVV', 'VVV', 'VBV']
    }, {
      name: 'turn-top-right',
      type: 'turn',
      weight: 1,
      svg: '<path d="M24 16h-16v-16h8v8h8z" fill="lightgrey" stroke="none"></path><path d="M0 24v-24h8v16h16v8zM16 8v-8h8v8z" fill="green" stroke="none"></path><path d="M24 16h-16v-16M24 8h-8v-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VBV', 'VVV', 'VVV']
    }, {
      name: 'bend-right-bottom',
      type: 'bend',
      weight: 2,
      svg: '<path d="M0 0h24v8h-16v16h-8z" fill="lightgrey" stroke="none"></path><path d="M8 8h16v16h-16z" fill="green" stroke="none"></path><path d="M8 24v-16h16" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BBB', 'BVV', 'BVV', 'BBB']
    }, {
      name: 'bend-bottom-left',
      type: 'bend',
      weight: 2,
      svg: '<path d="M24 0v24h-8v-16h-16v-8z" fill="lightgrey" stroke="none"></path><path d="M16 8v16h-16v-16z" fill="green" stroke="none"></path><path d="M0 8h16v16" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BBB', 'BBB', 'VVB', 'BVV']
    }, {
      name: 'bend-top-left',
      type: 'bend',
      weight: 2,
      svg: '<path d="M24 24h-24v-8h16v-16h8z" fill="lightgrey" stroke="none"></path><path d="M16 16h-16v-16h16z" fill="green" stroke="none"></path><path d="M16 0v16h-16" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVB', 'BBB', 'BBB', 'VVB']
    }, {
      name: 'bend-top-right',
      type: 'bend',
      weight: 2,
      svg: '<path d="M0 24v-24h8v16h16v8z" fill="lightgrey" stroke="none"></path><path d="M8 16v-16h16v16z" fill="green" stroke="none"></path><path d="M24 16h-16v-16" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BVV', 'VVB', 'BBB', 'BBB']
    }, {
      name: 'junction-side-top',
      type: 'door',
      weight: 2,
      svg: '<path d="M0 8h8v16h-8zM16 8h8v16h-8z" fill="green" stroke="none"></path><path d="M0 0h24v8h-8v16h-8v-16h-8z" fill="lightgrey" stroke="none"></path><path d="M0 8h8v16M16 24v-16h8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BBB', 'BVV', 'VBV', 'BVV']
    }, {
      name: 'junction-side-right',
      type: 'door',
      weight: 2,
      svg: '<path d="M16 0v8h-16v-8zM16 16v8h-16v-8z" fill="green" stroke="none"></path><path d="M24 0v24h-8v-8h-16v-8h16v-8z" fill="lightgrey" stroke="none"></path><path d="M16 0v8h-16M0 16h16v8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVB', 'BBB', 'VVB', 'VBV']
    }, {
      name: 'junction-side-bottom',
      type: 'door',
      weight: 2,
      svg: '<path d="M24 16h-8v-16h8zM8 16h-8v-16h8z" fill="green" stroke="none"></path><path d="M24 24h-24v-8h8v-16h8v16h8z" fill="lightgrey" stroke="none"></path><path d="M24 16h-8v-16M8 0v16h-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VVB', 'BBB', 'VVB']
    }, {
      name: 'junction-side-left',
      type: 'door',
      weight: 2,
      svg: '<path d="M8 24v-8h16v8zM8 8v-8h16v8z" fill="green" stroke="none"></path><path d="M0 24v-24h8v8h16v8h-16v8z" fill="lightgrey" stroke="none"></path><path d="M8 24v-8h16M24 8h-16v-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['BVV', 'VBV', 'BVV', 'BBB']
    }, {
      name: 'junction-center-top',
      type: 'junction',
      weight: 2,
      svg: '<path d="M0 0h24v8h-24zM0 16h8v8h-8zM16 16h8v8h-8z" fill="green" stroke="none"></path><path d="M0 8h24v8h-8v8h-8v-8h-8z" fill="lightgrey" stroke="none"></path><path d="M0 8h24M0 16h8v8M16 24v-8h8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VVV', 'VBV', 'VBV', 'VBV']
    }, {
      name: 'junction-center-right',
      type: 'junction',
      weight: 2,
      svg: '<path d="M24 0v24h-8v-24zM8 0v8h-8v-8zM8 16v8h-8v-8z" fill="green" stroke="none"></path><path d="M16 0v24h-8v-8h-8v-8h8v-8z" fill="lightgrey" stroke="none"></path><path d="M16 0v24M8 0v8h-8M0 16h8v8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VVV', 'VBV', 'VBV']
    }, {
      name: 'junction-center-bottom',
      type: 'junction',
      weight: 2,
      svg: '<path d="M24 24h-24v-8h24zM24 8h-8v-8h8zM8 8h-8v-8h8z" fill="green" stroke="none"></path><path d="M24 16h-24v-8h8v-8h8v8h8z" fill="lightgrey" stroke="none"></path><path d="M24 16h-24M24 8h-8v-8M8 0v8h-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VBV', 'VVV', 'VBV']
    }, {
      name: 'junction-center-left',
      type: 'junction',
      weight: 2,
      svg: '<path d="M0 24v-24h8v24zM16 24v-8h8v8zM16 8v-8h8v8z" fill="green" stroke="none"></path><path d="M8 24v-24h8v8h8v8h-8v8z" fill="lightgrey" stroke="none"></path><path d="M8 24v-24M16 24v-8h8M24 8h-8v-8" fill="none" stroke="black" stroke-width="0.5"></path>',
      edge: ['VBV', 'VBV', 'VBV', 'VVV']
    }
  ]
}
tileSets.push(tileSetTown)

const tileSetCircuit = {
  name: 'Circuit',
  item: 'circuit',
  tiles: [
    {
      name: 'bridge-horizontal',
      type: 'bridge',
      weight: 10,
      svg: '<path d="M0 0h6v6h-6zM18 0h6v6h-6zM0 18h6v6h-6zM18 18h6v6h-6z" fill="darkgreen"></path><path d="M6 0h12v6h-12zM6 18h12v6h-12z" fill="mediumspringgreen"></path><path d="M0 6h24v12h-24z" fill="darkgrey"></path><path d="M0 6h24M0 18h24M6 0v6M18 0v6M6 18v6M18 18v6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'P', 'W', 'P']
    }, {
      name: 'bridge-vertical',
      type: 'bridge',
      weight: 10,
      svg: '<path d="M24 0v6h-6v-6zM24 18v6h-6v-6zM6 0v6h-6v-6zM6 18v6h-6v-6z" fill="darkgreen"></path><path d="M24 6v12h-6v-12zM6 6v12h-6v-12z" fill="mediumspringgreen"></path><path d="M18 0v24h-12v-24z" fill="darkgrey"></path><path d="M18 0v24M6 0v24M24 6h-6M24 18h-6M6 6h-6M6 18h-6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['P', 'W', 'P', 'W']
    }, {
      name: 'component',
      type: 'component',
      weight: 200,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XR', 'XB', 'XL']
    }, {
      name: 'component-horizontal-right',
      type: 'component',
      weight: 50,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XR', 'XB', 'XR']
    }, {
      name: 'component-horizontal-left',
      type: 'component',
      weight: 50,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XL', 'XB', 'XL']
    }, {
      name: 'component-vertical-top',
      type: 'component',
      weight: 50,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XR', 'XT', 'XL']
    }, {
      name: 'component-vertical-bottom',
      type: 'component',
      weight: 50,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XB', 'XR', 'XB', 'XL']
    }, {
      name: 'component-center-top-left',
      type: 'component',
      weight: 10,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XL', 'XT', 'XL']
    }, {
      name: 'component-center-top-right',
      type: 'component',
      weight: 10,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XT', 'XR', 'XT', 'XR']
    }, {
      name: 'component-center-bottom-left',
      type: 'component',
      weight: 10,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XB', 'XL', 'XB', 'XL']
    }, {
      name: 'component-center-bottom-right',
      type: 'component',
      weight: 10,
      svg: '<path d="M0 0h24v24h-24z" fill="darkslategray"></path>',
      edge: ['XB', 'XR', 'XB', 'XR']
    }, {
      name: 'connection-top',
      type: 'connection',
      weight: 100,
      svg: '<path d="M0 0h6v16h-2v4h-4zM18 0h6v20h-4v-4h-2z" fill="darkgreen"></path><path d="M6 0h12v4h-12z" fill="mediumspringgreen"></path><path d="M6 4h12v12h2v4h-16v-4h2z" fill="darkgrey"></path><path d="M0 20h24v4h-24z" fill="darkslategrey"></path><path d="M6 0v16h-2v4h-4M18 0v16h2v4h4M4 20h16M6 16h12M6 4h12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'ZR', 'XT', 'ZL']
    }, {
      name: 'connection-top-follow',
      type: 'connection',
      weight: 50,
      svg: '<path d="M0 0h6v16h-2v4h-4zM18 0h6v20h-4v-4h-2z" fill="darkgreen"></path><path d="M6 0h12v4h-12z" fill="mediumspringgreen"></path><path d="M6 4h12v12h2v4h-16v-4h2z" fill="darkgrey"></path><path d="M0 20h24v4h-24z" fill="darkslategrey"></path><path d="M6 0v16h-2v4h-4M18 0v16h2v4h4M4 20h16M6 16h12M6 4h12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'ZR', 'XT', 'ZR']
    }, {
      name: 'connection-right',
      type: 'connection',
      weight: 100,
      svg: '<path d="M24 0v6h-16v-2h-4v-4zM24 18v6h-20v-4h4v-2z" fill="darkgreen"></path><path d="M24 6v12h-4v-12z" fill="mediumspringgreen"></path><path d="M20 6v12h-12v2h-4v-16h4v2z" fill="darkgrey"></path><path d="M4 0v24h-4v-24z" fill="darkslategrey"></path><path d="M24 6h-16v-2h-4v-4M24 18h-16v2h-4v4M4 4v16M8 6v12M20 6v12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZB', 'W', 'ZT', 'XR']
    }, {
      name: 'connection-right-follow',
      type: 'connection',
      weight: 50,
      svg: '<path d="M24 0v6h-16v-2h-4v-4zM24 18v6h-20v-4h4v-2z" fill="darkgreen"></path><path d="M24 6v12h-4v-12z" fill="mediumspringgreen"></path><path d="M20 6v12h-12v2h-4v-16h4v2z" fill="darkgrey"></path><path d="M4 0v24h-4v-24z" fill="darkslategrey"></path><path d="M24 6h-16v-2h-4v-4M24 18h-16v2h-4v4M4 4v16M8 6v12M20 6v12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZT', 'W', 'ZT', 'XR']
    }, {
      name: 'connection-bottom',
      type: 'connection',
      weight: 100,
      svg: '<path d="M24 24h-6v-16h2v-4h4zM6 24h-6v-20h4v4h2z" fill="darkgreen"></path><path d="M18 24h-12v-4h12z" fill="mediumspringgreen"></path><path d="M18 20h-12v-12h-2v-4h16v4h-2z" fill="darkgrey"></path><path d="M24 4h-24v-4h24z" fill="darkslategrey"></path><path d="M18 24v-16h2v-4h4M6 24v-16h-2v-4h-4M20 4h-16M18 8h-12M18 20h-12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['XB', 'ZB', 'W', 'ZA']
    }, {
      name: 'connection-bottom-follow',
      type: 'connection',
      weight: 100,
      svg: '<path d="M24 24h-6v-16h2v-4h4zM6 24h-6v-20h4v4h2z" fill="darkgreen"></path><path d="M18 24h-12v-4h12z" fill="mediumspringgreen"></path><path d="M18 20h-12v-12h-2v-4h16v4h-2z" fill="darkgrey"></path><path d="M24 4h-24v-4h24z" fill="darkslategrey"></path><path d="M18 24v-16h2v-4h4M6 24v-16h-2v-4h-4M20 4h-16M18 8h-12M18 20h-12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['XB', 'ZB', 'W', 'ZB']
    }, {
      name: 'connection-left',
      type: 'connection',
      weight: 100,
      svg: '<path d="M0 24v-6h16v2h4v4zM0 6v-6h20v4h-4v2z" fill="darkgreen"></path><path d="M0 18v-12h4v12z" fill="mediumspringgreen"></path><path d="M4 18v-12h12v-2h4v16h-4v-2z" fill="darkgrey"></path><path d="M20 24v-24h4v24z" fill="darkslategrey"></path><path d="M0 18h16v2h4v4M0 6h16v-2h4v-4M20 20v-16M16 18v-12M4 18v-12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZE', 'XL', 'ZF', 'W']
    }, {
      name: 'connection-left-follow',
      type: 'connection',
      weight: 100,
      svg: '<path d="M0 24v-6h16v2h4v4zM0 6v-6h20v4h-4v2z" fill="darkgreen"></path><path d="M0 18v-12h4v12z" fill="mediumspringgreen"></path><path d="M4 18v-12h12v-2h4v16h-4v-2z" fill="darkgrey"></path><path d="M20 24v-24h4v24z" fill="darkslategrey"></path><path d="M0 18h16v2h4v4M0 6h16v-2h4v-4M20 20v-16M16 18v-12M4 18v-12" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZF', 'XL', 'ZF', 'W']
    }, {
      name: 'corner-bottom-left',
      type: 'corner',
      weight: 100,
      svg: '<path d="M0 0h24v24h-20v-4h-4z" fill="darkgreen"></path></path><path d="M0 20h4v4h-4z" fill="darkslategrey"></path><path d="M0 20h4v4" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'S', 'ZB', 'ZR']
    }, {
      name: 'corner-left-top',
      type: 'corner',
      weight: 100,
      svg: '<path d="M24 0v24h-24v-20h4v-4z" fill="darkgreen"></path></path><path d="M4 0v4h-4v-4z" fill="darkslategrey"></path><path d="M4 0v4h-4" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZT', 'S', 'S', 'ZB']
    }, {
      name: 'corner-top-right',
      type: 'corner',
      weight: 100,
      svg: '<path d="M24 24h-24v-24h20v4h4z" fill="darkgreen"></path></path><path d="M24 4h-4v-4h4z" fill="darkslategrey"></path><path d="M24 4h-4v-4" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['ZF', 'ZA', 'S', 'S']
    }, {
      name: 'corner-right-bottom',
      type: 'corner',
      weight: 100,
      svg: '<path d="M0 24v-24h24v20h-4v4z" fill="darkgreen"></path><path d="M20 24v-4h4v4z" fill="darkslategrey"></path><path d="M20 24v-4h4" fill="none" stroke="black" stroke-width="1.5"></path><path d="M22 23a1 1 0 0 1 2 0 1 1 0 0 1-2 0z" fill="gainsboro"></path>',
      edge: ['S', 'ZL', 'ZE', 'S']
    }, {
      name: 'substrate',
      type: 'substrate',
      weight: 100,
      svg: '<path d="M0 0h24v24h-24z" fill="darkgreen">',
      edge: ['S', 'S', 'S', 'S']
    }, {
      name: 't-top',
      type: 't',
      weight: 1,
      svg: '<path d="M0 0h24v6h-24zM0 18h6v6h-6zM18 18h6v6h-6z" fill="darkgreen"></path><path d="M0 6h24v12h-6v6h-12v-6h-6z" fill="mediumspringgreen"></path><path d="M0 6h24M0 18h6v6M18 24v-6h6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'W', 'W']
    }, {
      name: 't-right',
      type: 't',
      weight: 1,
      svg: '<path d="M24 0v24h-6v-24zM6 0v6h-6v-6zM6 18v6h-6v-6z" fill="darkgreen"></path><path d="M18 0v24h-12v-6h-6v-12h6v-6z" fill="mediumspringgreen"></path><path d="M18 0v24M6 0v6h-6M0 18h6v6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'S', 'W', 'W']
    }, {
      name: 't-bottom',
      type: 't',
      weight: 1,
      svg: '<path d="M24 24h-24v-6h24zM24 6h-6v-6h6zM6 6h-6v-6h6z" fill="darkgreen"></path><path d="M24 18h-24v-12h6v-6h12v6h6z" fill="mediumspringgreen"></path><path d="M24 18h-24M24 6h-6v-6M6 0v6h-6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'W', 'S', 'W']
    }, {
      name: 't-left',
      type: 't',
      weight: 1,
      svg: '<path d="M0 24v-24h6v24zM18 24v-6h6v6zM18 6v-6h6v6z" fill="darkgreen"></path><path d="M6 24v-24h12v6h6v12h-6v6z" fill="mediumspringgreen"></path></path><path d="M6 24v-24M18 24v-6h6M24 6h-6v-6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'W', 'W', 'S']
    }, {
      name: 'track-horizontal',
      type: 'track',
      weight: 20,
      svg: '<path d="M0 0h24v6h-24zM0 18h24v6h-24z" fill="darkgreen"></path><path d="M0 6h24v12h-24z" fill="mediumspringgreen"></path><path d="M0 6h24M0 18h24" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'S', 'W']
    }, {
      name: 'track-vertical',
      type: 'track',
      weight: 20,
      svg: '<path d="M24 0v24h-6v-24zM6 0v24h-6v-24z" fill="darkgreen"></path><path d="M18 0v24h-12v-24z" fill="mediumspringgreen"></path><path d="M18 0v24M6 0v24" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'S', 'W', 'S']
    }, {
      name: 'transition-top',
      type: 'transition',
      weight: 4,
      svg: '<path d="M0 0h6v6.5h-3v11h1.5v1.5h1.5v5h-6zM24 24h-6v-5h1.5v-1.5h1.5v-11h-3v-6.5h6z" fill="darkgreen"></path><path d="M6 21h12v3h-12z" fill="mediumspringgreen"></path><path d="M6 0h12v6.5h3v11h-1.5v1.5h-1.5v2h-12v-2h-1.5v-1.5h-1.5v-11h3" fill="darkgrey"></path><path d="M6 24v-3h12v3M6 21v-2h-1.5v-1.5h-1.5v-11h3v9M6 0v5h-2M18 0v5h2M18 21v-2h1.5v-1.5h1.5v-11h-3v9" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['P', 'S', 'W', 'S']
    }, {
      name: 'transition-right',
      type: 'transition',
      weight: 4,
      svg: '<path d="M24 0v6h-6.5v-3h-11v1.5h-1.5v1.5h-5v-6zM0 24v-6h5v1.5h1.5v1.5h11v-3h6.5v6z" fill="darkgreen"></path><path d="M3 6v12h-3v-12z" fill="mediumspringgreen"></path><path d="M24 6v12h-6.5v3h-11v-1.5h-1.5v-1.5h-2v-12h2v-1.5h1.5v-1.5h11v3" fill="darkgrey"></path><path d="M0 6h3v12h-3M3 6h2v-1.5h1.5v-1.5h11v3h-9M24 6h-5v-2M24 18h-5v2M3 18h2v1.5h1.5v1.5h11v-3h-9" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'P', 'S', 'W']
    }, {
      name: 'transition-bottom',
      type: 'transition',
      weight: 4,
      svg: '<path d="M24 24h-6v-6.5h3v-11h-1.5v-1.5h-1.5v-5h6zM0 0h6v5h-1.5v1.5h-1.5v11h3v6.5h-6z" fill="darkgreen"></path><path d="M18 3h-12v-3h12z" fill="mediumspringgreen"></path><path d="M18 24h-12v-6.5h-3v-11h1.5v-1.5h1.5v-2h12v2h1.5v1.5h1.5v11h-3" fill="darkgrey"></path><path d="M18 0v3h-12v-3M18 3v2h1.5v1.5h1.5v11h-3v-9M18 24v-5h2M6 24v-5h-2M6 3v2h-1.5v1.5h-1.5v11h3v-9" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'S', 'P', 'S']
    }, {
      name: 'transition-left',
      type: 'transition',
      weight: 4,
      svg: '<path d="M0 24v-6h6.5v3h11v-1.5h1.5v-1.5h5v6zM24 0v6h-5v-1.5h-1.5v-1.5h-11v3h-6.5v-6z" fill="darkgreen"></path><path d="M21 18v-12h3v12z" fill="mediumspringgreen"></path><path d="M0 18v-12h6.5v-3h11v1.5h1.5v1.5h2v12h-2v1.5h-1.5v1.5h-11v-3" fill="darkgrey"></path><path d="M24 18h-3v-12h3M21 18h-2v1.5h-1.5v1.5h-11v-3h9M0 18h5v2M0 6h5v-2M21 6h-2v-1.5h-1.5v-1.5h-11v3h9" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'S', 'P']
    }, {
      name: 'turn-right-bottom',
      type: 'turn',
      weight: 10,
      svg: '<path d="M0 0h24v6h-18v18h-6zM18 24v-6h6v6z" fill="darkgreen"></path><path d="M6 6h18v12h-6v6h-12z" fill="mediumspringgreen"></path><path d="M6 24v-18h18M18 24v-6h6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'W', 'S']
    }, {
      name: 'turn-bottom-left',
      type: 'turn',
      weight: 10,
      svg: '<path d="M24 0v24h-6v-18h-18v-6zM0 18h6v6h-6z" fill="darkgreen"></path><path d="M18 6v18h-12v-6h-6v-12z" fill="mediumspringgreen"></path><path d="M0 6h18v18M0 18h6v6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'S', 'W', 'W']
    }, {
      name: 'turn-left-top',
      type: 'turn',
      weight: 10,
      svg: '<path d="M24 24h-24v-6h18v-18h6zM6 0v6h-6v-6z" fill="darkgreen"></path><path d="M18 18h-18v-12h6v-6h12z" fill="mediumspringgreen"></path><path d="M18 0v18h-18M6 0v6h-6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'S', 'S', 'W']
    }, {
      name: 'turn-top-right',
      type: 'turn',
      weight: 10,
      svg: '<path d="M0 24v-24h6v18h18v6zM24 6h-6v-6h6z" fill="darkgreen"></path><path d="M6 18v-18h12v6h6v12z" fill="mediumspringgreen"></path><path d="M24 18h-18v-18M24 6h-6v-6" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'W', 'S', 'S']
    }, {
      name: 'viad-horizontal',
      type: 'viad',
      weight: 1,
      svg: '<path d="M24 0v24h-24v-24z" fill="darkgreen"></path><path d="M24 6v12h-3v-12zM3 6v12h-3v-12z" fill="mediumspringgreen"></path><path d="M21 6v12h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5h-2v-12h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5z" fill="darkgrey"></path><path d="M0 6h3v12h-3M3 6h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5h2M24 6h-3v12h3M21 18h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5h-2" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'S', 'W']
    }, {
      name: 'vias-top',
      type: 'vias',
      weight: 3,
      svg: '<path d="M24 24h-24v-24h24z" fill="darkgreen"></path><path d="M18 3h-12v-3h12z" fill="mediumspringgreen"></path><path d="M18 21h-12v-2h-1.5v-1.5h-1.5v-11h1.5v-1.5h1.5v-2h12v2h1.5v1.5h1.5v11h-1.5v1.5h-1.5z" fill="darkgrey"></path><path d="M18 0v3h-12v-3M18 3v2h1.5v1.5h1.5v11h-1.5v1.5h-1.5v2l-12 0v-2h-1.5v-1.5h-1.5v-11h1.5v-1.5h1.5v-2" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['W', 'S', 'S', 'S']
    }, {
      name: 'vias-right',
      type: 'vias',
      weight: 3,
      svg: '<path d="M0 24v-24h24v24z" fill="darkgreen"></path><path d="M21 18v-12h3v12z" fill="mediumspringgreen"></path><path d="M3 18v-12h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5h2v12h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5z" fill="darkgrey"></path><path d="M24 18h-3v-12h3M21 18h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5h-2l0-12h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5h2" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'W', 'S', 'S']
    }, {
      name: 'vias-bottom',
      type: 'vias',
      weight: 3,
      svg: '<path d="M0 0h24v24h-24z" fill="darkgreen"></path><path d="M6 21h12v3h-12z" fill="mediumspringgreen"></path><path d="M6 3h12v2h1.5v1.5h1.5v11h-1.5v1.5h-1.5v2h-12v-2h-1.5v-1.5h-1.5v-11h1.5v-1.5h1.5z" fill="darkgrey"></path><path d="M6 24v-3h12v3M6 21v-2h-1.5v-1.5h-1.5v-11h1.5v-1.5h1.5v-2l12 0v2h1.5v1.5h1.5v11h-1.5v1.5h-1.5v2" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'S', 'W', 'S']
    }, {
      name: 'vias-left',
      type: 'vias',
      weight: 3,
      svg: '<path d="M24 0v24h-24v-24z" fill="darkgreen"></path><path d="M3 6v12h-3v-12z" fill="mediumspringgreen"></path><path d="M21 6v12h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5h-2v-12h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5z" fill="darkgrey"></path><path d="M0 6h3v12h-3M3 6h2v-1.5h1.5v-1.5h11v1.5h1.5v1.5h2l0 12h-2v1.5h-1.5v1.5h-11v-1.5h-1.5v-1.5h-2" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'S', 'S', 'W']
    }, {
      name: 'wire-horizontal',
      type: 'wire',
      weight: 5,
      svg: '<path d="M0 0h24v6h-24zM0 18h24v6h-24z" fill="darkgreen"></path><path d="M0 6h24v12h-24z" fill="darkgrey"></path><path d="M0 6h24M0 18h24" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['S', 'P', 'S', 'P']
    }, {
      name: 'wire-vertical',
      type: 'wire',
      weight: 5,
      svg: '<path d="M24 0v24h-6v-24zM6 0v24h-6v-24z" fill="darkgreen"></path><path d="M18 0v24h-12v-24z" fill="darkgrey"></path><path d="M18 0v24M6 0v24" fill="none" stroke="black" stroke-width="1.5"></path>',
      edge: ['P', 'S', 'P', 'S']
    }, {
      name: 'skew-top-right',
      type: 'skew',
      weight: 20,
      svg: '<path d="M24 0v24h-24v-24z" fill="darkgreen"></path><path d="M6 0h12l6 6v12z" fill="mediumspringgreen"></path><path d="M5.25 0h1.5l17.25 17.25v1.5zM17.25 0h1.5l5.25 5.25v1.5z" fill="black"></path>',
      edge: ['W', 'W', 'S', 'S']
    }, {
      name: 'skew-right-bottom',
      type: 'skew',
      weight: 20,
      svg: '<path d="M24 24h-24v-24h24z" fill="darkgreen"></path><path d="M24 6v12l-6 6h-12z" fill="mediumspringgreen"></path><path d="M24 5.25v1.5l-17.25 17.25h-1.5zM24 17.25v1.5l-5.25 5.25h-1.5z" fill="black"></path>',
      edge: ['S', 'W', 'W', 'S']
    }, {
      name: 'skew-bottom-left',
      type: 'skew',
      weight: 20,
      svg: '<path d="M0 24v-24h24v24z" fill="darkgreen"></path><path d="M18 24h-12l-6-6v-12z" fill="mediumspringgreen"></path><path d="M18.75 24h-1.5l-17.25-17.25v-1.5zM6.75 24h-1.5l-5.25-5.25v-1.5z" fill="black"></path>',
      edge: ['S', 'S', 'W', 'W']
    }, {
      name: 'skew-left-top',
      type: 'skew',
      weight: 20,
      svg: '<path d="M0 0h24v24h-24z" fill="darkgreen"></path><path d="M0 18v-12l6-6h12z" fill="mediumspringgreen"></path><path d="M0 18.75v-1.5l17.25-17.25h1.5zM0 6.75v-1.5l5.25-5.25h1.5z" fill="black"></path>',
      edge: ['W', 'S', 'S', 'W']
    }, {
      name: 'dskew-down',
      type: 'dskew',
      weight: 20,
      svg: '<path d="M24 0v24h-24v-24z" fill="darkgreen"></path><path d="M6 0h12l6 6v12zM0 6l18 18h-12l-6-6z" fill="mediumspringgreen"></path><path d="M5.25 0h1.5l17.25 17.25v1.5zM17.25 0h1.5l5.25 5.25v1.5zM0 5.25v1.5l17.25 17.25h1.5zM0 17.25v1.5l5.25 5.25h1.5z" fill="black"></path>',
      edge: ['W', 'W', 'W', 'W']
    }, {
      name: 'dskew-up',
      type: 'dskew',
      weight: 20,
      svg: '<path d="M24 24h-24v-24h24z" fill="darkgreen"></path><path d="M24 6v12l-6 6h-12zM18 0l-18 18v-12l6-6z" fill="mediumspringgreen"></path><path d="M24 5.25v1.5l-17.25 17.25h-1.5zM24 17.25v1.5l-5.25 5.25h-1.5zM18.75 0h-1.5l-17.25 17.25v1.5zM6.75 0h-1.5l-5.25 5.25v1.5z" fill="black"></path>',
      edge: ['W', 'W', 'W', 'W']
    }
  ]
}
tileSets.push(tileSetCircuit)

// les types de chaque lot, dans l'ordre de leur première tuile
tileSets.forEach(tileSet => { tileSet.types = Array.from(new Set(tileSet.tiles.map(tile => tile.type))) })

// ////////////////////////////////////////////
// 2. Le cœur
// ////////////////////////////////////////////

/** Les items des réglages. */
export const COLLAPSE_ITEMS = {
  set: 'simu-collapse-set', // le lot de tuiles (son `item`)
  width: 'simu-collapse-width', // le nombre de tuiles en largeur
  height: 'simu-collapse-height', // en hauteur
  edges: 'simu-collapse-edges', // 'closed' ou 'torus'
  steps: 'simu-collapse-steps', // les pas par image
  instant: 'simu-collapse-instant' // 'yes' : aussi vite que possible, l'image dessinée à la fin
}

/** L'item des types gardés d'un lot : `yes|no|…`, dans l'ordre de `tileSet.types`. */
export const typesItem = set => `simu-collapse-types-${set}`

/** Pour chaque réglage numérique : la valeur par défaut, le minimum, le maximum. */
export const COLLAPSE_LIMITS = {
  width: [20, 2, 50],
  height: [12, 2, 25],
  steps: [5, 1, 50]
}

/**
 * Les réglages, lus dans les valeurs des items ; une valeur absente ou invalide prend la valeur par défaut, une valeur
 * hors limites est ramenée dedans.
 * @param {Object<string, string>} items - Les valeurs des items.
 * @returns {{tileSet: object, width: number, height: number, edges: string, steps: number, instant: boolean,
 *   types: boolean[]}} Les réglages (`types` : les types gardés du lot, tous par défaut).
 */
export const collapseSettings = (items = {}) => {
  const settings = {}
  for (const [key, [fallback, min, max]] of Object.entries(COLLAPSE_LIMITS)) {
    settings[key] = toInteger(items[COLLAPSE_ITEMS[key]], {fallback, min, max})
  }
  settings.tileSet = tileSets.find(set => set.item === items[COLLAPSE_ITEMS.set]) ?? tileSets.find(set => set.item === 'pipeline')
  settings.edges = items[COLLAPSE_ITEMS.edges] === 'torus' ? 'torus' : 'closed'
  settings.instant = items[COLLAPSE_ITEMS.instant] === 'yes'
  const kept = String(items[typesItem(settings.tileSet.item)] ?? '').split('|')
  settings.types = settings.tileSet.types.map((type, k) => kept[k] !== 'no')
  return settings
}

const OPPOSITE = [2, 3, 0, 1] // haut ↔ bas, droite ↔ gauche
const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]] // haut, droite, bas, gauche

/**
 * La grille et l'algorithme Wave Function Collapse, sur un lot de tuiles. Chaque case garde les tuiles encore
 * possibles ; à chaque pas :
 * 1. **observation** : la case encore indécise d'entropie la plus faible (entropie de Shannon des poids de ses tuiles
 *    possibles ; à égalité, au hasard) reçoit une tuile tirée selon les poids ;
 * 2. **propagation** : de proche en proche, chaque voisine perd les tuiles dont le bord ne raccorde avec aucune tuile
 *    possible de la case, tant que des cases perdent des tuiles ;
 * 3. **reprise** : si une case n'a plus aucune tuile possible (une contradiction), les tuiles posées dans un disque
 *    autour d'elle sont retirées, et les possibilités recalculées ; le disque grandit tant que les reprises se
 *    suivent sans que l'image avance. Quand il couvre toute la grille sans plus de succès, l'image est abandonnée
 *    (`abandoned` : certains lots ne se raccordent pas sur un tore de toutes les tailles).
 *
 * Les cases changées depuis le dernier dessin sont dans `changed` ; la tuile posée de chaque case dans `tile` (-1 :
 * aucune).
 */
export class CollapseGrid {
  /**
   * @param {object[]} tiles - Les tuiles du lot.
   */
  constructor (tiles) {
    this.tiles = tiles
    this.weights = tiles.map(tile => tile.weight ?? 1)
    const ids = new Map()
    this.edges = [0, 1, 2, 3].map(d => Int32Array.from(tiles, tile => {
      if (!ids.has(tile.edge[d])) { ids.set(tile.edge[d], ids.size) }
      return ids.get(tile.edge[d])
    }))
    this.edgeMarks = new Uint32Array(ids.size)
    this.stamp = 0
    this.width = 0
    this.height = 0
    this.allowed = []
  }

  /**
   * Fixe la taille et les bords ; la grille est vide jusqu'au `clear`.
   * @param {number} width - Le nombre de cases en largeur.
   * @param {number} height - En hauteur.
   * @param {boolean} torus - Le bord droit touche le bord gauche, le haut touche le bas.
   */
  init (width, height, torus) {
    this.width = width
    this.height = height
    this.torus = torus
    const n = width * height
    this.neighbours = new Int32Array(n * 4)
    for (let c = 0; c < n; c++) {
      const x = c % width
      const y = Math.floor(c / width)
      MOVES.forEach(([dx, dy], d) => {
        let nx = x + dx
        let ny = y + dy
        if (torus) {
          nx = (nx + width) % width
          ny = (ny + height) % height
        }
        this.neighbours[c * 4 + d] = nx < 0 || ny < 0 || nx >= width || ny >= height ? -1 : ny * width + nx
      })
    }
    this.clear(this.allowed)
  }

  /**
   * Vide la grille.
   * @param {number[]} allowed - Les indices des tuiles permises.
   */
  clear (allowed) {
    const n = this.width * this.height
    const count = this.tiles.length
    this.allowed = [...allowed]
    this.options = new Uint8Array(n * count)
    this.counts = new Int32Array(n)
    this.entropies = new Float64Array(n)
    this.tile = new Int32Array(n).fill(-1)
    this.filled = 0
    this.steps = 0
    this.retries = 0
    this.failures = 0 // les reprises depuis le dernier progrès
    this.best = 0
    this.abandoned = false // des reprises sur toute la grille, sans progrès : l'image semble impossible
    this.changed = new Set(Array.from({length: n}, (_, c) => c))
    this.#reset(Array.from({length: n}, (_, c) => c))
  }

  /** La grille est complète. */
  get done () { return this.allowed.length > 0 && this.filled === this.width * this.height }

  /** Aucune tuile n'est permise : l'image est impossible. */
  get impossible () { return this.allowed.length === 0 }

  // toutes les tuiles permises dans les cases indécises de la liste
  #reset (cells) {
    const count = this.tiles.length
    for (const c of cells) {
      if (this.tile[c] >= 0) { continue }
      this.options.fill(0, c * count, (c + 1) * count)
      for (const t of this.allowed) { this.options[c * count + t] = 1 }
      this.counts[c] = this.allowed.length
      this.#entropy(c)
    }
  }

  #entropy (c) {
    const count = this.tiles.length
    let sum = 0
    let sumLog = 0
    for (let t = 0; t < count; t++) {
      if (this.options[c * count + t] === 1) {
        const w = this.weights[t]
        sum += w
        sumLog += w * Math.log(w)
      }
    }
    this.entropies[c] = sum > 0 ? Math.log(sum) - sumLog / sum : 0
  }

  /**
   * Un pas : observation, propagation, et reprise si besoin.
   * @param {Random} random - Le générateur.
   * @returns {boolean} Un pas a été fait (faux : grille complète ou image impossible).
   */
  step (random) {
    if (this.done || this.impossible || this.abandoned) { return false }
    this.steps += 1
    // la case indécise d'entropie la plus faible (le bruit départage les égalités)
    let cell = -1
    let lowest = Infinity
    for (let c = 0; c < this.tile.length; c++) {
      if (this.tile[c] >= 0) { continue }
      const e = this.entropies[c] + random.float() * 1e-6
      if (e < lowest) {
        lowest = e
        cell = c
      }
    }
    const count = this.tiles.length
    const choices = []
    for (let t = 0; t < count; t++) { if (this.options[cell * count + t] === 1) { choices.push(t) } }
    if (choices.length === 0) {
      this.#recover(cell)
      return true
    }
    const tile = random.weightedPick(choices, t => this.weights[t])
    this.#place(cell, tile)
    const contradiction = this.#propagate([cell])
    if (contradiction >= 0) { this.#recover(contradiction) }
    if (this.filled > this.best) {
      this.best = this.filled
      this.failures = 0
    }
    return true
  }

  #place (cell, tile) {
    const count = this.tiles.length
    this.options.fill(0, cell * count, (cell + 1) * count)
    this.options[cell * count + tile] = 1
    this.counts[cell] = 1
    this.entropies[cell] = 0
    this.tile[cell] = tile
    this.filled += 1
    this.changed.add(cell)
  }

  // la propagation des contraintes ; renvoie la case sans tuile possible, ou -1
  #propagate (stack) {
    const count = this.tiles.length
    while (stack.length > 0) {
      const c = stack.pop()
      for (let d = 0; d < 4; d++) {
        const nb = this.neighbours[c * 4 + d]
        if (nb < 0) { continue }
        // les bords possibles de la case de ce côté
        this.stamp += 1
        const marks = this.edgeMarks
        for (let t = 0; t < count; t++) {
          if (this.options[c * count + t] === 1) { marks[this.edges[d][t]] = this.stamp }
        }
        const opposite = this.edges[OPPOSITE[d]]
        let removed = false
        for (let t = 0; t < count; t++) {
          if (this.options[nb * count + t] === 1 && marks[opposite[t]] !== this.stamp) {
            this.options[nb * count + t] = 0
            this.counts[nb] -= 1
            removed = true
          }
        }
        if (!removed) { continue }
        if (this.counts[nb] === 0) { return nb }
        this.#entropy(nb)
        stack.push(nb)
      }
    }
    return -1
  }

  // la reprise : retire les tuiles d'un disque autour de la case, puis recalcule toutes les possibilités
  #recover (cell) {
    let center = cell
    for (;;) {
      this.retries += 1
      this.failures += 1
      const radius = 1 + Math.floor(this.failures / 4)
      if (radius > 2 * Math.max(this.width, this.height)) {
        this.abandoned = true
        return
      }
      const cx = center % this.width
      const cy = Math.floor(center / this.width)
      for (let c = 0; c < this.tile.length; c++) {
        let dx = Math.abs(c % this.width - cx)
        let dy = Math.abs(Math.floor(c / this.width) - cy)
        if (this.torus) {
          dx = Math.min(dx, this.width - dx)
          dy = Math.min(dy, this.height - dy)
        }
        if (dx * dx + dy * dy <= radius * radius + radius && this.tile[c] >= 0) {
          this.tile[c] = -1
          this.filled -= 1
          this.changed.add(c)
        }
      }
      // toutes les cases indécises repartent de toutes les tuiles permises, contraintes par les tuiles posées
      const all = Array.from({length: this.tile.length}, (_, c) => c)
      this.#reset(all)
      const contradiction = this.#propagate(all.filter(c => this.tile[c] >= 0))
      if (contradiction < 0) { return }
      center = contradiction
    }
  }
}

/**
 * L'image en SVG autonome : les tuiles utilisées dans `<defs>`, une `<use>` par case remplie.
 * @param {CollapseGrid} grid - La grille.
 * @returns {string} Le fichier SVG.
 */
export const exportSvg = grid => {
  const used = new Set(Array.from(grid.tile).filter(t => t >= 0))
  const defs = [...used].map(t => `<g id="wfc-${grid.tiles[t].name}">${grid.tiles[t].svg}</g>`).join('')
  const uses = []
  grid.tile.forEach((t, c) => {
    if (t >= 0) { uses.push(`<use href="#wfc-${grid.tiles[t].name}" x="${(c % grid.width) * 24}" y="${Math.floor(c / grid.width) * 24}"/>`) }
  })
  const w = grid.width * 24
  const h = grid.height * 24
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${uses.join('')}</svg>`
}

// ////////////////////////////////////////////
// 3. Le contrôleur
// ////////////////////////////////////////////

const INSTANT_BUDGET = 25 // le temps de calcul par image en mode instantané (ms)
const ANNOUNCE_DELAY = 200

/**
 * Le contrôleur : la grille (`grid`), les réglages (`settings`, lus dans les items), la lecture. Créé à l'import du
 * module : l'image survit quand on quitte la vue (la lecture s'arrête).
 *
 * | Événement reçu | Effet |
 * | --- | --- |
 * | `simuCollapsePlay`, `simuCollapsePause` | poursuit (ou recommence, si elle est finie), arrête la construction |
 * | `simuCollapseStep` | un seul pas (et arrête la construction) |
 * | `simuCollapseNew` | une nouvelle image, construite aussitôt |
 * | `simuCollapseCopy` | copie l'image (un fichier SVG) dans le presse-papiers |
 *
 * @fires simuCollapseState - `{playing, filled, total, steps, retries, done, abandoned, impossible}`.
 * @fires simuCollapseLayout - Le lot ou la taille a changé : l'image est refaite.
 */
export class SimuCollapseController extends WController {
  constructor () {
    super()
    this.random = new Random()
    this.settings = collapseSettings()
    this.grids = new Map() // une grille par lot
    this.grid = null
    this.playing = false
    this.announced = 0
    this.listen(['simuCollapsePlay', 'simuCollapsePause', 'simuCollapseStep', 'simuCollapseNew', 'simuCollapseClear', 'simuCollapseCopy'])
    this.observeItems([...Object.values(COLLAPSE_ITEMS), ...tileSets.map(set => typesItem(set.item))])
  }

  itemsChanged (items) {
    const old = this.settings
    const s = collapseSettings(items)
    this.settings = s
    const allowed = s.tileSet.tiles.flatMap((tile, t) => s.types[s.tileSet.types.indexOf(tile.type)] ? [t] : [])
    let grid = this.grids.get(s.tileSet.item)
    if (grid === undefined) {
      grid = new CollapseGrid(s.tileSet.tiles)
      this.grids.set(s.tileSet.item, grid)
    }
    const layout = grid !== this.grid || grid.width !== s.width || grid.height !== s.height || grid.torus !== (s.edges === 'torus')
    const typesChanged = old.types.join() !== s.types.join() || old.tileSet !== s.tileSet
    this.grid = grid
    if (layout) {
      grid.allowed = allowed
      grid.init(s.width, s.height, s.edges === 'torus')
      this.emit('simuCollapseLayout', {})
    } else if (typesChanged) {
      grid.clear(allowed)
    }
    this.announce(true)
  }

  stop () { this.playing = false }

  simuCollapsePlayDispatched () {
    if (this.grid.done || this.grid.impossible || this.grid.abandoned) { this.grid.clear(this.grid.allowed) }
    this.playing = !this.grid.impossible
    this.announce(true)
  }

  simuCollapsePauseDispatched () {
    this.stop()
    this.announce(true)
  }

  // une grille finie (ou abandonnée) n'avance plus d'un pas : « Vider » ou « Nouvelle » en recommencent une
  simuCollapseStepDispatched () {
    this.stop()
    if (!this.grid.done && !this.grid.abandoned) { this.grid.step(this.random) }
    this.announce(true)
  }

  // une grille vide, sans la construire : on peut alors la suivre pas à pas
  simuCollapseClearDispatched () {
    this.stop()
    this.grid.clear(this.grid.allowed)
    this.announce(true)
  }

  simuCollapseNewDispatched () {
    this.grid.clear(this.grid.allowed)
    this.playing = !this.grid.impossible
    this.announce(true)
  }

  simuCollapseCopyDispatched () { writeClipboard(exportSvg(this.grid)) }

  /**
   * Avance la construction, pour une image.
   * @returns {boolean} Elle continue.
   */
  advance () {
    if (!this.playing) { return false }
    const grid = this.grid
    if (this.settings.instant) {
      const end = performance.now() + INSTANT_BUDGET
      while (!grid.done && performance.now() < end) { grid.step(this.random) }
    } else {
      for (let k = 0; k < this.settings.steps && !grid.done; k++) { grid.step(this.random) }
    }
    if (grid.done || grid.abandoned) {
      this.playing = false
      this.announce(true)
    } else {
      this.announce()
    }
    return this.playing
  }

  /** Annonce l'état, au plus cinq fois par seconde (toujours avec `force`). */
  announce (force = false) {
    const now = performance.now()
    if (!force && now - this.announced < ANNOUNCE_DELAY) { return }
    this.announced = now
    const grid = this.grid
    this.emit('simuCollapseState', {
      playing: this.playing,
      filled: grid?.filled ?? 0,
      total: grid === null ? 0 : grid.width * grid.height,
      steps: grid?.steps ?? 0,
      retries: grid?.retries ?? 0,
      done: grid?.done ?? false,
      abandoned: grid?.abandoned ?? false,
      impossible: grid?.impossible ?? false
    })
  }
}
export const simuCollapseController = new SimuCollapseController()

// ////////////////////////////////////////////
// 4. La vue
// ////////////////////////////////////////////

css(/* css */ `
simu-collapse { display: block; }
simu-collapse-board { display: block; min-width: 0; }
simu-collapse-board .sc-stage { height: max(20rem, calc(100dvh - 10.5rem)); display: flex; align-items: center;
  justify-content: center; }
[display-mode="phone"] simu-collapse-board .sc-stage { height: auto; aspect-ratio: var(--sc-ratio, 1); max-height: 75dvh; }
simu-collapse-board svg { display: block; max-width: 100%; max-height: 100%; width: 100%; height: 100%;
  border-radius: .3rem; box-shadow: var(--rc-elevation-1); background: var(--rc-surface); }
/* les tuiles se touchent sans liseré : les bords alignés sur les pixels de l'écran */
simu-collapse-board svg > g > use { shape-rendering: crispEdges; }

simu-collapse-panel .sc-types { display: flex; flex-direction: column; gap: .3rem; max-height: 22rem; overflow-y: auto; }
simu-collapse-panel .sc-type { display: flex; align-items: center; gap: .3rem; flex-wrap: wrap; }
simu-collapse-panel .sc-type svg { width: 1.6rem; height: 1.6rem; border-radius: .15rem; background: var(--rc-surface-raised); }
simu-collapse-panel .sc-type[off] svg { opacity: .35; }
simu-collapse-panel .sc-bar { height: .5rem; border-radius: .25rem; background: var(--rc-surface-raised); overflow: hidden; }
simu-collapse-panel .sc-bar > span { display: block; height: 100%; background: var(--rc-info); }
`, {name: 'simu-collapse'})

/**
 * L'image : un SVG à la taille de la place disponible, aux tuiles carrées (une `<use>` par case, vers les tuiles du
 * lot dans `<defs>`), mis à jour case par case.
 * @listens simuCollapseLayout - Refaire l'image.
 * @listens simuCollapseState - La construction : l'animation tourne.
 */
export class SimuCollapseBoard extends WComponent {
  attach () {
    this.innerHTML(/* html */ '<div class="sc-stage"></div>')
    this.elStage = this.element.querySelector('.sc-stage')
    this.animated = false
    this.listen(['simuCollapseLayout', 'simuCollapseState'])
    this.#layout()
    this.#animate()
  }

  detach () {
    simuCollapseController.stop()
    simuCollapseController.announce(true)
  }

  // le SVG : les tuiles du lot, une case par tuile de la grille
  #layout () {
    const grid = simuCollapseController.grid
    if (grid === null) { return }
    const w = grid.width * 24
    const h = grid.height * 24
    const defs = grid.tiles.map(tile => `<g id="wfc-${tile.name}">${tile.svg}</g>`).join('')
    const cells = Array.from({length: grid.width * grid.height}, (_, c) => `<use x="${(c % grid.width) * 24}" y="${Math.floor(c / grid.width) * 24}"></use>`).join('')
    this.elStage.style.setProperty('--sc-ratio', `${grid.width} / ${grid.height}`)
    this.elementInnerHTML(this.elStage, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet"><defs>${defs}</defs><g>${cells}</g></svg>`)
    this.elCells = Array.from(this.elStage.querySelectorAll('svg > g > use'))
    grid.changed = new Set(Array.from({length: this.elCells.length}, (_, c) => c))
    this.#draw()
  }

  // les cases changées
  #draw () {
    const grid = simuCollapseController.grid
    if (grid === null || this.elCells === undefined) { return }
    for (const c of grid.changed) {
      const t = grid.tile[c]
      if (t < 0) {
        this.elCells[c].removeAttribute('href')
      } else {
        this.elCells[c].setAttribute('href', `#wfc-${grid.tiles[t].name}`)
      }
    }
    grid.changed.clear()
  }

  #animate () {
    if (!this.animated) {
      this.animated = true
      this.setAnimationFrame('frameUpdate', 'frameRender')
    }
  }

  simuCollapseLayoutDispatched () {
    this.#layout()
    this.#animate()
  }

  simuCollapseStateDispatched () { this.#animate() }

  frameUpdate () { simuCollapseController.advance() }

  frameRender () {
    const controller = simuCollapseController
    // en mode instantané, l'image n'est dessinée qu'une fois finie (ou arrêtée)
    if (!(controller.playing && controller.settings.instant)) { this.#draw() }
    if (!controller.playing) {
      this.#draw()
      this.animated = false
      this.unsetAnimationFrame()
    }
  }
}
WComponent.define('simu-collapse-board', SimuCollapseBoard)

/**
 * Le panneau, à droite de l'image (dessous sur téléphone) : les commandes, la progression, le lot de tuiles (et ses
 * types gardés), les paramètres. Il ne connaît la simulation que par les items et les événements.
 * @fires simuCollapsePlay - Poursuit (ou recommence elle est finie), arrête la construction.
 * @fires simuCollapsePause - Si elle est finie), arrête la construction.
 * @fires simuCollapseStep - Un seul pas (et arrête la construction).
 * @fires simuCollapseNew - Une nouvelle image, construite aussitôt.
 * @fires simuCollapseClear - Vide entièrement la grille.
 * @fires simuCollapseCopy - Copie l'image (un fichier SVG) dans le presse-papiers.
 * @listens simuCollapseState - La progression.
 * @item {in/out} simu-collapse-* - Les réglages (`COLLAPSE_ITEMS`) et les types gardés de chaque lot (`simu-collapse-types-<lot>`).
 */
export class SimuCollapsePanel extends WComponent {
  attach () {
    const slider = (key, label) => {
      const [initial, min, max] = COLLAPSE_LIMITS[key]
      return `<label class="simu-row"><span>${label}</span><rc-slider data-item="${COLLAPSE_ITEMS[key]}" min="${min}" max="${max}" step="1" value="${initial}" label="${label}"></rc-slider></label>`
    }
    this.innerHTML(/* html */ `
      ${commandsHtml('simuCollapse', '<rc-text-button data-event="simuCollapseClear" title="Vide la grille, sans la construire : pour la suivre pas à pas"><rc-icon icon="eraser"></rc-icon>Vider</rc-text-button><rc-text-button data-event="simuCollapseCopy" title="Copie l\'image dans le presse-papiers : collez-la dans un fichier .svg"><rc-icon icon="copy"></rc-icon>Copier le SVG</rc-text-button>')}
      <section>
        <h3>Progression</h3>
        <div class="sc-bar"><span name="bar"></span></div>
        <div class="simu-line"><span>Cases remplies</span><span name="filled"></span></div>
        <div class="simu-line"><span>Pas</span><span name="steps"></span></div>
        <div class="simu-line"><span>Reprises</span><span name="retries"></span></div>
        <div class="simu-line"><span>État</span><span name="state"></span></div>
      </section>
      <section>
        <h3>Lot de tuiles</h3>
        <rc-select data-item="${COLLAPSE_ITEMS.set}" value="pipeline" options="${tileSets.map(set => `${set.name}#${set.item}`).join('|')}"></rc-select>
        <div class="sc-types" name="types"></div>
      </section>
      <section>
        <h3>Paramètres</h3>
        ${slider('width', 'Largeur')}
        ${slider('height', 'Hauteur')}
        <label class="simu-row"><span>Bords</span>
          <rc-select data-item="${COLLAPSE_ITEMS.edges}" value="closed" options="Fermés#closed|Tore#torus"></rc-select></label>
        ${slider('steps', 'Pas / image')}
        <rc-checkbox data-item="${COLLAPSE_ITEMS.instant}" title="Aussi vite que possible : l'image n'est dessinée qu'une fois finie">Instantané</rc-checkbox>
      </section>`)
    const q = selector => this.element.querySelector(selector)
    this.elPlay = q('[name="play"]')
    this.elPause = q('[name="pause"]')
    this.elStep = q('[name="step"]')
    this.elTypes = q('[name="types"]')
    this.elBar = q('[name="bar"]')
    this.fields = Object.fromEntries(['filled', 'steps', 'retries', 'state'].map(name => [name, q(`.simu-line [name="${name}"]`)]))
    this.set = null
    this.observeItems([COLLAPSE_ITEMS.set, ...tileSets.map(set => typesItem(set.item))])
    this.listen(['simuCollapseState', 'simuCollapseType'])
    simuCollapseController.announce(true)
  }

  // les types du lot : une case à cocher et les tuiles de chaque type
  itemsChanged (items) {
    const s = collapseSettings(items)
    this.settings = s
    if (this.set !== s.tileSet) {
      this.set = s.tileSet
      const html = s.tileSet.types.map((type, k) => {
        const tiles = s.tileSet.tiles.filter(tile => tile.type === type)
          .map(tile => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><title>${tile.name}\nedge : ${tile.edge.join(' · ')} (haut · droite · bas · gauche)</title>${tile.svg}</svg>`).join('')
        return `<div class="sc-type" data-type="${k}"><rc-checkbox data-event="simuCollapseType" data-param='{"type": ${k}}' title="Garder les tuiles « ${type} »"></rc-checkbox>${tiles}</div>`
      }).join('')
      this.elementInnerHTML(this.elTypes, html)
    }
    this.elTypes.querySelectorAll('.sc-type').forEach((row, k) => {
      row.toggleAttribute('off', !s.types[k])
      row.querySelector('rc-checkbox').toggleAttribute('checked', s.types[k])
    })
  }

  simuCollapseTypeDispatched ({type, value}) {
    const types = [...this.settings.types]
    types[Number(type)] = value === 'yes'
    this.setItem(typesItem(this.settings.tileSet.item), types.map(kept => kept ? 'yes' : 'no').join('|'))
  }

  simuCollapseStateDispatched ({playing, filled, total, steps, retries, done, abandoned, impossible}) {
    this.elPlay.hidden = playing
    this.elPause.hidden = !playing
    this.elStep.toggleAttribute('disabled', done || abandoned || impossible)
    const f = this.fields
    const percent = total === 0 ? 0 : 100 * filled / total
    this.elBar.style.width = `${percent.toFixed(1)}%`
    f.filled.textContent = `${formatNumber(filled, {locale: 'fr-FR', decimals: 0})} / ${formatNumber(total, {locale: 'fr-FR', decimals: 0})}`
    f.steps.textContent = formatNumber(steps, {locale: 'fr-FR', decimals: 0})
    f.retries.textContent = formatNumber(retries, {locale: 'fr-FR', decimals: 0})
    f.state.textContent = impossible ? 'aucune tuile gardée' : abandoned ? 'abandonnée (raccords impossibles)' : done ? 'terminée' : playing ? 'en cours…' : filled === 0 ? 'vide' : 'en pause'
  }
}
WComponent.define('simu-collapse-panel', SimuCollapsePanel)

// l'aide : deux onglets (principe, mode d'emploi)
const HELP_PRINCIPLE = `
### Une image qui se construit sous contraintes

L'image est une grille de tuiles carrées. Chaque tuile a quatre **bords** (haut, droite, bas, gauche) : deux tuiles
voisines doivent avoir le même bord de part et d'autre de leur côté commun (un tuyau continue, un nuage se prolonge, un
mur se raccorde). Au départ, toutes les tuiles sont possibles dans toutes les cases.

### L'algorithme

**Wave Function Collapse** (« effondrement de la fonction d'onde ») a été publié par **Maxim Gumin** en septembre
2016, sur GitHub. Le nom vient de la mécanique quantique : chaque case est une superposition de tuiles possibles,
jusqu'à ce qu'on l'« observe ». Il s'inspire de la *synthèse de modèles* de Paul Merrell (2007).

1. **Observation** : on choisit la case la plus contrainte, celle dont l'**entropie** est la plus faible (l'entropie
   mesure l'incertitude : elle tient compte du nombre de tuiles encore possibles et de leurs poids). On y pose une
   tuile, tirée au hasard selon les **poids** : une tuile de poids 40 sort vingt fois plus souvent qu'une tuile de
   poids 2.
2. **Propagation** : les voisines de la case perdent les tuiles dont le bord ne raccorde plus ; si elles perdent des
   tuiles, leurs propres voisines sont examinées, et ainsi de suite, de proche en proche.
3. **Contradiction** : il arrive qu'une case n'ait plus aucune tuile possible. On retire alors les tuiles posées
   autour d'elle (une **reprise**), et on repart ; si les reprises se suivent sans progrès, la zone retirée grandit.

On recommence jusqu'à ce que toutes les cases soient remplies : des règles purement locales donnent une image
cohérente, chaque fois différente.

### Dans les jeux

L'algorithme a été adopté par de nombreux jeux et outils de génération procédurale : par exemple *Townscaper*
(Oskar Stålberg), dont les villes se construisent sous les doigts du joueur, ou *Caves of Qud* (Freehold Games),
qui l'utilise pour ses cartes.
`

const HELP_GUIDE = `
### Les commandes

- **Lecture** / **Pause** : poursuit ou arrête la construction ; une image finie recommence à zéro.
- **Pas** : un seul pas (la construction s'arrête) ; pour voir l'observation et la propagation de près. Grisé
  quand l'image est finie.
- **Nouvelle** : une nouvelle image, construite aussitôt.
- **Vider** : une grille vide, sans la construire : pour suivre une nouvelle image pas à pas.
- **Copier le SVG** : copie l'image dans le presse-papiers. Collez-la dans un fichier d'extension \`.svg\` : c'est une
  image vectorielle, à toutes les tailles.

### La progression

- **Cases remplies** : la barre et le compte.
- **Pas** : les tuiles posées, reprises comprises.
- **Reprises** : les contradictions rencontrées. La propagation en évite la plupart ; certaines tailles de tore en
  provoquent beaucoup.
- **État** : *abandonnée* quand les reprises couvrent toute la grille sans succès : le lot ne peut pas se raccorder
  sur ce tore (les briques, par exemple, demandent un nombre pair de lignes). Changez la taille ou les bords.

### Le lot de tuiles

Choisissez un lot, puis les types de tuiles gardés : chaque ligne montre les tuiles d'un type, et sa case à cocher le
garde ou l'exclut. Sans certains types, l'image change de caractère (un paysage sans nuages, des tuyaux sans
croisements) ; sans les types nécessaires aux raccords, les reprises se multiplient. Le choix de chaque lot est gardé.

### Les paramètres

- **Largeur** et **Hauteur** : en nombre de tuiles (jusqu'à 50 × 25). Les tuiles restent carrées : l'image prend la
  plus grande taille qui tient dans la place disponible.
- **Bords** : **fermés**, ou **tore** (le bord droit raccorde au bord gauche, le haut au bas) : l'image se répète
  alors sans couture, comme un motif de papier peint.
- **Pas / image** : la vitesse de la construction.
- **Instantané** : aussi vite que possible ; l'image n'est dessinée qu'une fois finie.

### Pour aller plus loin

[Explications détaillées et références](#ele/not/table/4605/card)
`

const KEYS = [{key: 'F1', action: {event: 'gameHelp'}}]

/**
 * Wave Function Collapse (chemin `#…/wfc`, mode `collapse`) : l'en-tête, l'image et, à sa droite (dessous sur
 * téléphone), le panneau. L'aide (action `gameHelp` de l'en-tête, ou `F1`) : deux onglets, le principe et le mode
 * d'emploi.
 * @listens gameHelp - Ouvre l'aide.
 */
export class SimuCollapse extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title brick="wfc" label="Wave Function Collapse" actions="gameHelp"></view-title>
        <div class="simu-body">
          <simu-collapse-board></simu-collapse-board>
          <simu-collapse-panel class="simu-panel"></simu-collapse-panel>
        </div>
      </div>`)
    this.elHelp = null
    this.listen('gameHelp')
    keyboard.setViewKeys(KEYS, this)
  }

  gameHelpDispatched () {
    if (this.elHelp === null) {
      const tab = (value, label, icon, text) => `<rc-tab value="${value}" label="${label}" icon="${icon}"><div class="simu-help">${markdownToHtml(text)}</div></rc-tab>`
      const help = document.createElement('div')
      this.elementInnerHTML(help, /* html */ `
        <rc-dialog class="simu-help-dialog" label="Wave Function Collapse : aide" closedby="any">
          <rc-tabs>
            ${tab('principle', 'Principe', 'graduationcap', HELP_PRINCIPLE)}
            ${tab('guide', "Mode d'emploi", 'bookopen', HELP_GUIDE)}
          </rc-tabs>
          <footer><rc-text-button data-close="ok" default>Fermer</rc-text-button></footer>
        </rc-dialog>`)
      this.elHelp = help.firstElementChild
      this.element.append(this.elHelp)
    }
    this.elHelp.setAttribute('open', '')
  }
}
WComponent.define('simu-collapse', SimuCollapse)
