/**
 * Le roman courant des Livres, et ce qui en dépend : le roman, le tome et le chapitre courants (items `current-novel`,
 * `current-tome`, `current-chapter` : les identifiants des fiches, `0` : aucun), les listes filtrées, les valeurs d'une
 * nouvelle fiche, la numérotation, l'ordre des scènes d'un roman.
 *
 * - **Choisir** : la ligne choisie de la liste des romans, des tomes ou des chapitres est le niveau courant (`levelOf`,
 *   `levelContext`) : en choisir une autre en fait le niveau courant et oublie les niveaux en dessous ; la libérer
 *   (second clic, Échap) laisse ce niveau sans courant. Les listes s'ouvrent depuis la ligne des romans de l'en-tête
 *   (`app-header-novel`). Ouvrir la fiche d'un roman, d'un tome, d'un chapitre ou d'une scène (un lien, la recherche)
 *   en fait aussi le niveau courant, avec ses ancêtres (`followCard`) ; la fiche d'un personnage, d'un lieu… change le
 *   roman courant si elle est d'un autre roman. Une valeur qui n'est pas un identifiant vaut « aucun ». Il n'y a
 *   pas de scène courante : les scènes sont les feuilles de l'arbre.
 * - **Filtrer** (`novelRows`) : un roman choisi, les listes ne montrent que lui. Tomes : ceux du roman ; chapitres :
 *   ceux du tome courant, sinon ceux du roman ; scènes : celles du chapitre courant, sinon du tome, sinon du roman ;
 *   personnages, lieux, accessoires, intrigues, chronologie : ceux du roman. Les romans et le calepin (commun) ne sont
 *   pas filtrés. Aucun roman choisi : tout est montré.
 * - **Ajouter** (`novelDefaults`) : un tome est rattaché au roman courant, un chapitre au tome, une scène au chapitre,
 *   en dernier (le rang suivant) ; un personnage, un lieu… au roman.
 * - **Additionner** (`novelTotals`, `withTotals`) : les champs calculés des romans, tomes et chapitres (`computed`,
 *   pas dans le tableur), d'après leurs scènes : mots et cible additionnés, début le plus ancien, fin la plus récente,
 *   Bible si toutes les scènes le sont.
 * - **Numéroter** (`siblingNumber`) : la place d'une fiche parmi celles de son parent, par rang (puis étiquette) :
 *   tome 2, chapitre 2.5, scène 2.5.3.
 * - **Étiqueter** (`novelLabels`, `labelChanges`) : l'étiquette des tomes, chapitres et scènes est calculée d'après leur
 *   place : `T02`, `T02-C16`, `T02-C16-S03 (07/07/2018)` (la date de début de la scène, si elle en a une). Deux chiffres
 *   au moins : le tri du texte suit l'ordre du livre. Les chapitres sont numérotés sur tout le roman, ou dans chaque
 *   tome (le champ `numbering` du roman). Les étiquettes sont enregistrées, et refaites dès qu'un rang, un parent, une
 *   date ou la numérotation change (la ligne des romans, `AppHeaderNovel`, appelle `labelChanges` à chaque changement
 *   des tables).
 *
 * Les fonctions qui prennent des tableaux de fiches sont pures (testées) ; `currentNovel`, `setNovelContext`,
 * `followCard` lisent ou changent les items.
 *
 * @module com-novels
 */
import {WController, itemStore} from 'ricochet/ricochet.mjs'

/** Les items du roman, du tome et du chapitre courants. */
export const NOVEL_ITEMS = {novel: 'current-novel', tome: 'current-tome', chapter: 'current-chapter'}

/** Les mêmes, en liste (pour `observeItems`). */
export const NOVEL_ITEM_LIST = Object.values(NOVEL_ITEMS)

/** Les briques des niveaux : leur ligne choisie est le niveau courant. */
export const NOVEL_LEVELS = {nov: 'novel', tom: 'tome', chp: 'chapter'}

/**
 * Le niveau courant d'une brique des niveaux : la ligne à choisir dans sa liste.
 * @param {string} brick - La brique.
 * @param {{novel: string, tome: string, chapter: string}} context - Les niveaux courants.
 * @returns {string|undefined} `undefined` : pas une brique des niveaux.
 */
export const levelOf = (brick, context) => NOVEL_LEVELS[brick] === undefined ? undefined : context[NOVEL_LEVELS[brick]]

/**
 * Les niveaux courants une fois choisie (ou libérée) une ligne de la liste d'un niveau : les niveaux au-dessus gardés,
 * ceux en dessous oubliés.
 * @param {string} brick - La brique (`nov`, `tom`, `chp`).
 * @param {string} id - La ligne choisie (`''` : libérée).
 * @param {{novel: string, tome: string, chapter: string}} current - Les niveaux courants.
 * @returns {{novel: string, tome: string, chapter: string}}
 */
