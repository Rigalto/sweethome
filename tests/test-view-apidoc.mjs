// tests/test-view-apidoc.mjs — node tests/run.mjs Apidoc
// La documentation générée (view-apidoc) : les items d'une brique, le filtre, le tri, les groupes, l'adresse GitHub.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {APIDOC_ITEMS, apidocRows, apidocGroups, groupLabel, nextSort, pageKey, apidocTarget, apidocNeighbours, APIDOC_SORT} from '/components/view-components/view-apidoc.mjs'

const ENTRIES = [
  {n: 'WComponent', k: 'c', e: 'WController', g: 'core', s: 'src/core/w-component.mjs', p: 'WComponent.md', t: '', d: 'Base class of components.'},
  {n: 'bus', k: 'm', e: '', g: 'core', s: 'src/core/bus.mjs', p: 'bus.module.md', t: '', d: 'The synchronous event bus.'},
  {n: 'RcSelect', k: 'c', e: 'WComponent', g: 'ui', s: 'src/ui/rc-select.mjs', p: 'RcSelect.md', t: 'rc-select', d: 'A choice in a list.'},
  {n: 'ViewTitle', k: 'c', e: 'WComponent', g: 'view-components', s: 'components/view-components/view-shared.mjs', p: 'ViewTitle.md', t: 'view-title', d: "L'en-tête d'une vue."},
  {n: 'Using Ricochet', k: 'g', e: '', g: 'guides', s: 'docs/GUIDE.md', p: '../GUIDE.md', t: '', d: 'This guide explains.'}
]
const names = rows => rows.map(e => e.n).join(',')

describe('Apidoc — les items, les groupes', () => {
  assert('les items, propres à chaque brique ($)', Object.values(APIDOC_ITEMS).every(item => /^view-apidoc-\$-[a-z]+$/.test(item)))
  assert('le nom d\'un groupe de SweetHome', groupLabel('view-components') === 'view' && groupLabel('core') === 'core')
  assert('les groupes : sans doublon, triés par nom affiché', apidocGroups(ENTRIES).map(g => `${g.label}#${g.value}`).join('|') ===
    'core#core|guides#guides|ui#ui|view#view-components')
})

describe('Apidoc — le filtre', () => {
  assert('sans filtre : tout', apidocRows(ENTRIES, {}).length === 5)
  assert('le texte, sans les majuscules', names(apidocRows(ENTRIES, {filter: 'BUS'})) === 'bus')
  assert('dans la description, l\'élément, la classe parente', apidocRows(ENTRIES, {filter: 'list'}).length === 1 &&
    names(apidocRows(ENTRIES, {filter: 'rc-select'})) === 'RcSelect' && apidocRows(ENTRIES, {filter: 'wcontroller'}).length === 1)
  assert('dans le nom affiché du groupe', names(apidocRows(ENTRIES, {filter: 'view'})) === 'ViewTitle' &&
    apidocRows(ENTRIES, {filter: 'components'}).length === 1)
  assert('! exclut', apidocRows(ENTRIES, {filter: '!core'}).length === 3)
  assert('le type', names(apidocRows(ENTRIES, {kind: 'g'})) === 'Using Ricochet' && apidocRows(ENTRIES, {kind: 'c'}).length === 3)
  assert('le groupe', names(apidocRows(ENTRIES, {group: 'ui'})) === 'RcSelect')
  assert('tous ensemble', names(apidocRows(ENTRIES, {filter: 'w', kind: 'c', group: 'core'})) === 'WComponent')
  assert('l\'index n\'est pas modifié', ENTRIES[0].n === 'WComponent')
})

describe('Apidoc — le tri', () => {
  assert('par défaut : le groupe, puis le nom', APIDOC_SORT === 'group' &&
    names(apidocRows(ENTRIES, {})) === 'bus,WComponent,Using Ricochet,RcSelect,ViewTitle')
  assert('par nom, sans les majuscules', names(apidocRows(ENTRIES, {sort: 'name'})) === 'bus,RcSelect,Using Ricochet,ViewTitle,WComponent')
  assert('l\'ordre inverse', names(apidocRows(ENTRIES, {sort: '-name'})) === 'WComponent,ViewTitle,Using Ricochet,RcSelect,bus')
  assert('par type : le nom du type', names(apidocRows(ENTRIES, {sort: 'kind'})) === 'RcSelect,ViewTitle,WComponent,Using Ricochet,bus')
  assert('les cases vides à la fin, dans les deux ordres', names(apidocRows(ENTRIES, {sort: 'element'})).startsWith('RcSelect,ViewTitle') &&
    names(apidocRows(ENTRIES, {sort: '-element'})).startsWith('ViewTitle,RcSelect'))
  assert('une colonne inconnue ou non triable : le tri par défaut', names(apidocRows(ENTRIES, {sort: 'description'})) ===
    names(apidocRows(ENTRIES, {sort: 'abc'})) && names(apidocRows(ENTRIES, {sort: 'abc'})) === names(apidocRows(ENTRIES, {})))
  assert('un clic : la colonne, puis l\'ordre inverse', nextSort('group', 'name') === 'name' && nextSort('name', 'name') === '-name' &&
    nextSort('-name', 'name') === 'name')
})

describe('Apidoc — les pages', () => {
  assert('le nom d\'une page : son fichier sans .md', pageKey(ENTRIES[0]) === 'WComponent' && pageKey(ENTRIES[1]) === 'bus.module' &&
    pageKey(ENTRIES[4]) === 'GUIDE')
  const rows = apidocRows(ENTRIES, {sort: 'name'}) // bus, RcSelect, Using Ricochet, ViewTitle, WComponent
  const n = key => JSON.stringify(apidocNeighbours(rows, key))
  assert('les voisines dans la liste affichée', n('RcSelect') === '{"previous":"bus.module","next":"GUIDE"}')
  assert('au bout de la liste', n('bus.module') === '{"previous":"","next":"RcSelect"}' && n('WComponent') === '{"previous":"ViewTitle","next":""}')
  assert('une page hors de la liste : aucune voisine', JSON.stringify(apidocNeighbours(rows.slice(1), 'bus.module')) === '{"previous":"","next":""}')
})

describe('Apidoc — les liens d\'une page', () => {
  const source = 'https://github.com/Rigalto/ricochet/blob/main/'
  const [component, bus, , , guide] = ENTRIES
  const t = (href, entry = component) => JSON.stringify(apidocTarget(href, entry, ENTRIES, source))
  assert('une autre page', t('bus.module.md') === '{"page":"bus.module"}')
  assert('une autre page, avec une ancre', t('bus.module.md#emit') === '{"page":"bus.module"}')
  assert('un guide, depuis une page', t('../GUIDE.md') === '{"page":"GUIDE"}')
  assert('une page, depuis un guide', t('api/WComponent.md', guide) === '{"page":"WComponent"}')
  assert('une source : sur GitHub', t('../../src/core/bus.mjs', bus) === '{"url":"https://github.com/Rigalto/ricochet/blob/main/src/core/bus.mjs"}')
  assert('un fichier du dépôt hors de l\'index : sur GitHub', t('../demo/theme.html', guide) ===
    '{"url":"https://github.com/Rigalto/ricochet/blob/main/demo/theme.html"}' && t('Missing.md') ===
    '{"url":"https://github.com/Rigalto/ricochet/blob/main/docs/api/Missing.md"}')
  assert('un autre site : tel quel', apidocTarget('https://example.com/a', component, ENTRIES, source) === null &&
    apidocTarget('mailto:a@b.c', component, ENTRIES, source) === null)
  assert('une ancre : le texte seul', t('#emit') === '{"text":true}')
})
