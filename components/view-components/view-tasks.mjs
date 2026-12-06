/**
 * La brique Tâches (`tsk`, univers Bricolage/Électronique pour commencer) : les tâches de Google Tasks, lues et
 * cochées dans SweetHome. Google Tasks reste la référence : rien n'est gardé, sauf l'état replié des tâches mères.
 *
 * - **Les listes** (les onglets de Google Tasks) : sur PC, celles cochées (item `view-tasks-$-pc-lists` : leurs
 *   identifiants, séparés par des espaces ; vide : toutes) ; sur téléphone, une seule (item `view-tasks-$-phone-list` ;
 *   vide : la première). Le choix : à gauche de l'en-tête sur PC, dans le bandeau de la vue (action `tasksLists`).
 * - **Les sous-tâches** : une tâche en retrait sous une autre dans Google Tasks (son `parent`) ; une tâche qui en a se
 *   replie et se déplie (item `view-tasks-$-folded` : les identifiants des tâches repliées, séparés par des espaces ;
 *   une tâche absente est dépliée ; à chaque lecture, les tâches disparues en sont retirées).
 * - **Cocher** une tâche la termine dans Google Tasks : ses sous-tâches encore à faire aussi (comme les applications
 *   de Google) ; la dernière sous-tâche à faire d'une tâche cochée, la tâche mère aussi. Les tâches terminées ne sont
 *   pas montrées.
 * - **Récurrence** : `↻ N j` à la fin des notes d'une tâche (réglé dans la fenêtre de la tâche, visible dans Google
 *   Tasks ; le retirer supprime la récurrence). Cochée dans SweetHome, une telle tâche est copiée aussitôt : même titre,
 *   mêmes notes, échéance aujourd'hui + N jours, même retrait (sous la même mère), sans sous-tâches.
 * - **Transverse** : un onglet de plus (`transverse`), les tâches datées de toutes les listes par échéance croissante,
 *   une barre « Aujourd'hui » entre les tâches en retard (au-dessus) et les autres. 12 lignes au plus
 *   (`transverseLimited`), mais toujours toutes les tâches en retard et celles d'aujourd'hui, de demain et
 *   d'après-demain.
 * - **Ajouter, modifier, supprimer** : le bouton + d'une liste, un clic sur le titre d'une tâche : une fenêtre (titre,
 *   notes, échéance, récurrence).
 * - **Indicateur** (action `tasksStats`, et à gauche de l'en-tête) : les tâches terminées par jour (30 derniers jours)
 *   et par semaine (toutes), en barres (`rc-bar-chart`), d'après le tableur `SweetHome/data/<univers>/tsk/indicateur`
 *   (onglets `jours` : `Date | Nombre`, une ligne par jour, 0 compris, 40 jours au moins ; `semaines` :
 *   `Lundi | Total`, toutes les semaines). À chaque lecture, les jours depuis le dernier noté sont comptés dans Google
 *   Tasks (les tâches terminées, où qu'elles l'aient été) ; les semaines complètes plus vieilles que 40 jours passent
 *   dans `semaines`. La première fois, tout l'historique de Google Tasks est compté.
 * - **Relire** (action `tasksReload`, et à gauche de l'en-tête) : les listes et les tâches relues dans Google Tasks.
 * - **Accès** : l'autorisation Google Tasks (`GOOGLE_TASKS`) est demandée par un bouton de la vue, une fois.
 *
 * @module view-tasks
 */

import {WComponent, css, displayMode, escapeHtml, markdownToHtml, router} from 'ricochet/ricochet.mjs'
import {showConfirm} from 'ricochet/ui/rc-dialog.mjs'
import {googleAccount, GOOGLE_TASKS} from 'ricochet/adapters/google.mjs'
import {GoogleTasks, dueDay} from 'ricochet/adapters/google-tasks.mjs'
import {DriveSheet} from 'ricochet/adapters/drive-sheet.mjs'
import 'ricochet/ui/rc-bar-chart.mjs'
import {LOCAL_DATABASE} from '/components/com-components/com-google-drive.mjs'
import '/components/view-components/view-shared.mjs'

const PC_LISTS = 'view-tasks-$-pc-lists'
const PHONE_LIST = 'view-tasks-$-phone-list'
const FOLDED = 'view-tasks-$-folded'

/** L'onglet Transverse : les tâches datées de toutes les listes (pas une liste de Google). */
export const TRANSVERSE = {id: 'transverse', title: 'Transverse'}

const googleTasks = new GoogleTasks({account: googleAccount})

// //////////////////////////////////////////////////
// Les règles (fonctions pures, testées)
// //////////////////////////////////////////////////

/**
 * Les identifiants d'un item (séparés par des espaces).
 * @param {string} [value] - La valeur de l'item.
 * @returns {string[]}
 */
export const itemIds = value => String(value ?? '').split(/\s+/).filter(id => id !== '')

/**
 * Les listes montrées : sur téléphone, une seule (celle de l'item, sinon la première) ; sur PC, celles de l'item
 * (aucune réglée : toutes), dans l'ordre de Google.
 * @param {{id: string}[]} lists - Les listes de Google Tasks.
 * @param {{phone: boolean, pc?: string, single?: string}} choice - Le mode, les items.
 * @returns {{id: string}[]}
 */
export const shownLists = (lists, {phone, pc, single}) => {
  if (phone) {
    const chosen = lists.find(list => list.id === single)
    return chosen ? [chosen] : lists.slice(0, 1)
  }
  const ids = new Set(itemIds(pc))
  return ids.size === 0 ? lists : lists.filter(list => ids.has(list.id))
}

