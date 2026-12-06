// tests/test-view-tasks.mjs — node tests/run.mjs Tâches
// La brique Tâches (Google Tasks) : les listes montrées (PC, téléphone), les sous-tâches repliées, les tâches à
// terminer quand une case est cochée, l'échéance ; la brique dans l'univers Bricolage/Électronique.

import './browser-fakes.mjs'
import {describe, assert} from '../../ricochet/tests/kernel.mjs'
import {KEPT_DAYS, TRANSVERSE, transverseLimited, addDays, countByDay, dayBars, indicatorTotals, mondayOf, updatedIndicator, weekBars, frenchDue, isoDay, itemIds, listPalette, localDay, notesWithout, recurrenceOf, transverseTasks, withRecurrence, keptFolded, parentsOf, shownLists, shownTasks, tasksToComplete} from '/components/view-components/view-tasks.mjs'
import {brickOfUnivers, headerOfMode, modeOfBrick, universBricksIcon, viewActions, viewOfMode} from '/components/config/com-param-brick.mjs'
import {paramText} from '/components/config/com-param-text.mjs'

const lists = [{id: 'L1', title: 'Maison'}, {id: 'L2', title: 'Travail'}, {id: 'L3', title: 'Courses'}]

describe('Tâches — les listes montrées', () => {
  assert('PC : aucune réglée, toutes', shownLists(lists, {phone: false, pc: ''}).length === 3 && shownLists(lists, {phone: false}).length === 3)
  assert('PC : celles de l\'item, dans l\'ordre de Google', shownLists(lists, {phone: false, pc: 'L3 L1'}).map(l => l.id).join() === 'L1,L3')
  assert('PC : une liste disparue est ignorée', shownLists(lists, {phone: false, pc: 'L9 L2'}).map(l => l.id).join() === 'L2')
  assert('téléphone : celle de l\'item, sinon la première', shownLists(lists, {phone: true, single: 'L2'}).map(l => l.id).join() === 'L2' &&
    shownLists(lists, {phone: true, single: 'L9'}).map(l => l.id).join() === 'L1' && shownLists([], {phone: true}).length === 0)
  assert('la palette d\'une liste : stable, d\'après son identifiant', listPalette('L1') === listPalette('L1') && /^tasks-[0-5]$/.test(listPalette('MTIzNDU2Nzg5')))
  assert('un item : des identifiants séparés par des espaces', itemIds(' a  b ').join() === 'a,b' && itemIds(undefined).length === 0)
})

describe('Tâches — les sous-tâches', () => {
  const tasks = [{id: 'a'}, {id: 'a1', parent: 'a'}, {id: 'a2', parent: 'a'}, {id: 'b'}, {id: 'c'}, {id: 'c1', parent: 'c'}]
  assert('les mères : par le retrait (parent) des tâches lues', [...parentsOf(tasks)].join() === 'a,c')
  assert('repliée : ses sous-tâches cachées', shownTasks(tasks, new Set(['a'])).map(t => t.id).join() === 'a,b,c,c1')
  assert('les repliées disparues sont oubliées', keptFolded(['a', 'zz', 'c'], tasks).join() === 'a,c')
  assert('cocher une tâche sans sous-tâche : elle seule', tasksToComplete(tasks, 'b').join() === 'b')
  assert('cocher une sous-tâche : elle seule s\'il en reste d\'autres', tasksToComplete(tasks, 'a1').join() === 'a1')
  assert('… la dernière à faire : la mère aussi, en dernier', tasksToComplete(tasks.filter(t => t.id !== 'a2'), 'a1').join() === 'a1,a' &&
    tasksToComplete(tasks, 'c1').join() === 'c1,c')
  assert('cocher une mère : ses sous-tâches à faire d\'abord', tasksToComplete(tasks, 'a').join() === 'a1,a2,a')
  assert('une tâche inconnue : rien', tasksToComplete(tasks, 'zz').length === 0)
  assert('l\'échéance en JJ/MM/AAAA', frenchDue({due: '2026-12-03T00:00:00.000Z'}) === '03/12/2026' && frenchDue({}) === '')
})

