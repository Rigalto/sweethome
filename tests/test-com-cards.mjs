// tests/test-com-cards.mjs — node tests/run.mjs Cards
// Les fiches des tableurs de Google Drive : la définition des champs, l'identifiant, les valeurs des énumérés, le
// filtre, le tri, les colonnes affichées.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {brickFields, cardBricks, isCardScope, sheetColumns} from '/components/config/com-param-fields.mjs'
import {brokenLink, brokenLinks, cardFileRef, cardFileSrc, cardFolder, cardLinks, cardScope, cardTerms, citingRows, fileMarkdown, fileNames, filesCell, isCardId,
  cardLayout, cardTable, checkCard, copyCard, newCard, editableFields, finishCard, today, CELL_LIMIT, isYes, listedCards, listItems, newCardId, fold, enumValues, collate, crossErrors, datedCard, datedLabel, uniqueLabel, filterCards, sortCards, CARD_ITEMS, choiceFields, cardFilterItems,
  shownColumns, choiceOptions, renamedCards, listEditableFields, fieldErrors, LINK_SCOPE, LINK_ITEMS, listKind, linkRows, linkedCard,
  linkListRows, linkTargetErrors, newLink, linkPickLists, cardCaption, moveUniverses, movedCardId, renameCardRefs, renamedCard, renamedLinks, refRow, refText, cleanIsbn, realIsbn, openLibraryDate, openLibraryBook} from '/components/com-components/com-cards.mjs'

const fields = brickFields('not')
const field = name => fields.find(f => f.name === name)
const ids = rows => rows.map(r => r.id).join(',')

describe('Cards — la définition des champs', () => {
  assert('les champs du calepin, puis les colonnes calculées', fields.map(f => f.name).join() ===
    'id,created,changed,label,group,title,nature,url,date,words,progress,text,files,links,terms')
  assert('des noms uniques', new Set(fields.map(f => f.name)).size === fields.length)
  assert('les valeurs par défaut', field('title').listable && field('title').editable && field('title').visible &&
    !field('url').sortable && !field('url').filtrable && field('id').listable === false)
  assert('le format sans ses libellés, les libellés d\'une case', field('progress').kind === 'checkbox' &&
    field('progress').labels.join() === 'Validé,En cours' && field('nature').kind === 'enum')
  assert('les colonnes cachées par défaut', !field('created').visible && !field('changed').visible)
  assert('une brique non décrite : aucun champ', brickFields('xyz').length === 0)
  assert('les briques à fiches seulement', isCardScope('prg', 'not') && isCardScope('rom', 'not') && !isCardScope('rom', 'obj') && !isCardScope('prg', 'doc'))
  assert('les textes du calepin dans le tableur', cardBricks.not.textsInSheet === true)
  assert('les colonnes du tableur : column, les colonnes calculées à la suite', field('id').column === 1 && field('text').column === 12 &&
    field('files').column === 13 && field('links').column === 14 && field('terms').column === 15)
  assert('… des colonnes uniques', new Set(fields.map(f => f.column)).size === fields.length)
  const moved = [...fields]
  moved.unshift(moved.splice(4, 1)[0]) // le groupe en premier dans la liste
  assert('l\'ordre du tableur suit column, pas l\'ordre des champs', sheetColumns(moved).map(f => f.name).join() ===
    'id,created,changed,label,title,nature,url,date,words,progress,group,text,files,links,terms')
  assert('plus de valeurs par défaut des énumérés', fields.every(f => f.defaults === undefined))
})

describe('Cards — identifiant', () => {
  const id = newCardId('prg-not', 1_700_000_000_000, () => 0.5)
  assert('l\'identifiant : univers, brique, date en base 36, deux caractères', /^prgnot[0-9a-z]{8}ss$/.test(id) && id.length === 16)
  assert('… rangés par date de création', newCardId('prg-not', 1_700_000_000_000) < newCardId('prg-not', 1_700_000_001_000))
  assert('isYes : yes, sans majuscules ni espaces', isYes('yes') && isYes(' Yes ') && !isYes('no') && !isYes('') && !isYes(true))
  assert('fold : minuscules, sans accents', fold('Énergie Électrique') === 'energie electrique' && fold(null) === '')
})

const ROWS = [
  {id: 'a', label: 'Blog', title: 'Le blog du site', nature: 'Idée', group: 'Web', progress: 'yes', date: '2024-03-01', words: 10, text: 'Un texte'},
  {id: 'b', label: 'Éclairage', title: 'Lampes', nature: 'idee', group: 'Maison', progress: 'no', date: '', words: '', text: ''},
  {id: 'c', label: 'arrosage', title: 'Le jardin', nature: 'Trame', group: 'Maison', progress: 'no', date: '2023-07-14', words: 300, text: 'Les tomates'},
  {id: 'd', label: 'Zinc', title: '', nature: '', group: 'web', progress: 'yes', date: '2024-12-31', words: 5, text: ''}
]

describe('Cards — la modification dans la liste (data-field)', () => {
  assert('les champs modifiables d\'un clic : listés, modifiables, case, énuméré ou date', listEditableFields(fields).map(f => f.name).join() === 'group,nature,date,progress')
  const table = {scope: 'prg-not', state: 'ready', fields, rows: ROWS}
  assert('une date : AAAA-MM-JJ', fieldErrors(table, 'b', 'date', '2026-11-20').length === 0 && fieldErrors(table, 'b', 'date', '20/11/2026').join() === 'Date : date invalide.' &&
    fieldErrors(table, 'b', 'date', '').length === 0)
  assert('une valeur acceptée : aucune raison', fieldErrors(table, 'b', 'progress', 'yes').length === 0 && fieldErrors(table, 'b', 'nature', 'Trame').length === 0)
  assert('la table pas lue dans Drive', fieldErrors({...table, state: 'cache'}, 'b', 'progress', 'yes')[0].includes('Google Drive'))
  assert('une fiche inconnue, un champ inconnu ou non modifiable', fieldErrors(table, 'z', 'progress', 'yes')[0].includes('n\'existe plus') &&
    fieldErrors(table, 'b', 'color', 'x')[0].includes('pas modifiable') && fieldErrors(table, 'b', 'words', '3')[0].includes('pas modifiable'))
  assert('une case : yes ou no', fieldErrors(table, 'b', 'progress', 'oui')[0] === 'Avancement : « oui » n\'est ni yes ni no.')
  assert('les contrôles de la saisie, pour ce champ : obligatoire', fieldErrors(table, 'b', 'group', '').join() === 'Groupe : obligatoire.')
  assert('… unique', fieldErrors(table, 'b', 'label', 'blog').join() === 'Étiquette : « blog » existe déjà.')
  assert('… un autre champ invalide de la fiche ne compte pas', fieldErrors({...table, rows: [{...ROWS[1], group: ''}]}, 'b', 'progress', 'yes').length === 0)
})

