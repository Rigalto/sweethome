// tests/loader.mjs — résout dans Node les imports écrits pour le navigateur :
//   'ricochet/…'     → ../ricochet/src/… (le dépôt de Ricochet, à côté de celui de SweetHome)
//   '/components/…'  → components/… de SweetHome ; '/tp/…' → tp/… (les librairies tierces : three, des modules ES)
//   les modules de l'interface (STUBS), importés pour leurs balises ou leurs noms, sont remplacés par un petit module :
//   un fichier qui réunit le modèle, le contrôleur et la vue d'une fonctionnalité se charge ainsi dans Node, pour tester
//   les deux premiers
// (dans le navigateur, c'est l'import map de index.html qui s'en charge)

import {pathToFileURL, fileURLToPath} from 'node:url'
import {resolve as resolvePath, dirname} from 'node:path'

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..')
const RICOCHET = resolvePath(ROOT, '../ricochet/src')

// module remplacé → son texte (vide, ou les noms qu'il doit fournir)
const STUBS = {
  '/components/view-components/view-shared.mjs': ''
}

export async function resolve (specifier, context, next) {
  if (specifier in STUBS) { return {url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true} }
  if (specifier.startsWith('ricochet/')) {
    return next(pathToFileURL(resolvePath(RICOCHET, specifier.slice('ricochet/'.length))).href, context)
  }
  if (specifier.startsWith('/components/')) {
    return next(pathToFileURL(resolvePath(ROOT, specifier.slice(1))).href, context)
  }
  // les librairies tierces sont des modules ES en .js, sans package.json : Node 18 les prendrait pour du CommonJS (Node
  // 22 les reconnaît seul) ; leur format est donc donné
  if (specifier.startsWith('/tp/')) {
    const resolved = await next(pathToFileURL(resolvePath(ROOT, specifier.slice(1))).href, context)
    return resolved.url.endsWith('.js') ? {...resolved, format: 'module'} : resolved
  }
  return next(specifier, context)
}
