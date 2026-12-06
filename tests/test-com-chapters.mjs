// tests/test-com-chapters.mjs — node tests/run.mjs Chapitres
// Le texte des scènes des romans, un fichier Markdown par chapitre : découpe, assemblage, fusion scène par scène,
// lecture et écriture (avec un faux Drive) ; les briques des Livres (leurs champs).

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {PendingWrites} from 'ricochet/core/pending.mjs'
import {CHAPTERS_PATH, chapterFile, forgetChapters, joinChapter, mergeChapter, moveScene, orderScenes, readScene, readScenes, removeScene, splitChapter,
  writeScene} from '/components/com-components/com-chapters.mjs'
import {brickFields, cardBricks, cardScopes, sheetColumns} from '/components/config/com-param-fields.mjs'
import {checkCard, textTerms} from '/components/com-components/com-cards.mjs'

const S1 = 'romscnaaaaaaaaa1'
const S2 = 'romscnaaaaaaaaa2'
const S3 = 'romscnaaaaaaaaa3'
const FILE = `# ${S1}\n\nIl était une fois.\n\nUn *roi*.\n\n# ${S2}\n\nLe lendemain.\n`

await describe('Chapitres — découpe et assemblage', async () => {
  const {head, scenes} = splitChapter(FILE)
  assert('les scènes, dans l\'ordre du fichier, sans les lignes vides autour', head === '' && [...scenes.keys()].join() === `${S1},${S2}` &&
    scenes.get(S1) === 'Il était une fois.\n\nUn *roi*.' && scenes.get(S2) === 'Le lendemain.')
  assert('pas de fichier : aucune scène', splitChapter(null).scenes.size === 0 && splitChapter('').scenes.size === 0)
  assert('une ligne « # » qui n\'est pas un identifiant reste du texte', splitChapter(`# ${S1}\n\n# Pas un identifiant\nsuite`).scenes.get(S1) === '# Pas un identifiant\nsuite')
  assert('fins de ligne Windows', splitChapter(FILE.replaceAll('\n', '\r\n')).scenes.get(S2) === 'Le lendemain.')
  assert('l\'assemblage redonne le fichier', joinChapter(scenes) === FILE && joinChapter(splitChapter(joinChapter(scenes)).scenes) === FILE)
  assert('… dans l\'ordre donné, les autres scènes ensuite', joinChapter(scenes, [S2]).startsWith(`# ${S2}\n\nLe lendemain.\n\n# ${S1}`))
  assert('… un identifiant de l\'ordre sans scène : ignoré', joinChapter(scenes, [S3, S2, S1]).startsWith(`# ${S2}`))
  assert('aucune scène : pas de fichier', joinChapter(new Map()) === null)
  assert('un texte avant la première scène : gardé', splitChapter(`Avant\n\n${FILE}`).head === 'Avant' &&
    joinChapter(splitChapter(`Avant\n\n${FILE}`).scenes, [], 'Avant').startsWith(`Avant\n\n# ${S1}`))
})

describe('Chapitres — fusion scène par scène', () => {
  const file = map => joinChapter(new Map(Object.entries(map)))
  const base = file({[S1]: 'Un', [S2]: 'Deux'})
  const scenes = text => Object.fromEntries(splitChapter(text).scenes)
  assert('changée ailleurs seulement : celle de Drive', JSON.stringify(scenes(mergeChapter(base, base, file({[S1]: 'Un bis', [S2]: 'Deux'})))) ===
    JSON.stringify({[S1]: 'Un bis', [S2]: 'Deux'}))
  assert('changées des deux côtés, sur deux scènes : les deux changements',
    JSON.stringify(scenes(mergeChapter(base, file({[S1]: 'Un ici', [S2]: 'Deux'}), file({[S1]: 'Un', [S2]: 'Deux ailleurs'})))) ===
    JSON.stringify({[S1]: 'Un ici', [S2]: 'Deux ailleurs'}))
  assert('la même scène des deux côtés : celle de ce navigateur', scenes(mergeChapter(base, file({[S1]: 'Ici', [S2]: 'Deux'}), file({[S1]: 'Ailleurs', [S2]: 'Deux'})))[S1] === 'Ici')
  assert('ajoutée ailleurs : gardée, à la fin', Object.keys(scenes(mergeChapter(base, base, file({[S1]: 'Un', [S2]: 'Deux', [S3]: 'Trois'})))).join() === `${S1},${S2},${S3}`)
  assert('ajoutée ici : gardée', scenes(mergeChapter(base, file({[S1]: 'Un', [S2]: 'Deux', [S3]: 'Trois'}), base))[S3] === 'Trois')
  assert('retirée ailleurs, pas changée ici : retirée', Object.keys(scenes(mergeChapter(base, base, file({[S1]: 'Un'})))).join() === S1)
  assert('retirée ici : retirée', Object.keys(scenes(mergeChapter(base, file({[S2]: 'Deux'}), base))).join() === S2)
  assert('retirée ailleurs, changée ici : gardée', scenes(mergeChapter(base, file({[S1]: 'Un ici', [S2]: 'Deux'}), file({[S2]: 'Deux'})))[S1] === 'Un ici')
  assert('pas de base (le fichier créé ailleurs) : les deux', Object.keys(scenes(mergeChapter(null, file({[S1]: 'Un'}), file({[S2]: 'Deux'})))).join() === `${S1},${S2}`)
})