describe('Cards — les liens entre fiches', () => {
  const links = brickFields(LINK_SCOPE)
  assert('la table des liens : ses champs, sans colonnes calculées de fiche ajoutées', links.map(f => f.name).join() ===
    'created,changed,card,date,note,nature,category,id,card1,card2')
  assert('… le tableur sans les colonnes calculées (Fiche, Date), dans l\'ordre des colonnes', sheetColumns(links).map(f => f.label).join() ===
    'Id,Création,Modification,Fiche 1,Fiche 2,Note,Nature,Catégorie')
  assert('… une table sans univers : son tableur data/lnk/liens', cardTable(LINK_SCOPE).lien === true && cardTable(LINK_SCOPE).brick === 'lnk')
  assert('… les colonnes de la liste : Fiche, Date, Note, Nature, Catégorie', shownColumns(links, '').map(f => f.name).join() === 'card,date,note,nature,category')
  assert('… modifiables d\'un clic : Nature, Catégorie', listEditableFields(links).map(f => f.name).join() === 'nature,category')
  assert('les items de la liste des liens', LINK_ITEMS.sort === 'view-links-$-sort' && LINK_ITEMS.filter('nature') === 'view-links-$-filter-nature' &&
    LINK_ITEMS.columns(true) === 'view-links-$-phone-columns' && listItems(links, LINK_ITEMS)[0] === 'view-links-$-sort')
  assert('listKind : la table des fiches de la route, ou celle des liens', JSON.stringify(listKind(false, {scope: 'prg-not', brick: 'not'})) ===
    JSON.stringify({scope: 'prg-not', brick: 'not', items: CARD_ITEMS, events: 'cards'}) && listKind(true, {scope: 'prg-not'}).scope === 'lnk' &&
    listKind(true).events === 'links')
  const L = [
    {id: 'l1', card1: 'prgnotaaaaaaaaaa', card2: '5226', note: 'a'},
    {id: 'l2', card1: '17', card2: 'prgnotaaaaaaaaaa', note: 'b'},
    {id: 'l3', card1: '9', card2: '10', note: 'c'}
  ]
  assert('les liens d\'une fiche, dans un sens ou dans l\'autre, avec l\'autre fiche', linkRows(L, {id: 'prgnotaaaaaaaaaa'}).map(l => `${l.id}:${l.other}`).join() === 'l1:5226,l2:17')
  assert('… les liens vides ne sont à personne', linkRows([{id: 'x', card1: '', card2: '3'}], {id: ''}).length === 0)
  const tablesOf = {'prg-not': {state: 'ready', rows: [{id: 'prgnotaaaaaaaaaa', label: 'Blog', title: 'Le blog', date: '2026-01-02'}]}, 'gam-not': {state: 'loading', rows: []}}
  const find = scope => tablesOf[scope] ?? {state: 'ready', rows: []}
  const a = linkedCard('prgnotaaaaaaaaaa', find)
  assert('la fiche liée : étiquette, titre, date (linkDate de sa brique), chemin, icône', a.state === 'ok' && a.label === 'Blog' && a.title === 'Le blog' &&
    a.date === '2026-01-02' && a.path === 'prg/not/table/prgnotaaaaaaaaaa/card' && a.brick === 'not')
  assert('… sa table pas encore lue : « Chargement… »', linkedCard('gamnotcccccccccc', find).label === 'Chargement…')
  assert('… absente de sa table lue : supprimée', linkedCard('prgnotzzzzzzzzzz', find).state === 'gone')
  assert('… autre chose (un numéro, un texte) : inconnue', linkedCard(' 5226 ', find).state === 'unknown' && linkedCard('xyz', find).state === 'unknown' &&
    linkedCard('homredaaaaaaaaaa', find).state === 'unknown')
  const me = {id: 'prgnotaaaaaaaaaa'}
  const errs = (ref, current) => linkTargetErrors(L, me, ref, current, find).join()
  assert('la fiche liée saisie : obligatoire, un identifiant', errs(' ').includes('obligatoire') && errs('blog').includes('pas un identifiant') &&
    errs('42').includes('pas un identifiant'))
  assert('… pas elle-même', errs('prgnotaaaaaaaaaa').includes('elle-même'))
  assert('… une fiche inconnue (sa table lue)', errs('prgnotzzzzzzzzzz').includes('aucune fiche'))
  const linked = [...L, {id: 'l4', card1: 'prgnotaaaaaaaaaa', card2: 'gamnoteeeeeeeeee'}]
  const errs2 = (ref, current) => linkTargetErrors(linked, me, ref, current, find).join()
  assert('… déjà liée, sauf par le lien modifié', errs2('gamnoteeeeeeeeee').includes('déjà liée') && errs2('gamnoteeeeeeeeee', 'l4') === '')
  assert('… une fiche dont la table n\'est pas encore lue : acceptée', errs('gamnotcccccccccc') === '')
  const n = newLink('prgnotaaaaaaaaaa', ' 42 ', {note: ' vu ', nature: 'Amitié'}, Date.UTC(2026, 10, 21, 12))
  assert('un nouveau lien : identifiant lnklnk…, dates du jour, les deux fiches, les valeurs nettoyées', /^lnklnk[0-9a-z]{10}$/.test(n.id) &&
    n.created === '2026-11-21' && n.changed === '2026-11-21' && n.card1 === 'prgnotaaaaaaaaaa' && n.card2 === '42' && n.note === 'vu' &&
    n.nature === 'Amitié' && n.category === '')
  const pickTable = {state: 'ready', fields: brickFields('not'), rows: [
    {id: 'prgnotaaaaaaaaaa', label: 'Blog', group: 'Web'}, {id: 'prgnotbbbbbbbbbb', label: 'zinc', group: 'web'},
    {id: 'prgnotcccccccccc', label: 'Arrosage', group: 'Jardin'}, {id: 'prgnotdddddddddd', label: 'API', group: 'Web'}]}
  const pick = (chosen, exclude = '') => linkPickLists(chosen, exclude, () => pickTable)
  assert('le parcours : les univers qui ont une brique à fiches avec des liens, dans l\'ordre des univers', pick().universes.join() === 'hom,ele,prg,gam,sim,rom,inv,pot' &&
    pick().bricks.length === 0)
  assert('… les briques de l\'univers choisi', pick({univers: 'gam'}).bricks.join() === 'not' && pick({univers: 'inv'}).bricks.join() === 'not,stk,woo,bok' && pick({univers: 'ele'}).bricks.join() === 'not,ord,tdp,obj' && pick({univers: 'hom'}).bricks.join() === 'dev,not' && pick({univers: 'rom'}).bricks.join() === 'nov,tom,chp,scn,not,chr,loc,acc,spt,evt')
  assert('… les groupes de la brique (sans tenir compte des majuscules)', pick({univers: 'prg', brick: 'not'}).groups.join() === 'Jardin,Web' &&
    pick({univers: 'prg', brick: 'not'}).grouped === true && pick({univers: 'prg', brick: 'not'}).cards.length === 0)
  assert('… les fiches du groupe, triées par étiquette, sans la fiche affichée', pick({univers: 'prg', brick: 'not', group: 'web'}, 'prgnotaaaaaaaaaa').cards
    .map(c => `${c.label}:${c.value}`).join() === 'API:prgnotdddddddddd,zinc:prgnotbbbbbbbbbb')
  assert('… l\'état de la table de la brique', pick({univers: 'prg', brick: 'not'}).state === 'ready')
  const rows = linkListRows(L, {id: 'prgnotaaaaaaaaaa'}, find)
  assert('les lignes de la liste : la fiche liée en colonnes calculées', rows.map(r => `${r.id}:${r.card}`).join() === 'l1:Fiche inconnue (5226),l2:Fiche inconnue (17)')
  assert('… triées et filtrées comme une liste', listedCards(rows, links, {[LINK_ITEMS.sort]: 'card'}, 'lnk', LINK_ITEMS).map(r => r.id).join() === 'l2,l1' &&
    listedCards(rows, links, {[LINK_ITEMS.text]: 'b'}, 'lnk', LINK_ITEMS).map(r => r.id).join() === 'l2')
})

