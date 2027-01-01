// What people do with each other in a match of many that one machine plays for all (docs/hosted.md): two of them have a page each, the last two places of it, and programs sit on the others. They talk, one stops the other's words, one sets a
// beacon, one gives up. A list with yes and NO, as tools/thin.ts has it for what each does for himself.
//
//   node tools/together.ts <folder of Zero Hour, with Generals in ZH_Generals> [--people 64] [--map Meridian] [--program FILE] [--out .audit/together] [--pictures]
//
// --program: rust/host, built before. Without it this builds it. --pictures draws, which takes ten times as long without a graphics card.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { withOurMaps } from '../judge/ourmaps.ts'
import { ROWS } from '../src/engine/many.ts'
import { type Eyes, makeEyes } from './eyes.ts'
import { type Game, matchOf, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: Eyes
declare const guest: import('../src/guest/match.ts').GuestMatch

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  people: { type: 'string', default: '64' }, map: { type: 'string', default: 'Meridian' }, program: { type: 'string' }, out: { type: 'string', default: '.audit/together' }, pictures: { type: 'boolean', default: false },
} })
if (!given) throw new Error('usage: node tools/together.ts <folder of Zero Hour>, see the head of this file')
const root = resolve(import.meta.dirname, '..'), folder = withOurMaps(given), generals = join(folder, 'ZH_Generals'), out = resolve(values.out), people = Number(values.people), port = 8200 + Math.floor(Math.random() * 700)
const env = { ...process.env, ZEROHOUR: folder, GENERALS: existsSync(generals) ? generals : '', FAST: '1' }, sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
mkdirSync(out, { recursive: true })
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}

function build(): string {
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  return built.stdout.trim().split('\n').at(-1)!
}
const program = values.program ? resolve(values.program) : build(), tickets: string[] = []
function run(words: string[], hear: (line: string) => void) {
  const child = spawn(program, words, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [child.stdout, child.stderr]) createInterface(stream).on('line', hear)
  return child
}
const children = [run(['play', `port=${port}`, `people=${people}`, 'computers=0', `map=${values.map}`, 'seed=3', `save=${join(out, 'host')}`], line => {
  const ticket = /^ticket \d+ ([0-9a-f]{32})/.exec(line)?.[1]
  if (ticket) tickets.push(ticket)
  else if (!/letters|kbit/.test(line)) console.log(`[host] ${line.slice(0, 300)}`)
})]

async function come(ticket: string, name: string): Promise<Game> {
  const game = await openGame(folder, {
    width: 800, height: 600, match: matchOf(`ws://127.0.0.1:${port}/play,${ticket}`), words: ['-nologo'], settings: {}, isForMany: people > ROWS, isCardIdle: !values.pictures, onMessage: text => console.log(`[${name}] ${text.slice(0, 600)}`),
  })
  for (let tries = 0; !(await game.evaluate('typeof guest !== "undefined" && guest.letters?.ran > 30 ? 1 : 0').catch(() => 0)); tries++) {
    if (tries > 1200) throw new Error(`the match does not begin for ${name}`)
    await sleep(100)
  }
  await game.evaluate(`void (self.eyes = (${makeEyes})())`)
  return game
}
const windowOf = (game: Game, name: string): Promise<{ x: number; y: number; text: string } | null> => game.ask(name => eyes.window(name), name)
async function press(game: Game, name: string): Promise<boolean> {
  for (let left = 20; left > 0 && !(await windowOf(game, name)); left--) await sleep(250)
  const at = await windowOf(game, name)
  if (!at) return false
  await sleep(500)
  await game.page.mouse.move(at.x, at.y)
  await sleep(200)
  await game.page.mouse.click(at.x, at.y)
  await sleep(500)
  return true
}
/** As a finger does it: both at once the game does not see. */
async function strike(game: Game, keys: string): Promise<void> {
  await game.page.keyboard.press(keys, { delay: 80 })
  await game.ask(() => eyes.wait(4))
}
async function key(game: Game, name: Parameters<Eyes['key']>[0]): Promise<void> {
  const keys = await game.ask(name => eyes.key(name), name)
  if (keys) await strike(game, keys)
}
/** All that the screen has said, the newest first */
const heard = (game: Game): Promise<string[]> => game.ask(() => Engine.G.TheInGameUI!.m_uiMessages.map(it => it.fullText ?? '').filter(text => text !== ''))
async function say(game: Game, text: string): Promise<void> {
  await key(game, 'MSG_META_CHAT_EVERYONE')
  const isOpen = await game.ask(() => Engine.IsInGameChatActive())
  if (!isOpen) check(false, `a key opens the line for words: ${await game.ask(() => eyes.key('MSG_META_CHAT_EVERYONE'))}, in a game of several ${await game.ask(() => Engine.G.TheGameLogic!.isInMultiplayerGame())}`)
  for (const letter of text) await strike(game, letter === ' ' ? 'Space' : letter)
  await strike(game, 'Enter')
  await sleep(1500)
}

