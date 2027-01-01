// A balance set (docs/balance.md) as people come to it: by the mouse, in the page, in a skirmish and in a room of two. The host writes it into the box beside the menu, the other one reads what is different, both play with it, and then it is
// taken out again. tools/thin.ts --set rules/wizards.json5 --only wizards plays what the wizards can.
//
//   node tools/setpages.ts FOLDER [--set rules/wizards.json5] [--only skirmish,room] [--rust 1] [--out .audit/sets] [--idle-card]        FOLDER as for tools/play.ts

import { type ChildProcess, spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, options: { set: { type: 'string', default: 'rules/wizards.json5' }, only: { type: 'string', default: 'skirmish,room' }, rust: { type: 'string', default: '1' }, out: { type: 'string', default: '.audit/sets' }, 'idle-card': { type: 'boolean', default: false } },
})
if (!folder) throw new Error('usage: node tools/setpages.ts FOLDER [--set FILE]')
mkdirSync(values.out, { recursive: true })
const text = readFileSync(values.set, 'utf8'), [width, height] = [1024, 768]
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(200)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}
const shot = (game: Game, name: string): Promise<unknown> => game.page.screenshot({ path: join(values.out, `${name}.png`) })

// ---- in the page

const SETS = 'select[aria-label="Rule set"]'
/** What the page says of the set beside the menu */
const shown = async (game: Game): Promise<{ title: string; lines: string[]; isVisible: boolean }> => {
  const list = game.page.locator('.changes')
  return { title: await list.locator('summary').textContent({ timeout: 5000 }).catch(() => '') ?? '', lines: await list.locator('li').allTextContents(), isVisible: await list.isVisible() }
}
async function openMore(game: Game): Promise<void> {
  if (!(await game.page.locator(SETS).isVisible())) await game.page.locator('.fold > summary').click()
}
async function write(game: Game, name: string): Promise<void> {
  await openMore(game)
  await game.page.locator(SETS).selectOption('?write')
  const area = game.page.locator('.write textarea'), use = game.page.locator('.write .main')
  // First with a mistake, as people do it
  await area.fill(text.replace('price: 900', 'prize: 900'))
  await until('mistake', async () => (await game.page.locator('.write .wrong').count()) > 0)
  check(/prize: price\?/.test(await game.page.locator('.write .wrong').first().textContent() ?? '') && await use.isDisabled(), `a mistake is told: ${await game.page.locator('.write .wrong').first().textContent()}`)
  await shot(game, `${name}-mistake`)
  await area.fill(text)
  await until('differences', async () => (await game.page.locator('.write .said .what li b').count()) > 0 && !(await use.isDisabled()))
  await shot(game, `${name}-written`)
  await use.click()
  await until('set beside the menu', async () => (await shown(game)).lines.length > 0)
}

/** Takes it out, and then in again out of those that this player has written. Everybody in `all` has to see it. */
async function outAndIn(host: Game, all: readonly Game[]): Promise<void> {
  await openMore(host)
  await host.page.locator(SETS).selectOption('')
  for (const game of all) await until('end of the set', async () => !(await shown(game)).isVisible)
  check((await Promise.all(all.map(game => game.ask(() => (Engine.G.TheLAN?.GetMyGame() ?? Engine.G.TheSkirmishGameInfo)!.getBalance())))).every(list => list === ''), 'with "None" it is out again')
  await host.page.locator(SETS).selectOption({ label: /name: "([^"]+)"/.exec(text)![1]! })
  for (const game of all) await until('set', async () => (await shown(game)).isVisible && (await shown(game)).lines.length > 0)
  check(true, 'and in again by its name')
}

// ---- in the game