describe('Tâches — la récurrence', () => {
  assert('lue à la fin des notes', recurrenceOf('Filtre de la hotte\n↻ 90 j') === 90 && recurrenceOf('↻ 7 j') === 7 && recurrenceOf('↻7j  ') === 7)
  assert('… pas ailleurs ; sans : 0', recurrenceOf('↻ 7 j\nsuite') === 0 && recurrenceOf('') === 0 && recurrenceOf(undefined) === 0)
  assert('ajoutée sur une dernière ligne, l\'ancienne remplacée', withRecurrence('Notes', 7) === 'Notes\n↻ 7 j' && withRecurrence('Notes\n↻ 3 j', 14) === 'Notes\n↻ 14 j' &&
    withRecurrence('', '30') === '↻ 30 j')
  assert('… retirée : 0 ou vide', withRecurrence('Notes\n↻ 3 j', '') === 'Notes' && withRecurrence('↻ 3 j', 0) === '' && notesWithout('a\n↻ 2 j') === 'a')
  assert('une sous-tâche récurrente, la dernière : la mère reste à faire (sa copie la remplace)',
    tasksToComplete([{id: 'm'}, {id: 's', parent: 'm', notes: '↻ 7 j'}], 's').join() === 's')
  assert('les jours : ici, plus N (fin de mois, d\'année)', localDay(new Date(2026, 10, 26, 23, 30)) === '2026-11-26' && addDays('2026-11-26', 7) === '2026-12-03' &&
    addDays('2026-12-30', 3) === '2027-01-02')
  assert('une date saisie JJ/MM/AAAA', isoDay('03/12/2026') === '2026-12-03' && isoDay('') === '' && isoDay('3/12/26') === '')
})