export const levelContext = (brick, id, current) => brick === 'nov'
  ? {novel: id, tome: '', chapter: ''}
  : brick === 'tom'
    ? {novel: current.novel, tome: id, chapter: ''}
    : {novel: current.novel, tome: current.tome, chapter: id}

/** Les fiches rattachées à un roman (champ `novel`). */
export const NOVEL_BRICKS = ['chr', 'loc', 'acc', 'spt', 'evt']

// les identifiants de chaque niveau
const IDS = {novel: /^romnov[0-9a-z]{10}$/, tome: /^romtom[0-9a-z]{10}$/, chapter: /^romchp[0-9a-z]{10}$/}

/**
 * Le roman, le tome et le chapitre courants, d'après les valeurs des items : un tome sans roman, un chapitre sans tome,
 * une valeur qui n'est pas un identifiant ne comptent pas.
 * @param {object} items - Item → valeur.
 * @returns {{novel: string, tome: string, chapter: string}} Les identifiants ; `''` : aucun.
 */
export const novelContext = items => {
  const value = level => IDS[level].test(String(items[NOVEL_ITEMS[level]] ?? '')) ? items[NOVEL_ITEMS[level]] : ''
  const novel = value('novel')
  const tome = novel === '' ? '' : value('tome')
  const chapter = tome === '' ? '' : value('chapter')
  return {novel, tome, chapter}
}

/**
 * Le roman, le tome et le chapitre courants, lus tout de suite dans les items.
 * @returns {{novel: string, tome: string, chapter: string}}
 */
export const currentNovel = () => novelContext(Object.fromEntries(NOVEL_ITEM_LIST.map(item => [item, itemStore().get(item)])))

/**
 * Change le roman, le tome et le chapitre courants (seulement les items qui changent).
 * @param {{novel?: string, tome?: string, chapter?: string}} context - `''` ou absent : aucun.
 */
export const setNovelContext = ({novel = '', tome = '', chapter = ''}) => {
  const now = currentNovel()
  const next = {novel, tome: novel === '' ? '' : tome, chapter: novel === '' || tome === '' ? '' : chapter}
  for (const level of ['novel', 'tome', 'chapter']) {
    if (now[level] !== next[level]) { WController.setItem(NOVEL_ITEMS[level], next[level] === '' ? '0' : next[level]) }
  }
}

// le parent d'une fiche ('' : inconnu)
const parentOf = (rows, id) => rows.find(row => row.id === id)?.parent ?? ''

/**
 * Le roman, le tome et le chapitre courants une fois ouverte une fiche des Livres.
 * @param {string} brick - Sa brique.
 * @param {object} card - La fiche.
 * @param {{tomes: object[], chapters: object[]}} rows - Les tomes et les chapitres.
 * @param {{novel: string, tome: string, chapter: string}} current - Les niveaux courants.
 * @returns {{novel: string, tome: string, chapter: string}|null} `null` : inchangés (le calepin, une fiche sans roman,
 *   des ancêtres pas encore lus).
 */
export const cardContext = (brick, card, {tomes, chapters}, current) => {
  const known = context => context.novel === '' ? null : context
  switch (brick) {
    case 'nov': return card.id === current.novel ? current : {novel: card.id, tome: '', chapter: ''}
    case 'tom': return known({novel: card.parent ?? '', tome: card.id, chapter: card.id === current.tome ? current.chapter : ''})
    case 'chp': return known({novel: parentOf(tomes, card.parent), tome: card.parent ?? '', chapter: card.id})
    case 'scn': {
      const tome = parentOf(chapters, card.parent)
      return known({novel: parentOf(tomes, tome), tome, chapter: card.parent ?? ''})
    }
    default:
      if (!NOVEL_BRICKS.includes(brick) || !card.novel) { return null }
      return card.novel === current.novel ? current : {novel: card.novel, tome: '', chapter: ''}
  }
}

/**
 * Les tables dont dépendent le filtre et les valeurs d'une brique (les ancêtres de ses fiches).
 * @param {string} brick - La brique.
 * @returns {string[]}
 */
export const contextScopes = brick => ({
  nov: ['rom-tom', 'rom-chp', 'rom-scn'],
  tom: ['rom-chp', 'rom-scn'],
  chp: ['rom-tom', 'rom-scn'],
  scn: ['rom-tom', 'rom-chp']
})[brick] ?? []