/** Things of the set that this machine knows, and whom it has on the map */
const wizards = (game: Game): Promise<{ known: number; there: number }> => game.ask(() => {
  let [known, there] = [0, 0]
  for (let it = Engine.G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) known += Number(it.getName().startsWith('Pack_'))
  for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) there += Number(it.getTemplate()!.getName().startsWith('Pack_'))
  return { known, there }
})
const frame = (game: Game): Promise<number> => game.ask(() => Engine.G.TheGameLogic!.getFrame())
const isPlaying = (game: Game): Promise<boolean> => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 60)
/** His first dozer gets an order that builds a Barracks beside it, as a click would give it. Answers the number of the builder. */
const orderBarracks = (game: Game): Promise<string> => game.ask(() => {
  const { Coord3D, G, GameMessage_Type, KindOfType, LegalBuildCode } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getControllingPlayer() !== me || !it.isKindOf(KindOfType.KINDOF_DOZER)) continue
    const barracks = G.TheControlBar!.findCommandSet(it.getCommandSetString())!.m_command.map(button => button?.getThingTemplate() ?? null).find(thing => thing?.isKindOf(KindOfType.KINDOF_FS_BARRACKS))
    if (!barracks) return 'no barracks'
    const { x, y } = it.getPosition()!
    for (let far = 80; far < 500; far += 30) for (let turn = 0; turn < 12; turn++) {
      const at = new Coord3D(x + far * Math.cos(turn * Math.PI / 6), y + far * Math.sin(turn * Math.PI / 6), 0)
      at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
      if (G.TheBuildAssistant!.isLocationLegalToBuild(at, barracks, 0, 0xff & ~0x40, it, me) !== LegalBuildCode.LBC_OK) continue
      const group = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      group.appendBooleanArgument(true)
      group.appendObjectIDArgument(it.getID())
      const order = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DOZER_CONSTRUCT)
      order.appendIntegerArgument(barracks.getTemplateID())
      order.appendLocationArgument(at)
      order.appendRealArgument(0)
      return ''
    }
    return 'no place'
  }
  return 'no dozer'
})
/** His Barracks, when they stand, get an order for each of the new buttons on their bar. */
const orderWizards = (game: Game): Promise<number> => game.ask(() => {
  const { G, GameMessage_Type, KindOfType, ObjectStatusTypes } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  let count = 0
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getControllingPlayer() !== me || !it.isKindOf(KindOfType.KINDOF_FS_BARRACKS) || it.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue
    const group = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    group.appendBooleanArgument(true)
    group.appendObjectIDArgument(it.getID())
    for (const button of G.TheControlBar!.findCommandSet(it.getCommandSetString())!.getFinalOverride().m_command) {
      const thing = button?.getThingTemplate()
      if (!thing?.getName().startsWith('Pack_')) continue
      const order = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_QUEUE_UNIT_CREATE)
      order.appendIntegerArgument(thing.getTemplateID())
      order.appendIntegerArgument(it.getProductionUpdateInterface()!.requestUniqueUnitID())
      count++
    }
    return count
  }
  return 0
})
async function trainWizards(games: readonly Game[]): Promise<void> {
  for (const game of games) check((await orderBarracks(game)) === '', 'a Barracks is ordered')
  const waiting = new Set(games)
  for (const end = performance.now() + 300_000; waiting.size > 0 && performance.now() < end; await sleep(2000)) for (const game of waiting) if (await orderWizards(game) > 0) waiting.delete(game)
  check(waiting.size === 0, 'its bar has buttons for them')
  const wanted = games.length * 3
  for (const game of games) await until(`${wanted} wizards`, async () => (await wizards(game)).there >= wanted, 240)
  check(true, `${wanted} wizards are on the map of each`)
}

// ---- a skirmish

