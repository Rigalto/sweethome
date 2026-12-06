// tests/browser-fakes.mjs — ce que le navigateur et l'application fournissent, en mémoire, pour les tests dans Node :
// le magasin des items de configuration, le presse-papiers, la session (sessionStorage).
// À importer en premier : un contrôleur créé à l'import d'un module les utilise dès sa création.

import 'ricochet/ricochet.mjs' // d'abord : son magasin d'items est remplacé ci-dessous
import 'ricochet/ui/all.mjs'
import {setItemStore} from 'ricochet/core/items.mjs'

// un magasin d'items en mémoire : les observateurs sont appelés à chaque setItem
export const values = {}
const observers = []
setItemStore({
  addObserver (items, recall) {
    observers.push({items, recall})
    recall(Object.fromEntries(items.map(i => [i, values[i]])))
    return observers.length
  },
  removeObserver (id) { observers[id - 1] = {items: [], recall: () => {}} },
  setItem (item, value) {
    values[item] = value
    for (const {items, recall} of observers) {
      if (items.includes(item)) { recall(Object.fromEntries(items.map(i => [i, values[i]]))) }
    }
  }
})

// le presse-papiers du navigateur (Node 21 a un objet navigator, pas Node 18)
if (globalThis.navigator === undefined) { globalThis.navigator = {} }
export const clipboard = {text: '', fail: false}
Object.defineProperty(globalThis.navigator, 'clipboard', {
  configurable: true,
  value: {
    readText: () => clipboard.fail ? Promise.reject(Object.assign(new Error('refusé'), {name: 'NotAllowedError'})) : Promise.resolve(clipboard.text),
    writeText: text => {
      if (clipboard.fail) { return Promise.reject(new Error('refusé')) }
      clipboard.text = text
      return Promise.resolve()
    }
  }
})

// la session du navigateur (sessionStorage), lue par la session de Ricochet à sa première utilisation
export const storage = new Map()
globalThis.sessionStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
  key: i => [...storage.keys()][i] ?? null,
  get length () { return storage.size }
}
