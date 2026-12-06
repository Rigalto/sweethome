/**
 * Le texte des scènes des romans : un fichier Markdown par chapitre, dans Google Drive
 * (`SweetHome/data/rom/txt/<id du chapitre>.md`), avec une copie locale (`DriveText` de Ricochet, base `sweethome`,
 * magasin `texts`). Chaque scène y est un bloc précédé d'une ligne `# <id de la scène>` ; le Markdown des romans n'a
 * pas de titres, cette ligne ne peut pas être confondue avec le texte.
 *
 * ```markdown
 * # romscnk3x9q2m7a1
 *
 * Il était une fois…
 *
 * # romscnk3x9q2m7b4
 *
 * Le lendemain, …
 * ```
 *
 * - **L'ordre** des scènes est celui de leurs rangs, dans le tableur des scènes (une seule source) : le fichier est
 *   réécrit dans cet ordre à chaque écriture (`order`, les identifiants des scènes du chapitre) ; une scène absente de
 *   l'ordre va à la fin.
 * - **Lire** une scène (`readScene`) : la copie locale, puis Drive si le fichier y a changé ; sans connexion, la copie
 *   locale.
 * - **Écrire** (`writeScene`), **retirer** (`removeScene`), **déplacer** vers un autre chapitre (`moveScene`) : la
 *   copie locale tout de suite, Drive quelques secondes plus tard. Un chapitre sans scène : son fichier va à la
 *   corbeille.
 * - **Une modification faite ailleurs** (un autre appareil) est fusionnée scène par scène (`mergeChapter`) : une scène
 *   changée d'un seul côté prend ce changement ; changée des deux côtés, celle de ce navigateur gagne.
 *
 * @module com-chapters
 */
import {googleAccount} from 'ricochet/adapters/google.mjs'
import {DriveText} from 'ricochet/adapters/drive-text.mjs'
import {LOCAL_DATABASE} from '/components/com-components/com-google-drive.mjs'

/** Le dossier des fichiers des chapitres, sous la racine de Google Drive. */
export const CHAPTERS_PATH = ['SweetHome', 'data', 'rom', 'txt']

// la ligne qui commence une scène : # <id>
const MARK = /^# ([a-z]{6}[0-9a-z]{10})[ \t]*$/

/**
 * Les scènes d'un fichier de chapitre.
 * @param {string|null} text - Le texte du fichier (`null` : pas de fichier).
 * @returns {{head: string, scenes: Map<string, string>}} `head` : le texte avant la première scène (normalement vide) ;
 *   `scenes` : identifiant → texte (sans les lignes vides du début et de la fin), dans l'ordre du fichier.
 */
export const splitChapter = text => {
  const scenes = new Map()
  const head = []
  let current = null
  let lines = []
  const close = () => { if (current !== null) { scenes.set(current, lines.join('\n').replace(/^\s*\n/, '').replace(/\s+$/, '')) } }
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const mark = MARK.exec(line)
    if (mark !== null) {
      close()
      current = mark[1]
      lines = []
    } else if (current === null) {
      head.push(line)
    } else {
      lines.push(line)
    }
  }
  close()
  return {head: head.join('\n').trim(), scenes}
}

/**
 * Le texte d'un fichier de chapitre.
 * @param {Map<string, string>} scenes - Identifiant → texte.
 * @param {string[]} [order] - Les identifiants dans l'ordre voulu ; les autres scènes ensuite, dans l'ordre de `scenes`.
 * @param {string} [head] - Un texte avant la première scène (gardé, s'il y en avait un).
 * @returns {string|null} `null` : aucune scène (et pas de texte avant).
 */
export const joinChapter = (scenes, order = [], head = '') => {
  const ids = [...new Set([...order.filter(id => scenes.has(id)), ...scenes.keys()])]
  if (ids.length === 0 && head === '') { return null }
  const blocks = ids.map(id => `# ${id}\n\n${String(scenes.get(id) ?? '').trim()}\n`)
  return [...(head === '' ? [] : [`${head}\n`]), ...blocks].join('\n')
}

/**
 * Fusionne un fichier de chapitre changé ici et ailleurs, scène par scène : changée d'un seul côté, la scène prend ce
 * changement (ajoutée, modifiée ou retirée) ; changée des deux côtés, celle de ce navigateur gagne. L'ordre : celui de
 * ce navigateur, puis les scènes ajoutées ailleurs.
 * @param {string|null} base - Le texte de la dernière lecture ou du dernier envoi.
 * @param {string|null} local - Le texte de ce navigateur.
 * @param {string|null} remote - Le texte de Google Drive.
 * @returns {string|null}
 */
export const mergeChapter = (base, local, remote) => {
  const [b, l, r] = [base, local, remote].map(text => splitChapter(text).scenes)
  const merged = new Map()
  for (const id of new Set([...l.keys(), ...r.keys(), ...b.keys()])) {
    const here = l.get(id)
    const there = r.get(id)
    const before = b.get(id)
    const value = here === before ? there : here // pas changée ici : celle de Drive (ajoutée, changée, retirée ou non)
    if (value !== undefined) { merged.set(id, value) }
  }
  return joinChapter(merged, [...l.keys()].filter(id => merged.has(id)), splitChapter(local).head)
}

/**
 * L'ordre des scènes d'un chapitre : celles dont le parent est ce chapitre, par rang (puis étiquette).
 * @param {object[]} rows - Les fiches des scènes.
 * @param {string} chapter - L'identifiant du chapitre.
 * @returns {string[]} Leurs identifiants.
 */
