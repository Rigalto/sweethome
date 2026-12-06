// Serveur de développement local pour SweetHome
// ---------------------------------------------
// Sert les fichiers de 'sweethome' (racine) et de '../ricochet' (préfixe /ricochet/) depuis le disque, pour tester
// en local avant d'envoyer sur GitHub, sans attendre la mise à jour de GitHub Pages. Les données sont dans Google
// Drive : aucune autre requête n'est servie (pas d'API).
//
// Lancement, depuis n'importe quel dossier :  node <chemin>/sweethome/dev-server.mjs
// (les dossiers sont trouvés à partir de l'emplacement de ce fichier, pas du dossier courant)
// Aucune dépendance : Node 20 ou plus suffit.

import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {dirname, extname, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const PORT = 8080
const HERE = dirname(fileURLToPath(import.meta.url)) // le dossier 'sweethome' (fileURLToPath : correct sous Windows)

// préfixe d'URL -> dossier local (le premier préfixe qui correspond l'emporte)
const ROOTS = [
  {prefix: '/ricochet/', dir: resolve(HERE, '../ricochet')},
  {prefix: '/', dir: HERE}
]

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.pdf': 'application/pdf',
  '.stl': 'model/stl'
}

const serveFile = async (res, url) => {
  const {prefix, dir} = ROOTS.find(r => url.pathname.startsWith(r.prefix))
  let path = decodeURIComponent(url.pathname.slice(prefix.length))
  if (path === '' || path.endsWith('/')) { path += 'index.html' }
  const file = resolve(dir, path)
  if (file !== dir && !file.startsWith(dir + sep)) { // interdit de sortir du dossier
    res.writeHead(403)
    res.end('403')
    return
  }
  try {
    const data = await readFile(file)
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store'
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('404')
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      await serveFile(res, url)
    } else {
      res.writeHead(405)
      res.end('405')
    }
  } catch (e) {
    console.error(req.method, url.pathname, e.message)
    res.writeHead(500)
    res.end('500')
  }
}).on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Le port ${PORT} est déjà pris : un autre serveur tourne (une ancienne session ?). Arrêtez-le, ou changez PORT.`)
  } else {
    console.error('Le serveur ne démarre pas :', error.message)
  }
  process.exit(1)
}).listen(PORT, () => {
  console.log(`SweetHome en local : http://localhost:${PORT}`)
  console.log(`  fichiers : ${ROOTS.map(r => `${r.prefix} -> ${r.dir}`).join(' ; ')}`)
})