/**
 * Les tâches mères (qui ont des sous-tâches parmi les tâches à faire).
 * @param {{parent?: string}[]} tasks - Les tâches.
 * @returns {Set<string>}
 */
export const parentsOf = tasks => new Set(tasks.map(task => task.parent).filter(parent => parent))

/**
 * Les tâches repliées encore présentes (une tâche disparue de Google Tasks, terminée ou supprimée, est oubliée).
 * @param {string[]} folded - Les identifiants repliés (l'item).
 * @param {{id: string}[]} tasks - Toutes les tâches lues.
 * @returns {string[]}
 */
export const keptFolded = (folded, tasks) => {
  const ids = new Set(tasks.map(task => task.id))
  return folded.filter(id => ids.has(id))
}

/**
 * Les tâches montrées d'une liste : les sous-tâches d'une tâche repliée sont cachées.
 * @param {{id: string, parent?: string}[]} tasks - Les tâches de la liste, dans l'ordre de Google.
 * @param {Set<string>} folded - Les tâches repliées.
 * @returns {object[]}
 */
export const shownTasks = (tasks, folded) => tasks.filter(task => !task.parent || !folded.has(task.parent))

/**
 * Les tâches à terminer quand une tâche est cochée : ses sous-tâches à faire, elle-même ; si c'était la dernière
 * sous-tâche à faire de sa mère, la mère aussi (en dernier).
 * @param {{id: string, parent?: string}[]} tasks - Les tâches à faire de la liste.
 * @param {string} id - La tâche cochée.
 * @returns {string[]} Les identifiants, dans l'ordre où les terminer.
 */
export const tasksToComplete = (tasks, id) => {
  const task = tasks.find(t => t.id === id)
  if (task === undefined) { return [] }
  const done = [...tasks.filter(t => t.parent === id).map(t => t.id), id]
  // une sous-tâche récurrente est aussitôt copiée sous sa mère : la mère n'est pas terminée
  const alone = !tasks.some(t => t.parent === task.parent && t.id !== id)
  if (task.parent && alone && recurrenceOf(task.notes) === 0) { done.push(task.parent) }
  return done
}

// la récurrence, à la fin des notes : « ↻ 7 j »
const RECURRENCE = /(?:^|\n)[ \t]*↻[ \t]*(\d+)[ \t]*j[ \t]*$/

/**
 * La récurrence d'une tâche (`↻ N j` à la fin de ses notes) : N jours ; 0 sans récurrence.
 * @param {string} [notes] - Les notes.
 * @returns {number}
 */
export const recurrenceOf = notes => {
  const match = RECURRENCE.exec(String(notes ?? '').trimEnd())
  return match === null ? 0 : Number(match[1])
}

/**
 * Les notes sans leur récurrence (`↻ N j` retiré).
 * @param {string} [notes] - Les notes.
 * @returns {string}
 */
export const notesWithout = notes => String(notes ?? '').trimEnd().replace(RECURRENCE, '').trimEnd()

/**
 * Les notes avec une récurrence : `↻ N j` sur une dernière ligne (remplace l'ancienne) ; 0 ou vide : sans.
 * @param {string} [notes] - Les notes (avec ou sans récurrence).
 * @param {number} days - Les jours.
 * @returns {string}
 */
export const withRecurrence = (notes, days) => {
  const base = notesWithout(notes)
  const every = Math.floor(Number(days))
  if (!(every > 0)) { return base }
  return base === '' ? `↻ ${every} j` : `${base}\n↻ ${every} j`
}

/**
 * Le jour, ici (AAAA-MM-JJ).
 * @param {Date} [now] - (tests) Le moment.
 * @returns {string}
 */
export const localDay = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/**
 * Un jour plus N jours (AAAA-MM-JJ).
 * @param {string} day - Le jour.
 * @param {number} days - Les jours ajoutés.
 * @returns {string}
 */
export const addDays = (day, days) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + days))
  .toISOString().slice(0, 10)

/**
 * Une date JJ/MM/AAAA en AAAA-MM-JJ ; `''` pour une date vide ou invalide.
 * @param {string} [text] - La date saisie.
 * @returns {string}
 */
export const isoDay = text => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(text ?? '').trim())
  return match === null ? '' : `${match[3]}-${match[2]}-${match[1]}`
}

/**
 * Les tâches de l'onglet Transverse : celles qui ont une échéance, de toutes les listes, par échéance croissante (à
 * échéance égale, dans l'ordre des listes).
 * @param {{id: string, title: string}[]} lists - Les listes de Google.
 * @param {Map<string, object[]>} tasks - Les tâches à faire, par liste.
 * @returns {{task: object, list: {id: string, title: string}}[]}
 */
export const transverseTasks = (lists, tasks) => lists
  .flatMap(list => (tasks.get(list.id) ?? []).filter(task => dueDay(task) !== '').map(task => ({task, list})))
  .sort((a, b) => dueDay(a.task).localeCompare(dueDay(b.task)))

/** Les lignes de l'onglet Transverse, au plus (voir `transverseLimited`). */
export const TRANSVERSE_LINES = 12

/** Les jours de l'onglet Transverse toujours montrés, aujourd'hui compris. */
export const TRANSVERSE_DAYS = 3

