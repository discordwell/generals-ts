// How large everything is on a screen with many points, beside the same on a usual one: each letter, picture, line and plate that the engine draws upon the picture, and what stands in the page. As large is what has the same share of the
// picture's height. 1 in the last column is as it should be, 0.5 half as large.
//
//   node tools/finescreens.ts FOLDER [--sizes 1920x1080,3840x2160] [--ratios 1,2] [--scenes menu,options,battle] [--all] [--shots OUT] [--settings original]
//
// The control bar is meant to be smaller on a large screen, so it has the size of the original here; --bar auto looks at it as players have it.
// Without --all only what is smaller than its share is listed, and how many things were looked at. The names are those of the player's own files.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { BEST, ORIGINAL } from '../src/browser/page/settings.ts'
import { lookAtFight, middleOfMap, placeArmies } from './armies.ts'
import { type Game, openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')

/** Something that was drawn upon the picture, in points of it. */
interface Drawn {
  what: 'letters' | 'picture' | 'line' | 'plate' | 'page' | 'pointer'
  name: string
  /** Who has drawn it: the function that called the display. */
  by: string
  width: number
  height: number
  /** So many points of the screen for one of the picture's own. */
  out?: number
}

/** All that one picture of the engine draws in points of the screen. */
function record(Engine: EngineType): Promise<Drawn[]> {
  const display = Engine.G.TheDisplay as unknown as Record<string, (...words: any[]) => unknown>, letters = Engine.W3DDisplayString.prototype as unknown as Record<string, (...words: any[]) => unknown>
  const drawn: Drawn[] = []
  const caller = (): string => {
    const lines = new Error().stack!.split('\n').slice(3).map(line => /at (?:async )?(?:\w+\.)*([\w$]+)/.exec(line)?.[1] ?? '').filter(name => !/^((Add_\w+|draw(Image|Line|OpenRect|FillRect|RectClock|RemainingRectClock|ClippedLine|_Int\w*|Line_\w*|))|win(DrawImage|DrawLine|OpenRect|FillRect)|drawPiece|eval|Object|of|<?computed>?)$/.test(name))
    return lines.slice(0, 2).join(' < ')
  }
  const undo: (() => void)[] = []
  const tap = (of: typeof display, name: string, note: (words: any[], self: any) => Drawn | null): void => {
    const own = of[name]!, isOwn = Object.hasOwn(of, name)
    of[name] = function (this: unknown, ...words: unknown[]) {
      if (isOn && !isInside) {
        const one = note(words, this)
        if (one) drawn.push(one)
      }
      const was = isInside
      isInside = true
      try { return own.apply(this, words) } finally { isInside = was }
    }
    undo.push(() => void (isOwn ? (of[name] = own) : delete of[name]))
  }
  let isOn = false, isInside = false
  const size = (width: number, height: number): { width: number; height: number } => ({ width: Math.abs(width), height: Math.abs(height) })
  tap(display, 'drawImage', ([image, x0, y0, x1, y1]) => image && { what: 'picture', name: image.getName(), by: caller(), ...size(x1 - x0, y1 - y0), out: Math.abs(x1 - x0) / image.getImageWidth() })
  // As wide as they come onto the screen, which the display decides.
  const flat = display.m_2DRender as unknown as typeof display
  tap(flat, 'Add_Line', ([,, wide]) => ({ what: 'line', name: '', by: caller(), ...size(wide, wide) }))
  tap(flat, 'Add_Line_Vector2_Vector2_float_unsignedlong_unsignedlong', ([,, wide]) => ({ what: 'line', name: '', by: caller(), ...size(wide, wide) }))
  tap(flat, 'Add_Outline', ([, wide]) => ({ what: 'line', name: 'frame', by: caller(), ...size(wide, wide) }))
  tap(display, 'drawFillRect', ([,, width, height]) => ({ what: 'plate', name: '', by: caller(), ...size(width, height) }))
  tap(letters, 'draw_Int_Int_Color_Color_Int_Int', (_, self) => self.getTextLength() === 0 ? null : ({ what: 'letters', name: self.getText().slice(0, 40), by: caller(), ...size(self.getFont().height, self.getFont().height) }))
  return new Promise(done => {
    const draw = (display.draw ?? null)!
    display.draw = function (...words) {
      isOn = true
      try { return draw.apply(this, words) } finally {
        undo.forEach(one => one())
        delete display.draw
        done(drawn)
      }
    }
  })
}

/** The letters of the page, over the game and beside it, and the pointer over the game. */
function recordPage(ratio: number): Drawn[] {
  const own = [...document.body.querySelectorAll<HTMLElement>('h1, h2, h3, p, button, label, select, input:not([type=checkbox], [type=file], #stage > input), summary, span, small, li, dt, b')].map(element => {
    const size = parseFloat(getComputedStyle(element).fontSize) * ratio
    return { what: 'page' as const, name: element.tagName.toLowerCase(), by: `${element.parentElement!.id || element.parentElement!.className} ${element.id || element.className}`, width: size, height: size }
  })
  const stage = document.querySelector<HTMLElement>('#stage > canvas')!.style.cursor, cursor = /url\("?(data:[^")]+)"?\)(?: ([\d.]+)(?:x|dppx))?/.exec(stage)
  if (cursor) {
    // A PNG says its width behind its first 16 bytes.
    const bytes = atob(cursor[1]!.split(',')[1]!.slice(0, 32)), wide = ((bytes.charCodeAt(18) << 8 | bytes.charCodeAt(19)) / Number(cursor[2] ?? 1)) * ratio
    return [...own, { what: 'pointer', name: '', by: 'the browser', width: wide, height: wide }]
  }
  return own
}

