// Two pages in a room on a map that limits what one may build in some places (docs/maps.md, "Places with limits"). "Tournament" switches the rule on and another map off, a page without the engine in Rust is kept out, and then one of
// them builds as many defences as he may have and tries one more: with the mouse, and by an order that no page sends. The recordings of both are played afterwards. A list with yes and NO, as tools/thin.ts has it.
//
//   node tools/limits.ts <folder of Zero Hour, with Generals in ZH_Generals> [--map "Ring of Rivers"] [--side China] [--out .audit/limits]       after rust/x wasm web

import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { nodeFolder } from '../judge/disk.ts'
import { playRecording } from '../judge/netplayer.ts'
import { withOurMaps } from '../judge/ourmaps.ts'
import { BEST } from '../src/browser/page/settings.ts'
import * as Own from '../src/engine/all.ts'
import { type Game, openGame } from './play.ts'
import { rustLogic } from './rust/node-logic.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic
/** What this puts into the worker of each page */
declare const seen: { said: string[]; differs: number | null }

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  map: { type: 'string', default: 'Ring of Rivers' }, side: { type: 'string', default: 'China' }, out: { type: 'string', default: '.audit/limits' }, play: { type: 'string' },
} })
if (!given) throw new Error('usage: node tools/limits.ts <folder of Zero Hour>, see the head of this file')
const folder = withOurMaps(given), out = resolve(values.out), here = fileURLToPath(new URL('.', import.meta.url))

/** In a program of its own, since an engine plays one thing. */
if (values.play) {
  const { G, HeadlessGameEngine, mountFolder, setStringInRegistry, Version } = Own, generals = join(folder, 'ZH_Generals')
  mountFolder('', nodeFolder(folder))
  mountFolder('ZH_Generals', nodeFolder(generals))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.m_logicElsewhere = await rustLogic([folder, generals], 1)
  engine.init_int_char(2, ['port', '-headless'])
  console.log(playRecording(new Uint8Array(readFileSync(values.play))))
  process.exit()
}

mkdirSync(out, { recursive: true })
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
async function until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(200)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}
const started: ChildProcess[] = [], games: Game[] = []
/** Starts a program, and gives the first line of what it says. */
const run = (...words: string[]): Promise<string> => new Promise(done => {
  const program = spawn(process.execPath, words, { stdio: ['ignore', 'pipe', 'inherit'] })
  started.push(program)
  createInterface(program.stdout).once('line', done)
})

