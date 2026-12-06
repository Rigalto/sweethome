// tests/test-app-search.mjs — node tests/run.mjs Recherche
// La recherche dans tous les univers : les briques cherchables, les fiches et les pages trouvées, les lignes des
// résultats et leur tri.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {STOP_WORDS_EN, STOP_WORDS_FR, searchTerms} from 'ricochet/ricochet-utils.mjs'
import {CARD_COLUMNS, DOC_COLUMNS, SEARCH_DOCS, cardLine, docLine, findCards, findPages, hasSearchWords, scopeItem, searchScopes, sortLines} from '/components/app-components/app-search.mjs'

describe('Recherche — les critères', () => {
  const sections = searchScopes()
  const all = sections.flatMap(s => s.scopes)
  assert('un univers par section, dans l\'ordre des univers', sections.map(s => s.univers).join() === 'hom,ele,prg,gam,sim,rom,inv,pot')
  assert('les briques à fiches, dans l\'ordre de leur univers', sections.find(s => s.univers === 'hom').scopes.join() === 'hom-dev,hom-not' &&
    sections.find(s => s.univers === 'ele').scopes.join() === 'ele-not,ele-ord,ele-tdp,ele-obj')
  assert('… les Livres : toutes leurs briques', sections.find(s => s.univers === 'rom').scopes.join() === 'rom-nov,rom-tom,rom-chp,rom-scn,rom-not,rom-chr,rom-loc,rom-acc,rom-spt,rom-evt')
  assert('… sans les briques non cherchables (arrosages, pots) ni les briques sans fiches', !all.includes('pot-arr') && !all.includes('pot-plt') &&
    !all.includes('hom-pln') && all.includes('pot-not') && all.includes('prg-not') && all.includes('gam-not') && all.includes('sim-not'))
  assert('les documentations : Ricochet en anglais, SweetHome en français', SEARCH_DOCS.map(d => `${d.scope}:${d.label}:${d.base}`).join() ===
    'doc-rco:Ricochet:prg/rco,doc-doc:SweetHome:prg/doc' && SEARCH_DOCS[0].stopWords === STOP_WORDS_EN && SEARCH_DOCS[1].stopWords === STOP_WORDS_FR)
  assert('l\'item d\'une case', scopeItem('hom-dev') === 'app-search-hom-dev' && scopeItem('doc-rco') === 'app-search-doc-rco')
  assert('des mots à chercher : 3 lettres, pas un mot vide', hasSearchWords('pompe') && !hasSearchWords('le la') && !hasSearchWords('les pour') && !hasSearchWords(''))
})

describe('Recherche — les fiches et les pages trouvées', () => {
  const terms = text => searchTerms(text, {stopWords: STOP_WORDS_FR}).join(' ')
  const rows = [
    {id: 'homdeva', label: 'N-NAS', title: 'NAS D-LINK', group: 'Réseau', terms: terms('N-NAS NAS D-LINK stockage des photos')},
    {id: 'homdevb', label: 'P-SALON', title: 'Prise du salon', group: '', terms: terms('P-SALON Prise du salon, consommation')},
    {id: 'homdevc', label: 'X', title: '', terms: ''}
  ]
  assert('chaque mot commence un terme', findCards(rows, 'stock nas').map(r => r.id).join() === 'homdeva')
  assert('… sans majuscules ni accents', findCards(rows, 'SALÔN').map(r => r.id).join() === 'homdevb')
  const scenes = [{id: 'romscna', terms: 't02 c16 s03 inspection', textTerms: 'aquarium vipere gabon'}, {id: 'romscnb', terms: 'aquarium'}]
  assert('les scènes : aussi par les mots de leur texte (Termes du texte)', findCards(scenes, 'vipère inspection').map(r => r.id).join() === 'romscna' &&
    findCards(scenes, 'aquarium').length === 2)
  assert('… tous les mots', findCards(rows, 'salon photos').length === 0)
  assert('un mot vide ignoré', findCards(rows, 'les prise').map(r => r.id).join() === 'homdevb')
  assert('le même tableau : le même index ; un autre : refait', findCards(rows, 'nas').length === 1 && findCards([...rows, {id: 'homdevd', terms: 'nasse'}], 'nas').length === 2)
  const entries = [
    {n: 'DriveSheet', k: 'c', g: 'adapters', t: '', p: 'DriveSheet.md'},
    {n: 'drive-sheet', k: 'm', g: 'adapters', t: '', p: 'drive-sheet.module.md'},
    {n: 'ITEMS', k: 'g', g: 'guides', t: '', p: '../ITEMS.md'},
    {n: 'RcDropdown', k: 'c', g: 'ui', t: 'rc-dropdown', p: 'RcDropdown.md'}
  ]
  const words = {'DriveSheet.md': 'drivesheet sheet spreadsheet', 'drive-sheet.module.md': 'drive sheet', '../ITEMS.md': 'items sheet', 'RcDropdown.md': 'dropdown window'}
  assert('les pages : par leur page (p)', findPages(entries, words, 'sheet', STOP_WORDS_EN).map(e => e.n).join() === 'DriveSheet,drive-sheet,ITEMS')
  assert('… avec les mots vides de la langue', findPages(entries, words, 'the window', STOP_WORDS_EN).map(e => e.n).join() === 'RcDropdown' &&
    findPages(entries, words, 'the window', STOP_WORDS_FR).length === 0)
  assert('… sans termes : rien', findPages(entries, null, 'sheet').length === 0)
})

