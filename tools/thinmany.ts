// What tools/thin.ts asks beside all else when the player is one of many (--armies 64): what was made for eight players and has to do for the seventeenth and the fortieth too. Nothing is put there: it is a match as people play it.
import { ROWS } from '../src/engine/many.ts'
import type { Eyes } from './eyes.ts'
import type { Hands } from './thinpowers.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const eyes: Eyes
declare const rust: import('../src/rust/logic.ts').RustLogic

export interface MoreHands extends Hands {
  things(kind: string, isMine: boolean): Promise<number[]>
  /** So many play, and the player here has this number. */
  count: number
  seat: number
}
/** Of the page that Playwright has open */
type Page = import('playwright').Page

export const many: Record<string, (hands: MoreHands) => Promise<void>> = {
  /** His place, and what he sees when it begins. */
  async seat({ game, things, look, wait, check, shot, count, seat }) {
    await wait(20)
    const [center] = await things('KINDOF_COMMANDCENTER', true), home = (await look(center!))!
    const seen = await game.ask(({ x, y }) => {
      const { G, CellShroudStatus, Coord3D, NAMEKEY, ObjectShroudStatus, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, here = me.getPlayerIndex(), view = G.TheTacticalView!.getPosition_void(), cells = G.ThePartitionManager!.m_cells
      let others = 0, strangers = 0
      const players = new Set()
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
        const player = it.getControllingPlayer()!
        if (player === me || !player.isPlayableSide() || !it.isKindOf(KindOfType.KINDOF_SELECTABLE)) continue
        others++
        players.add(player)
        if (it.getShroudedStatus(here) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) strangers++
      }
      return {
        number: here, isSeat: [...Array(64).keys()].findIndex(at => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${at}`)) === me) + 1, others, strangers, players: players.size,
        fog: cells.filter(cell => cell.getShroudStatusForPlayer(here) !== CellShroudStatus.CELLSHROUD_CLEAR).length / cells.length, isHomeClear: G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(here, new Coord3D(x, y, 0)) === CellShroudStatus.CELLSHROUD_CLEAR,
        away: Math.hypot(view.x - x, view.y - y), hasRadar: me.hasRadar(), color: me.getPlayerColor() >>> 0, sameColor: [...players].filter(it => (it as typeof me).getPlayerColor() === me.getPlayerColor()).length,
      }
    }, { x: home.x, y: home.y })
    check(seen.isSeat === seat && seen.players === count - 1, `he is number ${seen.isSeat}, player ${seen.number} of the engine, and ${seen.players} others have something on the map`)
    check(home.isSelected, `his command center is chosen when it begins: ${home.name}`)
    check(seen.away < 300, `the picture begins at his base: ${seen.away.toFixed()} from it`)
    check(seen.isHomeClear && seen.fog > 0.9, `he sees his base, and ${(100 * seen.fog).toFixed(1)} of 100 of the map lie in the fog`)
    check(seen.strangers === 0, `he sees nothing of the others: ${seen.strangers} of ${seen.others}`)
    check(seen.sameColor === 0, `nobody else has his color ${seen.color.toString(16)}: ${seen.sameColor}`)
    await shot('many-seat')
  },
  /** Groups by the keyboard, which the engine keeps for each player */
  async groups({ game, things, look, lookAt, selectIt, wait, check }) {
    const keyboard = (game as unknown as { page: Page }).page.keyboard, all = await things('KINDOF_SELECTABLE', true), [dozer] = await things('KINDOF_DOZER', true), [center] = await things('KINDOF_COMMANDCENTER', true)
    await selectIt(dozer!)
    await keyboard.press('Control+1', { delay: 60 })
    await wait(8)
    await selectIt(center!)
    await keyboard.press('1', { delay: 60 })
    await wait(8)
    const chosen = (await Promise.all(all.map(look))).filter(it => it?.isSelected)
    check(chosen.length === 1 && chosen[0]!.id === dozer, `Control+1 makes a group, and 1 brings it back: ${chosen.map(it => it!.name).join(', ')}`)
    const { x, y } = (await look(dozer!))!
    await lookAt(x + 900, y + 900)
    await wait(4)
    await keyboard.press('1', { delay: 60 })
    await keyboard.press('1', { delay: 60 })
    await wait(8)
    const view = await game.ask(() => Engine.G.TheTacticalView!.getPosition_void(), null)
    check(Math.hypot(view.x - x, view.y - y) < 400, `twice 1 goes there: ${Math.hypot(view.x - x, view.y - y).toFixed()} from it`)
  },
  /** An order is obeyed at once, he hears the voice of whom he sends, and a click on the radar goes there. */
  async prompt({ game, things, look, lookAt, selectIt, wait, check, shot }) {
    const { mouse } = (game as unknown as { page: Page }).page, [dozer] = await things('KINDOF_DOZER', true), home = (await look(dozer!))!
    await game.ask(() => eyes.sounds(), null)
    await selectIt(dozer!)
    const took: number[] = []
    for (let times = 0; times < 5; times++) {
      // He stands again, and there is nothing but ground to click on.
      for (let before = null, now = await look(dozer!); before === null || Math.hypot(now!.x - before.x, now!.y - before.y) > 0.1; now = await look(dozer!)) {
        before = now!
        await wait(20)
      }
      const here = (await look(dozer!))!
      await lookAt(here.x, here.y)
      await wait(6)
      const at = await game.ask(from => eyes.ground(from), { x: here.x, y: here.y })
      if (!at) continue
      await mouse.move(at.x, at.y)
      await wait(5)
      const goes = game.ask(id => new Promise<number>(done => {
        const thing = Engine.G.TheGameLogic!.findObjectByID(id as 0)!, { x, y } = thing.getPosition()!.clone(), angle = thing.getOrientation(), began = performance.now()
        const ask = (): void => {
          const now = performance.now(), at = thing.getPosition()!
          if (now - began > 5000 || Math.hypot(at.x - x, at.y - y) > 0.01 || Math.abs(thing.getOrientation() - angle) > 0.001) done(now - began)
          else setTimeout(ask, 2)
        }
        ask()
      }), dozer!)
      await mouse.click(at.x, at.y)
      took.push(await goes)
    }
    took.sort((a, b) => a - b)
    check(took.at(-1)! < 1000, `his dozer goes after ${took.map(it => it.toFixed()).join(', ')} ms`)
    const heard = await game.ask(() => eyes.sounds(), null)
    check(heard.length > 0, `and it is heard: ${[...new Set(heard)].slice(0, 6).join(', ')}`)
    const goal = { x: home.x + 2500, y: home.y + 2500 }, on = await game.ask(({ x, y }) => eyes.onRadar(x, y), goal)
    if (!on) return check(!(await game.ask(() => Engine.G.ThePlayerList!.getLocalPlayer()!.hasRadar(), null)), 'he has no radar yet')
    await mouse.click(400, 200, { button: 'right' }) // Whoever is chosen would be sent there.
    await wait(6)
    await mouse.move(on.x, on.y)
    await wait(3)
    await mouse.click(on.x, on.y)
    await wait(10)
    const view = await game.ask(() => Engine.G.TheTacticalView!.getPosition_void(), null)
    check(Math.hypot(view.x - goal.x, view.y - goal.y) < 600, `a click on the radar goes there: ${Math.hypot(view.x - goal.x, view.y - goal.y).toFixed()} from it`)
    await shot('many-radar')
    await lookAt(home.x, home.y)
  },
  /** Into the one end of a tunnel and out of the other, for whoever has some (--army GLA) */
  async tunnels({ game, things, look, lookAt, lookAround, selectIt, click, wait, check, shot }) {
    const [center] = await things('KINDOF_COMMANDCENTER', true), home = (await look(center!))!
    const put = await game.ask(putTunnels, { x: home.x, y: home.y })
    if (!put) return check(true, 'his army digs no tunnels: try --army GLA')
    await wait(10)
    const { keyboard } = (game as unknown as { page: Page }).page, [here, there] = put.tunnels as [number, number]
    for (const [index, id] of put.soldiers.entries()) {
      if (index === 0) await selectIt(id)
      else {
        const { screenX, screenY } = (await look(id))!
        await keyboard.down('Shift')
        await click(screenX, screenY)
        await keyboard.up('Shift')
      }
    }
    const mouth = (await look(here))!
    await click(mouth.screenX, mouth.screenY)
    const inside = (): Promise<number> => game.ask(ids => ids.filter(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)?.getContainedBy()).length, put.soldiers)
    for (let left = 60; left > 0 && (await inside()) < put.soldiers.length; left--) await wait(10)
    check((await inside()) === put.soldiers.length, `a click sends ${put.soldiers.length} soldiers into a tunnel: ${await inside()} are in there`)
    await selectIt(there)
    await shot('many-tunnel')
    const out = (await lookAround()).buttons.find(it => it.command === 'EVACUATE')
    if (!out?.isEnabled) return check(false, 'the other end has a button to let them out')
    await click(out.x, out.y)
    for (let left = 60; left > 0 && (await inside()) > 0; left--) await wait(10)
    await wait(30)
    const end = (await look(there))!, away = (await Promise.all(put.soldiers.map(look))).map(it => (it ? Math.hypot(it.x - end.x, it.y - end.y) : NaN))
    await lookAt(end.x, end.y)
    await shot('many-tunnel-out')
    check(away.every(far => far < 150), `they come out of the other end, ${Math.hypot(end.x - mouth.x, end.y - mouth.y).toFixed()} away: ${away.map(far => far.toFixed()).join(', ')} beside it`)
  },
  /** What the page holds while the match goes on, every ten seconds of it */
  async memory({ game, wait, check }) {
    const size = async (): Promise<Record<string, number>> => ({
      engine: await game.ask(() => (rust as unknown as { program: { memory: WebAssembly.Memory } }).program.memory.buffer.byteLength / 2 ** 20, null), ...(await (game as unknown as { memory(): Promise<Record<string, number>> }).memory()),
      things: await game.ask(() => {
        let count = 0
        for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) count++
        return count
      }, null),
    })
    const say = (at: Record<string, number>): string => Object.entries(at).map(([name, value]) => `${name} ${value.toFixed()}`).join(', '), first = await size()
    console.log(`    ${say(first)}`)
    let last = first
    for (let round = 0; round < 12; round++) {
      await wait(300)
      console.log(`    ${say(last = await size())}`)
    }
    const grown = (['engine', 'objects', 'buffers', 'page'] as const).reduce((sum, name) => sum + last[name]! - first[name]!, 0)
    check(grown < 600, `in two minutes of the game the page holds ${grown.toFixed()} MB more`)
  },
  /** The longest steps of ten minutes, and who takes the time: the engine in Rust, or the page that reads what it says. By --only steps, since it takes that long */
  async steps({ game, wait, check }) {
    await game.ask(() => {
      const logic = rust as unknown as { exports: { play_frame(isTold: boolean): void }; isCalled: boolean; UPDATE(isFollowed?: boolean): void }, { UPDATE } = logic, { play_frame } = logic.exports, all: { frame: number; engine: number; page: number }[] = []
      let engine = 0
      logic.isCalled = true
      logic.exports = { ...logic.exports, play_frame(isTold: boolean) {
        const began = performance.now()
        play_frame(isTold)
        engine += performance.now() - began
      } }
      logic.UPDATE = function (isFollowed) {
        const began = performance.now()
        engine = 0
        UPDATE.call(this, isFollowed)
        all.push({ frame: Engine.G.TheGameLogic!.getFrame(), engine, page: performance.now() - began - engine })
      }
      Object.assign(self, { allSteps: all })
    }, null)
    for (let minute = 1; minute <= 10; minute++) {
      await wait(1800)
      const { text, worst } = await game.ask(() => {
        const all = (self as unknown as { allSteps: { frame: number; engine: number; page: number }[] }).allSteps.splice(0), middle = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? 0
        const longest = all.toSorted((a, b) => b.engine + b.page - a.engine - a.page).slice(0, 4)
        return { worst: longest[0]!.engine + longest[0]!.page, text: `the middle one ${middle(all.map(it => it.engine)).toFixed(1)} ms in the engine and ${middle(all.map(it => it.page)).toFixed(1)} in the page; the longest: ${longest.map(it => `${it.engine.toFixed()} + ${it.page.toFixed()} at ${it.frame}`).join(', ')}` }
      }, null)
      console.log(`    minute ${minute}: ${text}`)
      check(worst < 500, `no step of minute ${minute} takes half a second`)
    }
  },
  /** The list beside the picture (src/rust/match/list.ts) says who lives, and of the others no more. */
  async list({ game, check, shot, count }) {
    const { page } = game as unknown as { page: Page }, rows = page.locator('.armies li')
    await rows.first().waitFor({ state: 'attached' })
    const told = await rows.evaluateAll(rows => rows.map(row => [...row.children].map(it => it.textContent ?? '')))
    check(told.length === count, `the list has all: ${told.length}`)
    check(told.filter(row => row[2] !== '').length === 1, `and the units of him alone: ${told.filter(row => row[2] !== '').map(row => row.join(' ')).join(', ')}`)
    // Small at first, then away, whole, and small again
    const shown = (): Promise<number> => rows.evaluateAll(rows => rows.filter(row => row.getClientRects().length > 0).length), sizes = [await shown()]
    for (let times = 0; times < 3; times++) {
      await page.locator('.armies header').click()
      sizes.push(await shown())
      if (times === 1) await shot('many-list')
    }
    check(sizes[0]! > 0 && sizes[0]! < 9 && sizes[1] === 0 && sizes[2] === count && sizes[3] === sizes[0], `a click on its head makes it less and more: ${sizes.join(', ')} rows`)
  },
  /** The window of the original with its eight rows */
  async diplomacy({ game, wait, check, shot, count }) {
    const { page } = game as unknown as { page: Page }, { mouse } = page
    const window = (name: string): Promise<{ x: number; y: number; width: number; height: number; text: string } | null> => game.ask(name => eyes.window(name), name)
    const rows = async (): Promise<string[]> => (await Promise.all(Array.from({ length: ROWS }, (_, at) => window(`Diplomacy.wnd:StaticTextPlayer${at}`)))).map(it => it?.text ?? '')
    const open = (await window('ControlBar.wnd:PopupCommunicator'))!
    await mouse.move(open.x, open.y)
    await wait(3)
    await mouse.click(open.x, open.y)
    await wait(40)
    const first = await rows()
    await shot('many-diplomacy')
    check(first.every(name => name !== '') && new Set(first).size === ROWS, `the window of the players has ${first.join(', ')}`)
    const middle = (await window('Diplomacy.wnd:StaticTextPlayer4'))!
    await mouse.move(middle.x, middle.y)
    for (let turns = count - ROWS; turns > 0; turns--) await mouse.wheel(0, 100)
    await wait(8)
    const last = await rows()
    await shot('many-diplomacy-end')
    check(!(await page.locator('.armies').isVisible()), 'the list of the match does not lie over this window')
    check(last.every(name => name !== '' && !first.includes(name)), `the wheel goes on to the last ones: ${last.join(', ')}`)
    await game.ask(() => Engine.HideDiplomacy(), null)
    await wait(20)
  },
  /** He gives up: the numbers at the end, of all of them */
  async surrender({ game, wait, check, shot }) {
    const { page } = game as unknown as { page: Page }, { mouse, keyboard } = page, { window, press } = windowsOf(game, check)
    await wait(2)
    const own = await game.ask(() => Engine.G.ThePlayerList!.getLocalPlayer()!.getPlayerDisplayName(), null)
    await keyboard.press('Escape', { delay: 60 })
    await press('QuitMenu.wnd:ButtonExit')
    await press('QuitMessageBox.wnd:ButtonYes')
    for (let left = 120; left > 0 && !(await window('ScoreScreen.wnd:ButtonOk')); left--) await new Promise(done => setTimeout(done, 500))
    await new Promise(done => setTimeout(done, 4000))
    const rows = async (): Promise<string[]> => (await Promise.all(Array.from({ length: ROWS }, (_, at) => window(`ScoreScreen.wnd:StaticTextPlayer${at}`)))).map(it => it?.text ?? '')
    const first = await rows()
    await shot('many-score')
    check(!(await page.locator('.armies').isVisible()), 'the list of the match is gone with it')
    check(first.includes(own), `the numbers at the end have himself, ${own}: ${first.join(', ')}`)
    const middle = (await window('ScoreScreen.wnd:StaticTextPlayer3'))
    if (!middle) return
    await mouse.move(middle.x, middle.y)
    for (let turns = 64; turns > 0; turns--) await mouse.wheel(0, -100)
    await new Promise(done => setTimeout(done, 1000))
    const best = await rows()
    await shot('many-score-best')
    check(best.every(name => name !== '') && best.join() !== first.join(), `the wheel goes up to the best ones: ${best.join(', ')}`)
    // The page has room for many, and the windows of the menu have rows for eight: a usual game behind the match.
    await press('ScoreScreen.wnd:ButtonOk')
    for (let left = 60; left > 0 && !(await window('MainMenu.wnd:ButtonSinglePlayer')) && !(await window('SkirmishGameOptionsMenu.wnd:ButtonStart')); left--) {
      await mouse.move(300 + (left % 2) * 100, 300)
      await new Promise(done => setTimeout(done, 1000))
    }
    if (!(await window('SkirmishGameOptionsMenu.wnd:ButtonStart'))) for (const button of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) {
      await press(button)
      await new Promise(done => setTimeout(done, 2000))
    }
    await new Promise(done => setTimeout(done, 3000))
    await shot('many-menu')
    await press('SkirmishGameOptionsMenu.wnd:ButtonStart')
    const isPlaying = (): Promise<number> => game.ask(() => (Engine.G.TheGameLogic!.isInSkirmishGame() && !Engine.G.TheGameLogic!.isLoadingMap() ? Engine.G.TheGameLogic!.getFrame() : 0), null)
    for (let left = 120; left > 0 && (await isPlaying()) < 90; left--) await new Promise(done => setTimeout(done, 1000))
    const players = await game.ask(() => Engine.G.TheGameInfo!.getNumPlayers(), null)
    check((await isPlaying()) >= 90 && players < 9, `a usual game goes on behind it, frame ${await isPlaying()} with ${players} players`)
    await shot('many-again')
    const isFree = await game.ask(() => !Object.hasOwn(Engine.G.TheTacticalView!, 'lookAt') && !Object.hasOwn(Engine.G.TheRadar!, 'drawIcons'), null)
    check(isFree && !(await page.locator('.armies').isVisible()), 'and has nothing of the match: no list, no numbers, a camera of its own')
  },
  /** The recording of this match, from the menu, which has given out the eight colours of the files again. By --only recording, since it ends the match as `surrender` does */
  async recording({ game, wait, check, shot }) {
    const { page } = game as unknown as { page: Page }, { window, press } = windowsOf(game, check)
    await wait(600)
    const ended = await game.ask(() => Engine.G.TheGameLogic!.getFrame(), null)
    await page.keyboard.press('Escape', { delay: 60 })
    await press('QuitMenu.wnd:ButtonExit')
    await press('QuitMessageBox.wnd:ButtonYes')
    for (let left = 120; left > 0 && !(await window('ScoreScreen.wnd:ButtonOk')); left--) await new Promise(done => setTimeout(done, 500))
    await press('ScoreScreen.wnd:ButtonOk')
    for (let left = 60; left > 0 && !(await window('SkirmishGameOptionsMenu.wnd:ButtonBack')); left--) {
      for (const button of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) if (await window(button)) await press(button)
      await page.mouse.move(300 + (left % 2) * 100, 300)
      await new Promise(done => setTimeout(done, 1000))
    }
    const colours = await game.ask(() => Engine.G.TheMultiplayerSettings!.getNumColors(), null)
    check(colours === 8, `the menu behind it gives out ${colours} colours`)
    check(await game.ask(() => Engine.G.TheRecorder!.playbackFile(`${Engine.G.TheRecorder!.getLastReplayFileName()}${Engine.G.TheRecorder!.getReplayExtention()}`), null), 'the recording is opened')
    const stands = (): Promise<{ frame: number; players: number; colours: number; parts: boolean }> => game.ask(() => {
      const { TheGameLogic: logic, TheGameInfo: info, TheRecorder: recorder } = Engine.G, all = info ? Array.from({ length: Engine.MAX_SLOTS }, (_, at) => info.getSlot(at)!).filter(slot => slot.isOccupied()) : []
      return { frame: logic!.isInReplayGame() && !logic!.isLoadingMap() ? logic!.getFrame() : 0, players: all.length, colours: new Set(all.map(slot => slot.getColor())).size, parts: recorder!.m_crcInfo?.sawCRCMismatch() ?? false }
    }, null)
    let now = await stands()
    for (let left = 240; left > 0 && now.frame < ended - 30; left--) {
      await new Promise(done => setTimeout(done, 1000))
      now = await stands()
    }
    await shot('many-recording')
    check(now.frame >= ended - 30, `it plays up to where the match was left: frame ${now.frame} of ${ended}`)
    check(now.players === 64 && now.colours === 64, `with ${now.players} players in ${now.colours} colours`)
    check(!now.parts, 'and it is the same game all the way')
  },
}

/** The windows of the game, by name, as somebody sees and clicks them */
function windowsOf(game: Hands['game'], check: Hands['check']): { window(name: string): Promise<{ x: number; y: number; text: string } | null>; press(name: string): Promise<void> } {
  const { mouse } = (game as unknown as { page: Page }).page, window = (name: string): Promise<{ x: number; y: number; text: string } | null> => game.ask(name => eyes.window(name), name)
  return {
    window,
    async press(name) {
      for (let left = 30; left > 0 && !(await window(name)); left--) await new Promise(done => setTimeout(done, 500))
      const at = await window(name)
      if (!at) return check(false, `there is ${name}`)
      await new Promise(done => setTimeout(done, 1000))
      await mouse.click(at.x, at.y)
    },
  }
}

/** Both ends of a tunnel of the player's army, and soldiers beside the first. Runs in the worker. */
function putTunnels({ x, y }: { x: number; y: number }): { tunnels: number[]; soldiers: number[] } | null {
  const { BuildableStatus, Coord3D, G, KindOfType, TunnelContainModuleData } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  let worker = null, soldier = null
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_DOZER)) worker = it
  const set = worker && G.TheControlBar!.findCommandSet(worker.getCommandSetString()), buildings = Array.from({ length: 18 }, (_, i) => set?.getCommandButton(i)?.getThingTemplate() ?? null)
  const tunnel = buildings.find(it => it?.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof TunnelContainModuleData))
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const template = it.getFinalOverride(), isHis = template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES && template.getDefaultOwningSide() === me.getSide()
    if (!soldier && isHis && template.isKindOf(KindOfType.KINDOF_INFANTRY) && template.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && !template.isKindOf(KindOfType.KINDOF_HERO)) soldier = template
  }
  if (!tunnel || !soldier) return null
  const put = (template: NonNullable<typeof soldier>, atX: number, atY: number): number => {
    const it = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    it.setPosition(new Coord3D(atX, atY, G.TheTerrainLogic!.getGroundHeight(atX, atY)))
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
      for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    }
    return it.getID()
  }
  const tunnels = [[x - 180, y - 180], [x + 260, y + 220]].map(([atX, atY]) => {
    const site = eyes.site(worker!.getID(), tunnel.getName(), atX!, atY!) ?? { x: atX!, y: atY! }
    return put(tunnel, site.x, site.y)
  })
  const mouth = G.TheGameLogic!.findObjectByID(tunnels[0] as 0)!.getPosition()!
  const soldiers = [-30, 0, 30].map(aside => put(soldier, mouth.x - 70, mouth.y + aside))
  rust.again()
  return { tunnels, soldiers }
}
