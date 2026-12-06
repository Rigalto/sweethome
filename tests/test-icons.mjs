// tests/test-icons.mjs — node tests/run.mjs Icons
// Le filtrage de la liste des icônes (components/view-components/view-icons.mjs) : catégories choisies d'après
// l'item, ordre alphabétique, filtre par texte (avec '!' pour exclure).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {iconcategory} from 'ricochet/icons/iconset.mjs'
import {iconCategories, chosenCategories, filterIcons} from '/components/view-components/view-icons.mjs'

const all = Object.keys(iconcategory)
const [first, second] = all

describe('Icons — catégories', () => {
  assert('toutes les catégories, triées', iconCategories.length === all.length &&
    iconCategories.every((name, i) => i === 0 || iconCategories[i - 1].localeCompare(name, 'fr') <= 0))
  assert('item jamais écrit : toutes', chosenCategories(undefined).length === all.length)
  assert('item vide : aucune', chosenCategories('').length === 0)
  assert('liste : les catégories nommées', JSON.stringify(chosenCategories(`${first} ${second}`)) === JSON.stringify([first, second]))
  assert('catégorie inconnue ignorée', JSON.stringify(chosenCategories(`${first} disparue`)) === JSON.stringify([first]))
})

describe('Icons — icônes', () => {
  const both = filterIcons([first, second])
  assert('sans doublon', new Set(both).size === both.length)
  assert('triées', both.every((icon, i) => i === 0 || both[i - 1] <= icon))
  assert('union des catégories', [...iconcategory[first], ...iconcategory[second]].every(icon => both.includes(icon)))
  assert('aucune catégorie : aucune icône', filterIcons([]).length === 0)
  const icons = filterIcons(all, 'arrow')
  assert('texte : le nom contient le texte', icons.length > 0 && icons.every(icon => icon.includes('arrow')))
  const others = filterIcons(all, '!arrow')
  assert('! : le nom ne contient pas le texte', others.length > 0 && others.every(icon => !icon.includes('arrow')))
  assert('les deux se complètent', icons.length + others.length === filterIcons(all).length)
  assert('! seul : pas de filtre', filterIcons(all, '!').length === filterIcons(all).length)
})

// la copie de travail de l'éditeur d'icône
const {IconDraft, pathErrorText} = await import('/components/view-components/view-icons.mjs')
const BAR = 'M4 11h16a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z'
const {translatePath, rotatePath} = await import('ricochet/ricochet-utils.mjs')