describe('Cards — les valeurs des énumérés', () => {
  const nature = enumValues(ROWS, field('nature'))
  assert('les valeurs des fiches, sans doublon (majuscules et accents confondus), triées, avec leur nombre', nature.map(v => `${v.value}:${v.count}`).join() === 'Idée:2,Trame:1')
  const group = enumValues(ROWS, field('group'))
  assert('… la première écriture gardée', group.map(v => `${v.value}:${v.count}`).join() === 'Maison:2,Web:2')
  assert('les options d\'un sélecteur : valeur et nombre', choiceOptions(field('group'), ROWS)[0].label === 'Maison (2)' &&
    choiceOptions(field('group'), ROWS)[0].value === 'Maison')
  assert('… d\'une case à cocher : ses libellés', choiceOptions(field('progress'), ROWS).map(o => `${o.label}#${o.value}`).join() === 'Validé#yes,En cours#no')
  const renamed = (from, to) => renamedCards(ROWS, field('nature'), from, to).map(r => `${r.id}:${r.nature}`).join()
  assert('renommer une valeur : les fiches qui l\'ont (majuscules et accents confondus), avec la nouvelle valeur', renamed('Idée', 'Concept') === 'a:Concept,b:Concept')
  assert('… des copies : les fiches restent', ROWS[0].nature === 'Idée' && renamedCards(ROWS, field('nature'), 'idee', 'X')[0] !== ROWS[0])
  assert('… une nouvelle écriture d\'elle-même : les fiches écrites autrement', renamed('Idée', 'Idée') === 'b:Idée' && renamed('IDEE', ' idée ') === 'a:idée,b:idée')
  assert('… vers une valeur prise : la fusion', renamed('Trame', 'idée') === 'c:idée')
  assert('… une valeur inconnue, vide, ou une nouvelle valeur vide : aucune fiche', renamed('Zut', 'X') === '' && renamed('', 'X') === '' &&
    renamed('Trame', '  ') === '')
  assert('… les autres champs gardés', renamedCards(ROWS, field('group'), 'web', 'Internet').map(r => `${r.id}:${r.group}:${r.label}`).join() === 'a:Internet:Blog,d:Internet:Zinc')
})

describe('Cards — le filtre', () => {
  assert('sans filtre : tout', ids(filterCards(ROWS, fields)) === 'a,b,c,d')
  assert('un énuméré, sans majuscules ni accents', ids(filterCards(ROWS, fields, {values: {nature: 'IDÉE'}})) === 'a,b' &&
    ids(filterCards(ROWS, fields, {values: {group: 'Web'}})) === 'a,d')
  assert('une case à cocher', ids(filterCards(ROWS, fields, {values: {progress: 'yes'}})) === 'a,d' &&
    ids(filterCards(ROWS, fields, {values: {progress: 'no'}})) === 'b,c')
  assert('deux filtres : les deux', ids(filterCards(ROWS, fields, {values: {group: 'maison', progress: 'no', nature: 'trame'}})) === 'c')
  assert('les dates : début, fin, les deux', ids(filterCards(ROWS, fields, {begin: '2024-01-01'})) === 'a,d' &&
    ids(filterCards(ROWS, fields, {end: '2024-03-01'})) === 'a,c' && ids(filterCards(ROWS, fields, {begin: '2024-01-01', end: '2024-06-30'})) === 'a')
  assert('le texte : étiquette, titre, texte, sans accents', ids(filterCards(ROWS, fields, {text: 'eclair'})) === 'b' &&
    ids(filterCards(ROWS, fields, {text: 'TOMATE'})) === 'c' && ids(filterCards(ROWS, fields, {text: 'le '})) === 'a,c')
  assert('… ! exclut', ids(filterCards(ROWS, fields, {text: '!le '})) === 'b,d' && ids(filterCards(ROWS, fields, {text: '!'})) === 'a,b,c,d')
  assert('… pas dans un énuméré', ids(filterCards(ROWS, fields, {text: 'maison'})) === '')
})

describe('Cards — le tri', () => {
  assert('par étiquette, sans majuscules ni accents', ids(sortCards(ROWS, fields, 'label')) === 'c,a,b,d')
  assert('… décroissant', ids(sortCards(ROWS, fields, '-label')) === 'd,b,a,c')
  assert('un nombre, vide en premier', ids(sortCards(ROWS, fields, 'words')) === 'b,d,a,c')
  assert('une date, vide en premier', ids(sortCards(ROWS, fields, 'date')) === 'b,c,a,d')
  assert('à égalité : le tri de la brique', ids(sortCards(ROWS, fields, 'group', 'label')) === 'c,b,a,d' &&
    ids(sortCards(ROWS, fields, 'progress', 'label')) === 'c,b,a,d')
  assert('la liste d\'origine intacte', ids(ROWS) === 'a,b,c,d')
  const sizes = ['10 mm', '2 mm', 'É 1', 'e 12', '1,5 mm'].map((label, i) => ({id: `s${i}`, label}))
  assert('les nombres dans l\'ordre numérique, sans majuscules ni accents', sortCards(sizes, fields, 'label').map(r => r.label).join('|') === '1,5 mm|2 mm|10 mm|É 1|e 12' &&
    collate('Pot 2', 'pot 10') < 0 && collate('Été', 'ete') === 0)
  assert('… les valeurs d\'un énuméré aussi', enumValues(sizes.map(r => ({nature: r.label})), field('nature')).map(v => v.value).join('|') === '1,5 mm|2 mm|10 mm|É 1|e 12')
})

describe('Cards — items, filtres et colonnes de la liste', () => {
  assert('les items, propres à chaque univers et brique ($)', CARD_ITEMS.sort === 'view-cards-$-sort' &&
    CARD_ITEMS.filter('group') === 'view-cards-$-filter-group' && CARD_ITEMS.columns(false) === 'view-cards-$-pc-columns' &&
    CARD_ITEMS.columns(true) === 'view-cards-$-phone-columns')
  assert('les champs à valeur choisie : énumérés et cases filtrables', choiceFields(fields).map(f => f.name).join() === 'group,nature,progress')
  assert('tous les items des filtres', cardFilterItems(fields).join() ===
    'view-cards-$-filter-group,view-cards-$-filter-nature,view-cards-$-filter-progress,view-cards-$-begin,view-cards-$-end,view-cards-$-text')
  assert('les colonnes par défaut : listables et visibles', shownColumns(fields, '').map(f => f.name).join() ===
    'label,group,title,nature,url,date,words,progress')
  assert('les colonnes choisies, dans l\'ordre de la définition', shownColumns(fields, 'group,created,label').map(f => f.name).join() === 'created,label,group')
  assert('… un nom inconnu ou non listable ignoré', shownColumns(fields, 'id,text,zzz,title').map(f => f.name).join() === 'title')
})

describe('Cards — les lignes du tableur', () => {
  const table = cardTable('prg-not')
  const sheetRow = {Id: 'prgnot1', 'Étiquette': 'Blog', Titre: 'Le blog', Avancement: 'yes', 'Migrée': 'no', Note: 'à la main'} // deux colonnes inconnues
  const card = table.fromSheet(sheetRow)
  assert('une ligne du tableur (en-têtes = libellés) en fiche (clés = noms)', card.id === 'prgnot1' && card.label === 'Blog' &&
    card.progress === 'yes' && card.nature === '' && !('Note' in card) && !('migrated' in card))
  const back = table.toSheet(card)
  assert('… et retour : une clé par libellé', back.Id === 'prgnot1' && back['Étiquette'] === 'Blog' && back.Avancement === 'yes' &&
    Object.keys(back).length === fields.length)
  assert('les colonnes du tableur : les libellés, dans l\'ordre de column', table.sheet.headers.join() ===
    'Id,Création,Modification,Étiquette,Titre,Nature,URL,Date,Mots,Avancement,Groupe,Texte,Fichiers,Liens,Termes')
})

describe('Cards — l\'ordre de la liste, suivi par la fiche', () => {
  const items = {'view-cards-$-sort': '-words', 'view-cards-$-filter-group': 'maison'}
  assert('les fiches de la liste : filtrées et triées selon ses items', ids(listedCards(ROWS, fields, items, 'not')) === 'c,b')
  assert('sans item : le tri de la brique (étiquette)', ids(listedCards(ROWS, fields, {}, 'not')) === 'c,a,b,d')
  assert('les items qui font cet ordre : le tri, puis les filtres', listItems(fields)[0] === 'view-cards-$-sort' &&
    listItems(fields).length === 7 && listItems(fields).includes('view-cards-$-text'))
})

