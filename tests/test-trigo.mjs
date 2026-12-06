// tests/test-trigo.mjs — node tests/run.mjs Trigo
// Le coin arrondi du module « Trigonométrie » (components/mod-components/mod-trigo.mjs) : l'angle A-B-C arrondi par
// un arc de rayon donné, tangent aux deux droites ; l'intersection de deux droites, d'une droite et d'un cercle.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {lineCircle, lineLine, roundedCorner, transformLine} from '/components/mod-components/mod-trigo.mjs'

const corner = (xa, ya, xb, yb, xc, yc, radius) => roundedCorner({xa, ya, xb, yb, xc, yc, radius})

describe('Trigo — coin arrondi', () => {
  const square = corner(4, 20, 4, 4, 20, 4, 2)
  assert('angle droit : 90°, tangence à 2 du sommet', Math.abs(square.angle - 90) < 1e-9 && Math.abs(square.distance - 2) < 1e-9)
  assert('les points de tangence et le centre', square.start.x === 4 && Math.abs(square.start.y - 6) < 1e-9 &&
    Math.abs(square.end.x - 6) < 1e-9 && square.end.y === 4 && Math.abs(square.center.x - 6) < 1e-9 && Math.abs(square.center.y - 6) < 1e-9)
  assert('le chemin : ligne, arc (vers la droite : sens 1), ligne', square.code === 'l0-14a2 2 0 0 1 2-2l14 0')
  assert('dans l\'autre sens : sens 0', corner(20, 4, 4, 4, 4, 20, 2).code === 'l-14 0a2 2 0 0 0-2 2l0 14')
  assert('rayon nul : les deux lignes', corner(4, 20, 4, 4, 20, 4, 0).code === 'l0-16l16 0')
  const sharp = corner(4, 20, 12, 4, 20, 20, 2)
  assert('angle aigu : la tangence est plus loin du sommet', sharp.distance > 2 && sharp.sweep === 1 && sharp.code.includes('a2 2 0 0 1'))
  assert('rayon trop grand : erreur', corner(4, 20, 4, 4, 20, 4, 20).error !== undefined)
  assert('points alignés : erreur', corner(4, 4, 8, 8, 12, 12, 2).error !== undefined)
  assert('A confondu avec B : erreur', corner(4, 4, 4, 4, 12, 12, 2).error !== undefined)
})

describe('Trigo — intersection', () => {
  const near = (point, x, y) => Math.abs(point.x - x) < 1e-9 && Math.abs(point.y - y) < 1e-9
  const cross = lineLine([4, 4, 20, 20], [4, 20, 20, 4])
  assert('deux droites sécantes : un point', cross.points.length === 1 && near(cross.points[0], 12, 12))
  assert('… hors des segments donnés (des droites, pas des segments)', near(lineLine([0, 0, 1, 1], [10, 0, 10, 1]).points[0], 10, 10))
  assert('parallèles : aucun point ; confondues : dit', lineLine([0, 0, 10, 0], [0, 5, 10, 5]).points.length === 0 &&
    lineLine([0, 0, 10, 0], [0, 5, 10, 5]).same === false && lineLine([0, 0, 10, 0], [20, 0, 30, 0]).same === true)
  assert('deux points confondus : erreur', lineLine([1, 1, 1, 1], [0, 0, 2, 2]).error !== undefined)
  const two = lineCircle([0, 12, 24, 12], [12, 12, 5])
  assert('une droite et un cercle : deux points, de P1 vers P2', two.points.length === 2 && near(two.points[0], 7, 12) && near(two.points[1], 17, 12))
  const tangent = lineCircle([0, 7, 24, 7], [12, 12, 5])
  assert('tangente : un point', tangent.points.length === 1 && tangent.tangent === true && near(tangent.points[0], 12, 7))
  assert('trop loin : aucun point', lineCircle([0, 0, 24, 0], [12, 12, 5]).points.length === 0)
  assert('rayon nul : erreur', lineCircle([0, 0, 24, 0], [12, 12, 0]).error !== undefined)
  assert('la première droite : miroirs, quart de tour autour du centre', transformLine('h', [4, 6, 20, 18]).join() === '4,18,20,6' &&
    transformLine('v', [4, 6, 20, 18]).join() === '20,6,4,18' && transformLine('r', [4, 6, 20, 18]).join() === '18,4,6,20')
})