/** One's own side has a building of each kind, people of each rank, groups with numbers, a radar, and points for its general. */
function furnish(Engine: EngineType): void {
  const { Coord3D, G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, logic = G.TheGameLogic!, was = logic.m_isInUpdate
  const at = new Coord3D()
  G.TheTacticalView!.getPosition(at)
  logic.m_isInUpdate = true
  let count = 0
  for (let it = G.TheThingFactory!.firstTemplate(); it && count < 12; it = it.friend_getNextTemplate()) {
    if (!it.isKindOf(KindOfType.KINDOF_STRUCTURE) || !it.isBuildableItem() || it.getDefaultOwningSide() !== me.getSide()) continue
    const made = G.TheThingFactory!.newObject(it, me.getDefaultTeam()), x = at.x + ((count % 4) - 1.5) * 90, y = at.y + (Math.floor(count / 4) - 1) * 90
    made.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    count++
  }
  let i = 0
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_VEHICLE)) {
    it.getExperienceTracker()?.setVeterancyLevel((i % 4) as import('../src/engine/all.ts').VeterancyLevel)
    me.m_squads[1 + i++ % 9]!.addObject(it)
  }
  logic.m_isInUpdate = was
  G.TheRadar!.forceOn(true)
  me.addSciencePurchasePoints(3)
}
/** All of one's own that can fight, or the first building that makes something. */
function choose(Engine: EngineType, isBuilding: boolean): void {
  const { G, KindOfType } = Engine, mine = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer() || !it.getDrawable() || !it.isSelectable()) continue
    if (isBuilding ? it.isKindOf(KindOfType.KINDOF_FS_WARFACTORY) && mine.length === 0 : !it.isKindOf(KindOfType.KINDOF_STRUCTURE)) mine.push(it)
  }
  G.TheInGameUI!.deselectAllDrawables()
  for (const it of mine) G.TheInGameUI!.selectDrawable(it.getDrawable()!)
}

type Look = (name: string) => Promise<void>
const SCENES: Record<string, { start: object; steps(game: Game, look: Look): Promise<void> }> = {
  menu: { start: {}, steps: async (game, look) => {
    await wake(game)
    await look('menu')
    await press(game, 'MainMenu.wnd:ButtonOptions')
    await look('options')
    await press(game, 'OptionsMenu.wnd:ButtonBack')
    await press(game, 'MainMenu.wnd:ButtonSinglePlayer')
    await press(game, 'MainMenu.wnd:ButtonSkirmish')
    await look('skirmish')
    await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonSelectMap')
    await look('maps')
  } },
  battle: { start: { skirmish: { map: 'Tournament Desert', slots: 'HPlayer,0,0,TT,-1,2,-1,-1,1:CE,-1,-1,-1,-1', seed: 1, cash: 10000, speed: 30 } }, steps: async (game, look) => {
    const { mouse } = game.page, { width, height } = game.page.viewportSize()!
    await game.until(60)
    await game.evaluate(`void (${furnish})(Engine)`)
    await game.evaluate(`void (${placeArmies})(Engine, 30, (${middleOfMap})(Engine)), (${furnish})(Engine), globalThis.rust?.again()`)
    await game.evaluate(`Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())`)
    await game.until(120)
    await game.evaluate(`(${choose})(Engine, true)`)
    await pause(1)
    const button = (await game.windows()).find(one => one.name.endsWith('ControlBar.wnd:ButtonCommand01'))!
    await mouse.move((button.x + 10) / game.ratio, (button.y + 10) / game.ratio)
    await pause(2)
    await look('building')
    await game.evaluate(`(${lookAtFight})(Engine)`)
    await game.evaluate(`(${choose})(Engine, false)`)
    await mouse.move(width / 2, height / 2.5)
    await pause(2)
    await look('battle')
    await game.evaluate(`Engine.G.TheControlBar.showPurchaseScience()`)
    await pause(2)
    await look('powers')
    await game.evaluate(`Engine.G.TheControlBar.hidePurchaseScience()`)
    await game.evaluate(`Engine.ToggleDiplomacy(true)`)
    await pause(1)
    await look('diplomacy')
    await game.evaluate(`Engine.ToggleDiplomacy(true)`)
    await game.evaluate(`Engine.ToggleQuitMenu()`)
    await pause(2)
    await look('quit')
  } },
}
/** The main menu comes when the mouse moves. */
async function wake(game: Game): Promise<void> {
  await game.until(0)
  await pause(8)
  for (const [x, y] of [[300, 300], [500, 400]] as const) (await game.page.mouse.move(x, y), await pause(1))
  await pause(5)
}
const pause = (seconds: number): Promise<void> => new Promise(resolve => void setTimeout(resolve, seconds * 1000))
async function press(game: Game, name: string): Promise<void> {
  for (let tries = 0; tries < 240; tries++) {
    const window = (await game.windows()).find(one => one.name.endsWith(name) && one.isEnabled)
    if (window) {
      const x = (window.x + window.width / 2) / game.ratio, y = (window.y + window.height / 2) / game.ratio
      await game.page.mouse.move(x, y)
      await pause(0.3)
      await game.page.mouse.click(x, y, { delay: 60 })
      return pause(3)
    }
    await pause(0.5)
  }
  throw new Error(`no ${name}`)
}

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  sizes: { type: 'string', default: '1920x1080,3840x2160' }, ratios: { type: 'string', default: '1,2' }, scenes: { type: 'string', default: Object.keys(SCENES).join() }, all: { type: 'boolean', default: false }, shots: { type: 'string' },
  settings: { type: 'string', default: 'best' }, bar: { type: 'string', default: 'large' }, raw: { type: 'boolean', default: false },
} })
if (!folder) throw new Error('node tools/finescreens.ts FOLDER')
const sizes = values.sizes.split(',').map(size => size.split('x').map(Number) as [number, number]), ratios = values.ratios.split(',').map(Number)
if (values.shots) mkdirSync(values.shots, { recursive: true })