async function press(game: Game, name: string): Promise<void> {
  for (let tries = 0; ; tries++) {
    const window = (await game.windows()).find(it => it.name === name)
    if (window) {
      await sleep(1500) // It slides in first.
      return game.page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
    }
    if (tries === 120) throw new Error(`${name} does not come`)
    await game.page.mouse.move(300 + (tries % 2) * 100, 300) // The main menu waits for it.
    await sleep(1000)
  }
}
const say = (text: string): void => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 400)}`) }
async function skirmish(): Promise<void> {
  const game = await openGame(folder, { width, height, rust: values.rust, isCardIdle: values['idle-card'], words: ['-nologo', '-noshellmap'], settings: {}, onMessage: say })
  try {
    for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) await press(game, name)
    await until('choice', async () => (await game.page.locator('.fold > summary').count()) > 0)
    await write(game, 'skirmish')
    const { title, lines } = await shown(game)
    check(lines.length > 0, `beside the menu stands "${title}" with ${lines.length} lines`)
    await shot(game, 'skirmish-chosen')
    await outAndIn(game, [game])
    // His text is there again, and a game begins with it at once.
    await game.page.locator('.beside .more').click()
    await until('his text', async () => await game.page.locator('.write textarea').inputValue() === text)
    await game.page.locator('.write button', { hasText: 'Test' }).click()
    await until('game', () => isPlaying(game), 240)
    check(true, 'the button behind it has the text again, and "Test" begins a game with it')
    check((await wizards(game)).known > 0, 'the game knows the wizards')
    await trainWizards([game])
    await shot(game, 'skirmish-wizards')
    // Out again, as the menu of the game does it
    await game.ask(() => void Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_CLEAR_GAME_DATA))
    await until('end', async () => !(await isPlaying(game)))
    check((await wizards(game)).known === 0, 'after the game nothing of them is left')
  } finally {
    await game.close()
  }
}

// ---- a room of two

async function room(): Promise<void> {
  const started: ChildProcess[] = [], games: Game[] = []
  const run = (words: string[]): Promise<string> => new Promise(done => {
    const program = spawn(process.execPath, words, { stdio: ['ignore', 'pipe', 'inherit'] })
    started.push(program)
    createInterface(program.stdout).once('line', done)
  })
  const isInRoom = (game: Game): Promise<boolean> => game.ask(() => typeof Engine !== 'undefined' && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
  const ready = (game: Game): Promise<void> => game.ask(() => (Engine.G.TheLAN!.AmIHost() ? Engine.G.TheLAN!.RequestGameStart() : Engine.G.TheLAN!.RequestAccept()))
  try {
    const port = await run([join(import.meta.dirname, 'netpages.ts'), '--relay', '0']), [address, ticket] = (await run([join(import.meta.dirname, 'page.ts'), 'serve', '0', folder])).split('#')
    for (const i of [0, 1]) {
      const link = `${address}${i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)}#${ticket}`
      const game = await openGame(folder, { width, height, isCardIdle: values['idle-card'], settings: {}, words: ['-noshellmap', '-quickstart'], rust: values.rust, link, line: `ws://127.0.0.1:${port}/line`, onMessage: say })
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => isInRoom(game))
      if (i === 0) await until('map', () => game.ask(() => Engine.G.TheLAN!.hasSettings()))
    }
    const [host, guest] = games as [Game, Game]
    await write(host, 'room')
    await until('set at the guest', async () => (await shown(guest)).lines.length > 0)
    const [his, mine] = [await shown(host), await shown(guest)]
    check(mine.isVisible && mine.title === his.title && mine.lines.join('\n') === his.lines.join('\n'), `the guest sees "${mine.title}" and the same ${mine.lines.length} lines without doing anything: ${mine.lines[0]?.slice(0, 120)}`)
    await shot(guest, 'room-guest')
    await outAndIn(host, [host, guest])
    await until('map and set at both', () => guest.ask(() => Engine.G.TheLAN!.GetMyGame()!.getConstSlot(1)!.hasMap()))
    await sleep(1000)
    await ready(guest)
    await sleep(1000)
    await ready(host)
    await Promise.all(games.map(game => until('game', () => isPlaying(game), 240)))
    await Promise.all(games.map(game => game.ask(() => {
      const network = Engine.G.TheNetwork!, { onEvent } = network, kept = Object.assign(self, { differs: null as number | null })
      network.onEvent = event => {
        if (event.kind === 'differs') kept.differs ??= event.frame
        onEvent?.(event)
      }
    })))
    await trainWizards(games)
    const from = await frame(host)
    await until('1,000 frames more', async () => (await frame(host)) > from + 1000)
    await shot(host, 'room-wizards')
    const differs = await Promise.all(games.map(game => game.ask(() => (self as unknown as { differs: number | null }).differs)))
    check(differs.every(it => it === null), `both have the same in every hundredth frame, up to ${await frame(host)}${differs.some(it => it !== null) ? `: not from ${differs.join(' and ')}` : ''}`)
  } finally {
    for (const game of games) await game.close()
    for (const program of started) program.kill()
  }
}

for (const [name, play] of Object.entries({ skirmish, room })) if (values.only.split(',').includes(name)) {
  console.log(`-- ${name}`)
  await play()
}
console.log(failures === 0 ? 'all as it should be' : `${failures} things are not as they should be`)
process.exit(failures === 0 ? 0 : 1)