/**
 * Les tâches montrées dans l'onglet Transverse : toujours celles en retard et celles des `days` prochains jours
 * (aujourd'hui compris), même au-delà de `lines` lignes ; puis les suivantes, jusqu'à `lines` lignes.
 * @param {{task: object, list: object}[]} entries - Les tâches datées, par échéance croissante (`transverseTasks`).
 * @param {string} today - Aujourd'hui (AAAA-MM-JJ).
 * @param {number} [lines] - Les lignes au plus.
 * @param {number} [days] - Les jours toujours montrés.
 * @returns {{task: object, list: object}[]}
 */
export const transverseLimited = (entries, today, lines = TRANSVERSE_LINES, days = TRANSVERSE_DAYS) => {
  const last = addDays(today, days - 1)
  const always = entries.filter(({task}) => dueDay(task) <= last).length // triées : celles-là sont les premières
  return entries.slice(0, Math.max(always, lines))
}

/**
 * Une échéance en JJ/MM/AAAA ; `''` sans échéance.
 * @param {{due?: string}} task - La tâche.
 * @returns {string}
 */
export const frenchDue = task => {
  const day = dueDay(task)
  return day === '' ? '' : `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`
}

// //////////////////////////////////////////////////
// L'indicateur (fonctions pures, testées)
// //////////////////////////////////////////////////

/** Les jours gardés dans l'onglet `jours` ; au-delà, les semaines complètes passent dans `semaines`. */
export const KEPT_DAYS = 40

/**
 * Le lundi de la semaine d'un jour (AAAA-MM-JJ).
 * @param {string} day - Le jour.
 * @returns {string}
 */
export const mondayOf = day => {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7 // lundi : 0
  return addDays(day, -weekday)
}

/**
 * Les tâches terminées comptées par jour, ici (le jour local de leur `completed`).
 * @param {{completed?: string}[]} tasks - Les tâches terminées.
 * @returns {Map<string, number>}
 */
export const countByDay = tasks => {
  const counts = new Map()
  for (const task of tasks) {
    if (!task.completed) { continue }
    const day = localDay(new Date(task.completed))
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  return counts
}

/**
 * L'indicateur mis à jour : les jours de `from` à `today` comptés (0 sans tâche terminée ; un jour déjà noté est
 * recompté), puis les semaines complètes plus vieilles que `KEPT_DAYS` jours additionnées dans les semaines (et
 * retirées des jours).
 * @param {{days: Map<string, number>, weeks: Map<string, number>}} indicator - Les jours, les semaines (par lundi).
 * @param {Map<string, number>} counts - Les tâches terminées par jour (`countByDay`), depuis `from`.
 * @param {{from: string, today: string}} period - Le premier jour compté, aujourd'hui.
 * @returns {{days: Map<string, number>, weeks: Map<string, number>}} De nouvelles tables.
 */
export const updatedIndicator = ({days, weeks}, counts, {from, today}) => {
  const newDays = new Map(days)
  const newWeeks = new Map(weeks)
  for (let day = from; day <= today; day = addDays(day, 1)) { newDays.set(day, counts.get(day) ?? 0) }
  const cutoff = addDays(today, -KEPT_DAYS)
  for (const day of [...newDays.keys()].sort()) {
    const monday = mondayOf(day)
    if (addDays(monday, 6) >= cutoff) { continue } // la semaine n'est pas toute avant la limite
    newWeeks.set(monday, (newWeeks.get(monday) ?? 0) + newDays.get(day))
    newDays.delete(day)
  }
  return {days: new Map([...newDays].sort(([a], [b]) => a.localeCompare(b))), weeks: new Map([...newWeeks].sort(([a], [b]) => a.localeCompare(b)))}
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

/**
 * Les barres des 30 derniers jours (jusqu'à aujourd'hui) : le numéro du jour sous chaque lundi, le mois au 1er du mois.
 * @param {Map<string, number>} days - Les jours.
 * @param {string} today - Aujourd'hui.
 * @returns {{value: number, label: string, title: string, mark?: string}[]}
 */
export const dayBars = (days, today) => Array.from({length: 30}, (_, index) => {
  const day = addDays(today, index - 29)
  const value = days.get(day) ?? 0
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
  return {
    value,
    label: weekday === 0 ? String(Number(day.slice(8, 10))) : '',
    title: `${WEEKDAYS[weekday]} ${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)} : ${value}`,
    ...(day.endsWith('-01') ? {mark: MONTHS[Number(day.slice(5, 7)) - 1]} : {})
  }
})

/**
 * Les barres des semaines : celles de l'onglet `semaines`, puis celles des jours encore gardés (la semaine en cours
 * comprise), de la première à la dernière, sans trou ; la première semaine de chaque mois marquée (le mois, l'année
 * en janvier et à la première barre).
 * @param {{days: Map<string, number>, weeks: Map<string, number>}} indicator - Les jours, les semaines.
 * @returns {{value: number, label: string, title: string, mark?: string}[]}
 */
export const weekBars = ({days, weeks}) => {
  const totals = new Map(weeks)
  for (const [day, count] of days) { totals.set(mondayOf(day), (totals.get(mondayOf(day)) ?? 0) + count) }
  const mondays = [...totals.keys()].sort()
  if (mondays.length === 0) { return [] }
  const bars = []
  let previous = ''
  for (let monday = mondays[0]; monday <= mondays.at(-1); monday = addDays(monday, 7)) {
    const value = totals.get(monday) ?? 0
    const month = monday.slice(0, 7)
    const first = bars.length === 0
    const mark = month !== previous ? `${MONTHS[Number(monday.slice(5, 7)) - 1]}${first || monday.slice(5, 7) === '01' ? ` ${monday.slice(0, 4)}` : ''}` : undefined
    previous = month
    bars.push({value, label: '', title: `semaine du ${monday.slice(8, 10)}/${monday.slice(5, 7)}/${monday.slice(0, 4)} : ${value}`, ...(mark ? {mark} : {})})
  }
  return bars
}

/**
 * Les totaux montrés au-dessus des barres : aujourd'hui, les 7 et les 30 derniers jours.
 * @param {Map<string, number>} days - Les jours.
 * @param {string} today - Aujourd'hui.
 * @returns {{today: number, week: number, month: number}}
 */
export const indicatorTotals = (days, today) => {
  const sum = length => Array.from({length}, (_, index) => days.get(addDays(today, -index)) ?? 0).reduce((a, b) => a + b, 0)
  return {today: days.get(today) ?? 0, week: sum(7), month: sum(30)}
}

// //////////////////////////////////////////////////
// Les tâches lues, pour la page
// //////////////////////////////////////////////////

const store = {
  lists: null, // [{id, title}] ; null : pas encore lues
  tasks: new Map(), // liste → tâches à faire, dans l'ordre de Google
  loading: null, // Promise de la lecture en cours
  error: ''
}

// lit les listes et toutes leurs tâches (une lecture à la fois)
const loadAll = () => {
  if (store.loading === null) {
    store.loading = (async () => {
      try {
        const lists = await googleTasks.lists()
        const tasks = await Promise.all(lists.map(list => googleTasks.tasks(list.id)))
        store.lists = lists
        store.tasks = new Map(lists.map((list, index) => [list.id, tasks[index]]))
        store.error = ''
      } catch (error) {
        console.error('ViewTasks : tâches non lues', error)
        store.error = error.message
      } finally {
        store.loading = null
      }
    })()
  }
  return store.loading
}

// l'indicateur, pour la page : les jours et les semaines du tableur, mis à jour à chaque lecture des tâches
const indicator = {days: new Map(), weeks: new Map(), ready: false, error: '', updating: null}
const indicatorSheets = new Map() // univers → {days, weeks} : les deux onglets du tableur

const sheetsOf = univers => {
  if (!indicatorSheets.has(univers)) {
    const sheet = (tab, columns) => new DriveSheet({
      account: googleAccount,
      path: ['SweetHome', 'data', univers, 'tsk'],
      file: 'indicateur',
      tab,
      columns,
      key: columns[0],
      name: `indicateur/${univers}/${tab}`,
      database: LOCAL_DATABASE,
      source: `indicateur des tâches ${tab}`
    })
    indicatorSheets.set(univers, {days: sheet('jours', ['Date', 'Nombre']), weeks: sheet('semaines', ['Lundi', 'Total'])})
  }
  return indicatorSheets.get(univers)
}

// le minuit local d'un jour, pour Google (RFC 3339)
const midnight = day => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))).toISOString()