describe('Cards — la disposition de la fiche', () => {
  const card = {id: 'x', created: '2020-01-01', label: 'Blog', title: 'Le blog', nature: 'Idée', url: 'example.org', date: '2024-01-01',
    words: 12, progress: 'yes', group: 'Web', text: 'Un *texte*'}
  const layout = cardLayout(fields, card)
  const names = cells => cells.map(c => c.field === null ? '·' : `${c.field.name}${c.long ? '+' : ''}`).join()
  assert('l\'en-tête : l\'étiquette à gauche, le groupe à droite', layout.headerLeft.map(f => f.name).join() === 'label' &&
    layout.headerRight.map(f => f.name).join() === 'group')
  assert('les cellules dans l\'ordre de la définition ; une cellule courte seule complétée avant une longue',
    names(layout.cells) === 'title+,nature,·,url+,date,progress,text+')
  assert('le pied : le nombre de mots', layout.footer.map(f => f.name).join() === 'words')
  assert('les champs hors de la fiche (id, dates automatiques, colonnes calculées) omis', !names(layout.cells).includes('created') &&
    !names(layout.cells).includes('terms'))
  const sparse = cardLayout(fields, {...card, title: '', url: '', date: '', text: '', words: ''})
  assert('les champs vides omis, la dernière cellule courte complétée', names(sparse.cells) === 'nature,progress' && sparse.footer.length === 0)
  assert('… un nombre impair de cellules courtes : complété', names(cardLayout(fields, {...card, title: '', url: '', progress: '', text: ''}).cells) === 'nature,date')
})

describe('Cards — la modification d\'une fiche', () => {
  assert('les champs modifiables : de la fiche, modifiables, placés', editableFields(fields).map(f => f.name).join() ===
    'label,group,title,nature,url,date,progress,text')
  const rows = [{id: 'a', label: 'Blog', group: 'Web'}, {id: 'b', label: 'Éclairage', group: 'Maison'}]
  assert('une fiche correcte : aucune erreur', checkCard({id: 'a', label: 'Blog', group: 'Web'}, fields, rows).length === 0)
  assert('un champ obligatoire vide', checkCard({id: 'a', label: '  ', group: 'Web'}, fields, rows).join() === 'Étiquette : obligatoire.')
  assert('une étiquette déjà prise (majuscules et accents confondus)', checkCard({id: 'a', label: 'eclairage', group: 'Web'}, fields, rows).join() ===
    'Étiquette : « eclairage » existe déjà.')
  assert('… sa propre étiquette acceptée', checkCard({id: 'b', label: 'ÉCLAIRAGE', group: 'Maison'}, fields, rows).length === 0)
  assert('une date invalide', checkCard({id: 'a', label: 'Blog', group: 'Web', date: '12/03/2024'}, fields, rows).join() === 'Date : date invalide.')
  assert('un texte trop long pour une cellule', checkCard({id: 'a', label: 'Blog', group: 'Web', text: 'x'.repeat(CELL_LIMIT + 1)}, fields, rows)[0]
    .startsWith('Texte : 50001 caractères') && checkCard({id: 'a', label: 'Blog', group: 'Web', text: 'x'.repeat(CELL_LIMIT + 1)}, fields, rows, false).length === 0)
  const done = finishCard({id: 'a', created: '2020-01-01', label: ' Blog ', text: 'Un **texte** de [cinq](https://e.org/x) mots ici\n\n'}, fields, '2026-11-17')
  assert('la fiche complétée : valeurs nettoyées, date de modification', done.label === 'Blog' && done.changed === '2026-11-17' &&
    done.created === '2020-01-01' && done.text === 'Un **texte** de [cinq](https://e.org/x) mots ici')
  assert('… le nombre de mots (sans les adresses ni les marques)', done.words === 6)
  assert('… une fiche sans date de création : celle du jour', finishCard({id: 'n', label: 'N'}, fields, '2026-11-17').created === '2026-11-17')
  assert('la date du jour, locale', today(new Date(2026, 0, 5, 23, 30)) === '2026-01-05')
})

describe('Cards — l\'ajout et la duplication d\'une fiche', () => {
  const card = newCard('prg-not', fields, '2026-11-18', 'prgnotx')
  assert('une nouvelle fiche : son identifiant, des champs vides', card.id === 'prgnotx' && card.label === '' && card.group === '' &&
    card.text === '' && card.created === '')
  assert('… les cases à cocher à « no »', card.progress === 'no')
  assert('… un nouvel identifiant par défaut', /^prgnot[0-9a-z]{10}$/.test(newCard('prg-not', fields, '2026-11-18').id))
  const withDefaults = [...fields, {name: 'seen', kind: 'date', default: '-'}, {name: 'kind', kind: 'enum', default: 'Idée'}, {name: 'done', kind: 'checkbox', default: 'yes'}]
  const card2 = newCard('prg-not', withDefaults, '2026-11-18', 'prgnoty')
  assert('… les valeurs par défaut des champs (« - » : la date du jour)', card2.seen === '2026-11-18' && card2.kind === 'Idée' && card2.done === 'yes')
  const source = {id: 'prgnota', created: '2020-01-02', changed: '2024-05-06', label: 'Blog', group: 'Web', words: 12, text: 'Un texte'}
  const copy = copyCard(source, 'prg-not', 'prgnotb')
  assert('la copie : nouvel identifiant, mêmes valeurs', copy.id === 'prgnotb' && copy.label === 'Blog' && copy.group === 'Web' && copy.text === 'Un texte')
  assert('… sans dates de création et de modification ni nombre de mots', copy.created === '' && copy.changed === '' && copy.words === '')
  assert('… l\'original intact', source.id === 'prgnota' && source.created === '2020-01-02')
  const done = finishCard(copy, fields, '2026-11-18')
  assert('… enregistrée : créée et modifiée ce jour, mots comptés', done.created === '2026-11-18' && done.changed === '2026-11-18' &&
    done.words === 2)
})

describe('Cards — les fichiers des fiches', () => {
  const id = 'prgnotmw1abc2d4e'
  const other = 'prgnotmw1zzz9y8x'
  assert('un identifiant de fiche', isCardId(id) && !isCardId('prgnot') && !isCardId('PRGNOTmw1abc2d4e') && !isCardId('5244'))
  assert('le dossier d\'une fiche', cardFolder(id) === 'prg/not/prgnotmw1abc2d4e')
  const ref = cardFileRef('plan.png', id)
  assert('un nom : un fichier de la fiche', ref.folder === 'prg/not/prgnotmw1abc2d4e' && ref.name === 'plan.png')
  assert('<id>/<nom> : un fichier d\'une autre fiche', cardFileRef(`${other}/a.pdf`, id).folder === `prg/not/${other}`)
  assert('un nom codé est décodé', cardFileRef('plan%20du%20salon%28v2%29.png', id).name === 'plan du salon(v2).png')
  assert('une adresse ordinaire : pas un fichier de fiche', ['https://x.fr/a.png', '/img/a.png', '#prg/not', './a.png', 'data:image/png,xx', 'a/b.png', ''].every(src => cardFileRef(src, id) === null))
  assert('l\'adresse d\'un fichier : espaces et parenthèses codés', cardFileSrc('plan du salon(v2).png') === 'plan%20du%20salon%28v2%29.png' && cardFileSrc('a.pdf', other) === `${other}/a.pdf`)
  assert('le Markdown d\'une image, d\'un fichier', fileMarkdown('plan salon.png') === '![plan salon](plan%20salon.png)' && fileMarkdown('notice.pdf') === '[notice.pdf](notice.pdf)')
  assert('la colonne « Fichiers » : un nom par ligne', fileNames(' b.png\n\na.pdf \n').join() === 'b.png,a.pdf' && fileNames(undefined).length === 0)
  assert('… triés, sans doublon', filesCell(['b.png', 'a.pdf', 'b.png', ' ']) === 'a.pdf\nb.png' && filesCell([]) === '')
  assert('l\'univers et la brique d\'une fiche', cardScope('prgnotmw1abc2d4e') === 'prg-not')
})