try {
  for (let waited = 0; tickets.length < people; waited++) {
    if (waited > 900) throw new Error('the host does not begin')
    await sleep(100)
  }
  let said = 0
  // The programs have the first places, the pages the last two: those of whom a window of eight rows and a mask of 16 bits know nothing.
  writeFileSync(join(out, 'tickets'), tickets.slice(0, -2).map((ticket, slot) => `ticket ${slot} ${ticket}`).join('\n'))
  if (people > 2) children.push(run(['guests', `at=127.0.0.1:${port}`, `tickets=${join(out, 'tickets')}`, 'seconds=900'], line => void (said++ < 12 && console.log(`[the others] ${line.slice(0, 300)}`))))
  const [one, other] = await Promise.all([come(tickets.at(-2)!, 'the one'), come(tickets.at(-1)!, 'the other')]) as [Game, Game], shot = async (game: Game, name: string): Promise<void> => { if (values.pictures) await game.shot(join(out, `${name}.png`)) }
  for (const game of [one, other]) await game.page.mouse.move(400, 250)
  const places = await Promise.all([one, other].map(game => game.ask(() => ({ slot: Engine.G.TheGameInfo!.getLocalSlotNum() + 1, players: Engine.G.TheGameInfo!.getNumPlayers(), name: Engine.G.ThePlayerList!.getLocalPlayer()!.getPlayerDisplayName() }))))
  check(places[0]!.slot === people - 1 && places[1]!.slot === people && places.every(it => it.players === people), `both are in a match of ${places[0]!.players}, at ${places.map(it => `${it.slot} (${it.name})`).join(' and ')}`)

  await say(one, 'hello from the one')
  check((await heard(other)).some(text => text.includes('hello from the one')), `the other reads what the one says: ${(await heard(other)).slice(0, 2).join(' | ')}`)
  await shot(other, 'chat')

  await press(other, 'ControlBar.wnd:PopupCommunicator')
  await sleep(1000)
  const row = await windowOf(other, 'Diplomacy.wnd:StaticTextPlayer3')
  if (row) await other.page.mouse.move(row.x, row.y)
  for (let turns = people; turns > 0; turns--) await other.page.mouse.wheel(0, 100)
  await sleep(1000)
  await shot(other, 'players')
  const names = await Promise.all(Array.from({ length: ROWS }, (_, at) => windowOf(other, `Diplomacy.wnd:StaticTextPlayer${at}`))), at = names.findIndex(it => it?.text.startsWith(`${people - 1}`))
  check(at >= 0, `the window of the players has the one: ${names.map(it => it?.text ?? '-').join(', ')}`)
  const isMuted = at >= 0 && await press(other, `Diplomacy.wnd:ButtonMute${at}`)
  check(isMuted && await windowOf(other, `Diplomacy.wnd:ButtonUnMute${at}`) !== null, 'and a button there stops his words')
  await say(one, 'can you hear me')
  check(!(await heard(other)).some(text => text.includes('can you hear me')), 'the other does not read them any more')
  if (await press(other, `Diplomacy.wnd:ButtonUnMute${at}`)) await say(one, 'and now')
  check((await heard(other)).some(text => text.includes('and now')), 'until he wants them again')
  await press(other, 'Diplomacy.wnd:ButtonHide')

  const beacons = (game: Game): Promise<number> => game.ask(() => {
    let count = 0
    const name = Engine.G.ThePlayerList!.getLocalPlayer()!.getPlayerTemplate()!.getBeaconTemplate()
    for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getTemplate()!.getName() === name && it.getControllingPlayer() === Engine.G.ThePlayerList!.getLocalPlayer()) count++
    return count
  })
  await key(one, 'MSG_META_PLACE_BEACON')
  const ground = await one.ask(() => {
    const { x, y } = Engine.G.TheTacticalView!.getPosition_void()
    return eyes.ground({ x, y })
  })
  if (ground) await one.page.mouse.click(ground.x, ground.y)
  await sleep(2000)
  check((await beacons(one)) === 1, `he sets a beacon: ${await beacons(one)}. ${(await heard(one))[0] ?? ''}`)
  check((await beacons(other)) === 0, 'and who is no friend of his has none of it')
  await shot(one, 'beacon')

  await strike(one, 'Escape')
  await sleep(1500)
  const menu = (await one.ask(() => eyes.layouts())).find(name => /^Quit/.test(name)) ?? 'QuitMenu.wnd', asks = await press(one, `${menu}:ButtonRestart`) && ((await windowOf(one, 'QuitMessageBox.wnd:ButtonYes')) ? 'QuitMessageBox' : 'MessageBox')
  check(asks !== false && await press(one, `${asks}.wnd:ButtonYes`), 'he gives up, by the menu')
  await sleep(4000)
  check(await one.ask(() => !Engine.G.ThePlayerList!.getLocalPlayer()!.isPlayerActive()), 'and is out, and looks on')
  check(await other.ask(people => !Engine.G.ThePlayerList!.findPlayerWithNameKey(Engine.NAMEKEY(`player${people - 2}`))!.isPlayerActive(), people), `the other hears of it: ${(await heard(other)).slice(0, 2).join(' | ')}`)
  await shot(one, 'out')
  await Promise.all([one.close(), other.close()])
} finally {
  for (const child of children) child.kill()
}
process.exit(failures > 0 ? 1 : 0)