// lit le tableur, compte dans Google Tasks les jours depuis le dernier noté, écrit les changements (une à la fois)
const updateIndicator = (univers, lists) => {
  if (indicator.updating === null) {
    indicator.updating = (async () => {
      try {
        const sheets = sheetsOf(univers)
        let dayRows = await sheets.days.pull()
        if (dayRows === null) { dayRows = (await sheets.days.create([])) ?? [] } // le tableur créé, avec l'onglet jours
        let weekRows = await sheets.weeks.pull() // l'onglet semaines ajouté s'il manque
        if (weekRows === null) { weekRows = (await sheets.weeks.create([])) ?? [] }
        const days = new Map(dayRows.map(row => [String(row.Date), Number(row.Nombre) || 0]))
        const weeks = new Map(weekRows.map(row => [String(row.Lundi), Number(row.Total) || 0]))
        const today = localDay()
        const last = [...days.keys()].sort().at(-1)
        // la première fois : tout l'historique de Google Tasks
        const done = (await Promise.all(lists.map(list => googleTasks.completed(list.id, last ? midnight(last) : undefined)))).flat()
        const counts = countByDay(done)
        const first = last ?? [...counts.keys()].sort()[0] ?? today
        const next = updatedIndicator({days, weeks}, counts, {from: first < today ? first : today, today})
        for (const [day, count] of next.days) { if (days.get(day) !== count) { sheets.days.put({Date: day, Nombre: count}) } }
        for (const day of days.keys()) { if (!next.days.has(day)) { sheets.days.remove(day) } }
        for (const [monday, total] of next.weeks) { if (weeks.get(monday) !== total) { sheets.weeks.put({Lundi: monday, Total: total}) } }
        indicator.days = next.days
        indicator.weeks = next.weeks
        indicator.ready = true
        indicator.error = ''
      } catch (error) {
        console.error('ViewTasks : indicateur non mis à jour', error)
        indicator.error = error.message
      } finally {
        indicator.updating = null
      }
    })()
  }
  return indicator.updating
}

// des tâches terminées ici : comptées aussitôt pour aujourd'hui (recomptées à la prochaine lecture)
const countDone = (univers, number) => {
  if (!indicator.ready || number === 0) { return }
  const today = localDay()
  const count = (indicator.days.get(today) ?? 0) + number
  indicator.days.set(today, count)
  sheetsOf(univers).days.put({Date: today, Nombre: count})
}

// l'univers de la vue (l'indicateur a un tableur par univers)
const universe = () => router.current?.universe || 'ele'

// l'accès : 'signed-out' (pas de compte), 'scope' (pas d'autorisation Tasks), 'ok'
const access = () => !googleAccount.connected ? 'signed-out' : googleAccount.hasScopes([GOOGLE_TASKS]) ? 'ok' : 'scope'

