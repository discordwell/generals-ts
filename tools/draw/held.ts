// The engine's own drawing (?draw=old) and the usual one beside each other: the same game in two pages, held at the same frames.
//
//   node tools/draw/held.ts FOLDER --map NAME [--scene armies] [--units 60] [--town] [--hour night] [--stops 40,60,120] [--zoom 1,0.4] [--shroud] [--out build/held]
//        --scene bridge one of tools/many.ts. Without it two armies attack each other: tanks, light vehicles and soldiers
//        --units 60     so many of each side, or in all
//        --town         ten kinds of buildings and ten kinds of what flies stand beside them
//        --hour night   morning, afternoon, evening or night in place of the map's own
//        --stops 40,60  a picture after so many frames, and after so many more
//        --zoom 1,0.4   from how far each of them is seen; 1 is as far as a player gets
//        --shroud       the map stays dark where the first player sees nothing
//        --exact        every frame is drawn, three times as slow. Then smoke and fire are the same in both too, until somebody asks chance in one page alone: the last words of each line say so
//        --lent         with ?rust, by the rules Optimized, and both with the usual drawing: in one page the client draws everybody, in the other the engine in Rust draws by itself whoever has nothing new (src/rust/lent.ts)
//        --do CODE      in both engines before the first picture, where Engine is all of src/engine/all.ts and G its globals
//        --ask CODE     in both behind each picture: what it gives, and only once if it is the same in both
//
// For each picture NUMBER-usual.png, NUMBER-new.png and NUMBER-difference.png, eight times as strong, how much they differ, and whether frame and checksum of both games are the same.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { readPng, writePng } from '../../judge/png.ts'
import { kindsOf, orderMany, placeMany } from '../many.ts'
import { type Game, openGame } from '../play.ts'
import { RULES_LARGE_BATTLES } from '../../src/engine/large.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string' }, scene: { type: 'string', default: 'armies' }, units: { type: 'string', default: '60' }, town: { type: 'boolean', default: false }, hour: { type: 'string' }, stops: { type: 'string', default: '40,60,120' }, zoom: { type: 'string', default: '1,0.4' },
    shroud: { type: 'boolean', default: false }, exact: { type: 'boolean', default: false }, lent: { type: 'boolean', default: false }, do: { type: 'string' }, ask: { type: 'string' }, out: { type: 'string', default: 'build/held' }, size: { type: 'string', default: '1024x768' },
  },
})
const [folder] = positionals
if (!folder || !values.map) throw new Error('usage: node tools/draw/held.ts FOLDER --map NAME')
const [width, height] = values.size.split('x').map(Number) as [number, number]
mkdirSync(values.out, { recursive: true })

declare const Engine: typeof import('../../src/engine/all.ts')

/** Buildings in a row on the one side of the middle of the units, what flies above the other. Runs in the worker. */
function placeTown(): void {
  const { BuildableStatus, Coord3D, G, KindOfType } = Engine
  const many = (globalThis as unknown as { many: { units: { x: number; y: number }[] } }).many.units
  const middle = { x: many.reduce((sum, unit) => sum + unit.x, 0) / many.length, y: many.reduce((sum, unit) => sum + unit.y, 0) / many.length }
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  ;[KindOfType.KINDOF_STRUCTURE, KindOfType.KINDOF_AIRCRAFT].forEach((kind, row) => {
    const all: import('../../src/engine/all.ts').ThingTemplate[] = []
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) if (template.isKindOf(kind) && template.isKindOf(KindOfType.KINDOF_SELECTABLE) && template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES) all.push(template)
    for (let i = 0; i < 10; i++) {
      const object = G.TheThingFactory!.newObject(all[Math.floor((i * all.length) / 10)]!, players[i % players.length]!.getDefaultTeam())!
      const [x, y] = [Math.fround(middle.x + ((i % 5) - 2) * 110), Math.fround(middle.y + (row ? -90 : 130) + Math.floor(i / 5) * (row ? -60 : 110))]
      object.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y) + 60 * row))
      object.setOrientation(Math.fround(i * 0.4))
    }
  })
}

const open = (draw: string): Promise<Game> => openGame(folder, {
  width, height, held: true, isDrawn: true, ...values.lent ? { rust: '1' } : { draw }, skirmish: { map: values.map!, seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: values.lent ? RULES_LARGE_BATTLES : 0 },
  onMessage: text => { if (!/15 seconds|404/.test(text)) console.log(`${draw}: ${text.slice(0, 400)}`) },
})
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const games = await Promise.all([open('old'), open('new')])
const both = <T>(code: string): Promise<T[]> => Promise.all(games.map(game => game.evaluate<T>(code)))
/** So many frames of the game; only the last ones are drawn, if it need not be exact. */
const rounds = (count: number): Promise<unknown> => both(`{ const display = Engine.G.TheDisplay, { DRAW } = display; for (let i = 0; i < ${count}; i++) { display.DRAW = i < ${values.exact ? 0 : count - 6} ? () => {} : DRAW; passes(); Engine.G.TheGameEngine.update() } }`)

/** Until the worker that draws shows the last tape whole. */
async function settled(): Promise<void> {
  for (const painter of games.map(game => game.screen()).filter(it => it !== null)) {
    for (let calm = 0; calm < 4;) {
      await sleep(200)
      calm = (await painter.evaluate(() => (self as unknown as { isSettled(): boolean }).isSettled())) ? calm + 1 : 0
    }
    // Not on the way to a frame that has not been
    await painter.evaluate(() => (self as unknown as { player: { draw(phase: number): void } }).player.draw(1))
  }
  await sleep(200)
}

