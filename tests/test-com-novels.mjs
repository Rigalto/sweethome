// tests/test-com-novels.mjs — node tests/run.mjs Romans
// Le roman courant des Livres : les niveaux courants d'après les items, ceux d'une fiche ouverte, le filtre des listes,
// les valeurs d'une nouvelle fiche, la numérotation, l'ordre des scènes d'un roman.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {NOVEL_ITEMS, labelChanges, novelLabels, novelTotals, withTotals, cardContext, cardContextKnown, levelContext, levelOf, children, contextScopes, novelContext, novelDefaults, novelRows, novelScenes, siblingNumber} from '/components/com-components/com-novels.mjs'

const id = (brick, n) => `rom${brick}aaaaaaaaa${n}`
const N1 = id('nov', 1)
const N2 = id('nov', 2)
const tomes = [{id: id('tom', 1), parent: N1, rank: '2', label: 'Tome B'}, {id: id('tom', 2), parent: N1, rank: '1', label: 'Tome A'},
  {id: id('tom', 3), parent: N2, rank: '1', label: 'Autre'}]
const chapters = [{id: id('chp', 1), parent: id('tom', 2), rank: '1'}, {id: id('chp', 2), parent: id('tom', 1), rank: '1'},
  {id: id('chp', 3), parent: id('tom', 1), rank: '2'}, {id: id('chp', 4), parent: id('tom', 3), rank: '1'}]
const scenes = [{id: id('scn', 1), parent: id('chp', 1), rank: '1'}, {id: id('scn', 2), parent: id('chp', 2), rank: '2'},
  {id: id('scn', 3), parent: id('chp', 2), rank: '1'}, {id: id('scn', 4), parent: id('chp', 3), rank: '1'}, {id: id('scn', 5), parent: id('chp', 4), rank: '1'}]
const tables = {tomes, chapters, scenes}
const none = {novel: '', tome: '', chapter: ''}

describe('Romans — les niveaux courants', () => {
  const items = (novel, tome, chapter) => ({[NOVEL_ITEMS.novel]: novel, [NOVEL_ITEMS.tome]: tome, [NOVEL_ITEMS.chapter]: chapter})
  assert('les identifiants des items', JSON.stringify(novelContext(items(N1, id('tom', 1), id('chp', 2)))) ===
    JSON.stringify({novel: N1, tome: id('tom', 1), chapter: id('chp', 2)}))
  assert('un numéro, « 0 », rien : aucun', JSON.stringify(novelContext(items('254', '0', ''))) === JSON.stringify(none) &&
    JSON.stringify(novelContext({})) === JSON.stringify(none))
  assert('un tome sans roman, un chapitre sans tome : ignorés', novelContext(items('0', id('tom', 1), id('chp', 2))).tome === '' &&
    novelContext(items(N1, '0', id('chp', 2))).chapter === '')
})

describe('Romans — la fiche ouverte', () => {
  const current = {novel: N1, tome: id('tom', 1), chapter: id('chp', 2)}
  const at = (brick, card, now = current) => JSON.stringify(cardContext(brick, card, tables, now))
  assert('une scène : son chapitre, son tome, son roman', at('scn', scenes[4]) === JSON.stringify({novel: N2, tome: id('tom', 3), chapter: id('chp', 4)}))
  assert('un chapitre ; un tome (son chapitre courant oublié s\'il change)', at('chp', chapters[0]) === JSON.stringify({novel: N1, tome: id('tom', 2), chapter: id('chp', 1)}) &&
    at('tom', tomes[1]) === JSON.stringify({novel: N1, tome: id('tom', 2), chapter: ''}) && at('tom', tomes[0]) === JSON.stringify(current))
  assert('le roman courant : inchangé ; un autre roman : ses niveaux oubliés', at('nov', {id: N1}) === JSON.stringify(current) &&
    at('nov', {id: N2}) === JSON.stringify({novel: N2, tome: '', chapter: ''}))
  assert('un personnage du roman courant : inchangé ; d\'un autre roman : ce roman', at('chr', {novel: N1}) === JSON.stringify(current) &&
    at('chr', {novel: N2}) === JSON.stringify({novel: N2, tome: '', chapter: ''}))
  assert('le calepin, un personnage sans roman, des ancêtres inconnus : null', at('not', {}) === 'null' && at('loc', {novel: ''}) === 'null' &&
    at('scn', {id: id('scn', 9), parent: id('chp', 9)}) === 'null')
  assert('les ancêtres connus : une scène lue, pas une scène d\'un chapitre inconnu ; un personnage : toujours', cardContextKnown('scn', scenes[0], tables) &&
    !cardContextKnown('scn', {parent: id('chp', 9)}, tables) && cardContextKnown('chr', {}, tables))
  assert('les tables des ancêtres et des scènes (les totaux)', contextScopes('scn').join() === 'rom-tom,rom-chp' && contextScopes('chp').join() === 'rom-tom,rom-scn' &&
    contextScopes('nov').join() === 'rom-tom,rom-chp,rom-scn' && contextScopes('chr').length === 0)
})