describe('Cards — les colonnes « Liens » et « Termes »', () => {
  const id = 'prgnotmw1abc2d4e'
  const other = 'prgnotmw1zzz9y8x'
  const third = 'elenotmw1aaa0b1c'
  const text = `Voir [la page](#card/${other}), sa [saisie](#prg/not/table/${other}/card/edit), [une autre](#ele/not/table/${third}/card), ` +
    `![le plan](${other}/plan%20salon.png), [moi](#card/${id}), ![ma photo](photo.png), [ancienne](#card/5226), ` +
    `[web](https://example.org/card/x), [agenda](#hom/cal/day), [image ancienne](img/prgnot/12/a.png)`
  const links = cardLinks(text, id)
  assert('les fiches citées, une fois chacune, triées', links.includes(other) && links.includes(third) && links.filter(l => l === other).length === 1)
  assert('les fichiers d\'autres fiches, nom décodé', links.includes(`${other}/plan salon.png`))
  assert('… pas la fiche elle-même, ses fichiers, les liens anciens ni les autres', links.length === 3 && links.join() === [third, other, `${other}/plan salon.png`].sort().join())
  const card = {id, label: 'Arrosage du jardin', title: 'Le goutte-à-goutte', url: 'https://jardin.fr/arrosoir', group: 'Maison',
    text: '## Les tuyaux\n\nUn **tuyau** poreux, [voir](#card/x) ![Plan des tuyaux](plan.png) :save: — les arrosages'}
  const terms = cardTerms(card, fields)
  assert('les termes : étiquette, titre, texte visible', ['jardin', 'goutte', 'tuyaux', 'poreux', 'voir', 'plan'].every(t => terms.includes(t)))
  assert('… le début d\'un autre mot retiré, les mots vides et courts retirés', terms.includes('arrosages') && !terms.includes('arrosage') &&
    !terms.includes('les') && !terms.includes('du') && !terms.includes('un'))
  assert('… ni l\'adresse, ni les énumérés, ni les icônes', !terms.includes('jardin.fr') && !terms.includes('arrosoir') && !terms.includes('maison') && !terms.includes('save') && !terms.includes('card'))
  const done = finishCard(card, fields, '2026-11-18')
  assert('l\'enregistrement remplit « Liens » (une par ligne) et « Termes » (séparés par des espaces)', done.links === '' &&
    done.terms === terms.join(' ') && done.terms.split(' ').length === terms.length)
  const linked = finishCard({id, text: `[a](#card/${other}) ![b](${third}/b.png)`}, fields, '2026-11-18')
  assert('… une référence par ligne', linked.links === [other, `${third}/b.png`].sort().join('\n'))
})

describe('Cards — les fiches qui citent une fiche', () => {
  const id = 'prgnotmw1abc2d4e'
  const rows = [
    {id, links: 'prgnotmw1zzz9y8x'},
    {id: 'prgnotmw1zzz9y8x', label: 'Page', links: `${id}\nelenotmw1aaa0b1c`},
    {id: 'prgnotmw1yyy7x6w', label: 'Plan', links: `${id}/plan salon.png\n${id}/notice.pdf`},
    {id: 'prgnotmw1xxx5w4v', label: 'Autre', links: 'prgnotmw1abc2d4f\nprgnotmw1abc2d4ex/a.png'},
    {id: 'prgnotmw1www3v2u', label: 'Vide'}
  ]
  const found = citingRows(rows, id)
  assert('les fiches qui la citent, pas elle-même', found.map(f => f.card.id).join() === 'prgnotmw1zzz9y8x,prgnotmw1yyy7x6w')
  assert('… la fiche citée, ou ses fichiers', found[0].files.length === 0 && found[1].files.join() === 'plan salon.png,notice.pdf')
  assert('… pas un identifiant voisin, ni une fiche sans liens', citingRows(rows, 'prgnotmw1abc2d4').length === 0 && citingRows([{id: 'x'}], id).length === 0)
})

describe('Cards — les liens cassés', () => {
  const id = 'prgnotmw1abc2d4e'
  const rows = {prgnotmw1zzz9y8x: {id: 'prgnotmw1zzz9y8x', files: 'plan.png\nnotice.pdf'}}
  // une fiche : trouvée, absente (brique prg-not lue), ou inconnue (autre brique)
  const find = card => card.startsWith('prgnot') ? rows[card] ?? null : undefined
  assert('une fiche qui existe : pas cassé', !brokenLink('#card/prgnotmw1zzz9y8x', id, find) && !brokenLink('#prg/not/table/prgnotmw1zzz9y8x/card', id, find))
  assert('une fiche supprimée : cassé', brokenLink('#card/prgnotmw1dead000', id, find) && brokenLink('#prg/not/table/prgnotmw1dead000/card/edit', id, find))
  assert('un fichier d\'une autre fiche : présent, absent, fiche supprimée', !brokenLink('prgnotmw1zzz9y8x/plan.png', id, find) &&
    brokenLink('prgnotmw1zzz9y8x/devis.pdf', id, find) && brokenLink('prgnotmw1dead000/plan.png', id, find))
  assert('… le nom codé est décodé', !brokenLink('prgnotmw1zzz9y8x/notice.pdf', id, find))
  assert('invérifiable : pas cassé (autre brique, numéro, adresse, fichier de la fiche)', !brokenLink('#card/elenotmw1aaa0b1c', id, find) &&
    !brokenLink('#card/5226', id, find) && !brokenLink('https://x.fr/a', id, find) && !brokenLink('photo.png', id, find) && !brokenLink('#hom/cal/day', id, find))
  assert('les liens cassés d\'un texte, une fois chacun', brokenLinks('[a](#card/prgnotmw1dead000) [b](#card/prgnotmw1zzz9y8x) ' +
    '![c](prgnotmw1zzz9y8x/devis.pdf) [a](#card/prgnotmw1dead000)', id, find).join() === '#card/prgnotmw1dead000,prgnotmw1zzz9y8x/devis.pdf')
})

describe('Cards — le déplacement d\'une fiche vers un autre univers', () => {
  const from = 'prgnotmw1abc2d4e'
  const to = 'gamnotmw1abc2d4e'
  assert('les univers possibles : la même brique à fiches, pas le sien', moveUniverses(from).join() === 'hom,ele,gam,sim,rom,inv,pot' && moveUniverses('simnotmw1abc2d4e').join() === 'hom,ele,prg,gam,rom,inv,pot')
  assert('… aucun pour une brique à fiches dans un seul univers', moveUniverses('invwoomw1abc2d4e').length === 0 && moveUniverses('homdevmw1abc2d4e').length === 0)
  assert('le nouvel identifiant : seul l\'univers change', movedCardId(from, 'gam') === to)
  const text = `[a](#card/${from}) [b](#prg/not/table/${from}/card) [c](#prg/not/table/${from}) ![d](${from}/plan%20du%20salon.png) ` +
    `[e](#card/${from}?x=1) [f](#card/${from}x) [g](#card/prgnotmw1abc2d4f) [h](https://x.fr/${from}/a.png) [${from}](plan.png) ${from}/texte.png`
  assert('les adresses réécrites : fiche, chemin, fichier', renameCardRefs(text, from, to) ===
    `[a](#card/${to}) [b](#gam/not/table/${to}/card) [c](#gam/not/table/${to}) ![d](${to}/plan%20du%20salon.png) ` +
    `[e](#card/${to}?x=1) [f](#card/${from}x) [g](#card/prgnotmw1abc2d4f) [h](https://x.fr/${from}/a.png) [${from}](plan.png) ${from}/texte.png`)
  assert('… le reste du texte, les autres fiches, les adresses ordinaires : inchangés', renameCardRefs('rien', from, to) === 'rien' && renameCardRefs(undefined, from, to) === '')
  const citing = {id: 'simnotmw1zzz9y8x', label: 'Cite', text: `[a](#card/${from}) ![p](${from}/p.png) [z](#card/prgnotmw1aaa0b1c)`,
    links: `prgnotmw1aaa0b1c\n${from}\n${from}/p.png`, created: '2020-01-01', changed: '2021-02-03'}
  const fixed = renamedCard(citing, fields, from, to)
  assert('une fiche qui la cite : son texte réécrit', fixed.text === `[a](#card/${to}) ![p](${to}/p.png) [z](#card/prgnotmw1aaa0b1c)`)
  assert('… sa colonne « Liens » refaite, ses dates inchangées', fixed.links === `${to}\n${to}/p.png\nprgnotmw1aaa0b1c` &&
    fixed.created === '2020-01-01' && fixed.changed === '2021-02-03' && citing.text.includes(from))
  const self = renamedCard({id: to, text: `[moi](#card/${from}) ![p](plan.png) ![q](${from}/q.png)`, links: ''}, fields, from, to)
  assert('la fiche déplacée : ses références à elle-même, pas dans ses « Liens »', self.text === `[moi](#card/${to}) ![p](plan.png) ![q](${to}/q.png)` && self.links === '')
  const links = [{id: 'l1', card1: from, card2: 'x', changed: '2020-01-01'}, {id: 'l2', card1: 'y', card2: ` ${from} `}, {id: 'l3', card1: 'y', card2: '5226'}]
  const moved = renamedLinks(links, from, to)
  assert('ses liens : card1 ou card2, des copies, dates inchangées', moved.map(l => `${l.id}:${l.card1}-${l.card2}`).join() === `l1:${to}-x,l2:y-${to}` &&
    moved[0].changed === '2020-01-01' && links[0].card1 === from)
})