/**
 * Les fiches d'une liste des Livres pour le roman courant (voir le module).
 * @param {string} brick - La brique.
 * @param {object[]} rows - Ses fiches.
 * @param {{novel: string, tome: string, chapter: string}} context - Les niveaux courants.
 * @param {{tomes: object[], chapters: object[]}} tables - Les tomes et les chapitres.
 * @returns {object[]}
 */
export const novelRows = (brick, rows, context, {tomes, chapters}) => {
  if (context.novel === '') { return rows }
  const tomeIds = () => new Set(context.tome !== '' ? [context.tome] : tomes.filter(row => row.parent === context.novel).map(row => row.id))
  switch (brick) {
    case 'tom': return rows.filter(row => row.parent === context.novel)
    case 'chp': {
      const ids = tomeIds()
      return rows.filter(row => ids.has(row.parent))
    }
    case 'scn': {
      if (context.chapter !== '') { return rows.filter(row => row.parent === context.chapter) }
      const ids = tomeIds()
      const chapterIds = new Set(chapters.filter(row => ids.has(row.parent)).map(row => row.id))
      return rows.filter(row => chapterIds.has(row.parent))
    }
    default: return NOVEL_BRICKS.includes(brick) ? rows.filter(row => row.novel === context.novel) : rows
  }
}

// les totaux d'un ensemble de scènes (voir `novelTotals`)
const sum = scenes => {
  if (scenes.length === 0) { return {words: '', target: '', start: '', end: '', bible: ''} }
  const dates = names => scenes.flatMap(row => names.map(name => String(row[name] ?? ''))).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort()
  const starts = dates(['start'])
  const ends = dates(['end', 'start'])
  return {
    words: scenes.reduce((total, row) => total + (Number(row.words) || 0), 0),
    target: scenes.reduce((total, row) => total + (Number(row.target) || 0), 0),
    start: starts[0] ?? '',
    end: ends[ends.length - 1] ?? '',
    bible: scenes.every(row => String(row.bible ?? '').trim().toLowerCase() === 'yes') ? 'yes' : 'no'
  }
}

/**
 * Les totaux des chapitres, des tomes et des romans, d'après leurs scènes : les mots et la cible additionnés, le début
 * le plus ancien, la fin la plus récente (le début d'une scène sans fin), Bible (`yes`) si toutes les scènes le sont.
 * Sans scène : des valeurs vides.
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {Map<string, {words: number|string, target: number|string, start: string, end: string, bible: string}>}
 *   Identifiant d'un chapitre, d'un tome ou d'un roman → ses totaux.
 */
export const novelTotals = ({tomes, chapters, scenes}) => {
  const byParent = new Map()
  for (const row of scenes) { byParent.set(row.parent, [...(byParent.get(row.parent) ?? []), row]) }
  const totals = new Map()
  const ofTome = new Map()
  const ofNovel = new Map()
  for (const chapter of chapters) {
    const own = byParent.get(chapter.id) ?? []
    totals.set(chapter.id, sum(own))
    ofTome.set(chapter.parent, [...(ofTome.get(chapter.parent) ?? []), ...own])
  }
  for (const tome of tomes) {
    const own = ofTome.get(tome.id) ?? []
    totals.set(tome.id, sum(own))
    ofNovel.set(tome.parent, [...(ofNovel.get(tome.parent) ?? []), ...own])
  }
  for (const [novel, own] of ofNovel) { totals.set(novel, sum(own)) }
  return totals
}

/**
 * Les fiches des romans, des tomes ou des chapitres avec leurs totaux (`novelTotals`) ; les autres telles quelles.
 * @param {string} brick - La brique.
 * @param {object[]} rows - Ses fiches.
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {object[]}
 */
export const withTotals = (brick, rows, tables) => {
  if (!['nov', 'tom', 'chp'].includes(brick)) { return rows }
  const totals = novelTotals(tables)
  return rows.map(row => ({...row, ...(totals.get(row.id) ?? sum([]))}))
}

/**
 * Les fiches d'un parent, dans l'ordre de leurs rangs (puis de leurs étiquettes).
 * @param {object[]} rows - Les fiches.
 * @param {string} parent - L'identifiant du parent.
 * @returns {object[]}
 */
export const children = (rows, parent) => rows.filter(row => row.parent === parent)
  .sort((a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0) || String(a.label ?? '').localeCompare(String(b.label ?? ''), 'fr', {numeric: true}))

/**
 * Le numéro d'une fiche parmi celles de son parent (1 : la première).
 * @param {object[]} rows - Les fiches de sa brique.
 * @param {string} id - Son identifiant.
 * @returns {number} `0` : inconnue.
 */
export const siblingNumber = (rows, id) => {
  const card = rows.find(row => row.id === id)
  return card === undefined ? 0 : children(rows, card.parent).findIndex(row => row.id === id) + 1
}

