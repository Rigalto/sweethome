// tests/run.mjs — les tests unitaires de SweetHome, depuis la racine du dépôt :
//
//   node tests/run.mjs           tous les tests, une ligne par groupe
//   node tests/run.mjs Takuzu    un module, chaque vérification affichée
//
// Seuls les algorithmes précis ont des tests (règles d'un jeu, calculs…). L'outil de test est celui de Ricochet
// (../ricochet/tests/kernel.mjs) ; le dépôt de Ricochet doit être à côté de celui de SweetHome. Code de sortie 1 si
// un test échoue.

import * as nodeModule from 'node:module'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// le chargeur des imports écrits pour le navigateur (tests/loader.mjs) : module.register() depuis Node 18.19 et 20.6 ;
// avant, le script se relance avec l'option --experimental-loader (Node 18.16, par exemple)
const LOADER = new URL('./loader.mjs', import.meta.url).href
if (typeof nodeModule.register === 'function' && process.env.SWEETHOME_TEST_LOADER !== 'flag') {
  nodeModule.register(LOADER)
} else if (!process.execArgv.some(arg => arg.includes('loader'))) {
  const {status} = spawnSync(process.execPath,
    ['--no-warnings', '--experimental-loader', LOADER, fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    {stdio: 'inherit'})
  process.exit(status ?? 1)
}

const {results} = await import('../../ricochet/tests/kernel.mjs')

const REGISTRY = [
  {name: 'Takuzu', file: './test-takuzu.mjs'},
  {name: 'TakuzuGame', file: './test-takuzu-game.mjs'},
  {name: 'Wordle', file: './test-wordle.mjs'},
  {name: 'WordleGame', file: './test-wordle-game.mjs'},
  {name: 'Mastermind', file: './test-mastermind.mjs'},
  {name: '421', file: './test-421.mjs'},
  {name: '421Game', file: './test-421-game.mjs'},
  {name: 'Mines', file: './test-mines.mjs'},
  {name: 'MinesGame', file: './test-mines-game.mjs'},
  {name: 'Puzzle', file: './test-puzzle.mjs'},
  {name: 'PuzzleGame', file: './test-puzzle-game.mjs'},
  {name: 'Sudoku', file: './test-sudoku.mjs'},
  {name: 'SudokuGame', file: './test-sudoku-game.mjs'},
  {name: 'Aliens', file: './test-aliens.mjs'},
  {name: 'AliensGame', file: './test-aliens-game.mjs'},
  {name: 'GameStats', file: './test-game-stats.mjs'},
  {name: 'Invaders', file: './test-invaders.mjs'},
  {name: 'InvadersGame', file: './test-invaders-game.mjs'},
  {name: 'Asteroids', file: './test-asteroids.mjs'},
  {name: 'AsteroidsGame', file: './test-asteroids-game.mjs'},
  {name: 'Breakout', file: './test-breakout.mjs'},
  {name: 'BreakoutGame', file: './test-breakout-game.mjs'},
  {name: 'Icons', file: './test-icons.mjs'},
  {name: 'Trigo', file: './test-trigo.mjs'},
  {name: 'Brain', file: './test-simu-brain.mjs'},
  {name: 'Conway', file: './test-simu-conway.mjs'},
  {name: 'Flock', file: './test-simu-flock.mjs'},
  {name: 'Particles', file: './test-simu-particles.mjs'},
  {name: 'Collapse', file: './test-simu-collapse.mjs'},
  {name: 'Evolution', file: './test-simu-evolution.mjs'},
  {name: 'Fractals', file: './test-simu-fractals.mjs'},
  {name: 'Physics', file: './test-simu-physics.mjs'},
  {name: 'Apidoc', file: './test-view-apidoc.mjs'},
  {name: 'Cards', file: './test-com-cards.mjs'},
  {name: 'Plans', file: './test-view-plans.mjs'},
  {name: 'HomeAssistant', file: './test-com-home-assistant.mjs'},
  {name: 'Mqtt', file: './test-view-mqtt.mjs'},
  {name: 'STL', file: './test-view-stl.mjs'},
  {name: 'Tâches', file: './test-view-tasks.mjs'},
  {name: 'Recherche', file: './test-app-search.mjs'},
  {name: 'Chapitres', file: './test-com-chapters.mjs'},
  {name: 'Romans', file: './test-com-novels.mjs'}
]

const target = process.argv[2] ?? null
const entries = target === null ? REGISTRY : REGISTRY.filter(e => e.name.toLowerCase() === target.toLowerCase())
if (entries.length === 0) {
  console.error(`❓ Module inconnu : "${target}" ; disponibles : ${REGISTRY.map(e => e.name).join(', ')}`)
  process.exit(1)
}
for (const entry of entries) { await import(entry.file) }

const verbose = target !== null
let passed = 0
let failed = 0
for (const suite of results) {
  passed += suite.passed
  failed += suite.failed
  const icon = suite.failed === 0 ? '✅' : '❌'
  if (verbose || suite.failed > 0) {
    console.log(`\n📦 ${suite.label}`)
    for (const line of suite.lines) { console.log(line) }
    console.log(`   ${icon} ${suite.passed} réussis, ${suite.failed} échoués`)
  } else {
    console.log(`${icon} ${suite.label.padEnd(48)} ${suite.passed} ✅`)
  }
}
console.log(`\n${failed === 0 ? '✅' : '❌'} Total : ${passed} réussis, ${failed} échoués`)
process.exit(failed === 0 ? 0 : 1)