describe('Cards — les arrosages', () => {
  const arr = brickFields('arr')
  const of = name => arr.find(f => f.name === name)
  assert('les champs, sans étiquette ni groupe ; pas de colonne « Termes » (pas dans la recherche)', arr.map(f => f.name).join() ===
    'id,created,changed,date,place,quantity,nature,note,files,links' && arr.at(-1).column === 10)
  assert('pot-arr : une liste de fiches', isCardScope('pot', 'arr'))
  assert('le nom affiché : la date et le lieu', cardCaption({id: 'potarrmw1abc2d4e', date: '2023-07-14', place: ' Potager ', label: 'x'}) === '14/07/2023 – Potager' &&
    cardCaption({id: 'potarrmw1abc2d4e', date: '', place: 'Loggia'}) === 'Loggia' && cardCaption({id: 'potarrmw1abc2d4e'}) === 'potarrmw1abc2d4e')
  assert('… sans nom de brique : l\'étiquette, sinon l\'identifiant', cardCaption({id: 'prgnotmw1abc2d4e', label: 'Blog'}) === 'Blog' &&
    cardCaption({id: 'prgnotmw1abc2d4e', label: ''}) === 'prgnotmw1abc2d4e' && cardCaption(undefined) === '')
  const card = {id: 'potarrmw1abc2d4e', date: '2023-07-14', place: 'Potager', quantity: 2, nature: '', note: ''}
  assert('date et lieu obligatoires, quantité obligatoire et positive', checkCard(card, arr, []).length === 0 &&
    checkCard({...card, date: '', place: ' '}, arr, []).join(' ') === 'Date : obligatoire. Lieu : obligatoire.' &&
    checkCard({...card, quantity: ''}, arr, []).join() === 'Quantité : obligatoire.' &&
    checkCard({...card, quantity: 0}, arr, []).join() === 'Quantité : « 0 » n\'est pas permis.' && checkCard({...card, quantity: -3}, arr, []).length === 1)
  assert('une nouvelle fiche : la date du jour', newCard('pot-arr', arr, '2026-11-21', 'potarrx').date === '2026-11-21')
  const copy = copyCard({...card, created: '2023-07-14'}, 'pot-arr', 'potarry', arr, '2026-11-21')
  assert('une fiche dupliquée : la date du jour, le reste gardé', copy.date === '2026-11-21' && copy.place === 'Potager' && copy.quantity === 2 &&
    copy.created === '')
  assert('… une brique sans date du jour : la date gardée', copyCard({id: 'a', date: '2020-01-01'}, 'prg-not', 'b', fields, '2026-11-21').date === '2020-01-01')
  const table = {state: 'ready', fields: arr, rows: [
    {id: 'potarr1', date: '2023-07-14', place: 'Potager'}, {id: 'potarr2', date: '2024-05-02', place: 'Loggia'}, {id: 'potarr3', date: '2023-01-09', place: 'Chambre'}]}
  const lists = linkPickLists({univers: 'pot', brick: 'arr'}, 'potarr3', () => table)
  assert('le parcours : pas de groupe ; les fiches par leur nom, dans l\'ordre de la liste (date décroissante)', !lists.grouped &&
    lists.cards.map(c => `${c.value}:${c.label}`).join() === 'potarr2:02/05/2024 – Loggia,potarr1:14/07/2023 – Potager' && lists.bricks.join() === 'not,arr,plt,eph')
})

describe('Cards — les plantations', () => {
  const plt = brickFields('plt')
  const of = name => plt.find(f => f.name === name)
  assert('les champs ; pas de « Termes »', plt.map(f => f.name).join() ===
    'id,created,changed,label,place,shape,center,size,plant,nature,note,files,links' && plt.at(-1).column === 13 && isCardScope('pot', 'plt'))
  assert('l\'étiquette : un texte qui suit cardLabel', of('label').kind === 'text' && of('label').pattern === 'cardLabel' && field('label').pattern === 'cardLabel')
  assert('un énuméré fixe : ses valeurs, dans l\'ordre', of('place').kind === 'enum' && of('place').fixed && of('place').labels.join() === 'Loggia,Potager,Chambre' &&
    !of('nature').fixed && of('nature').labels.length === 0)
  assert('les coordonnées et dimensions : pattern map', of('center').kind === 'coord' && of('center').pattern === 'map' && of('size').kind === 'size' && of('size').pattern === 'map')
  const card = {id: 'potpltmw1abc2d4e', label: 'Bac 1', place: 'Loggia', shape: 'Rectangle', center: '50,40', size: '40,40', plant: 'Basilic', nature: '', note: ''}
  assert('une plantation correcte', checkCard(card, plt, []).length === 0)
  assert('une étiquette avec / # ? % \\ : refusée', ['a/b', 'a#b', 'a?b', 'a%b', 'a\\b'].every(label => checkCard({...card, label}, plt, []).join().includes('n\'est pas permis')))
  assert('une valeur hors de l\'énuméré fixe : refusée ; sans tenir compte des majuscules : acceptée', checkCard({...card, place: 'Salon'}, plt, []).join() ===
    'Lieu : « Salon » n\'est pas une valeur permise (Loggia, Potager, Chambre).' && checkCard({...card, place: 'loggia'}, plt, []).length === 0)
  assert('des coordonnées invalides : refusées', checkCard({...card, center: '50', size: 'a,b'}, plt, []).length === 2)
  const rows = [{...card, place: 'Chambre'}, {...card, id: 'b', place: 'Loggia'}, {...card, id: 'c', place: 'Potager'}, {...card, id: 'd', place: 'Loggia'}]
  assert('les valeurs : celles déclarées, dans leur ordre, même sans fiche ; puis les autres', enumValues([], of('place')).map(v => `${v.value}:${v.count}`).join() === 'Loggia:0,Potager:0,Chambre:0' &&
    enumValues([...rows, {id: 'e', place: 'Salon'}], of('place')).map(v => `${v.value}:${v.count}`).join() === 'Loggia:2,Potager:1,Chambre:1,Salon:1')
  assert('le tri : l\'ordre déclaré', ids(sortCards(rows, plt, 'place')) === 'b,d,c,potpltmw1abc2d4e' && ids(sortCards(rows, plt, '-place')) === 'potpltmw1abc2d4e,c,b,d')
})