describe('Romans — les listes du roman courant', () => {
  const ids = rows => rows.map(row => row.id.slice(-1)).join()
  const novel = {novel: N1, tome: '', chapter: ''}
  assert('aucun roman : tout', novelRows('scn', scenes, none, tables).length === 5)
  assert('les tomes du roman', ids(novelRows('tom', tomes, novel, tables)) === '1,2')
  assert('les chapitres : du roman, sinon du tome courant', ids(novelRows('chp', chapters, novel, tables)) === '1,2,3' &&
    ids(novelRows('chp', chapters, {...novel, tome: id('tom', 1)}, tables)) === '2,3')
  assert('les scènes : du roman, du tome, du chapitre courant', ids(novelRows('scn', scenes, novel, tables)) === '1,2,3,4' &&
    ids(novelRows('scn', scenes, {...novel, tome: id('tom', 1)}, tables)) === '2,3,4' &&
    ids(novelRows('scn', scenes, {...novel, tome: id('tom', 1), chapter: id('chp', 2)}, tables)) === '2,3')
  assert('les personnages du roman ; le calepin et les romans : tous', novelRows('chr', [{id: 'a', novel: N1}, {id: 'b', novel: N2}], novel, tables).length === 1 &&
    novelRows('not', [{id: 'a'}, {id: 'b'}], novel, tables).length === 2 && novelRows('nov', [{id: N1}, {id: N2}], novel, tables).length === 2)
})

describe('Romans — ajout, numéros, ordre du livre', () => {
  const context = {novel: N1, tome: id('tom', 1), chapter: id('chp', 2)}
  assert('une scène : le chapitre courant, le rang suivant', JSON.stringify(novelDefaults('scn', context, scenes)) === JSON.stringify({parent: id('chp', 2), rank: '3'}))
  assert('un tome, un chapitre ; un premier chapitre : rang 1', novelDefaults('tom', context, tomes).parent === N1 && novelDefaults('tom', context, tomes).rank === '3' &&
    novelDefaults('chp', {...context, tome: id('tom', 9)}, chapters).rank === '1')
  assert('un personnage : le roman ; sans niveau courant : rien', novelDefaults('chr', context, []).novel === N1 &&
    Object.keys(novelDefaults('scn', {...context, chapter: ''}, scenes)).length === 0 && Object.keys(novelDefaults('chr', none, [])).length === 0)
  assert('l\'ordre des frères : par rang', children(tomes, N1).map(row => row.label).join() === 'Tome A,Tome B')
  assert('le numéro parmi les frères', siblingNumber(tomes, id('tom', 1)) === 2 && siblingNumber(chapters, id('chp', 3)) === 2 && siblingNumber(tomes, 'x') === 0)
  assert('les scènes du roman, dans l\'ordre du livre', novelScenes(N1, tables).map(row => row.id.slice(-1)).join() === '1,3,2,4')
  assert('la ligne choisie d\'une liste des niveaux : le niveau courant', levelOf('tom', context) === id('tom', 1) && levelOf('nov', context) === N1 &&
    levelOf('scn', context) === undefined && levelOf('chr', context) === undefined)
  assert('choisir un autre roman, tome, chapitre : les niveaux en dessous oubliés', JSON.stringify(levelContext('nov', N2, context)) === JSON.stringify({novel: N2, tome: '', chapter: ''}) &&
    JSON.stringify(levelContext('tom', id('tom', 2), context)) === JSON.stringify({novel: N1, tome: id('tom', 2), chapter: ''}) &&
    JSON.stringify(levelContext('chp', id('chp', 3), context)) === JSON.stringify({...context, chapter: id('chp', 3)}))
  assert('… libérer une ligne : ce niveau sans courant', JSON.stringify(levelContext('tom', '', context)) === JSON.stringify({novel: N1, tome: '', chapter: ''}) &&
    levelContext('nov', '', context).novel === '')
})