describe('Tâches — l\'onglet Transverse', () => {
  const tasks = new Map([['L1', [{id: 'a', due: '2026-12-05T00:00:00.000Z'}, {id: 'b'}, {id: 'c', parent: 'a', due: '2026-11-20T00:00:00.000Z'}]],
    ['L2', [{id: 'd', due: '2026-11-26T00:00:00.000Z'}]]])
  const entries = transverseTasks(lists, tasks)
  assert('les tâches datées de toutes les listes, par échéance croissante', entries.map(e => `${e.list.id}:${e.task.id}`).join() === 'L1:c,L2:d,L1:a')
  const day = n => ({task: {id: `t${n}`, due: `${addDays('2026-12-02', n)}T00:00:00.000Z`}, list: lists[0]})
  const ids = shown => shown.map(e => e.task.id).join()
  const many = [-5, -5, -1, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(day)
  assert('12 lignes au plus', transverseLimited(many, '2026-12-02').length === 12 && ids(transverseLimited(many, '2026-12-02', 4)) === 't-5,t-5,t-1,t0,t0,t1,t2')
  const late = [...Array(15).keys()].map(n => day(n - 20))
  assert('… mais toujours les tâches en retard et celles des trois prochains jours', transverseLimited([...late, day(0), day(2), day(3)], '2026-12-02').length === 17)
  assert('peu de tâches : toutes', transverseLimited([day(5)], '2026-12-02').length === 1)
  assert('un onglet de plus, en premier', TRANSVERSE.id === 'transverse' && shownLists([TRANSVERSE, ...lists], {phone: true}).map(l => l.id).join() === 'transverse')
})

describe('Tâches — l\'indicateur', () => {
  assert('le lundi d\'un jour', mondayOf('2026-11-27') === '2026-11-23' && mondayOf('2026-11-23') === '2026-11-23' && mondayOf('2026-11-29') === '2026-11-23' &&
    mondayOf('2027-01-01') === '2026-12-28')
  const counts = countByDay([{completed: new Date(2026, 10, 27, 0, 30).toISOString()}, {completed: new Date(2026, 10, 27, 23, 50).toISOString()},
    {completed: new Date(2026, 10, 26, 12).toISOString()}, {}])
  assert('comptées par jour ici (minuit et 23 h 50 : le même jour)', counts.get('2026-11-27') === 2 && counts.get('2026-11-26') === 1 && counts.size === 2)
  const days = new Map([['2026-11-25', 4], ['2026-11-26', 1]])
  const next = updatedIndicator({days, weeks: new Map()}, new Map([['2026-11-26', 3], ['2026-11-27', 2]]), {from: '2026-11-26', today: '2026-11-27'})
  assert('les jours depuis le dernier noté : recompté, ajouté ; les autres gardés', [...next.days].join(';') === '2026-11-25,4;2026-11-26,3;2026-11-27,2' &&
    next.weeks.size === 0 && days.get('2026-11-26') === 1)
  const gap = updatedIndicator({days: new Map([['2026-11-10', 1]]), weeks: new Map()}, new Map(), {from: '2026-11-10', today: '2026-11-27'})
  assert('une absence : les jours sans tâche notés 0', gap.days.size === 18 && gap.days.get('2026-11-20') === 0)
  const old = new Map()
  for (let day = '2026-09-01'; day <= '2026-11-27'; day = addDays(day, 1)) { old.set(day, 1) }
  const packed = updatedIndicator({days: new Map(), weeks: new Map([['2026-08-24', 5]])}, old, {from: '2026-09-01', today: '2026-11-27'})
  const firstKept = [...packed.days.keys()][0]
  assert('les semaines complètes plus vieilles que 40 jours : dans les semaines', KEPT_DAYS === 40 && addDays(mondayOf(firstKept), 6) >= addDays('2026-11-27', -40) &&
    mondayOf(firstKept) === firstKept && packed.days.size >= 40 && packed.days.size <= 47)
  assert('… additionnées (la première semaine, du mardi au dimanche : 6 ; une semaine déjà là : gardée)', packed.weeks.get('2026-08-31') === 6 &&
    packed.weeks.get('2026-09-07') === 7 && packed.weeks.get('2026-08-24') === 5 &&
    [...packed.weeks.values()].reduce((a, b) => a + b, 0) + [...packed.days.values()].reduce((a, b) => a + b, 0) === old.size + 5)
  const bars = dayBars(new Map([['2026-11-27', 2], ['2026-11-01', 1]]), '2026-11-27')
  assert('30 barres par jour : la dernière aujourd\'hui, le numéro sous les lundis, le mois au 1er', bars.length === 30 && bars[29].value === 2 &&
    bars[29].title === 'vendredi 27/11/2026 : 2' && bars[25].label === '23' && bars[29].label === '' && bars.find(b => b.mark)?.mark === 'nov.' && bars[3].value === 1 && bars[3].mark === 'nov.')
  const weeks = weekBars({days: new Map([['2026-11-24', 2], ['2026-11-27', 1]]), weeks: new Map([['2026-10-26', 4], ['2026-11-09', 1]])})
  assert('les barres par semaine : sans trou, la semaine en cours comprise', weeks.map(b => b.value).join() === '4,0,1,0,3' && weeks[4].title === 'semaine du 23/11/2026 : 3')
  assert('… le mois marqué (l\'année à la première barre et en janvier)', weeks[0].mark === 'oct. 2026' && weeks[1].mark === 'nov.' && weeks[2].mark === undefined &&
    weekBars({days: new Map(), weeks: new Map([['2026-12-28', 1], ['2027-01-04', 1]])})[1].mark === 'janv. 2027')
  assert('les totaux : aujourd\'hui, 7 jours, 30 jours', JSON.stringify(indicatorTotals(new Map([['2026-11-27', 2], ['2026-11-21', 1], ['2026-11-20', 5], ['2026-10-01', 9]]), '2026-11-27')) ===
    '{"today":2,"week":3,"month":8}')
})

describe('Tâches — la brique', () => {
  assert('dans l\'univers Bricolage/Électronique, icône tasks', brickOfUnivers.ele.includes('tsk') && universBricksIcon.tsk === 'tasks' && modeOfBrick.tsk === 'tasks')
  assert('la vue, l\'en-tête, les actions du bandeau', viewOfMode.tasks.tag === 'view-tasks' && headerOfMode.tasks.tag === 'view-tasks-header' &&
    viewActions.tasksLists.content === 'view-tasks-lists' && viewActions.tasksStats.content === 'view-tasks-stats' && viewActions.tasksReload.dataEvent === 'tasksReload')
  assert('les textes de la brique', paramText.brickUpperPluralLong.tsk === 'Tâches' && paramText.viewUpperSingularLong.tsk === 'Tâches')
})