// Drive : les dossiers et les fichiers
class FakeDrive {
  files = new Map()
  next = 1
  async request (url, {method = 'GET', query = {}, body, headers = {}} = {}) {
    const path = url.replace(/^https:\/\/[^/]+/, '')
    if (path === '/drive/v3/files' && method === 'GET') {
      const name = /name = '([^']*)'/.exec(query.q)[1]
      const parent = /'([^']+)' in parents/.exec(query.q)?.[1]
      return {files: [...this.files].filter(([, f]) => f.name === name && !f.trashed && (parent === undefined || f.parents.includes(parent))).map(([id]) => ({id}))}
    }
    if (path === '/drive/v3/files' && method === 'POST') {
      const id = `d${this.next++}`
      this.files.set(id, {...body, version: 1})
      return {id}
    }
    if (path === '/upload/drive/v3/files' && method === 'POST') {
      const boundary = /boundary=(.+)$/.exec(headers['Content-Type'])[1]
      const [, meta, content] = body.split(`--${boundary}`)
      const id = `f${this.next++}`
      this.files.set(id, {...JSON.parse(meta.split('\r\n\r\n')[1]), text: content.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, ''), version: 1})
      return {id, version: '1'}
    }
    const upload = /^\/upload\/drive\/v3\/files\/(.+)$/.exec(path)
    if (upload !== null) {
      const file = this.files.get(upload[1])
      Object.assign(file, {text: body, version: file.version + 1})
      return {id: upload[1], version: String(file.version)}
    }
    const file = this.files.get(/^\/drive\/v3\/files\/(.+)$/.exec(path)[1])
    if (method === 'PATCH') { Object.assign(file, body, {version: file.version + 1}); return {} }
    if (query.alt === 'media') { return file.text }
    return {trashed: file.trashed === true, version: String(file.version)}
  }

  text (name) { return [...this.files.values()].find(f => f.name === name && !f.trashed)?.text }
}