describe('Romans — les totaux', () => {
  const rows = {tomes, chapters, scenes: [
    {id: id('scn', 1), parent: id('chp', 2), words: '1000', target: '800', start: '2018-07-07', end: '2018-07-08', bible: 'yes'},
    {id: id('scn', 2), parent: id('chp', 2), words: 500, target: '', start: '2018-07-05', end: '', bible: 'yes'},
    {id: id('scn', 3), parent: id('chp', 3), words: '200', target: '300', start: '', end: '2018-07-20', bible: 'no'}]}
  const totals = novelTotals(rows)
  const of = key => JSON.stringify(totals.get(key))
  assert('un chapitre : mots et cible additionnés, début le plus ancien, fin la plus récente, Bible', of(id('chp', 2)) ===
    JSON.stringify({words: 1500, target: 800, start: '2018-07-05', end: '2018-07-08', bible: 'yes'}))
  assert('un tome : ses chapitres ; une scène pas en Bible : Journal', of(id('tom', 1)) === JSON.stringify({words: 1700, target: 1100, start: '2018-07-05', end: '2018-07-20', bible: 'no'}))
  assert('un roman : ses tomes', totals.get(N1).words === 1700 && totals.get(N2).words === '')
  assert('sans scène : vide', of(id('chp', 1)) === JSON.stringify({words: '', target: '', start: '', end: '', bible: ''}))
  assert('les fiches avec leurs totaux ; les autres briques telles quelles', withTotals('chp', [{id: id('chp', 2), label: 'B'}], rows)[0].words === 1500 &&
    withTotals('nov', [{id: N2}], rows)[0].words === '' && withTotals('scn', rows.scenes, rows) === rows.scenes)
})

const {chapterToXhtml, depthMax, depthSentence, sceneToXhtml, structureRows, synopsisMarkdown} = await import('/components/view-components/view-radar.mjs')

describe('Romans — la structure (Outils)', () => {
  // <numéro>:<brique><n° de l'identifiant><+ déplié>/<nombre d'enfants>
  const lines = open => structureRows(N1, tables, card => open.includes(card.id))
    .map(l => `${l.number}:${l.card.id.slice(3, 6)}${l.card.id.slice(-1)}${l.open ? '+' : ''}/${l.count}`).join(' ')
  // les tomes du roman 1 par rang : tom2 (rang 1 : chp1), tom1 (rang 2 : chp2, chp3) ; chp2 : scn3 (rang 1), scn2 (rang 2)
  assert('les tomes, pliés : rien dessous', lines([]) === '1:tom2/1 2:tom1/2')
  assert('un tome déplié : ses chapitres, numérotés dans le tome', lines([id('tom', 1)]) === '1:tom2/1 2:tom1+/2 2.1:chp2/2 2.2:chp3/1')
  assert('… un chapitre déplié : ses scènes, dans l\'ordre des rangs', lines([id('tom', 1), id('chp', 2)]) ===
    '1:tom2/1 2:tom1+/2 2.1:chp2+/2 2.1.1:scn3/0 2.1.2:scn2/0 2.2:chp3/1')
})

describe('Romans — étiquettes', () => {
  const rows = {tomes, chapters, scenes: [...scenes.slice(0, 4), {id: id('scn', 6), parent: id('chp', 2), rank: '3', start: '2018-07-07'}]}
  const novels = [{id: N1}, {id: N2, numbering: 'no'}]
  const labels = novelLabels(novels, rows)
  // roman 1 : tom2 (rang 1 : chp1), tom1 (rang 2 : chp2 (scn3, scn2, scn6), chp3 (scn4))
  assert('les tomes : T01, T02 par rang', labels.get(id('tom', 2)) === 'T01' && labels.get(id('tom', 1)) === 'T02')
  assert('les chapitres numérotés sur le roman', labels.get(id('chp', 1)) === 'T01-C01' && labels.get(id('chp', 2)) === 'T02-C02' && labels.get(id('chp', 3)) === 'T02-C03')
  assert('… ou dans chaque tome (numbering = no)', novelLabels([{id: N1, numbering: 'no'}], rows).get(id('chp', 2)) === 'T02-C01')
  assert('les scènes : par rang, la date de début (jour/mois/année) si elle en a une', labels.get(id('scn', 3)) === 'T02-C02-S01' &&
    labels.get(id('scn', 2)) === 'T02-C02-S02' && labels.get(id('scn', 6)) === 'T02-C02-S03 (07/07/2018)')
  assert('deux chiffres : le tri du texte suit l\'ordre du livre', ['T02-C02-S03', 'T01-C10', 'T02-C02-S01', 'T01-C09'].sort().join() === 'T01-C09,T01-C10,T02-C02-S01,T02-C02-S03')
  const changes = labelChanges(novels, {...rows, tomes: rows.tomes.map(t => t.id === id('tom', 2) ? {...t, label: 'T01'} : t)})
  assert('les fiches dont l\'étiquette change, rien d\'autre', changes['rom-tom'].length === 2 && changes['rom-tom'].every(t => t.id !== id('tom', 2)) &&
    changes['rom-tom'].find(t => t.id === id('tom', 1)).rank === '2' && changes['rom-scn'].length === 5)
})