/**
 * Les valeurs d'une nouvelle fiche des Livres, d'après les niveaux courants : son parent et le rang qui suit ceux de
 * ses sœurs (tome, chapitre, scène), ou son roman (personnage, lieu…).
 * @param {string} brick - La brique.
 * @param {{novel: string, tome: string, chapter: string}} context - Les niveaux courants.
 * @param {object[]} rows - Les fiches de la brique (les sœurs).
 * @returns {object} Les champs à mettre ; `{}` : aucun.
 */
export const novelDefaults = (brick, context, rows) => {
  if (NOVEL_BRICKS.includes(brick)) { return context.novel === '' ? {} : {novel: context.novel} }
  const parent = {tom: context.novel, chp: context.tome, scn: context.chapter}[brick] ?? ''
  if (parent === '') { return {} }
  const ranks = rows.filter(row => row.parent === parent).map(row => Number(row.rank) || 0)
  return {parent, rank: String(Math.max(0, ...ranks) + 1)}
}

/**
 * Les scènes d'un roman, dans l'ordre du livre : tome par tome, chapitre par chapitre, par rangs.
 * @param {string} novel - L'identifiant du roman.
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {object[]}
 */
export const novelScenes = (novel, {tomes, chapters, scenes}) => children(tomes, novel)
  .flatMap(tome => children(chapters, tome.id)).flatMap(chapter => children(scenes, chapter.id))

/**
 * Si les ancêtres d'une fiche des Livres sont connus (lus) : sinon, `cardContext` ne peut encore rien dire.
 * @param {string} brick - Sa brique.
 * @param {object} card - La fiche.
 * @param {{tomes: object[], chapters: object[]}} rows - Les tomes et les chapitres.
 * @returns {boolean}
 */
export const cardContextKnown = (brick, card, rows) => cardContext(brick, card, rows, {novel: '', tome: '', chapter: ''}) !== null ||
  !['tom', 'chp', 'scn'].includes(brick)

// un numéro sur deux chiffres au moins
const two = number => String(number).padStart(2, '0')

/**
 * Les étiquettes calculées des tomes, chapitres et scènes des romans (voir le module).
 * @param {object[]} novels - Les romans (`numbering` : `no` pour des chapitres numérotés dans chaque tome).
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {Map<string, string>} Identifiant → étiquette (les fiches rattachées à un roman, à un tome, à un chapitre).
 */
export const novelLabels = (novels, {tomes, chapters, scenes}) => {
  const labels = new Map()
  for (const novel of novels) {
    const byTome = String(novel.numbering ?? '').trim().toLowerCase() === 'no'
    let count = 0
    children(tomes, novel.id).forEach((tome, t) => {
      const tomeLabel = `T${two(t + 1)}`
      labels.set(tome.id, tomeLabel)
      children(chapters, tome.id).forEach((chapter, c) => {
        count += 1
        const chapterLabel = `${tomeLabel}-C${two(byTome ? c + 1 : count)}`
        labels.set(chapter.id, chapterLabel)
        children(scenes, chapter.id).forEach((scene, n) => {
          const start = String(scene.start ?? '')
          const date = /^\d{4}-\d{2}-\d{2}$/.test(start) ? ` (${start.slice(8, 10)}/${start.slice(5, 7)}/${start.slice(0, 4)})` : ''
          labels.set(scene.id, `${chapterLabel}-S${two(n + 1)}${date}`)
        })
      })
    })
  }
  return labels
}

/**
 * Les fiches dont l'étiquette calculée a changé, par table (à enregistrer, rien d'autre changé).
 * @param {object[]} novels - Les romans.
 * @param {{tomes: object[], chapters: object[], scenes: object[]}} tables - Les tomes, les chapitres, les scènes.
 * @returns {{'rom-tom': object[], 'rom-chp': object[], 'rom-scn': object[]}}
 */
export const labelChanges = (novels, tables) => {
  const labels = novelLabels(novels, tables)
  const changed = rows => rows.filter(row => labels.has(row.id) && labels.get(row.id) !== row.label).map(row => ({...row, label: labels.get(row.id)}))
  return {'rom-tom': changed(tables.tomes), 'rom-chp': changed(tables.chapters), 'rom-scn': changed(tables.scenes)}
}

/**
 * Change les niveaux courants pour une fiche des Livres ouverte (voir `cardContext`).
 * @param {string} brick - Sa brique.
 * @param {object} card - La fiche.
 * @param {{tomes: object[], chapters: object[]}} rows - Les tomes et les chapitres.
 */
export const followCard = (brick, card, rows) => {
  const context = cardContext(brick, card, rows, currentNovel())
  if (context !== null) { setNovelContext(context) }
}