class MemoryCache {
  map = new Map()
  async get (name) { return structuredClone(this.map.get(name) ?? null) }
  async set (name, record) { this.map.set(name, structuredClone(record)) }
  async delete (name) { this.map.delete(name) }
  async clear () { this.map.clear() }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

await describe('Chapitres — lecture et écriture des scènes', async () => {
  const drive = new FakeDrive()
  const account = {connected: true, request: (url, options) => drive.request(url, options)}
  const local = new MemoryCache()
  const open = chapter => chapterFile(chapter, {account, local, registry: new PendingWrites(), uploadDelay: 10})
  const C1 = 'romchpaaaaaaaaa1'
  const C2 = 'romchpaaaaaaaaa2'
  open(C1)
  open(C2)
  assert('le dossier des chapitres', CHAPTERS_PATH.join('/') === 'SweetHome/data/rom/txt')
  assert('pas de fichier : une scène vide', await readScene(C1, S1) === '')
  await writeScene(C1, S2, 'Le lendemain.', [S1, S2])
  await writeScene(C1, S1, 'Il était une fois.', [S1, S2])
  assert('écrite : relue tout de suite (la copie locale)', await readScene(C1, S1) === 'Il était une fois.' && local.map.get(`chapitres/${C1}`).pending)
  await sleep(40)
  assert('… puis dans Drive, dans l\'ordre des rangs', drive.text(`${C1}.md`) === `# ${S1}\n\nIl était une fois.\n\n# ${S2}\n\nLe lendemain.\n` &&
    [...drive.files.values()].filter(f => f.mimeType?.endsWith('folder')).map(f => f.name).join('/') === 'SweetHome/data/rom/txt')
  await orderScenes(C1, [S2, S1])
  await sleep(40)
  assert('un nouvel ordre : le fichier récrit', drive.text(`${C1}.md`).startsWith(`# ${S2}`))
  await moveScene(C1, C2, S1, [S2], [S1])
  await sleep(40)
  assert('déplacée : avec son texte, dans l\'autre chapitre', drive.text(`${C2}.md`) === `# ${S1}\n\nIl était une fois.\n` && !drive.text(`${C1}.md`).includes(S1))
  assert('les scènes d\'un chapitre', [...(await readScenes(C1)).keys()].join() === S2)
  await removeScene(C1, S2, [])
  await sleep(40)
  assert('la dernière scène retirée : le fichier à la corbeille', drive.text(`${C1}.md`) === undefined && await readScene(C1, S2) === '')
  // changé ailleurs : relu
  const file = [...drive.files.values()].find(f => f.name === `${C2}.md`)
  Object.assign(file, {text: `# ${S1}\n\nChangé ailleurs.\n`, version: file.version + 1})
  assert('changé dans Drive : relu', await readScene(C2, S1) === 'Changé ailleurs.')
  account.connected = false
  Object.assign(file, {text: `# ${S1}\n\nEncore changé.\n`, version: file.version + 1})
  assert('sans connexion : la copie locale', await readScene(C2, S1) === 'Changé ailleurs.')
  await forgetChapters()
  assert('oubliés : les copies locales effacées', local.map.size === 0)
})

describe('Chapitres — les briques des Livres', () => {
  const fields = brick => brickFields(brick)
  const of = (brick, name) => fields(brick).find(f => f.name === name)
  assert('neuf briques définies, et le calepin : les tables des Livres', ['nov', 'tom', 'chp', 'scn', 'chr', 'loc', 'acc', 'spt', 'evt'].every(b => cardBricks[b]?.textsInSheet === true) &&
    cardScopes.filter(scope => scope.startsWith('rom-')).join() === 'rom-nov,rom-tom,rom-chp,rom-scn,rom-not,rom-chr,rom-loc,rom-acc,rom-spt,rom-evt')
  assert('l\'arborescence : le parent et le rang', of('tom', 'parent').ref.scope === 'rom-nov' && of('chp', 'parent').ref.scope === 'rom-tom' &&
    of('scn', 'parent').ref.scope === 'rom-chp' && ['tom', 'chp', 'scn'].every(b => of(b, 'rank').kind === 'integer' && cardBricks[b].sort === 'rank'))
  assert('… mots, cible, dates et Bible calculés au-dessus des scènes, pas enregistrés', ['nov', 'tom', 'chp'].every(b => ['words', 'target', 'start', 'end', 'bible'].every(n => of(b, n)?.computed === true &&
    of(b, n).editable === false && !sheetColumns(brickFields(b)).some(f => f.name === n))))
  assert('les fiches d\'un roman : rattachées à lui', ['chr', 'loc', 'acc', 'spt', 'evt'].every(b => of(b, 'novel').ref.scope === 'rom-nov' && of(b, 'novel').compulsory))
  assert('la scène : son texte dans le fichier du chapitre, ses mots comptés', of('scn', 'text').chapterText === true && of('scn', 'text').countword &&
    of('scn', 'end').after === 'start' && of('scn', 'bible').labels.join() === 'Bible,Journal de bord')
  const scene = {id: 'romscnx', label: 'S1', parent: 'romchpx', start: '2026-05-02', end: '2026-05-01'}
  assert('… la fin pas avant le début', checkCard(scene, fields('scn'), []).some(e => e.includes('Fin')) && checkCard({...scene, end: '2026-05-02'}, fields('scn'), []).length === 0)
  assert('les personnages : Pearson, Vogler, Dramatica', of('chr', 'archetype').labels.length === 12 && of('chr', 'archetype').labels.includes('Rebelle') &&
    of('chr', 'role').labels.join() === 'Héros,Mentor,Gardien du seuil,Messager,Changeforme,Ombre,Allié,Farceur' &&
    of('chr', 'function').labels.join() === 'Protagoniste,Antagoniste,Raison,Émotion,Acolyte,Sceptique,Gardien,Contagoniste')
  assert('les accessoires : propriétés, règles, origine', ['properties', 'rules', 'origin'].every(n => of('acc', n).kind === 'textarea'))
  const place = value => checkCard({id: 'romlocx', label: 'Paris', novel: 'romnovx', place: value}, fields('loc'), []).length === 0
  assert('les lieux : latitude,longitude contrôlées (format geo)', of('loc', 'place').kind === 'geo' && of('loc', 'place').pattern === 'coord' &&
    place('48.8566,2.3522') && place('-33.8688, 151.2093') && place('') && !place('91,2') && !place('Paris') && !place('48.8566'))
  assert('les intrigues : un statut, ouvert par défaut', of('spt', 'status').labels.join() === 'Ouverte,Résolue,Abandonnée' && of('spt', 'status').default === 'Ouverte')
})

await describe('Chapitres — le texte des scènes dans les fiches', async () => {
  const {cardTable, finishCard, cardTerms} = await import('/components/com-components/com-cards.mjs')
  const {sheetColumns} = await import('/components/config/com-param-fields.mjs')
  const {captureConsole, releaseConsole} = await import('../../ricochet/tests/kernel.mjs')
  const fields = brickFields('scn')
  assert('le texte n\'est pas une colonne du tableur', !sheetColumns(fields).some(f => f.name === 'text') && sheetColumns(fields).some(f => f.name === 'words'))
  const card = {id: 'romscnbbbbbbbbb1', label: 'S', parent: 'romchpbbbbbbbbb1', rank: 1, text: 'Un deux trois.', synopsis: 'Le roi arrive.'}
  assert('les mots comptés quand le texte est là', finishCard(card, fields, '2026-11-30').words === 3)
  assert('… gardés quand il n\'y est pas (un champ seul a changé)', finishCard({...card, text: undefined, words: 7}, fields, '2026-11-30').words === 7)
  assert('les termes de recherche : sans le texte de la scène', cardTerms(card, fields).includes('arrive') && !cardTerms(card, fields).includes('trois'))
  captureConsole() // sans IndexedDB, en Node : un avertissement
  const table = cardTable('rom-scn')
  await table.save(finishCard(card, fields, '2026-11-30'))
  await table.save(finishCard({...card, id: 'romscnbbbbbbbbb2', label: 'T', rank: 2, text: 'Quatre.'}, fields, '2026-11-30'))
  const read = await table.withText(table.rows.find(r => r.id === card.id))
  assert('enregistrée : le texte dans le fichier du chapitre, pas dans la ligne', read.text === 'Un deux trois.' && table.rows.find(r => r.id === card.id).text === undefined &&
    [...(await readScenes(card.parent)).keys()].join() === 'romscnbbbbbbbbb1,romscnbbbbbbbbb2')
  await table.save({...table.rows.find(r => r.id === 'romscnbbbbbbbbb2'), rank: 0, text: 'Quatre, revu.'})
  assert('un nouveau rang : le fichier dans l\'ordre des rangs', [...(await readScenes(card.parent)).keys()].join() === 'romscnbbbbbbbbb2,romscnbbbbbbbbb1')
  await table.save({...table.rows.find(r => r.id === 'romscnbbbbbbbbb2'), synopsis: 'Autre.'})
  assert('… un champ seul changé (pas de texte) : le texte gardé', await readScene(card.parent, 'romscnbbbbbbbbb2') === 'Quatre, revu.')
  await table.save({...table.rows.find(r => r.id === 'romscnbbbbbbbbb2'), rank: 5})
  assert('… le rang seul changé : le fichier remis dans l\'ordre', [...(await readScenes(card.parent)).keys()].join() === 'romscnbbbbbbbbb1,romscnbbbbbbbbb2')
  await table.save({...table.rows.find(r => r.id === card.id), parent: 'romchpbbbbbbbbb2'})
  assert('changée de chapitre, sans le texte : déplacée avec lui', await readScene('romchpbbbbbbbbb2', card.id) === 'Un deux trois.' && await readScene(card.parent, card.id) === '')
  await table.save({...table.rows.find(r => r.id === 'romscnbbbbbbbbb2'), parent: 'romchpbbbbbbbbb2', rank: 0, text: 'Quatre, encore.'})
  assert('changée de chapitre, avec le texte : le nouveau texte, à son rang ; l\'ancien chapitre vide', [...(await readScenes('romchpbbbbbbbbb2'))].join('|') ===
    'romscnbbbbbbbbb2,Quatre, encore.|romscnbbbbbbbbb1,Un deux trois.' && chapterFile(card.parent).text === null)
  await table.remove(card.id)
  await table.removeAll(['romscnbbbbbbbbb2'])
  assert('supprimées : leur texte retiré, le chapitre vide', await readScene('romchpbbbbbbbbb2', card.id) === '' && chapterFile('romchpbbbbbbbbb2').text === null)
  assert('une fiche d\'une autre brique : telle quelle', (await cardTable('prg-not').withText({id: 'x', parent: 'y'})).text === undefined)
  await forgetChapters()
  releaseConsole()
})

describe('Chapitres — les termes du texte des scènes', () => {
  const names = brick => brickFields(brick).map(f => f.name)
  assert('une colonne Termes du texte pour les scènes seulement, après les termes, dans le tableur', names('scn').includes('textTerms') &&
    names('scn').indexOf('textTerms') === names('scn').indexOf('terms') + 1 && !names('chp').includes('textTerms') && !names('not').includes('textTerms') &&
    sheetColumns(brickFields('scn')).some(f => f.name === 'textTerms') && brickFields('scn').find(f => f.name === 'textTerms').cardable === false)
  assert('les termes d\'un texte : sans Markdown, majuscules, accents, mots vides ni doublons', textTerms('La *vipère* du **Gabon**, la vipère !') === 'gabon vipere')
})
