// tests/test-view-stl.mjs — node tests/run.mjs STL
// La brique STL : la liste des objets (les fichiers .stl des fiches Impressions 3D), le choix d'un fichier.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {viewOfMode, headerOfMode, viewActions, brickOfUnivers} from '/components/config/com-param-brick.mjs'

import {stlFile, stlOptions} from '/components/view-components/view-stl.mjs'

describe('STL — les objets', () => {
  const rows = [
    {id: 'eletdpaaaaaaaaaa', label: 'Pièce 10', files: 'b.stl\nnotice.pdf\nA.STL'},
    {id: 'eletdpbbbbbbbbbb', label: 'Pièce 2', files: 'clip.stl'},
    {id: 'eletdpcccccccccc', label: 'Sans STL', files: 'photo.jpg'},
    {id: 'eletdpdddddddddd', label: 'Vide', files: ''}
  ]
  const options = stlOptions(rows)
  assert('« Sans » d\'abord, puis les fiches dans l\'ordre alphanumérique', options.map(o => `${o.group ?? ''}:${o.label}`).join('|') ===
    ':Sans|Pièce 2:clip|Pièce 10:A|Pièce 10:b')
  assert('la valeur : <identifiant>/<nom> ; les autres fichiers ignorés', options[1].value === 'eletdpbbbbbbbbbb/clip.stl' && options[2].value === 'eletdpaaaaaaaaaa/A.STL' &&
    options.every(o => !o.value.endsWith('.pdf') && !o.value.endsWith('.jpg')))
  assert('le fichier d\'un choix', JSON.stringify(stlFile('eletdpbbbbbbbbbb/clip.stl')) === '{"id":"eletdpbbbbbbbbbb","name":"clip.stl"}')
  assert('… « Sans », une ancienne valeur (img/…), autre chose : aucun', stlFile('-') === null && stlFile('img/eletdp/2800/2800_clip_soudure_3.stl') === null &&
    stlFile('') === null && stlFile(undefined) === null && stlFile('eletdpbbbbbbbbbb/notice.pdf') === null)
})

describe('STL — la vue', () => {
  assert('la vue, l\'en-tête (sans « as »), les actions du bandeau', viewOfMode.stl.tag === 'view-stl' && headerOfMode.stl.tag === 'view-stl-header' &&
    headerOfMode.stl.as === undefined && viewActions.stlRotate.dataEvent === 'stlRotate' && viewActions.stlCamera.dataEvent === 'stlCamera' &&
    viewActions.stlFiles.content === 'view-stl-files')
  assert('l\'univers Bricolage/Électronique : plus d\'icônes ni de recherche', brickOfUnivers.ele.join() === 'not,ord,tdp,obj,stl,tsk')
})