describe('Recherche — les lignes et leur tri', () => {
  const line = cardLine({id: 'homdevabcdefghij', label: 'N-NAS', title: 'NAS', group: 'Réseau'}, 'hom-dev')
  assert('une fiche : univers, brique, groupe, étiquette, intitulé ; sa route', line.univers === 'Domotique' && line.brick === 'Dispositif' &&
    line.group === 'Réseau' && line.label === 'N-NAS' && line.title === 'NAS' && line.path === '#hom/dev/table/homdevabcdefghij/card')
  assert('… sans groupe ni intitulé : vides', cardLine({id: 'x'}, 'ele-not').group === '' && cardLine({id: 'x'}, 'ele-not').title === '')
  assert('les colonnes', CARD_COLUMNS.map(c => c.label).join() === 'Univers,Brique,Groupe,Étiquette,Intitulé' && DOC_COLUMNS.map(c => c.label).join() === 'Nom,Type,Groupe,Élément')
  const page = docLine({n: 'ViewPlansBuilding', k: 'c', g: 'view-components', t: 'view-plans-building', p: 'ViewPlansBuilding.md'}, 'prg/doc')
  assert('une page : nom, type, groupe (sans -components), élément ; sa route', page.name === 'ViewPlansBuilding' && page.kind === 'Classe' &&
    page.group === 'view' && page.element === 'view-plans-building' && page.path === '#prg/doc/page/ViewPlansBuilding')
  assert('… un guide, un module', docLine({n: 'ITEMS', k: 'g', p: '../ITEMS.md'}, 'prg/rco').path === '#prg/rco/page/ITEMS' &&
    docLine({n: 'search', k: 'm', p: 'search.module.md'}, 'prg/rco').path === '#prg/rco/page/search.module' && docLine({k: 'm'}, 'prg/rco').kind === 'Module')
  const lines = [cardLine({id: 'a', label: 'B2'}, 'inv-stk'), cardLine({id: 'b', label: 'B10'}, 'hom-not'), cardLine({id: 'c', label: 'A'}, 'inv-stk'), cardLine({id: 'd', label: 'Z'}, 'hom-dev')]
  assert('sans tri : l\'ordre des briques, puis l\'étiquette', sortLines(lines, '').map(l => l.label).join() === 'Z,B10,A,B2')
  assert('par une colonne, puis l\'étiquette (nombres compris)', sortLines(lines, 'univers').map(l => l.label).join() === 'B10,Z,A,B2')
  assert('… l\'ordre inverse', sortLines(lines, '-label').map(l => l.label).join() === 'Z,B10,B2,A')
  assert('… les pages par leur nom', sortLines([page, docLine({n: 'AppSearch', k: 'c', g: 'app-components'}, 'prg/doc')], 'kind').map(l => l.name).join() === 'AppSearch,ViewPlansBuilding')
})