const middle = (numbers: number[]): number => numbers.toSorted((a, b) => a - b)[numbers.length >> 1]!
let looked = 0, small = 0
for (const scene of values.scenes.split(',')) {
  const { start, steps } = SCENES[scene]!, looks = new Map<string, Map<string, Drawn[]>[]>()
  for (const [i, [width, height]] of sizes.entries()) {
    const game = await openGame(folder, { words: ['-quickstart'], ...start, width, height, ratio: ratios[i] ?? 1, settings: { ...(values.settings === 'original' ? ORIGINAL : BEST), bar: values.bar }, onMessage: text => void (/rror/.test(text) && console.warn(text)) } as Parameters<typeof openGame>[1])
    const look: Look = async name => {
      const drawn = [...await game.evaluate<Drawn[]>(`(${record})(Engine)`), ...await game.page.evaluate(recordPage, game.ratio)], groups = new Map<string, Drawn[]>()
      if (values.raw) console.log(JSON.stringify(drawn.slice(0, 60)))
      for (const one of drawn) {
        // The same words have to be as large, and words that only one of them has, such as a clock, as large as all from there.
        for (const key of new Set([[one.what, one.by, one.name].join('|'), [one.what, one.by, one.what === 'letters' ? '' : one.name].join('|')])) groups.set(key, [...(groups.get(key) ?? []), one])
      }
      looks.set(name, [...(looks.get(name) ?? []), groups])
      if (values.shots) await game.shot(join(values.shots, `${name}-${width}x${height}.png`))
    }
    try {
      await steps(game, look)
    } finally {
      await game.close()
    }
  }
  for (const [name, found] of looks) compare(name, found)
}
console.log(`${looked} looked at, ${small} smaller than their share`)
process.exit(small > 0 ? 1 : 0)

function compare(scene: string, found: Map<string, Drawn[]>[]): void {
  const [first, ...others] = found
  for (const [n, other] of others.entries()) {
    const want = sizes[n + 1]![1] / sizes[0]![1], rows: { share: number; line: string }[] = []
    for (const [key, ones] of first!) {
      const same = other.get(key)
      if (!same) continue
      const [width, height, wide, high] = [middle(ones.map(one => one.width)), middle(ones.map(one => one.height)), middle(same.map(one => one.width)), middle(same.map(one => one.height))]
      const isPart = (a: number, b: number): boolean => a > 0.5 && Math.abs(b - a * want) > 1, shares = [isPart(width, wide) ? wide / width / want : 1, isPart(height, high) ? high / height / want : 1], share = Math.min(...shares) // A point more or less comes of whole numbers.
      looked++
      if (share < 0.95) small++
      if (values.all || share < 0.95) rows.push({ share, line: `${share.toFixed(2)}  ${key.split('|').join('  ')}  ${[width, height, wide, high].map(at => at.toFixed(1)).join(' ')}${same[0]!.out ? `  out ${ones[0]!.out!.toFixed(1)} ${same[0]!.out.toFixed(1)}` : ''}` })
    }
    console.log(`== ${scene} ${sizes[0]!.join('x')} ${sizes[n + 1]!.join('x')}: ${first!.size} kinds of things`)
    for (const { line } of rows.sort((a, b) => a.share - b.share)) console.log(line)
  }
}
