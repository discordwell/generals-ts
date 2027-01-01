// Plays again what a player has handed over with F10: src/browser/page/fault.ts writes the file.
//
// THESE FILES HOLD A PICTURE AND TEXTS OF THE GAME. They never go into the repository, nor does anything that this tool takes out of them. Git ignores *.fault, and .audit/.
//
//   node tools/fault.ts FILE.fault FOLDER [options]
//
// FOLDER holds Zero Hour, with Generals in ZH_Generals. For a fault in the first game Generals alone will do. Without options the game runs here without a screen up to where the file ends, and the tool says
// in which frame it has parted from the page's, or which exception came, or where it hangs. After an error or a silence it goes on for ten seconds of the game, since the round that broke is not in the file.
// When the engine in Rust had the frames (docs/two-engines.md) its own program plays the game, and says whether all sums are those of the page. It lies in --out as fault.game.
// The file names the commit of its program. A later one may go another way with the same orders: git worktree add ../then COMMIT has the one that the player had.
//   --client          runs the page's whole client here too, with a graphics card that does nothing. When the run without a screen parts from the page, the tool does that by itself: if it is the same
//                     then, the client changes the simulation
//   --page            plays it in the page as well, puts the camera where it stood, selects what was selected, and lays the picture beside the player's: sheet.png has ours, theirs and the difference,
//                     four times as strong. Says whether the page comes to the same state as it did for the player
//   --watch A-B       with --page, compares the whole state in these rounds without a screen and in the page, object by object, and names the first that differs, with its bytes and who writes them
//   --before N        with --page, takes the picture so many rounds before the end
//   --game N          another game than the last one of the page. The list has their numbers
//   --past            plays the games before it in the same page first, for what one game leaves behind for the next
//   --look            says what is in the file, and plays nothing
//   --out FOLDER      where theirs.png, the player's picture, goes, and game.rep, the recording of a skirmish, which the reference can play (tools/original/README.md): so it says whether the
//                     original does the same. .audit/fault if it is not said

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { FORM, fromBase64, type FaultFile } from '../src/browser/page/faultfile.ts'
import { playHere } from './fault-here.ts'
import { playInPage } from './fault-page.ts'
import { playInRust } from './fault-rust.ts'

const Modes = ['mission', 'network', 'skirmish', 'recording', 'battle behind the menu', 'internet', 'nothing']

function describe(file: FaultFile): void {
  const { details, browser } = file
  console.log(`${file.time}, program ${file.program}, by the ${file.reason}${file.isGenerals ? ', the first game' : ''}`)
  console.log(`${browser.name}, ${details?.graphics || 'graphics card unknown'}${details ? `, picture ${details.width}x${details.height}` : ''}`)
  console.log(`settings of the page: ${JSON.stringify(browser.settings)}`)
  if (details) {
    const times = details.times.toSorted((a, b) => a - b)
    console.log(`milliseconds of a frame: middle ${times[times.length >> 1] ?? '-'}, longest ${times.at(-1) ?? '-'}${browser.memory === null ? '' : `, memory of the computer ${browser.memory} GB`}, ${browser.processors} processors`)
    if (details.selected.length > 0) console.log(`selected: ${details.selected.map(({ id, name }) => `${name} ${id}`).join(', ')}`)
  }
  for (const text of file.said) if (!file.error || !text.includes(file.error.details.split('\n')[0]!)) console.log(`  ${text}`)
  if (file.error) console.log(`${file.error.message}\n${file.error.details}`)
  file.games.forEach(({ begin, end, orders, thefts, rust }, i) => {
    const { camera } = end
    const what = begin.kind === 'load' ? 'saved game' : Modes[begin.mode]
    console.log(`game ${i}: ${what} ${begin.kind === 'load' ? '' : begin.pendingFile || begin.mapName}, ${rust ? `the engine in Rust, ${rust.steps} steps` : `${end.rounds} rounds`} up to frame ${end.frame}, ${rust ? rust.orders.length : orders.length} orders${
      camera ? `, camera at ${camera.x.toFixed(0)}, ${camera.y.toFixed(0)}` : ''}`)
    const [first] = thefts
    if (first) console.log(`  A fault of the port: before ${thefts.length} of these rounds, first before round ${first[0]}, the client had taken random numbers of the simulation.\n${first[2]}`)
  })
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: 'string', default: '-1' }, client: { type: 'boolean', default: false }, past: { type: 'boolean', default: false }, page: { type: 'boolean' }, before: { type: 'string', default: '0' }, watch: { type: 'string' }, look: { type: 'boolean' },
    out: { type: 'string', default: '.audit/fault' },
  },
})
const [path, folder] = positionals
if (!path || (!folder && !values.look)) throw new Error('usage: node tools/fault.ts FILE.fault FOLDER [options], see the head of this file')
const file = JSON.parse(gunzipSync(readFileSync(path)).toString()) as FaultFile
if (file.form !== FORM) throw new Error(`this file has another form than those of today: play it with the program that wrote it, ${file.program}`)
if (!values.client) describe(file)
mkdirSync(values.out, { recursive: true })
if (file.picture !== '') writeFileSync(join(values.out, 'theirs.png'), fromBase64(file.picture))
if (!values.look) {
  const log = file.games.at(Number(values.game))
  if (!log) throw new Error('there is no such game in the file')
  if (log.rust) process.exit(playInRust(log.rust, folder!, values.out) ? 0 : 1)
  const [first = Infinity, end = 0] = values.watch?.split('-').map(Number) ?? []
  const played = playHere(file, log, folder!, values.client, values.past, [first, end])
  if (played.recording) writeFileSync(join(values.out, 'game.rep'), played.recording)
  if (!played.isSame && !values.client) {
    console.log("With the page's client:") // One process has one engine.
    spawnSync(process.execPath, [process.argv[1]!, path, folder!, '--client', `--game=${values.game}`, '--out', values.out, ...(values.past ? ['--past'] : [])], { stdio: 'inherit' })
  }
  if (values.page) await playInPage(file, log, folder!, Number(values.before), values.out, [first, end], played)
  process.exit(played.isSame ? 0 : 1)
}