// les palettes des listes (une par liste, choisie par son identifiant : elle ne change pas quand on en cache une)
const LIST_HUES = [40, 90, 150, 260, 300, 350] // loin de la vue (210)

/**
 * La palette d'une liste : `tasks-<n>`, d'après son identifiant (stable).
 * @param {string} id - L'identifiant de la liste.
 * @returns {string}
 */
export const listPalette = id => {
  let hash = 0
  for (const char of String(id)) { hash = (hash * 31 + char.codePointAt(0)) >>> 0 }
  return `tasks-${hash % LIST_HUES.length}`
}

css(/* css */ `
${LIST_HUES.map((hue, index) => `[palette="tasks-${index}"] { --rc-hue: ${hue}; --rc-chroma: .06; font-family: var(--rc-font-sans); }`).join('\n')}
view-tasks .vtk-body { padding: .5rem; display: flex; flex-wrap: wrap; align-items: flex-start; gap: .8rem; }
view-tasks .vtk-message { padding: 1rem; text-align: center; flex: 1 1 100%; }
view-tasks .vtk-list { flex: 1 1 20rem; max-width: 30rem; min-width: 0; }
view-tasks .vtk-list > h3 { margin: 0 0 .3rem; font-size: 1.05rem; }
view-tasks .vtk-task { display: grid; grid-template-columns: 1.6rem 1.8rem 1fr auto; align-items: start; gap: .2rem;
  padding: .15rem 0; border-top: 1px solid rgb(128 128 128 / .2); }
view-tasks .vtk-task.vtk-sub { margin-left: 1.6rem; }
view-tasks .vtk-title { font-weight: 500; overflow-wrap: anywhere; }
view-tasks .vtk-notes { font-size: .85rem; opacity: .8; overflow-wrap: anywhere; }
view-tasks .vtk-notes p { margin: 0; }
view-tasks .vtk-due { font-size: .85rem; white-space: nowrap; padding-top: .15rem; }
view-tasks .vtk-empty { opacity: .6; font-style: italic; }
view-tasks .vtk-list > h3 { display: flex; align-items: center; justify-content: space-between; gap: .3rem; }
view-tasks .vtk-title { cursor: pointer; }
view-tasks .vtk-title:hover { text-decoration: underline; }
view-tasks .vtk-origin { font-size: .8rem; opacity: .7; }
view-tasks .vtk-today { margin: .3rem 0; padding-top: .1rem; border-top: 2px solid currentColor; font-size: .8rem; font-weight: 600; }
[palette="tasks-transverse"] { --rc-hue: 210; --rc-chroma: .02; font-family: var(--rc-font-sans); }
view-tasks rc-dialog .vtk-form { display: grid; grid-template-columns: auto 1fr; gap: .4rem .6rem; align-items: center; min-width: min(32rem, 80vw); }
view-tasks rc-dialog .vtk-form label { white-space: nowrap; }
view-tasks-header { display: flex; align-items: center; gap: .3rem; }
view-tasks-lists { display: grid; gap: .2rem; padding: .3rem .5rem; }
view-tasks-stats { display: block; padding: .4rem .6rem; width: min(42rem, 90vw); }
view-tasks-stats h4 { margin: .6rem 0 .2rem; font-size: .95rem; }
view-tasks-stats .vtk-totals { display: flex; gap: 1.2rem; flex-wrap: wrap; }
view-tasks-stats .vtk-totals b { font-size: 1.3rem; }
`)

/**
 * Le choix des listes montrées : des cases sur PC (item `view-tasks-$-pc-lists`), des boutons radio sur téléphone
 * (item `view-tasks-$-phone-list`). Dans le bandeau de la vue (action `tasksLists`) et à gauche de l'en-tête (PC).
 *
 * @listens tasksLoaded - Les listes lues.
 * @listens tasksListToggle - (PC) Une case cliquée : l'item suit.
 * @item {in/out} view-tasks-$-pc-lists - Les listes montrées sur PC.
 * @item {in/out} view-tasks-$-phone-list - La liste montrée sur téléphone.
 */
class ViewTasksLists extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.pc = ''
    this.observeItems([PC_LISTS])
    this.listen(['tasksLoaded', 'tasksListToggle'])
    this.#render()
  }

  itemsChanged (values) {
    this.pc = values[PC_LISTS] ?? ''
    this.#render()
  }

  tasksLoadedDispatched () { this.#render() }

  tasksListToggleDispatched ({list, value}) {
    if (this.phone || store.lists === null) { return }
    const all = [TRANSVERSE, ...store.lists]
    const shown = new Set(shownLists(all, {phone: false, pc: this.pc}).map(l => l.id))
    if (value === 'yes') { shown.add(list) } else { shown.delete(list) }
    // dans l'ordre de Google ; aucune : toutes
    this.setItem(PC_LISTS, all.filter(l => shown.has(l.id)).map(l => l.id).join(' '))
  }

  #render () {
    if (store.lists === null) {
      this.innerHTML('<div class="vtk-empty">Listes non lues</div>')
      return
    }
    const all = [TRANSVERSE, ...store.lists]
    if (this.phone) {
      this.innerHTML(`<rc-radio-group data-item="${PHONE_LIST}" value="${TRANSVERSE.id}" vertical>${all.map(list =>
        `<rc-radio value="${escapeHtml(list.id)}">${escapeHtml(list.title)}</rc-radio>`).join('')}</rc-radio-group>`)
      return
    }
    const shown = new Set(shownLists(all, {phone: false, pc: this.pc}).map(l => l.id))
    this.innerHTML(all.map(list => `<rc-checkbox${shown.has(list.id) ? ' checked' : ''} data-event="tasksListToggle"
      data-param='${escapeHtml(JSON.stringify({list: list.id}))}'>${escapeHtml(list.title)}</rc-checkbox>`).join(''))
  }
}
WComponent.define('view-tasks-lists', ViewTasksLists)