let number = 0
async function look(what: string): Promise<void> {
  await settled()
  number++
  const files = ['usual', 'new'].map(name => join(values.out, `${number}-${name}.png`))
  await Promise.all(games.map((game, i) => game.shot(files[i]!)))
  const [a, b] = files.map(file => readPng(readFileSync(file)).rgb) as [Buffer, Buffer]
  const difference = Buffer.alloc(a.length)
  let [some, much, sum] = [0, 0, 0]
  for (let i = 0; i < a.length; i += 3) {
    let most = 0
    for (let k = i; k < i + 3; k++) {
      const apart = Math.abs(a[k]! - b[k]!)
      difference[k] = Math.min(255, 8 * apart)
      most = Math.max(most, apart)
    }
    sum += most
    if (most > 2) some++
    if (most > 32) much++
  }
  writeFileSync(join(values.out, `${number}-difference.png`), writePng({ width, height, rgb: difference }))
  const part = (count: number): string => `${((300 * count) / a.length).toFixed(2)} %`
  const sums = await both<string>(`Engine.G.TheGameLogic.getFrame() + ' ' + (${values.lent ? 'rust.exports.play_sum()' : 'Engine.G.TheGameLogic.getCRC(1)'} >>> 0).toString(16)`)
  if (values.lent) console.log(`  ${(await both<number>('rust.lent.count')).join(' and ')} things are lent`)
  if (values.ask) console.log(`  ${[...new Set(await both<string>(`(G => String(${values.ask}))(Engine.G)`))].join('\n  the other: ')}`)
  const chance = await both<number>('Engine.RandomValue.theGameClientSeed[0]')
  console.log(`${number}, ${what}: a point differs by ${((3 * sum) / a.length).toFixed(2)} of 255 on average, by more than 2 in ${part(some)}, by more than 32 in ${part(much)}; frame and checksum ${sums[0] === sums[1] ? `${sums[0]} in both` : `DIFFER: ${sums.join(' / ')}`}${chance[0] === chance[1] ? '' : ', random numbers of the client differ'}`)
}

try {
  for (const game of games) while (!(await game.evaluate('times.ready > 0'))) await sleep(300)
  await both('{ const G = Engine.G; let time = Math.ceil(performance.now()); Engine.Clock.QueryPerformanceCounter = () => (time += 0.01); globalThis.passes = () => { time += 33.3 } }')
  // A held page shows few pictures, and the game would leave out smoke and dirt for that.
  await both('Engine.G.TheWritableGlobalData.m_enableDynamicLOD = false; Engine.G.TheGameLODManager.setDynamicLODLevel(3)')
  // The new one runs a frame before it draws, the usual one behind that, and it moves the camera between two frames. And until both have begun: one may have done a frame more by now.
  await both('Object.assign(Engine.FramePacer.prototype, { isLogicFirst: () => false, movesCamera: () => false })')
  await both('for (let i = 0; i < 200 && Engine.G.TheGameLogic.getFrame() < 20; i++) { passes(); Engine.G.TheGameEngine.update() } Engine.W3DDisplayFile.syncTime = 5000')
  console.log(`both stand at frame ${(await both<number>('Engine.G.TheGameLogic.getFrame()')).join(' and ')}`)
  // So that both have the same particles and ask chance alike: where there are too many, the oldest go, and who is older depends on the order in which others die; and with ?draw=new those beside the picture raise no dust.
  await both(`{ const { G } = Engine; G.TheWritableGlobalData.m_maxParticleCount = 1e6
    Engine.Outside.prototype.has = () => false; for (const system of G.TheParticleSystemManager.getAllParticleSystems()) system.destroy() }`)
  if (values.hour) await both(`{ const hour = ${1 + ['morning', 'afternoon', 'evening', 'night'].indexOf(values.hour)}; Engine.G.TheWritableGlobalData.setTimeOfDay(hour); Engine.G.TheGameClient.setTimeOfDay(hour) }`)
  await both(`{ const { G } = Engine; globalThis.many = (${placeMany})(Engine, { scene: '${values.scene}', count: ${values.units}, kinds: [] }, (${kindsOf})(Engine)); ${values.town ? `(${placeTown})()` : ''}
    ;${values.shroud ? '' : 'G.ThePartitionManager.revealMapForPlayerPermanently(G.ThePlayerList.getLocalPlayer().getPlayerIndex())'} }`)
  if (values.lent) await both('void rust.again()')
  if (values.lent) await games[0]!.evaluate('void (rust.lent.isOff = rust.eyes.isOff = true)')
  await rounds(20)
  // The random numbers of the client as if both had begun alike: loading takes some more in one page than in the other.
  await both(`{ const { G } = Engine; (${orderMany})(Engine, many); let x = 0, y = 0; for (const unit of many.units) { x += unit.x; y += unit.y }
    G.TheTacticalView.lookAt(new Engine.Coord3D(x / many.units.length, y / many.units.length, 0)); globalThis.farthest = G.TheTacticalView.getHeightAboveGround(); G.TheTacticalView.setZoomLimited(false); Engine.RandomValue.theGameClientSeed.forEach((_, i, all) => void (all[i] = 1000 + i)); ${values.do ?? ''} }`)
  for (const stop of values.stops.split(',').map(Number)) {
    await rounds(stop)
    console.log(`frame ${(await both<number>('Engine.G.TheGameLogic.getFrame()')).join(' and ')}`)
    for (const zoom of values.zoom.split(',').map(Number)) {
      // The camera takes a second to get there.
      await both(`Engine.G.TheTacticalView.setHeightAboveGround(farthest * ${zoom})`)
      await rounds(30)
      await look(`${stop} frames on, from ${zoom}`)
    }
  }
} finally { await Promise.all(games.map(game => game.close())) }