async function come(link: string, line: string, rust: string, isDrawn = false): Promise<Game> {
  const game = await openGame(folder, { width: 1024, height: 768, settings: BEST, words: ['-noshellmap', '-quickstart'], link, line, rust, ...(isDrawn && { isDrawn }), onMessage: text => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 300)}`) } })
  games.push(game)
  await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
  await game.ask(() => {
    const said: string[] = [], { say } = Engine.LANRoom.prototype
    Engine.LANRoom.prototype.say = function (message) {
      said.push(message)
      say.call(this, message)
    }
    Object.assign(self, { seen: { said, differs: null } })
  })
  if (games.length === 1) await game.ask(() => Engine.enterRoom(''))
  await until('room', () => game.ask(() => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN!.hasSettings()))
  return game
}
const proRules = (game: Game): Promise<string> => game.ask(() => Engine.G.TheLAN!.m_lobby.room!.values.get('pro') ?? '')
const chooseMap = (game: Game, name: string): Promise<void> => game.ask(name => {
  const { G } = Engine
  G.TheLAN!.RequestMap(`${G.TheMapCache!.getMapDir()}\\${name}\\${name}.${G.TheMapCache!.getMapExtension()}`.toLowerCase(), 8)
}, name)
const press = (game: Game): Promise<void> => game.ask(() => void (Engine.G.TheLAN!.AmIHost() ? Engine.G.TheLAN!.RequestGameStart() : Engine.G.TheLAN!.RequestAccept()))
/** How many of them there are on this machine, whoever sees them */
const guns = (game: Game, name: string): Promise<number> => game.ask(name => {
  let count = 0
  for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getTemplate()!.getName() === name) count++
  return count
}, name)

/** Runs in the worker. Where his builder could put it up, near a place, `isFull`: if the map allowed it. What is not built there yet does not stand in the way. */
function siteFor({ name, x, y, isFull }: { name: string; x: number; y: number; isFull: boolean }): { x: number; y: number } | null {
  const { Coord3D, G, LegalBuildCode, Pro } = Engine, builder = G.TheGameLogic!.findObjectByID((self as unknown as { builder: 0 }).builder)!, thing = G.TheThingFactory!.findTemplate(name)!
  const at = new Coord3D(), codeOf = (): number => G.TheBuildAssistant!.isLocationLegalToBuild(at, thing, thing.getPlacementViewAngle(), 1 | 2 | 4 | 8 | 16 | 64, builder, null)
  for (let far = 0; far < 400; far += 20) {
    for (let turn = 0; turn < 12; turn++) {
      at.x = x + far * Math.cos(turn * 0.5236)
      at.y = y + far * Math.sin(turn * 0.5236)
      at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
      const isIt = (codeOf() === LegalBuildCode.LBC_PLACE_IS_FULL) === isFull
      if (!isIt) continue
      const was = Pro.placedDefences, { x: left, y: low } = at
      Pro.placedDefences = 0
      // And some way around it, since a click hits the ground beside the point that was meant.
      const is = [[0, 0], [15, 0], [-15, 0], [0, 15], [0, -15]].every(([dx, dy]) => {
        at.x = left + dx!
        at.y = low + dy!
        return codeOf() === LegalBuildCode.LBC_OK
      })
      Pro.placedDefences = was
      if (is) return { x: left, y: low }
    }
  }
  return null
}
/** Runs in the worker. An order as his page sends it, or as nobody's does */
function build({ name, x, y }: { name: string; x: number; y: number }): void {
  const { Coord3D, G, GameMessage_Type } = Engine, thing = G.TheThingFactory!.findTemplate(name)!, stream = G.TheMessageStream!
  const message = stream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DOZER_CONSTRUCT)
  message.appendIntegerArgument(thing.getTemplateID())
  message.appendLocationArgument(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
  message.appendRealArgument(thing.getPlacementViewAngle())
}

try {
  const port = await run(join(here, 'netpages.ts'), '--relay', '0'), [address, ticket] = (await run(join(here, 'page.ts'), 'serve', '0', folder)).split('#')
  const line = `ws://127.0.0.1:${port}/line`
  const host = await come(`${address}#${ticket}`, line, '1'), code = await host.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
  await chooseMap(host, values.map)
  await sleep(1500)
  await host.page.evaluate(() => [...document.querySelectorAll('label')].find(label => label.textContent === 'Tournament')!.querySelector('input')!.click())
  await sleep(1500)
  check((await proRules(host)).endsWith('placedDefences'), `"Tournament" switches the limits of this map on: ${await proRules(host)}`)
  await chooseMap(host, 'Tournament Desert')
  await sleep(2500)
  check((await proRules(host)) !== '' && !(await proRules(host)).includes('placedDefences'), `and off with a map that has none: ${await proRules(host)}`)
  await chooseMap(host, values.map)
  await sleep(2500)
  check((await proRules(host)).endsWith('placedDefences'), 'and on again')
  await host.shot(join(out, 'room.png'))
  const row = await host.page.evaluate(() => {
    [...document.querySelectorAll('button')].find(button => button.ariaLabel === 'Each rule')!.click()
    const label = [...document.querySelectorAll('dialog.rules label')].find(label => label.textContent === 'Limits of this map') as HTMLLabelElement | undefined
    return label ? `${label.querySelector('input')!.checked}: ${label.title}` : ''
  })
  await host.page.screenshot({ path: join(out, 'rules.png') })
  await host.page.evaluate(() => document.querySelector<HTMLDialogElement>('dialog.rules')!.close())
  check(row.startsWith('true: '), `among the single rules it stands with what it limits: ${row.slice(6).replaceAll('\n', ', ')}`)

  const old = await come(`${address}${code}#${ticket}`, line, '0')
  await sleep(2000)
  const words = await host.ask(() => seen.said.filter(text => text.includes('older engine, which')))
  check(words.length > 0 && !(await host.ask(() => Engine.G.TheLAN!.isSame())), `a page that has only the engine in TypeScript cannot play here: ${words.join(' / ')}`)
  await old.close()
  games.pop()
  await host.ask(() => Engine.G.TheLAN!.m_lobby.room!.seats.forEach(({ id, kind, place }) => { if (kind === 'player' && place > 0) Engine.G.TheLAN!.RequestRemoval(id, false) }))

  const guest = await come(`${address}${code}#${ticket}`, line, '1', true), both = [host, guest]
  for (const game of both) {
    await game.ask(side => {
      const { G } = Engine, { me } = G.TheLAN!.m_lobby.room!, all = G.ThePlayerTemplateStore!
      G.TheLAN!.RequestChoice(me, 'side', Array.from({ length: all.getPlayerTemplateCount() }, (_, i) => i).find(i => all.getNthPlayerTemplate(i)!.getSide() === side)!)
    }, values.side)
  }
  await host.ask(() => Engine.G.TheLAN!.RequestGameSetting('cash', 50000))
  await sleep(1500)
  await press(guest)
  await sleep(1500)
  await press(host)
  await Promise.all(both.map(game => until('game', () => game.ask(() => (Engine.G.TheNetwork?.isInGame() ?? false) && Engine.G.TheGameLogic!.getFrame() > 60))))
  for (const game of both) {
    await game.ask(() => {
      rust['eyes'].isOff = true // So the page has everything that there is.
      const network = Engine.G.TheNetwork!, { onEvent } = network
      network.onEvent = event => {
        if (event.kind === 'differs') seen.differs ??= event.frame
        onEvent?.(event)
      }
    })
  }
  check((await Promise.all(both.map(game => game.ask(() => Engine.Pro.placedDefences === 1 && rust.isPlaying)))).every(is => is), 'both play in Rust, with the rule')

  // A power plant at home, and then up the hill.
  const names = await guest.ask(() => {
    const { G, GameMessage_Type, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, all = []
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (it.isBuildableItem() && it.getDefaultOwningSide() === me.getSide()) all.push(it)
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
      if (it.getControllingPlayer() !== me || !it.isKindOf(KindOfType.KINDOF_DOZER)) continue
      Object.assign(self, { builder: it.getID() })
      const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      message.appendBooleanArgument(true)
      message.appendObjectIDArgument(it.getID())
      G.TheInGameUI!.selectDrawable(it.getDrawable()!)
      break
    }
    return { plant: all.find(it => it.isKindOf(KindOfType.KINDOF_FS_POWER))!.getName(), gun: all.find(it => it.isKindOf(KindOfType.KINDOF_FS_BASE_DEFENSE) && it.isKindOf(KindOfType.KINDOF_POWERED))!.getName() }
  })
  const own = (name: string, isFinished: boolean): Promise<number> => guest.ask(({ name, isFinished }) => {
    const { G, ObjectStatusTypes } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
    let count = 0
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.getTemplate()!.getName() === name && !(isFinished && it.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))) count++
    return count
  }, { name, isFinished })
  const home = await guest.ask(() => { const { x, y } = Engine.G.TheGameLogic!.findObjectByID((self as unknown as { builder: 0 }).builder)!.getPosition()!; return { x, y } })
  await guest.ask(build, { name: names.plant, ...(await guest.ask(siteFor, { name: names.plant, ...home, isFull: false }))! })
  await until('power plant', async () => (await own(names.plant, true)) > 0, 300)
  const hill = await guest.ask(() => {
    const { Engine: { G, PolygonTrigger, readLimit, GameMessage_Type, Coord3D } } = self as unknown as { Engine: typeof Engine }
    for (let area = PolygonTrigger.getFirstPolygonTrigger(); area; area = area.getNext()) {
      const limit = readLimit(area.getTriggerName())
      if (!limit?.most || limit.what !== 'defences') continue
      const { lo, hi } = area.m_bounds, x = (lo.x + hi.x) / 2, y = (lo.y + hi.y) / 2
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO).appendLocationArgument(new Coord3D(x + 100, y + 100, G.TheTerrainLogic!.getGroundHeight(x + 100, y + 100)))
      return { x, y, half: (hi.x - lo.x) / 2, most: limit.most }
    }
    throw new Error('this map has no such place')
  })
  await until('builder on the hill', () => guest.ask(({ x, y }) => {
    const at = Engine.G.TheGameLogic!.findObjectByID((self as unknown as { builder: 0 }).builder)!.getPosition()!
    return Math.hypot(at.x - x, at.y - y) < 200
  }, hill), 600)

  /** As he does it: the picture of the building at the pointer, and a click. What stands beside the pointer meanwhile */
  const byTheMouse = async (site: { x: number; y: number }, shot: string): Promise<string> => {
    const at = await guest.ask(({ name, x, y }) => {
      const { Coord3D, G, ICoord2D } = Engine, place = new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)), at = new ICoord2D()
      G.TheTacticalView!.lookAt(place)
      G.TheInGameUI!.placeBuildAvailable(G.TheThingFactory!.findTemplate(name)!, G.TheGameLogic!.findObjectByID((self as unknown as { builder: 0 }).builder)!.getDrawable()!)
      G.TheTacticalView!.worldToScreen(place, at)
      return { x: at.x, y: at.y }
    }, { name: names.gun, ...site })
    await guest.page.mouse.move(at.x - 3, at.y)
    await guest.page.mouse.move(at.x, at.y)
    await sleep(1500)
    await guest.shot(join(out, `${shot}.png`))
    const words = await guest.ask(() => Engine.G.TheInGameUI!.m_whyNotHere && Engine.G.TheMouse!.m_highlightPos > 0 ? Engine.G.TheMouse!.m_tooltipDisplayString!.getText() : '')
    await guest.page.mouse.click(at.x, at.y, { delay: 60 })
    await sleep(2500)
    return words
  }
  for (let count = 1; count <= hill.most; count++) {
    const words = await byTheMouse((await guest.ask(siteFor, { name: names.gun, x: hill.x + 110, y: hill.y + 110, isFull: false }))!, `gun-${count}`)
    check((await own(names.gun, false)) === count && !words.includes('more than'), `gun ${count} of ${hill.most} is begun`)
    await until('gun', async () => (await own(names.gun, true)) === count, 300)
  }
  const full = await guest.ask(siteFor, { name: names.gun, x: hill.x + 110, y: hill.y + 110, isFull: true })
  if (!full) throw new Error('there is no room for another one')
  const beside = await byTheMouse(full, 'one-too-many'), told = await guest.ask(() => Engine.G.TheInGameUI!.m_uiMessages[0]?.fullText ?? '')
  check(beside !== '' && told === beside, `one more: at the pointer stands "${beside}", and a click says "${told}"`)
  check((await own(names.gun, false)) === hill.most, 'and nothing is built')
  await guest.ask(() => Engine.G.TheInGameUI!.placeBuildAvailable(null, null))
  await sleep(500)
  check(await guest.ask(() => Engine.G.TheInGameUI!.m_whyNotHere === ''), 'and when he wants to build no more the word goes')
  await guest.ask(build, { name: names.gun, ...full })
  await sleep(4000)
  const there = (): Promise<number[]> => Promise.all(both.map(game => guns(game, names.gun))), then = await there()
  check(then.every(count => count === hill.most), `the same order sent without the page does nothing on either machine: ${then.join(' and ')} guns`)
  const free = await guest.ask(siteFor, { name: names.gun, x: hill.x + hill.half + 60, y: hill.y + hill.half + 60, isFull: false })
  if (free) {
    await guest.ask(build, { name: names.gun, ...free })
    await sleep(4000)
    const last = await there()
    check(last.every(count => count === hill.most + 1), `and beside the place it is built: ${last.join(' and ')}`)
  } else check(false, 'there is a site beside the place')
  await sleep(8000)
  check((await Promise.all(both.map(game => game.ask(() => seen.differs)))).every(frame => frame === null), `no sums apart after ${await host.ask(() => Engine.G.TheGameLogic!.getFrame())} frames`)

  await host.ask(() => Engine.G.TheLAN!.RequestEnd())
  await Promise.all(both.map(game => until('end', () => game.ask(() => !Engine.G.TheGameLogic!.isInGame() || Engine.G.TheRecorder!.m_file === null))))
  for (const [who, game] of both.entries()) {
    const text = await game.ask(() => {
      const { G, XferDisk } = Engine, recorder = G.TheRecorder!, bytes = XferDisk.files.get(`${recorder.getReplayDir()}${recorder.getLastReplayFileName()}${recorder.getReplayExtention()}`)
      return Array.from(bytes ?? [], byte => String.fromCharCode(byte)).join('')
    }), file = join(out, `${who}.rep`)
    writeFileSync(file, text, 'latin1')
    const line = existsSync(file) && text !== '' ? await run(fileURLToPath(import.meta.url), given, '--play', file) : 'there is none'
    check(line.endsWith('are the same') && !line.includes(' 0 sums'), `the recording of ${who === 0 ? 'the host' : 'the guest'}: ${line}`)
    check(text.includes('placedDefences'), 'and it names the rule')
  }
} finally {
  for (const game of games) await game.close()
  for (const program of started) program.kill()
}
process.exit(failures === 0 ? 0 : 1)