describe('Icons — copie de travail', () => {
  const draft = new IconDraft({name: 'minus', d: BAR})
  assert('au départ : rien à annuler', !draft.canUndo && !draft.canRedo && draft.errors.length === 0)
  assert('transformation appliquée', draft.apply(s => translatePath(s, 1, 0)) && draft.d === 'M5 11h16a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
  assert('annuler, refaire', draft.undo() && draft.d === BAR && draft.canRedo && draft.redo() && draft.d.startsWith('M5'))
  assert('une transformation qui ne change rien : pas d\'historique', !draft.apply(s => s) && draft.past.length === 1)
  draft.type('M5 11h16a1 1')
  draft.type('M5 11h16a1 1 0 0 1 0')
  assert('frappe : erreur de lecture, en français', draft.errors.length === 1 &&
    pathErrorText(draft.errors[0], draft.d).startsWith('nombre attendu après a'))
  assert('frappe : une erreur bloque les transformations', !draft.apply(s => rotatePath(s)))
  assert('une suite de frappes ne fait qu\'un pas d\'historique', draft.undo() && draft.d.startsWith('M5 11h16a1 1 0 0 1 0 2h'))
  assert('renommer, remplacer', draft.rename('minusbar') && draft.replace({name: 'add', d: 'M1 1z'}) &&
    draft.undo() && draft.name === 'minusbar')
  assert('la ligne pour iconset.mjs', draft.iconsetLine === `  minusbar: '${draft.d}',`)
  const compact = new IconDraft({name: 'x', d: 'M4 4h.5v1h-.5z'})
  compact.apply(s => translatePath(s, 1, 1))
  assert('un chemin compact reste compact', compact.d === 'M5 5h.5v1h-.5z')
  assert('réécriture en clair puis compacte', compact.write(false) && compact.d === 'M5 5h0.5v1h-0.5z' &&
    compact.write(true) && compact.d === 'M5 5h.5v1h-.5z')
  const restored = new IconDraft(JSON.parse(JSON.stringify(compact)), JSON.parse(JSON.stringify(compact)))
  assert('la session : état et historique retrouvés', restored.d === compact.d && restored.past.length === compact.past.length)
})

const {iconsetIssueText} = await import('/components/view-components/view-icons.mjs')
describe('Icons — écarts aux règles', () => {
  const codes = ['empty', 'shape-start', 'shape-end', 'command', 'decimals', 'bounds', 'writing', 'slope']
  assert('chaque code de checkIconsetPath a son texte', codes.every(code => iconsetIssueText({code}) !== code))
})

const {segmentEdits} = await import('/components/view-components/view-icons.mjs')
describe('Icons — commandes', () => {
  const draft = new IconDraft({name: 'minus', d: BAR})
  assert('valeurs d\'une commande', draft.apply(segmentEdits.values(1, [14])) && draft.d === 'M4 11h14a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
  assert('en absolu, le dessin ne change pas', draft.apply(segmentEdits.toggle(1)) && draft.d === 'M4 11H18a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
  assert('puis en relatif', draft.apply(segmentEdits.toggle(1)) && draft.d === 'M4 11h14a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
  assert('dupliquer : la copie juste après', draft.apply(segmentEdits.duplicate(1)) && draft.d === 'M4 11h14 14a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
  assert('supprimer', draft.apply(segmentEdits.remove(1)) && draft.d === 'M4 11h14a1 1 0 0 1 0 2h-16a1 1 0 0 1 0-2z')
})

const {shapeRanges, visibleSegments} = await import('/components/view-components/view-icons.mjs')
const {parsePath: readPath, serializePath: writePath} = await import('ricochet/ricochet-utils.mjs')
describe('Icons — formes', () => {
  const two = 'M4 4h2v2h-2zm10 0h2v2h-2z'
  const segments = readPath(two).segments
  assert('les formes : de M à M', JSON.stringify(shapeRanges(segments)) === '[{"start":0,"end":4},{"start":5,"end":9}]')
  assert('une forme cachée : la seconde reste en place (absolu)', writePath(visibleSegments(segments, new Set([0]))) === 'M14 4H16V6H14Z')
  const draft = new IconDraft({name: 'x', d: two})
  assert('insérer : l0 0 juste après', draft.apply(segmentEdits.insert(1)) && draft.d === 'M4 4h2l0 0v2h-2zm10 0h2v2h-2z')
  draft.undo()
  assert('insérer une commande absolue : au point courant', draft.apply(segmentEdits.insert(1, 'L')) && draft.d === 'M4 4h2L6 4v2h-2zm10 0h2v2h-2z')
  draft.undo()
  assert('insérer M, un arc', draft.apply(segmentEdits.insert(4, 'M')) && draft.d.startsWith('M4 4h2v2h-2zM4 4m10') &&
    draft.undo() && draft.apply(segmentEdits.insert(0, 'a')) && draft.d.startsWith('M4 4a1 1 0 0 1 0 0h2'))
  draft.undo()
  assert('une forme remplacée par son texte', draft.apply(segmentEdits.shape(1, 'm10 0h4v4h-4z')) && draft.d === 'M4 4h2v2h-2zm10 0h4v4h-4z')
  assert('un texte illisible ne change rien', !draft.apply(segmentEdits.shape(1, 'm10 0h')))
})

const {shapeEdits} = await import('/components/view-components/view-icons.mjs')
describe('Icons — actions sur une forme', () => {
  const three = 'M4 4h2v2h-2zm10 0h2v2h-2zM2 20h1v1h-1z'
  const run = (edit) => { const draft = new IconDraft({name: 'x', d: three}); draft.apply(edit); return draft.d }
  assert('descendre : échangée avec la suivante, M absolus', run(shapeEdits.move(0, 1)) === 'M14 4h2v2h-2zM4 4h2v2h-2zM2 20h1v1h-1z')
  assert('monter', run(shapeEdits.move(2, -1)) === 'M4 4h2v2h-2zM2 20h1v1h-1zM14 4h2v2h-2z')
  assert('la dernière ne descend pas', run(shapeEdits.move(2, 1)) === three)
  assert('supprimer : la suivante reste en place', run(shapeEdits.remove(0)) === 'M14 4h2v2h-2zM2 20h1v1h-1z')
  assert('ajouter une forme après', run(shapeEdits.add(0)) === 'M4 4h2v2h-2zM12 12zM14 4h2v2h-2zM2 20h1v1h-1z')
  assert('inverser le sens d\'une forme', run(shapeEdits.reverse(1)) === 'M4 4h2v2h-2zM14 4v2h2v-2h-2zM2 20h1v1h-1z')
})

const {translatePath: move, cleanPath} = await import('ricochet/ricochet-utils.mjs')
describe('Icons — transformer une forme, nettoyer', () => {
  const draft = new IconDraft({name: 'x', d: 'M4 4h2v2h-2zm10 0h2v2h-2z'})
  assert('une seule forme déplacée, l\'autre reste', draft.apply(shapeEdits.transform(1, s => move(s, 1, 2))) &&
    draft.d === 'M4 4h2v2h-2zM15 6h2v2h-2z')
  const dirty = new IconDraft({name: 'x', d: 'M17 8 14.16 5.16a1 1 0 0 1 2 0z'})
  assert('nettoyer', dirty.apply(cleanPath) && dirty.d === 'M17 8l-2.84-2.84a1 1 0 0 1 2 0z')
})