/**
 * L'indicateur des tâches terminées : les totaux (aujourd'hui, 7 et 30 derniers jours), les barres des 30 derniers
 * jours, les barres de toutes les semaines (défilement, le mois marqué). Dans le bandeau de la vue (action
 * `tasksStats`) et à gauche de l'en-tête (PC).
 *
 * @listens tasksIndicator - L'indicateur mis à jour.
 */
class ViewTasksStats extends WComponent {
  attach () {
    this.listen('tasksIndicator')
    this.#render()
  }

  tasksIndicatorDispatched () { this.#render() }

  #render () {
    if (!indicator.ready) {
      this.innerHTML(`<div class="vtk-empty">${indicator.error === '' ? 'Indicateur en cours de calcul…' : `Indicateur non lu : ${escapeHtml(indicator.error)}`}</div>`)
      return
    }
    const today = localDay()
    const totals = indicatorTotals(indicator.days, today)
    this.innerHTML(/* html */ `
      <div class="vtk-totals"><span>Aujourd'hui : <b>${totals.today}</b></span><span>7 jours : <b>${totals.week}</b></span>
        <span>30 jours : <b>${totals.month}</b></span></div>
      <h4>Par jour (30 derniers jours)</h4>
      <rc-bar-chart class="vtk-days" height="150" bar-width="12" values label="Tâches terminées par jour"></rc-bar-chart>
      <h4>Par semaine</h4>
      <rc-bar-chart class="vtk-weeks" height="150" bar-width="10" label="Tâches terminées par semaine" empty="Aucune semaine"></rc-bar-chart>`)
    queueMicrotask(() => {
      this.element.querySelector('.vtk-days')._component.bars = dayBars(indicator.days, today)
      this.element.querySelector('.vtk-weeks')._component.bars = weekBars(indicator)
    })
  }
}
WComponent.define('view-tasks-stats', ViewTasksStats)

/**
 * La zone de gauche de l'en-tête (PC) pour les tâches : le choix des listes, l'indicateur, la relecture.
 *
 * ```html
 * <view-tasks-header></view-tasks-header>
 * ```
 */
class ViewTasksHeader extends WComponent {
  attach () {
    this.innerHTML(/* html */ `
      <rc-dropdown flat icon="tasks" size="33" title="Listes de tâches montrées" content="view-tasks-lists"></rc-dropdown>
      <rc-dropdown flat icon="chartbar" size="33" title="Indicateur des tâches terminées" content="view-tasks-stats"></rc-dropdown>
      <rc-icon-button flat icon="sync" size="33" data-event="tasksReload" title="Relire les tâches dans Google Tasks"></rc-icon-button>`)
  }
}
WComponent.define('view-tasks-header', ViewTasksHeader)

/**
 * Les tâches de Google Tasks : un bloc par liste montrée (sa palette, `listPalette` ; côte à côte, entre 20 et 30
 * caractères de large : trois par ligne sur un PC), ses tâches à faire dans l'ordre de Google, les sous-tâches en
 * retrait ; l'onglet Transverse en premier. Une tâche : une flèche pour la replier (si elle a des sous-tâches), une case
 * pour la terminer, son titre (un clic : la fenêtre de la tâche), ses notes (Markdown : un lien `[…](#card/<id>)`
 * ouvre la fiche), son échéance. Le + d'une liste : une nouvelle tâche, en tête de la liste.
 *
 * ```html
 * <view-tasks></view-tasks>
 * ```
 *
 * @listens tasksReload - Les tâches relues.
 * @listens tasksDone - Une case cochée : la tâche terminée (`tasksToComplete`), une tâche récurrente copiée.
 * @listens tasksFold - Une tâche repliée ou dépliée.
 * @listens tasksEdit - La fenêtre d'une tâche (`{list, id}`), ou d'une nouvelle (`{list}`).
 * @listens tasksEditClosed - La fenêtre fermée : la tâche enregistrée, supprimée (après confirmation), ou rien.
 * @listens tasksDeleteConfirmed - La suppression confirmée.
 * @listens tasksAuthorize - Le bouton d'accès : l'autorisation Google Tasks demandée.
 * @listens googleConnected - Connecté : les tâches lues.
 * @fires tasksLoaded - Les listes et les tâches lues.
 * @fires tasksIndicator - L'indicateur mis à jour (après la lecture, une tâche terminée).
 * @item {in} view-tasks-$-pc-lists - Les listes montrées sur PC.
 * @item {in} view-tasks-$-phone-list - La liste montrée sur téléphone.
 * @item {in/out} view-tasks-$-folded - Les tâches repliées.
 */