describe('Cards — l\'éphéméride et les fiches citées (ref)', () => {
  const eph = brickFields('eph')
  const of = name => eph.find(f => f.name === name)
  assert('les champs ; la recherche (Termes)', eph.map(f => f.name).join() ===
    'id,created,changed,label,date,place,nature,group,pot,title,note,files,links,terms' && isCardScope('pot', 'eph'))
  assert('le lieu : énuméré fixe à quatre valeurs', of('place').fixed && of('place').labels.join() === 'Loggia,Potager,Chambre,Intérieur')
  assert('le pot : une fiche citée, avec son univers', of('pot').kind === 'ref' && of('pot').ref.scope === 'pot-plt' && of('pot').ref.field === 'label')
  const plants = cardTable('pot-plt')
  const saved = {rows: plants.rows, state: plants.state}
  Object.defineProperty(plants, 'rows', {value: [{id: 'p1', label: 'Loggia 2'}, {id: 'p2', label: 'Bac 10'}, {id: 'p3', label: 'bac 9'}], configurable: true, writable: true})
  plants.state = 'ready'
  const pot = of('pot')
  assert('la fiche citée et son étiquette ; vide ou inconnue : rien', refRow(pot, 'p1')?.label === 'Loggia 2' && refText(pot, ' p2 ') === 'Bac 10' &&
    refRow(pot, '') === null && refText(pot, 'zz') === '')
  const rows = [{id: 'e1', pot: 'p1'}, {id: 'e2', pot: 'p2'}, {id: 'e3', pot: ''}, {id: 'e4', pot: 'p3'}]
  assert('le tri : sur l\'étiquette citée (bac 9 avant Bac 10)', sortCards(rows, eph, 'pot').map(r => r.id).join() === 'e3,e4,e2,e1')
  assert('le filtre texte : sur l\'étiquette citée', filterCards(rows, eph, {text: 'bac'}).map(r => r.id).join() === 'e2,e4')
  const card = {id: 'potephx', label: 'Semis', date: '2024-03-02', place: 'Loggia', pot: 'p1'}
  assert('une fiche citée qui existe : acceptée ; absente de sa table lue : refusée', checkCard(card, eph, []).length === 0 &&
    checkCard({...card, pot: 'zz'}, eph, []).join() === 'Pot : la fiche citée n\'existe plus.')
  plants.state = 'loading'
  assert('… sa table pas encore lue : pas de contrôle', checkCard({...card, pot: 'zz'}, eph, []).length === 0)
  Object.defineProperty(plants, 'rows', {value: saved.rows, configurable: true, writable: true})
  plants.state = saved.state
})

describe('Cards — les objets (bricolage, électronique)', () => {
  const obj = brickFields('obj')
  const of = name => obj.find(f => f.name === name)
  assert('les champs ; la recherche', obj.map(f => f.name).join() ===
    'id,created,changed,label,group,title,nature,role,url,done,note,files,links,terms' &&
    isCardScope('ele', 'obj') && !isCardScope('rom', 'obj') && cardBricks.obj.sort === 'label' && cardBricks.obj.linkDate === undefined)
  assert('un seul texte : la note', of('note').kind === 'textarea' && cardBricks.obj.fields.filter(f => f.format === 'textarea').length === 1)
  assert('la case : Terminé / À travailler, non cochée par défaut', of('done').labels.join() === 'Terminé,À travailler' && newCard('ele-obj', obj, '2026-11-26').done === 'no')
  assert('nature, rôle, groupe : des énumérés libres ; l\'URL longue', ['nature', 'role', 'group'].every(name => of(name).kind === 'enum' && !of(name).fixed) && of('url').layout === 'long')
})

describe('Cards — les impressions 3D', () => {
  const tdp = brickFields('tdp')
  const of = name => tdp.find(f => f.name === name)
  assert('les champs ; la recherche', tdp.map(f => f.name).join() ===
    'id,created,changed,label,group,title,url,date,duration,weight,profile,filament,printed,note,files,links,terms' &&
    isCardScope('ele', 'tdp') && cardBricks.tdp.sort === 'label' && cardBricks.tdp.linkDate === 'date')
  assert('l\'URL longue ; la date facultative, vide par défaut', of('url').layout === 'long' && !of('date').compulsory && newCard('ele-tdp', tdp, '2026-11-25').date === '')
  assert('la durée et le poids : des entiers ≥ 0, sans unité dans le libellé',
    of('duration').label === 'Durée' && of('weight').label === 'Poids' && of('duration').tooltip.includes('(min)') && of('weight').tooltip.includes('(g)') &&
    ['duration', 'weight'].every(name => of(name).pattern === 'integerPositiveAndZero'))
  assert('la case : Imprimé / À imprimer, non cochée par défaut', of('printed').label === 'Imprimé' && of('printed').labels.join() === 'Imprimé,À imprimer' &&
    newCard('ele-tdp', tdp, '2026-11-25').printed === 'no')
  assert('profil, filament, groupe : des énumérés libres', ['profile', 'filament', 'group'].every(name => of(name).kind === 'enum' && !of(name).fixed))
})

describe('Cards — les commandes (étiquette datée, dates ordonnées)', () => {
  const ord = brickFields('ord')
  const of = name => ord.find(f => f.name === name)
  assert('les champs ; la recherche', ord.map(f => f.name).join() ===
    'id,created,changed,label,group,title,reference,quantity,bought,delivery,supplier,nature,delivered,note,files,links,terms' &&
    isCardScope('ele', 'ord') && cardBricks.ord.sort === 'label' && cardBricks.ord.linkDate === 'bought')
  assert('les livraisons renommées ; la case non cochée par défaut', of('delivery').label === 'Livraison prévue' && of('delivered').label === 'Livrée' &&
    of('delivered').labels.join() === 'Livrée,Non livrée' && newCard('ele-ord', ord, '2026-11-24').delivered === 'no')
  assert('la quantité : 0 accepté, 1 par défaut ; les dates facultatives', of('quantity').pattern === 'integerPositiveAndZero' &&
    newCard('ele-ord', ord, '2026-11-24').quantity === 1 && !of('bought').compulsory && !of('delivery').compulsory && newCard('ele-ord', ord, '2026-11-24').bought === '')
  assert('l\'étiquette datée : la date, une espace, le texte', datedLabel('Arduino', '2026-11-24') === '20261124 Arduino' &&
    datedLabel('20251201 Arduino', '2026-11-24') === '20261124 Arduino' && datedLabel('2025 Arduino', '2026-11-24') === '20261124 Arduino')
  assert('… sans date : telle quelle ; sans texte : la date seule', datedLabel('20251201 Arduino', '') === '20251201 Arduino' && datedLabel('20251201', '2026-11-24') === '20261124')
  assert('… unique : _1, _2', uniqueLabel('A', new Set(['b'])) === 'A' && uniqueLabel('A', new Set(['a', 'a_1'])) === 'A_2')
  const rows = [{id: 'o1', label: '20261124 Arduino'}, {id: 'o2', label: '20251201 Arduino', bought: '2026-11-24'}]
  assert('… la fiche : refaite et rendue unique, l\'autre ignorée', datedCard(rows[1], ord, rows).label === '20261124 Arduino_1' &&
    datedCard({id: 'o1', label: '20261124 Arduino', bought: '2026-11-24'}, ord, rows).label === '20261124 Arduino')
  const base = {id: 'o3', label: '20261124 Vis', quantity: 1, bought: '2026-11-24'}
  assert('la livraison : pas avant l\'achat ; le jour même accepté', checkCard({...base, delivery: '2026-11-23'}, ord, rows).includes('Livraison prévue : pas avant « Achat » (24/11/2026).') &&
    checkCard({...base, delivery: '2026-11-24'}, ord, rows).length === 0 && checkCard({...base, bought: '', label: 'Vis', delivery: '2026-11-01'}, ord, rows).length === 0)
  assert('une date d\'achat : l\'étiquette commence par elle, suivie d\'un texte', checkCard({...base, label: '20261124'}, ord, rows).some(e => e.startsWith('Étiquette : la date de « Achat »')) &&
    crossErrors({...base, label: 'Vis'}, ord).length === 1)
})