export const sceneOrder = (rows, chapter) => rows.filter(row => row.parent === chapter)
  .sort((a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0) || String(a.label ?? '').localeCompare(String(b.label ?? ''), 'fr', {numeric: true}))
  .map(row => row.id)

const files = new Map() // l'identifiant d'un chapitre → son DriveText
const accounts = new Map() // l'identifiant d'un chapitre → le compte de son fichier

/**
 * Le fichier d'un chapitre (un seul objet par chapitre pour la page).
 * @param {string} chapter - L'identifiant du chapitre.
 * @param {object} [options] - Pour les tests : `account`, `local`, `registry`, `uploadDelay`… (voir `DriveText`), au
 *   premier appel.
 * @returns {DriveText}
 */
export const chapterFile = (chapter, options = {}) => {
  if (!files.has(chapter)) {
    accounts.set(chapter, options.account ?? googleAccount)
    files.set(chapter, new DriveText({
      account: googleAccount,
      path: CHAPTERS_PATH,
      file: `${chapter}.md`,
      merge: mergeChapter,
      database: LOCAL_DATABASE,
      name: `chapitres/${chapter}`,
      source: `chapitre ${chapter}`,
      ...options
    }))
  }
  return files.get(chapter)
}

// le texte du chapitre : la copie locale, puis Drive (sans connexion, ou en erreur : la copie locale)
const readChapter = async chapter => {
  const file = chapterFile(chapter)
  const text = await file.load()
  if (!accounts.get(chapter).connected) { return text }
  try {
    return await file.pull()
  } catch (error) {
    console.warn(`com-chapters : chapitre ${chapter} non relu dans Drive`, error.message)
    return text
  }
}

/**
 * Le texte d'une scène.
 * @param {string} chapter - L'identifiant de son chapitre.
 * @param {string} scene - L'identifiant de la scène.
 * @returns {Promise<string>} Son texte ; `''` : aucun.
 */
export const readScene = async (chapter, scene) => splitChapter(await readChapter(chapter)).scenes.get(scene) ?? ''

/**
 * Les textes des scènes d'un chapitre (l'export, la recherche).
 * @param {string} chapter - L'identifiant du chapitre.
 * @returns {Promise<Map<string, string>>} Identifiant → texte, dans l'ordre du fichier.
 */
export const readScenes = async chapter => splitChapter(await readChapter(chapter)).scenes

// change le fichier d'un chapitre : la copie locale, puis Drive
const change = async (chapter, order, update) => {
  const file = chapterFile(chapter)
  await file.load()
  const {head, scenes} = splitChapter(file.text)
  update(scenes)
  await file.write(joinChapter(scenes, order, head))
}

/**
 * Écrit le texte d'une scène.
 * @param {string} chapter - L'identifiant de son chapitre.
 * @param {string} scene - L'identifiant de la scène.
 * @param {string} text - Son texte.
 * @param {string[]} [order] - Les scènes du chapitre dans l'ordre de leurs rangs.
 * @returns {Promise<void>} Quand la copie locale est écrite.
 */
export const writeScene = (chapter, scene, text, order = []) => change(chapter, order, scenes => { scenes.set(scene, String(text ?? '')) })

/**
 * Retire une scène de son chapitre (la scène est supprimée) ; un chapitre sans scène : son fichier va à la corbeille.
 * @param {string} chapter - L'identifiant de son chapitre.
 * @param {string} scene - L'identifiant de la scène.
 * @param {string[]} [order] - Les scènes qui restent, dans l'ordre de leurs rangs.
 * @returns {Promise<void>}
 */
export const removeScene = (chapter, scene, order = []) => change(chapter, order, scenes => { scenes.delete(scene) })

/**
 * Déplace une scène vers un autre chapitre, avec son texte.
 * @param {string} from - Le chapitre qu'elle quitte.
 * @param {string} to - Le chapitre où elle va.
 * @param {string} scene - L'identifiant de la scène.
 * @param {string[]} [fromOrder] - Les scènes qui restent dans `from`, dans l'ordre.
 * @param {string[]} [toOrder] - Les scènes de `to`, la scène comprise, dans l'ordre.
 * @returns {Promise<void>}
 */
export const moveScene = async (from, to, scene, fromOrder = [], toOrder = []) => {
  if (from === to) {
    await change(from, toOrder, () => {})
    return
  }
  const text = await readScene(from, scene)
  await writeScene(to, scene, text, toOrder)
  await removeScene(from, scene, fromOrder)
}

/**
 * Récrit le fichier d'un chapitre dans l'ordre des rangs (après un changement d'ordre des scènes).
 * @param {string} chapter - L'identifiant du chapitre.
 * @param {string[]} order - Ses scènes, dans l'ordre de leurs rangs.
 * @returns {Promise<void>}
 */
export const orderScenes = (chapter, order) => change(chapter, order, () => {})

/**
 * Envoie tout de suite les changements des chapitres qui attendent (la déconnexion, la fermeture de la page).
 * @returns {Promise<void>}
 */
export const syncChapters = () => Promise.all([...files.values()].map(file => file.sync())).then(() => {})

/**
 * Oublie les copies locales des chapitres (les fichiers de Drive sont gardés), avec leurs changements en attente.
 * @returns {Promise<void>}
 */
export const forgetChapters = async () => {
  await DriveText.forgetAll(LOCAL_DATABASE)
  files.clear()
  accounts.clear()
}