class ViewTasks extends WComponent {
  attach () {
    this.phone = displayMode === 'phone'
    this.innerHTML(/* html */ `
      <div class="view-frame" palette="view">
        <view-title actions="tasksLists tasksStats tasksReload"></view-title>
        <div class="vtk-body"></div>
      </div>
      <rc-dialog class="vtk-edit" label="Tâche" data-event="tasksEditClosed">
        <div class="vtk-form">
          <label>Titre</label><rc-input name="title" required label="Titre"></rc-input>
          <label>Notes</label><rc-textarea name="notes" rows="3" max-rows="12" label="Notes"></rc-textarea>
          <label>Échéance</label><view-date-input name="due" label="Échéance"></view-date-input>
          <label>Récurrence</label><rc-input name="every" type="number" min="0" placeholder="jours (vide : aucune)" label="Récurrence en jours"></rc-input>
        </div>
        <footer>
          <rc-text-button class="vtk-delete" data-close="delete">Supprimer</rc-text-button>
          <rc-text-button data-close="cancel">Annuler</rc-text-button>
          <rc-text-button data-close="ok" default palette="action">Enregistrer</rc-text-button>
        </footer>
      </rc-dialog>`)
    this.elBody = this.element.querySelector('.vtk-body')
    this.elDialog = this.element.querySelector('.vtk-edit')
    this.items = {}
    this.editing = null // {list, id?} : la tâche de la fenêtre
    this.observeItems([PC_LISTS, PHONE_LIST, FOLDED])
    this.listen(['tasksReload', 'tasksDone', 'tasksFold', 'tasksEdit', 'tasksEditClosed', 'tasksDeleteConfirmed', 'tasksAuthorize', 'googleConnected'])
    if (store.lists === null) { this.#load() } else { this.#render() }
  }

  itemsChanged (values) {
    this.items = values
    this.#render()
  }

  tasksReloadDispatched () { this.#load() }

  googleConnectedDispatched () { this.#load() }

  // dans le clic : la fenêtre de Google, pour ajouter l'accès à Google Tasks
  tasksAuthorizeDispatched () { googleAccount.signIn({scopes: [GOOGLE_TASKS]}) }

  tasksFoldDispatched ({id}) {
    const folded = itemIds(this.items[FOLDED])
    this.setItem(FOLDED, (folded.includes(id) ? folded.filter(f => f !== id) : [...folded, id]).join(' '))
  }

  async tasksDoneDispatched ({list, id, value}) {
    if (value !== 'yes') { return }
    const tasks = store.tasks.get(list) ?? []
    const ids = tasksToComplete(tasks, id)
    const recurring = tasks.filter(task => ids.includes(task.id) && recurrenceOf(task.notes) > 0)
    store.tasks.set(list, tasks.filter(task => !ids.includes(task.id)))
    this.#render()
    try {
      for (const task of ids) { await googleTasks.complete(list, task) }
      countDone(universe(), ids.length)
      this.emit('tasksIndicator')
      // une tâche récurrente : sa copie, échéance aujourd'hui + N jours, au même retrait, sans sous-tâches
      for (const task of recurring) {
        const parent = task.parent && !ids.includes(task.parent) ? task.parent : undefined
        await googleTasks.insert(list, {title: task.title, notes: task.notes, due: addDays(localDay(), recurrenceOf(task.notes))}, {parent})
      }
      if (recurring.length > 0) { await this.#reloadList(list) }
    } catch (error) {
      console.error('ViewTasks : tâche non terminée', error)
      this.#load() // Google reste la référence
    }
  }

  // la fenêtre d'une tâche, ou d'une nouvelle
  tasksEditDispatched ({list, id}) {
    const task = id === undefined ? null : (store.tasks.get(list) ?? []).find(t => t.id === id)
    if (id !== undefined && !task) { return }
    this.editing = {list, id}
    const field = name => this.elDialog.querySelector(`[name="${name}"]`)._component
    this.elDialog.setAttribute('label', task ? 'Modifier la tâche' : `Nouvelle tâche — ${(store.lists ?? []).find(l => l.id === list)?.title ?? ''}`)
    field('title').value = task?.title ?? ''
    field('notes').value = notesWithout(task?.notes)
    field('due').value = task ? frenchDue(task) : ''
    field('every').value = task && recurrenceOf(task.notes) > 0 ? String(recurrenceOf(task.notes)) : ''
    this.elDialog.querySelector('.vtk-delete').toggleAttribute('disabled', !task)
    this.elDialog.setAttribute('open', '')
  }

  async tasksEditClosedDispatched ({value}) {
    const editing = this.editing
    if (editing === null) { return }
    if (value === 'delete' && editing.id !== undefined) {
      const task = (store.tasks.get(editing.list) ?? []).find(t => t.id === editing.id)
      showConfirm({
        title: 'Supprimer la tâche',
        message: `« ${task?.title ?? ''} » sera supprimée de Google Tasks, avec ses sous-tâches.`,
        ok: 'Supprimer',
        cancel: 'Annuler',
        event: 'tasksDeleteConfirmed',
        param: editing
      })
      return
    }
    this.editing = null
    if (value !== 'ok') { return }
    const field = name => this.elDialog.querySelector(`[name="${name}"]`)._component
    const title = String(field('title').value ?? '').trim()
    if (title === '') { return }
    const fields = {title, notes: withRecurrence(field('notes').value ?? '', field('every').value), due: isoDay(field('due').value) || null}
    try {
      if (editing.id === undefined) {
        await googleTasks.insert(editing.list, {...fields, due: fields.due ?? undefined})
      } else {
        await googleTasks.update(editing.list, editing.id, fields)
      }
      await this.#reloadList(editing.list)
    } catch (error) {
      console.error('ViewTasks : tâche non enregistrée', error)
      this.#load()
    }
  }

  async tasksDeleteConfirmedDispatched ({list, id, value}) {
    this.editing = null
    if (value !== 'ok') { return }
    try {
      await googleTasks.remove(list, id)
      await this.#reloadList(list)
    } catch (error) {
      console.error('ViewTasks : tâche non supprimée', error)
      this.#load()
    }
  }

  // une liste relue (son ordre, les tâches créées par Google)
  async #reloadList (list) {
    store.tasks.set(list, await googleTasks.tasks(list))
    this.#render()
  }

  async #load () {
    if (access() !== 'ok') {
      this.#render()
      return
    }
    if (store.lists === null) { this.elBody.innerHTML = '<div class="vtk-message">Lecture des tâches…</div>' }
    await loadAll()
    this.emit('tasksLoaded')
    if (store.lists !== null) { updateIndicator(universe(), store.lists).then(() => this.emit('tasksIndicator')) }
    // les tâches repliées disparues sont oubliées
    const folded = itemIds(this.items[FOLDED])
    const kept = keptFolded(folded, [...store.tasks.values()].flat())
    if (kept.length !== folded.length) { this.setItem(FOLDED, kept.join(' ')) }
    this.#render()
  }

  #render () {
    const state = access()
    if (state === 'signed-out') {
      this.elBody.innerHTML = '<div class="vtk-message">Connectez-vous à votre compte Google (en haut à droite) pour lire vos tâches.</div>'
      return
    }
    if (state === 'scope') {
      this.elBody.innerHTML = `<div class="vtk-message">SweetHome n'a pas encore accès à vos tâches Google.<br>
        <rc-text-button data-event="tasksAuthorize">Autoriser l'accès à Google Tasks</rc-text-button></div>`
      return
    }
    if (store.lists === null) {
      if (store.error !== '') { this.elBody.innerHTML = `<div class="vtk-message">Les tâches ne peuvent pas être lues : ${escapeHtml(store.error)}.</div>` }
      return
    }
    const folded = new Set(itemIds(this.items[FOLDED]))
    const lists = shownLists([TRANSVERSE, ...store.lists], {phone: this.phone, pc: this.items[PC_LISTS], single: this.items[PHONE_LIST]})
    this.elBody.innerHTML = lists.map(list => list.id === TRANSVERSE.id ? this.#transverse() : this.#list(list, folded)).join('') ||
      '<div class="vtk-message">Aucune liste de tâches.</div>'
  }

  // une tâche : la flèche (ou rien), la case, le titre et les notes, l'échéance ; origin : le nom de sa liste
  #row (list, task, {fold = '<span></span>', origin = ''} = {}) {
    const param = escapeHtml(JSON.stringify({list, id: task.id}))
    const notes = String(task.notes ?? '').trim()
    return `<div class="vtk-task${task.parent && origin === '' ? ' vtk-sub' : ''}" data-id="${escapeHtml(task.id)}">${fold}
      <rc-checkbox data-event="tasksDone" data-param='${param}' title="Terminer la tâche"></rc-checkbox>
      <div><div class="vtk-title" data-event="tasksEdit" data-param='${param}' title="Modifier la tâche">${escapeHtml(task.title || '(sans titre)')}</div>${
        origin === '' ? '' : `<div class="vtk-origin">${escapeHtml(origin)}</div>`}${notes === '' ? '' : `<div class="vtk-notes">${markdownToHtml(notes)}</div>`}</div>
      <span class="vtk-due">${frenchDue(task)}</span></div>`
  }

  #list (list, folded) {
    const tasks = store.tasks.get(list.id) ?? []
    const parents = parentsOf(tasks)
    const rows = shownTasks(tasks, folded).map(task => {
      const fold = parents.has(task.id)
        ? `<rc-icon-button flat icon="${folded.has(task.id) ? 'chevronright' : 'chevrondown'}" size="20" data-event="tasksFold"
            data-param='${escapeHtml(JSON.stringify({id: task.id}))}' title="${folded.has(task.id) ? 'Déplier' : 'Replier'} les sous-tâches"></rc-icon-button>`
        : undefined
      return this.#row(list.id, task, {fold})
    }).join('')
    return `<section class="vtk-list rc-panel rc-shadow-1" palette="${listPalette(list.id)}"><h3>${escapeHtml(list.title)}
      <rc-icon-button flat icon="add" size="20" data-event="tasksEdit" data-param='${escapeHtml(JSON.stringify({list: list.id}))}'
        title="Ajouter une tâche à « ${escapeHtml(list.title)} »"></rc-icon-button></h3>${rows || '<div class="vtk-empty">Aucune tâche à faire.</div>'}</section>`
  }

  // l'onglet Transverse : les tâches datées, la barre « Aujourd'hui » entre celles en retard et les autres
  #transverse () {
    const today = localDay()
    const all = transverseTasks(store.lists, store.tasks)
    const entries = transverseLimited(all, today)
    const late = entries.filter(({task}) => dueDay(task) < today)
    const rest = entries.filter(({task}) => dueDay(task) >= today)
    const rows = entries => entries.map(({task, list}) => this.#row(list.id, task, {origin: list.title})).join('')
    return `<section class="vtk-list rc-panel rc-shadow-1" palette="tasks-transverse"><h3>${escapeHtml(TRANSVERSE.title)}</h3>
      ${rows(late)}<div class="vtk-today">Aujourd'hui</div>${rows(rest)}${entries.length === 0 ? '<div class="vtk-empty">Aucune tâche datée.</div>' : ''}${
  all.length > entries.length ? `<div class="vtk-empty">Et ${all.length - entries.length} tâche${all.length - entries.length > 1 ? 's' : ''} plus lointaine${all.length - entries.length > 1 ? 's' : ''}.</div>` : ''}</section>`
  }
}

WComponent.define('view-tasks', ViewTasks)