describe('Cards — les stocks (plan, note fiche par fiche)', () => {
  const stk = brickFields('stk')
  const of = name => stk.find(f => f.name === name)
  assert('les champs ; la recherche', stk.map(f => f.name).join() ===
    'id,created,changed,label,group,title,size1,size2,quantity,room,place,nature,feature,note,files,links,terms' &&
    isCardScope('inv', 'stk') && cardBricks.stk.sort === 'label' && cardBricks.stk.searchable !== false)
  assert('étiquette et groupe obligatoires ; l\'étiquette unique', of('label').compulsory && of('label').uniq && of('group').compulsory && of('group').kind === 'enum')
  assert('l\'intitulé : le titre, en gras', of('title').layout === 'long|bold')
  assert('les dimensions : des textes courts (la première était un énuméré)', ['size1', 'size2'].every(name => of(name).kind === 'text' && of(name).layout === 'short'))
  assert('lieu, nature, caractéristique : des énumérés libres', ['room', 'nature', 'feature'].every(name => of(name).kind === 'enum' && !of(name).fixed))
  assert('la quantité : 0 accepté, pas de négatif', checkCard({id: 'invstkx', label: 'Vis', group: 'Quincaillerie', quantity: '0'}, stk, []).length === 0 &&
    checkCard({id: 'invstkx', label: 'Vis', group: 'Quincaillerie', quantity: '-1'}, stk, []).length > 0)
  assert('les coordonnées : le plan de l\'univers', of('place').kind === 'map' && of('place').plan === 'plv')
  assert('la note : un texte long', of('note').kind === 'textarea')
})

describe('Cards — les planches (plan, sans texte)', () => {
  const woo = brickFields('woo')
  const of = name => woo.find(f => f.name === name)
  assert('les champs ; la recherche', woo.map(f => f.name).join() ===
    'id,created,changed,label,group,quantity,thickness,dimension,room,place,note,files,links,terms' && isCardScope('inv', 'woo') &&
    cardBricks.woo.sort === 'label' && cardBricks.woo.searchable !== false)
  assert('le groupe : le matériau', of('group').label === 'Matériau' && of('group').kind === 'enum')
  assert('la note : un texte, pas en gras, le dernier champ', of('note').kind === 'text' && of('note').layout === 'long' &&
    cardBricks.woo.fields.at(-1).name === 'note')
  assert('la quantité : obligatoire, positive, 1 par défaut', of('quantity').compulsory && of('quantity').pattern === 'integerPositive' &&
    newCard('inv-woo', woo, '2026-11-24').quantity === 1)
  assert('les coordonnées : le plan de l\'univers', of('place').kind === 'map' && of('place').plan === 'plv')
  assert('aucun texte long', cardBricks.woo.fields.every(f => f.format !== 'textarea'))
})

describe('Cards — les dispositifs (Domotique)', () => {
  const dev = brickFields('dev')
  const of = name => dev.find(f => f.name === name)
  assert('les champs ; la recherche', dev.map(f => f.name).join() ===
    'id,created,changed,label,group,title,nature,protocol,room,mac,ip,place,managed,entities,note,files,links,terms' &&
    isCardScope('hom', 'dev') && cardBricks.dev.sort === 'label' && cardBricks.dev.textsInSheet === true)
  assert('l\'intitulé en long ; nature, protocole, pièce : des énumérés libres', of('title').layout === 'long' &&
    ['nature', 'protocol', 'room'].every(name => of(name).kind === 'enum' && !of(name).fixed))
  assert('géré : une case Géré | Non géré', of('managed').kind === 'checkbox' && of('managed').labels.join() === 'Géré,Non géré')
  assert('les coordonnées : le plan de la Domotique', of('place').kind === 'map' && of('place').plan === 'pln')
  const card = {id: 'homdevx', label: 'N-NAS'}
  const ok = values => checkCard({...card, ...values}, dev, []).length === 0
  assert('MAC et IP contrôlées', ok({mac: '34:08:04:96:0F:11', ip: '192.168.1.14'}) && ok({mac: '34-08-04-96-0f-11'}) && !ok({mac: '34:08:04:96:0F'}) && !ok({ip: '192.168.1.300'}))
  assert('adresse IEEE (Zigbee) : 8 paires, ou 0x et 16 chiffres', of('mac').label === 'Adresse MAC/IEEE' &&
    ok({mac: '00:12:4b:00:1c:a1:b8:46'}) && ok({mac: '00-12-4B-00-1C-A1-B8-46'}) && ok({mac: '0x00124b001ca1b846'}) &&
    !ok({mac: '00:12:4b:00:1c:a1:b8'}) && !ok({mac: '0x00124b001ca1b84'}) && !ok({mac: '00124b001ca1b846'}))
  assert('les entités de Home Assistant : séparées par des espaces', ok({entities: 'switch.prise_salon sensor.prise_salon_power'}) && ok({entities: ''}) &&
    !ok({entities: 'switch'}) && !ok({entities: 'Switch.Salon'}) && !ok({entities: 'switch.a,sensor.b'}))
  assert('la note : la dernière de la fiche', of('note').kind === 'textarea' && dev.filter(f => f.cardable && f.layout !== 'none').at(-1).name === 'note')
})

await describe('Cards — les livres (ISBN, Open Library, plan)', async () => {
  const bok = brickFields('bok')
  const of = name => bok.find(f => f.name === name)
  assert('les champs ; la recherche', bok.map(f => f.name).join() ===
    'id,created,changed,label,genre,isbn,published,author,publisher,place,title,note,files,links,terms' && isCardScope('inv', 'bok') &&
    cardBricks.bok.linkDate === undefined)
  assert('l\'ISBN : son format, son pattern, ses champs remplis', of('isbn').kind === 'isbn' && of('isbn').pattern === 'isbnTyped' && of('isbn').fills.published === 'published')
  assert('les coordonnées : le plan de l\'univers', of('place').kind === 'map' && of('place').plan === 'plv' && of('place').pattern === 'map')
  assert('auteur et éditeur : des textes', of('author').kind === 'text' && of('publisher').kind === 'text')
  const card = {id: 'invbokx', label: 'Dune', isbn: '9782266320481'}
  const ok = isbn => checkCard({...card, isbn}, bok, []).length === 0
  assert('ISBN acceptés : 10 (X final), 13 (978, 979), pseudo 977, avec tirets et espaces', ['2070360245', '207036024X', '978-2-07-036024-5', '979 10 32 10046 2', '9771234567890', ''].every(ok))
  assert('… refusés : longueur, 976, lettres', !ok('207036024') && !ok('9762070360245') && !ok('97820703602A5') && !ok('X070360245'))
  assert('l\'ISBN gardé : sans tirets ni espaces, X en majuscule', cleanIsbn(' 978-2 07 ') === '978207' && cleanIsbn('207036024x') === '207036024X')
  assert('connu d\'Open Library : pas un pseudo-ISBN', realIsbn('978-2-07-036024-5') && realIsbn('207036024X') && !realIsbn('9771234567890') && !realIsbn('123'))
  assert('les dates d\'Open Library : complète, mois et année (le 1er), année (1er janvier)', [
    ['Mar 05, 1987', '1987-03-05'], ['5 March 1987', '1987-03-05'], ['March 1987', '1987-03-01'], ['Sept. 2001', '2001-09-01'], ['1987', '1987-01-01'],
    ['c1987', '1987-01-01'], ['1987-3', '1987-03-01'], ['1987-03-05', '1987-03-05'], ['bientôt', ''], ['', '']
  ].every(([text, date]) => openLibraryDate(text) === date))
  const answer = body => async url => ({ok: true, json: async () => body, url})
  const book = await openLibraryBook('978-2-07-036024-5', answer({'ISBN:9782070360245': {title: ' L\'Étranger ', authors: [{name: 'Albert Camus'}],
    publishers: [{name: 'Gallimard'}, {name: 'Folio'}], publish_date: 'Jan 1972'}}))
  assert('le livre : titre, auteurs et éditeurs, date', JSON.stringify(book) === '{"title":"L\'Étranger","author":"Albert Camus","publisher":"Gallimard, Folio","published":"1972-01-01"}')
  assert('aucun livre : null', await openLibraryBook('2070360245', answer({})) === null)
  let error = null
  try { await openLibraryBook('2070360245', async () => ({ok: false, status: 503})) } catch (e) { error = e }
  assert('Open Library ne répond pas : une erreur', error?.message.includes('503'))
})