describe('Romans — le synopsis (Outils)', () => {
  assert('les profondeurs : 3, 2, 1', depthMax('nov') === 3 && depthMax('tom') === 2 && depthMax('chp') === 1)
  assert('la phrase', depthSentence('tom', 2) === 'Synopsis de toutes les scènes de tous les chapitres du tome' &&
    depthSentence('nov', 1, 'pitch') === 'Pitch de tous les tomes du roman' && depthSentence('chp', 1) === 'Synopsis de toutes les scènes du chapitre' &&
    depthSentence('nov', 3) === 'Synopsis de toutes les scènes de tous les chapitres de tous les tomes du roman')
  const rows = {
    tomes: [{id: id('tom', 1), parent: N1, rank: 1, label: 'T01', title: 'Tome 1', synopsis: 'Le tome 1.'}],
    chapters: [{id: id('chp', 1), parent: id('tom', 1), rank: 2, label: 'T01-C02', title: 'Deux', synopsis: 'Le deux.'},
      {id: id('chp', 2), parent: id('tom', 1), rank: 1, label: 'T01-C01', title: 'Un', synopsis: ''}],
    scenes: [{id: id('scn', 1), parent: id('chp', 2), rank: 1, label: 'T01-C01-S01', title: 'Aube', synopsis: 'Il se lève.', pitch: 'Lever'}]
  }
  const tome = rows.tomes[0]
  assert('un tome, profondeur 1 : son nom, ---, ses chapitres dans l\'ordre, « Pas de synopsis », séparés',
    synopsisMarkdown({root: tome, level: 'tom', depth: 1}, rows) ===
    '**T01 - Tome 1**\n\n---\n\n**T01-C01 - Un**\n\nPas de synopsis\n\n---\n\n**T01-C02 - Deux**\n\nLe deux.\n')
  assert('… sans séparateurs ni intertitres', synopsisMarkdown({root: tome, level: 'tom', separators: false, headings: false}, rows) ===
    '**T01 - Tome 1**\n\n---\n\nPas de synopsis\n\nLe deux.\n')
  assert('profondeur 2 : les scènes, sous l\'intertitre de leur chapitre ; le pitch', synopsisMarkdown({root: tome, level: 'tom', depth: 2, field: 'pitch'}, rows) ===
    '**T01 - Tome 1**\n\n---\n\n**T01-C01 - Un**\n\n**T01-C01-S01 - Aube**\n\nLever\n\n---\n\n**T01-C02 - Deux**\n')
  assert('une profondeur trop grande : bornée', synopsisMarkdown({root: rows.chapters[1], level: 'chp', depth: 3}, rows).includes('Il se lève.'))
})

describe('Romans — l\'export pour Sigil (Outils)', () => {
  assert('une ligne, un paragraphe ; les lignes vides sautées', sceneToXhtml('Il était une fois.\n\nLe lendemain.') === '<p>Il était une fois.</p>\n<p>Le lendemain.</p>')
  assert('gras, italique, souligné', sceneToXhtml('Un **mot** *penché* et ++souligné++.') === '<p>Un <b>mot</b> <i>penché</i> et <u>souligné</u>.</p>')
  assert('les points de suspension, les espaces insécables', sceneToXhtml('« Quoi ? » dit-il... Non !') === '<p>«&nbsp;Quoi&nbsp;?&nbsp;» dit-il… Non&nbsp;!</p>')
  assert('le texte échappé : <, &, un astérisque gardé, une fin de ligne forcée', sceneToXhtml('a < b & c \\* d\\') === '<p>a &lt; b &amp; c * d</p>')
  assert('les scènes séparées par <hr/>, les vides sautées', chapterToXhtml(['Un.', '', 'Deux.']) === '<p>Un.</p>\n<hr/>\n<p>Deux.</p>')
})
