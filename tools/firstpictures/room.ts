// A room for tools/firstpictures.ts: so many pages on this machine, each in a browser of its own, with the relay beside the page, and if it is wanted the machine that plays for all (docs/hosted.md).

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { RULES_LARGE_BATTLES } from '../../src/engine/large.ts'
import type { Skirmish } from '../../src/browser/page/skirmish.ts'
import { withOurMaps } from '../../judge/ourmaps.ts'
import { type Game, type GameOptions, openGame } from '../play.ts'

declare const Engine: typeof import('../../src/engine/all.ts')

const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>): Promise<void> {
  for (const end = performance.now() + 120_000; !(await is()); await sleep(100)) if (performance.now() > end) throw new Error(`no ${what} after two minutes`)
}

export interface Room { games: Game[]; close(): void }

/** The program rust/host plays for all who tick the box. What the page's server has to know of it. */
function startMachine(folder: string): { program: ChildProcess; words: { MACHINES: string; MACHINES_KEY: string } } {
  const root = join(import.meta.dirname, '../..'), env = { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals'), FAST: '1' }, own = mkdtempSync(join(tmpdir(), 'firstpictures-')), port = 8200 + Math.floor(Math.random() * 700), key = randomBytes(32).toString('hex')
  const built = spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (built.status !== 0) throw new Error('rust/host cannot be built')
  writeFileSync(join(own, 'key'), key)
  return { program: spawn(built.stdout.trim().split('\n').at(-1)!, ['stand', `port=${port}`, `key=${join(own, 'key')}`, `save=${own}`], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] }), words: { MACHINES: `ws://127.0.0.1:${port}`, MACHINES_KEY: key } }
}

/** The first page has made the room, and all others are in it. */
export async function openRoom(folder: string, count: number, options: GameOptions, hasMachine = false): Promise<Room> {
  const machine = hasMachine ? startMachine(folder = withOurMaps(folder)) : null
  const program = spawn(process.execPath, [join(import.meta.dirname, '../page.ts'), 'serve', '0', folder], { env: { ...process.env, ...machine?.words }, stdio: ['ignore', 'pipe', 'inherit'] }), games: Game[] = []
  const [address, ticket] = (await new Promise<string>(done => createInterface(program.stdout).on('line', line => line.startsWith('http') && done(line)))).split('#')
  const close = (): void => {
    program.kill()
    machine?.program.kill()
  }
  try {
    for (let i = 0; i < count; i++) {
      const code = i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
      const game = await openGame(folder, { ...options, link: `${address}${code}#${ticket}` })
      games.push(game)
      await until('menu', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => game.ask(() => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Boolean(Engine.G.TheLAN?.m_lobby.room)))
      if (i === 0) await until('map', () => game.ask(() => Engine.G.TheLAN!.hasSettings()))
    }
    for (let tries = 0; hasMachine && !(await games[0]!.ask(() => Engine.G.TheLAN!.isHosted())); tries++) {
      if (tries > 4) throw new Error('the box Anti-maphack does not stay ticked')
      await games[0]!.page.locator('.shield input').click({ timeout: 20_000 })
      await sleep(4000)
    }
  } catch (error) {
    close()
    throw error
  }
  return { games, close }
}

/** The host chooses the map, all are ready, and it stands chosen for so many seconds. */
export async function makeReady([host, ...others]: readonly Game[], { map, rules = RULES_LARGE_BATTLES }: Pick<Skirmish, 'map' | 'rules'>, seconds: number): Promise<void> {
  await host!.ask(({ map, rules }) => {
    const { G } = Engine, lan = G.TheLAN!, path = Engine.toLower(`${G.TheMapCache!.getMapDir()}\\${map}\\${map}.${G.TheMapCache!.getMapExtension()}`), known = G.TheMapCache!.findMap(path)
    if (!known) throw new Error(`There is no map ${map}.`)
    lan.RequestGameSetting('mapCRC', Engine.sumOfMap(path))
    lan.RequestGameSetting('mapSize', String(known.m_filesize))
    lan.RequestGameSetting('map', G.TheGameState!.realMapPathToPortableMapPath(path))
    lan.RequestGameSetting('rules', String(rules))
  }, { map, rules })
  for (const game of [host!, ...others]) await game.ask(() => {
    const { G } = Engine, store = G.ThePlayerTemplateStore!, { room } = G.TheLAN!.m_lobby
    let side = 0
    while (!store.getNthPlayerTemplate(side)!.isPlayableSide()) side++
    if (room!.me < 8) G.TheLAN!.RequestChoice(room!.me, 'side', side)
  })
  await sleep(1000 * Math.max(1, seconds))
  for (const game of others) await game.ask(() => Engine.G.TheLAN!.RequestAccept())
  await sleep(1000)
}
export const start = ([host]: readonly Game[]): Promise<void> => host!.ask(() => Engine.G.TheLAN!.RequestGameStart())
