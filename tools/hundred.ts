// Very many superweapons at once, in a game by ?rust: a third of each kind in a ring around two armies, loaded, and all fired in the same frame by the order that a player's click gives. Says how many of them struck, and what each second
// of it costs. While not all have struck, no other number here counts.
//
//   node tools/hundred.ts FOLDER [options]      FOLDER as for tools/play.ts
//
//   --count 100       superweapons, the players have them by turns
//   --army 300        units of each player, in the middle
//   --threads 4       of the engine in Rust
//   --map NAME  --slots LIST  --size 1440x900  --original      as for tools/play.ts
//   --armies 64       instead of --slots: so many computers fight each other and have the superweapons by turns (docs/rust.md)
//   --seconds 36      how long it is watched from the shot on
//   --card            the graphics card of this machine draws, at the pace of a player: for whoever measures
//   --drawn           draws each picture with the processor. Without it, --card and --shots nothing is drawn, and what the card would have to do is counted. --fast: and goes as fast as it can
//   --shots 0,2,5     a picture in each of these seconds: OUT/02.png. `montage OUT/*.png -tile 3x -geometry 960x+6+6 sheet.png` puts them beside each other
//   --puffs           says of which effects the puffs are in each of these seconds: name (priority) puffs of systems
//   --save 8          saves and loads the game in this second, and it goes on
//   --keep FILE       writes down the game, and `rust/x run line time FILE` plays it again without a page
//   --profile 6-9     where the time goes in these seconds, in the engine's worker, or with --screen in the one that draws. load: of loading with --save
//   --room 9000      for so many puffs at once, instead of what the settings say
//   --far 2           the camera so much higher than usual

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Coord3D, Object as Thing, ObjectID, ParticleUplinkCannonUpdate, SpecialPowerModuleData, ThingTemplate } from '../src/engine/all.ts'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { middleOfMap, placeArmies } from './armies.ts'
import { openGame, type Profile } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const rust: import('../src/rust/logic.ts').RustLogic

const KINDS = ['particle cannon', 'nuclear missile', 'SCUD storm'] as const
interface Weapon { id: ObjectID; player: number; kind: number; power: number; options: number; x: number; y: number; why: string; elsewhere: number; shots: number; struck: number }
/** `begun` and `ended` by the clock that both workers have. */
interface Second { begun: number; ended: number; frames: number; logic: number; most: number; rust: number; drawing: number; things: number; particles: number; lights: number; words: number }
/** One picture on the screen, in the worker that draws: when it was done, its milliseconds there, its calls that draw, and what of the better graphics it had. */
type Picture = [at: number, took: number, draws: number, enhance: number]
interface Pictures { pictures: Picture[]; card: [at: number, took: number][] }
interface Missile { weapon: Weapon; x: number; y: number; height: number }
interface Strike { weapons: Weapon[]; missiles: Map<ObjectID, Missile>; known: Set<ObjectID>; seconds: Second[]; now: Second; began: number; ready: number; said: number; sounds: number; marks: number; countAt?: number; things?: { [name: string]: number }; fire(): void; saved?: { struck: [number, number][]; missiles: [ObjectID, Missile][]; known: ObjectID[]; seconds: Second[] } }
declare const strike: Strike

/** All of it runs in the worker, as tools/armies.ts does. Who has no power for his gets plants. */
function placeWeapons(Engine: EngineType, count: number, middle: Coord3D, readyIn: number): number {
  const { Coord3D, G, KindOfType, SpecialPowerType, SpecialPowerModuleData } = Engine
  const logic = G.TheGameLogic!, players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(it => it.isPlayableSide() && !it.isPlayerObserver())
  const put = (template: ThingTemplate, player: (typeof players)[number], around: number, out: number): Thing => {
    const thing = G.TheThingFactory!.newObject(template, player.getDefaultTeam())!, x = Math.fround(middle.x + out * Math.cos(around)), y = Math.fround(middle.y + out * Math.sin(around))
    thing.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    thing.setOrientation(Math.fround(around))
    return thing
  }
  const types: number[] = [SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON, SpecialPowerType.SPECIAL_NEUTRON_MISSILE, SpecialPowerType.SPECIAL_SCUD_STORM]
  const found: { template: ThingTemplate; power: NonNullable<SpecialPowerModuleData['m_specialPowerTemplate']>; kind: number }[] = []
  let plant: ThingTemplate | null = null
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    if (!template.isBuildableItem()) continue
    if (template.isKindOf(KindOfType.KINDOF_FS_POWER) && template.getEnergyProduction() > (plant?.getEnergyProduction() ?? 0)) plant = template
    const modules = template.getBehaviorModuleInfo()
    for (let i = 0; i < modules.getCount() && template.isKindOf(KindOfType.KINDOF_FS_SUPERWEAPON); i++) {
      const data = modules.getNthData(i), power = data instanceof SpecialPowerModuleData ? data.m_specialPowerTemplate : null, kind = power ? types.indexOf(power.getSpecialPowerType()) : -1
      if (power && kind >= 0) found[kind] ??= { template, power, kind }
    }
  }
  if (found.filter(Boolean).length !== types.length || !plant) throw new Error('these files have not all three kinds')
  const optionsOf = (template: ThingTemplate): number => {
    const set = G.TheControlBar!.findCommandSet(template.friend_getCommandSetString())
    for (let i = 0; i < 18; i++) if (set?.getCommandButton(i)?.getSpecialPowerTemplate()) return set.getCommandButton(i)!.getOptions()
    return 0
  }
  // First the power for all of them, and one plant more for what stands there already: whoever has too little of it for a moment stops loading.
  let plants = 0
  for (const [at, player] of players.entries()) {
    let wanted = 0
    for (let i = at; i < count; i += players.length) wanted -= found[i % 3]!.template.getEnergyProduction()
    for (let i = wanted > 0 ? -2 : Infinity; i * plant.getEnergyProduction() < wanted; i++, plants++) put(plant, player, plants * 0.05, 2150 + Math.floor(plants / 126) * 150)
  }
  const weapons: Weapon[] = []
  for (let i = 0; i < count; i++) {
    const { template, power, kind } = found[i % 3]!, player = players[i % players.length]!, thing = put(template, player, (i / count) * 2 * Math.PI, 1300 + (i % 4) * 190)
    thing.getSpecialPowerModule(power)!.setReadyFrame(logic.getFrame() + readyIn)
    // The blows lie around the middle, each a little further out than the one before, so that one can count them.
    const turn = i * 2.399, out = 22 * Math.sqrt(i)
    weapons.push({ id: thing.getID(), player: player.getPlayerIndex(), kind, power: power.getID(), options: optionsOf(template), x: middle.x + out * Math.cos(turn), y: middle.y + out * Math.sin(turn), why: '', elsewhere: 0, shots: 0, struck: 0 })
  }
  Object.assign(globalThis, { strike: { weapons, missiles: new Map(), known: new Set(), seconds: [], began: 0, said: 0, sounds: 0, marks: 0, ready: logic.getFrame() + readyIn } satisfies Omit<Strike, 'now' | 'fire'> })
  // Nobody can aim at what he has never seen.
  for (const player of new Set([...players, G.ThePlayerList!.getLocalPlayer()!])) G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())
  rust.again()
  return plants
}

/** From now on each frame is measured, and whose missile comes down where. Nothing of it asks Rust: what its twins do is what a player sees. */
function watch(Engine: EngineType): void {
  const { G, LaserStatus, StaticNameKey, W3DDisplay } = Engine
  const logic = G.TheGameLogic!, key = new StaticNameKey('ParticleUplinkCannonUpdate'), nuclear = new StaticNameKey('NeutronMissileUpdate'), byID = new Map(strike.weapons.map(it => [it.id, it]))
  const own = rust.UPDATE, inside = rust as unknown as { exports: { play_frame(isTold: boolean): void; play_words(): number } }
  let spent = 0, words = 0, drawing = 0
  const fresh = (): Second => ({ begun: performance.timeOrigin + performance.now(), ended: 0, frames: 0, logic: 0, most: 0, rust: 0, drawing: 0, things: 0, particles: 0, lights: 0, words: 0 })
  const display = G.TheDisplay!
  for (const name of ['DRAW', 'drawBetween'] as const) {
    const draw = display[name]
    display[name] = function () {
      const begun = performance.now()
      draw.call(display)
      drawing += performance.now() - begun
    }
  }
  const { addAudioEvent } = G.TheAudio!, { createEvent } = G.TheRadar!
  G.TheAudio!.addAudioEvent = function (event) {
    if (event === G.TheEva!.m_evaSpeech) strike.said++
    else strike.sounds++
    return addAudioEvent.call(this, event)
  }
  G.TheRadar!.createEvent = function (...words) {
    strike.marks++
    return createEvent.apply(this, words)
  }
  const exports = { ...inside.exports }
  const { play_frame } = exports
  exports.play_frame = isTold => {
    const begun = performance.now()
    play_frame(isTold)
    spent = performance.now() - begun
    words = inside.exports.play_words()
  }
  inside.exports = exports
  /** A missile that bursts at the place it was sent to has struck. One that somebody shoots down or that never leaves has not. A storm has nine, each of which comes down a little beside it. */
  const ends = (id: ObjectID, { weapon, x, y, height }: Missile): void => {
    strike.missiles.delete(id)
    if (height > 200) return
    if (Math.hypot(x - weapon.x, y - weapon.y) > 300) return void (weapon.elsewhere ||= logic.getFrame())
    weapon.struck ||= logic.getFrame()
    weapon.shots++
  }
  /** Where it was a frame ago is near enough: then it is gone. The nuclear one stays for as long as its blasts go on. */
  const follow = (): void => {
    for (const [id, missile] of strike.missiles) {
      const thing = logic.findObjectByID(id), at = thing?.getPosition()
      if (at) Object.assign(missile, { x: at.x, y: at.y, height: at.z - G.TheTerrainLogic!.getGroundHeight(at.x, at.y) })
      if (!thing || thing.isEffectivelyDead()) ends(id, missile)
    }
  }
  const register = (thing: Thing): void => {
    const weapon = byID.get(thing.getProducerID()), id = thing.getID()
    if (!weapon || strike.known.has(id) || !(thing.isKindOf(Engine.KindOfType.KINDOF_PROJECTILE) || thing.findUpdateModule(nuclear.key()))) return
    strike.known.add(id)
    strike.missiles.set(id, { weapon, x: 0, y: 0, height: Infinity })
  }
  rust.UPDATE = function () {
    const begun = performance.now()
    // In the very frame in which they are loaded: a moment later a computer player has used some of his.
    if (strike.began === 0 && logic.getFrame() >= strike.ready) strike.fire()
    if (strike.began === logic.getFrame()) strike.now = fresh()
    own.call(rust)
    const took = performance.now() - begun, frame = logic.getFrame()
    let things = 0
    for (let thing = logic.getFirstObject(); thing; thing = thing.getNextObject()) {
      things++
      register(thing)
      if (frame === strike.countAt) strike.things![thing.getTemplate()!.getName()] = (strike.things![thing.getTemplate()!.getName()] ?? 0) + 1
    }
    follow()
    for (const weapon of strike.weapons) {
      if (weapon.kind !== 0 || weapon.struck) continue
      const cannon = logic.findObjectByID(weapon.id)?.findUpdateModule(key.key()) as ParticleUplinkCannonUpdate | null | undefined
      if (!cannon || cannon.m_laserStatus === LaserStatus.LASERSTATUS_NONE) continue
      if (Math.hypot(cannon.m_currentTargetPosition.x - weapon.x, cannon.m_currentTargetPosition.y - weapon.y) < 300) weapon.struck = frame
      else weapon.elsewhere ||= frame
    }
    if (strike.began !== 0 && frame > strike.began) {
      const { now } = strike
      now.frames++
      now.logic += took
      now.most = Math.max(now.most, took)
      now.rust += spent
      now.words = Math.max(now.words, words)
      now.things = things
      now.particles = Math.max(now.particles, G.TheParticleSystemManager!.getParticleCount())
      now.lights = Math.max(now.lights, (W3DDisplay.m_3DScene?.getDynamicLights() ?? []).filter(it => it.isEnabled()).length)
      now.drawing += drawing
      if ((frame - strike.began) % 30 === 0) {
        now.ended = performance.timeOrigin + performance.now()
        strike.seconds.push(now)
        strike.now = fresh()
      }
    }
    drawing = 0
  }
}

/** The order of a click on the button of each, all in one frame, from whoever it belongs to. */
function fire(Engine: EngineType): void {
  const { Coord3D, G, GameMessage, GameMessage_Type, INVALID_ANGLE } = Engine
  strike.began = G.TheGameLogic!.getFrame()
  for (const weapon of strike.weapons) {
    const thing = G.TheGameLogic!.findObjectByID(weapon.id), module = thing?.getSpecialPowerModule(G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(weapon.power)), energy = thing?.getControllingPlayer()?.getEnergy()
    if (!module?.isReady()) weapon.why = !module ? 'it is gone' : `ready in frame ${module.getReadyFrame()} and not in ${strike.began}, ${thing!.isDisabled() ? 'disabled' : 'not disabled'}, power ${energy!.getProduction()} of ${energy!.getConsumption()}`
    const order = new GameMessage(GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION)
    order.friend_setPlayerIndex(weapon.player)
    order.appendIntegerArgument(weapon.power)
    order.appendLocationArgument(new Coord3D(Math.fround(weapon.x), Math.fround(weapon.y), G.TheTerrainLogic!.getGroundHeight(weapon.x, weapon.y)))
    order.appendRealArgument(INVALID_ANGLE)
    order.appendObjectIDArgument(0 as ObjectID)
    order.appendIntegerArgument(weapon.options)
    order.appendObjectIDArgument(weapon.id)
    G.TheCommandList!.appendMessage(order)
  }
}

/** Of which effects the puffs are: name, priority, how many systems, how many puffs */
function puffs(): string {
  const all = new Map<string, [systems: number, puffs: number]>()
  for (const system of Engine.G.TheParticleSystemManager!.getAllParticleSystems()) {
    const name = `${system.getTemplate()?.getName()} (${system.getPriority()})`, [systems, count] = all.get(name) ?? [0, 0]
    all.set(name, [systems + 1, count + system.getParticleCount()])
  }
  return [...all].sort(([, a], [, b]) => b[1] - a[1]).slice(0, 14).map(([name, [systems, count]]) => `${name} ${count} of ${systems}`).join(', ')
}
/** How many things of each name there are in the third frame from now: behind a game that was loaded the page puts away first what its twins have brought with them. */
function countSoon(): void {
  strike.countAt = Engine.G.TheGameLogic!.getFrame() + 3
  strike.things = {}
}
function saveIt(): void {
  strike.saved = { struck: strike.weapons.map(it => [it.struck, it.shots]), missiles: [...strike.missiles].map(([id, it]) => [id, { ...it }]), known: [...strike.known], seconds: [...strike.seconds] }
  Engine.G.TheGameState!.saveGame('hundred.sav', 'hundred', Engine.SaveFileType.SAVE_FILE_TYPE_NORMAL)
}
function loadIt(): void {
  const { AvailableGameInfo, G } = Engine, info = new AvailableGameInfo()
  info.filename = 'hundred.sav'
  G.TheGameState!.getSaveGameInfoFromFile(G.TheGameState!.getFilePathInSaveDirectory(info.filename), info.saveGameInfo)
  G.TheGameState!.loadGame(info)
  // What has struck meanwhile has to do so again.
  const { struck, missiles, known, seconds } = strike.saved!
  for (const [at, it] of strike.weapons.entries()) [it.struck, it.shots] = struck[at]!
  Object.assign(strike, { missiles: new Map(missiles), known: new Set(known), seconds: [...seconds] })
}

/** In the worker that draws. */
function watchPictures(): void {
  const { player, times } = self as unknown as { player: { draw(...words: unknown[]): void; counts: { draws: number }; enhance: number }; times: { card: number[] } }
  const { draw } = player, all: Pictures = { pictures: [], card: [] }, now = (): number => performance.timeOrigin + performance.now()
  player.draw = function (...words) {
    const begun = performance.now()
    draw.apply(this, words)
    all.pictures.push([now(), performance.now() - begun, player.counts.draws, player.enhance])
  }
  // How long the card took it says a little later.
  times.card.push = function (...took) {
    all.card.push(...took.map((it): [number, number] => [now(), it]))
    return Array.prototype.push.apply(this, took)
  }
  Object.assign(self, { hundred: all })
}
const half = (list: number[]): number => list.toSorted((a, b) => a - b)[list.length >> 1] ?? NaN

/** Where the time went, by function and its line in the script that the page has */
function say(profile: Profile | null, parts: number, of: string): void {
  if (!profile) return
  const names = new Map(profile.nodes.map(({ id, callFrame: { functionName, lineNumber } }) => [id, `${functionName || '(anonymous)'} ${lineNumber + 1}`])), own = new Map<string, number>()
  profile.samples.forEach((id, at) => own.set(names.get(id)!, (own.get(names.get(id)!) ?? 0) + (profile.timeDeltas[at + 1] ?? 0) / 1000))
  console.log([`milliseconds of ${of}, by function:`, ...[...own].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, time]) => `  ${(time / parts).toFixed(2)} ${name}`)].join('\n'))
}

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    count: { type: 'string', default: '100' }, army: { type: 'string', default: '300' }, threads: { type: 'string', default: '4' }, map: { type: 'string', default: 'Meridian' }, size: { type: 'string', default: '1440x900' },
    slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,3,-1,-1,1:CE,-1,2,-1,-1' }, original: { type: 'boolean', default: false }, seconds: { type: 'string', default: '36' }, card: { type: 'boolean', default: false }, blind: { type: 'boolean', default: false }, drawn: { type: 'boolean', default: false },
    fast: { type: 'boolean', default: false }, shots: { type: 'string', default: '' }, save: { type: 'string' }, keep: { type: 'string' }, armies: { type: 'string' }, room: { type: 'string' }, puffs: { type: 'boolean', default: false }, far: { type: 'string', default: '1' }, out: { type: 'string', default: '.audit/hundred' }, enhance: { type: 'string' }, profile: { type: 'string', default: '' }, screen: { type: 'boolean', default: false },
  },
})
if (!folder) throw new Error('usage: node tools/hundred.ts FOLDER [options], see the head of this file')
const [width, height] = options.size.split('x').map(Number), count = Number(options.count), seconds = Number(options.seconds)
mkdirSync(options.out, { recursive: true })
const said = new Map<string, number>()
const game = await openGame(folder, {
  width, height, rust: options.threads, hasCard: options.card, isCardIdle: options.blind || !(options.card || options.drawn || options.shots), ...(options.drawn && { isDrawn: true }), fast: options.fast, isUnlimited: options.fast, enhance: options.enhance, pictures: 60, settings: BEST,
  ...(options.armies ? { asked: { armies: options.armies, seed: '1', map: options.map } } : { skirmish: { map: options.map, seed: 1, slots: options.slots, cash: 10000, speed: 30, rules: options.original ? RULES_ORIGINAL : RULES_LARGE_BATTLES } }),
  onMessage: text => {
    said.set(text, (said.get(text) ?? 0) + 1)
    if (said.get(text) === 1 && said.size < 40) console.log(`[page] ${text.slice(0, 600)}`)
  },
})
try {
  await game.until(30)
  const middle = `(${middleOfMap})(Engine)`, READY = 450
  const plants = await game.evaluate<number>(`(${placeWeapons})(Engine, ${count}, ${middle}, ${READY})`), ready = await game.evaluate<number>('strike.ready')
  console.log(`${count} superweapons, ${plants} power plants`)
  await game.until(ready - 60)
  await game.evaluate(`void ((${placeArmies})(Engine, ${Number(options.army)}, ${middle}), Engine.G.TheTacticalView.lookAt(${middle}), rust.again())`)
  if (options.far !== '1') await game.evaluate(`void ((view, height) => (view.m_maxHeightAboveGround = height, view.setHeightAboveGround(height)))(Engine.G.TheTacticalView, Engine.G.TheTacticalView.m_maxHeightAboveGround * ${options.far})`)
  if (options.room) await game.evaluate(`void (Engine.G.TheWritableGlobalData.m_maxParticleCount = ${Number(options.room)})`)
  await game.evaluate(`void (strike.fire = () => (${fire})(Engine), (${watch})(Engine))`)
  await game.screen()?.evaluate(watchPictures)
  const shots = options.shots === '' ? [] : options.shots.split(',').map(Number)
  if (shots.includes(0)) await game.shot(join(options.out, '00.png'))
  let began = 0
  while (began === 0) began = await game.evaluate<number>('strike.began')
  const save = options.save === undefined ? NaN : Number(options.save)
  for (const second of [...shots, save].filter(it => it > 0).sort((a, b) => a - b)) {
    await game.until(began + second * 30)
    if (shots.includes(second)) await game.shot(join(options.out, `${String(second).padStart(2, '0')}.png`))
    if (options.puffs) console.log(`puffs in second ${second}: ${await game.ask(puffs)}`)
    if (second !== save) continue
    // Both in one go, or the game goes on in between.
    const saving = performance.now()
    await game.evaluate(`void ((${saveIt})(), (${countSoon})())`)
    const saved = performance.now() - saving, wanted = await game.evaluate<number>('strike.countAt')
    await game.until(wanted + 1)
    const before = await game.evaluate<{ [name: string]: number }>('strike.things'), sum = (things: { [name: string]: number }): number => Object.values(things).reduce((a, b) => a + b, 0)
    console.log(`saved in second ${second}, ${sum(before)} things, ${saved.toFixed()} ms`)
    await game.until(wanted + 60)
    const loading = performance.now()
    const load = async (): Promise<void> => {
      await game.evaluate(`void ((${loadIt})(), (${countSoon})())`)
      await game.until(wanted + 1)
    }
    if (options.profile === 'load') say(await game.profile(load), 1, 'loading')
    else await load()
    const after = await game.evaluate<{ [name: string]: number }>('strike.things'), other = Object.keys({ ...before, ...after }).filter(name => before[name] !== after[name])
    console.log(`loaded: ${sum(after)} things, ${(performance.now() - loading).toFixed()} ms. ${other.length === 0 ? 'The same as before' : `NO: ${other.map(name => `${name} ${before[name] ?? 0} before and ${after[name] ?? 0} now`).join(', ')}`}`)
  }
  const { profile } = options
  if (/^\d+-\d+$/.test(profile)) {
    // Seconds A to B, by function and its line in the script that the page has
    const [from, to] = profile.split('-').map(Number), span = to! - from!
    await game.until(began + from! * 30)
    say(await game.profile(() => game.until(began + to! * 30), options.screen), span * 30, 'a frame')
  }
  await game.until(began + seconds * 30 + 1)
  const timers = await game.evaluate<number>(`Engine.G.TheInGameUI.m_superweapons.reduce((sum, kinds) => sum + [...kinds.values()].reduce((sum, list) => sum + list.length, 0), 0)`)
  const [sentences, sounds, marks] = await game.evaluate<number[]>('[strike.said, strike.sounds, strike.marks]')
  console.log(`clocks at the edge of the screen: ${timers}; Eva has said ${sentences} sentences; ${sounds} other sounds were asked for; ${marks} marks on the radar`)
  const { weapons, seconds: all } = await game.evaluate<Pick<Strike, 'weapons' | 'seconds'>>(`({ weapons: strike.weapons, seconds: strike.seconds })`)
  for (const [kind, name] of KINDS.entries()) {
    const own = weapons.filter(it => it.kind === kind), struck = own.filter(it => it.struck), elsewhere = own.filter(it => !it.struck && it.elsewhere).length
    console.log(`${name}: ${own.length} fired, ${own.filter(it => it.why === '').length} of them were ready, ${struck.length} struck, the first after ${((Math.min(...struck.map(it => it.struck)) - began) / 30).toFixed(1)} s, the last after ${((Math.max(...struck.map(it => it.struck)) - began) / 30).toFixed(1)} s, missiles that came down ${own.reduce((sum, it) => sum + it.shots, 0)}${elsewhere === 0 ? '' : `; ${elsewhere} more struck elsewhere: the scripts of a computer come before all orders, and had fired them in the same frame`}`)
  }
  for (const { kind, player, why, struck } of weapons.filter(it => it.why !== '').slice(0, 12)) console.log(`  ${KINDS[kind]} of player ${player}: ${why}${struck ? ', and it struck' : ''}`)
  const { pictures, card } = (await game.screen()?.evaluate<Pictures>('hundred')) ?? { pictures: [], card: [] }
  console.log('second | speed % | pictures a second | longest gap ms | logic of a frame ms | its slowest | in Rust | scene of a frame ms | picture ms | its slowest | card ms | its slowest | draws | graphics | things | puffs | lights | KB from Rust')
  const rows = all.map((it, at) => {
    const own = pictures.filter(([when]) => when >= it.begun && when < it.ended), span = it.ended - it.begun, gaps = own.slice(1).map(([when], i) => when - own[i]![0]), cards = card.filter(([when]) => when >= it.begun && when < it.ended).map(([, took]) => took)
    return [at + 1, it.frames * 1000 / span / 0.3, own.length * 1000 / span, Math.max(0, ...gaps), it.logic / it.frames, it.most, it.rust / it.frames, it.drawing / it.frames, half(own.map(([, took]) => took)), Math.max(0, ...own.map(([, took]) => took)), half(cards), Math.max(0, ...cards), half(own.map(([, , draws]) => draws)), own.at(-1)?.[3] ?? 0, it.things, it.particles, it.lights, it.words / 256]
  })
  const show = (row: number[]): string => row.map((value, at) => (at >= 3 && at <= 11 ? value.toFixed(1) : at === 13 ? value.toString(16).padStart(3, '0') : value.toFixed(0))).join(' | ')
  for (const row of rows) console.log(show(row))
  const worst = (at: number, most: boolean): number[] => rows.reduce((one, other) => (most === other[at]! > one[at]! ? other : one))
  if (rows.length > 0) console.log(`the slowest second: ${show(worst(1, false))}\nthe fewest pictures: ${show(worst(2, false))}\nmemory in MB: ${JSON.stringify(await game.memory())}`)
  if (options.keep) writeFileSync(options.keep, Buffer.from(await game.evaluate<string>(`(() => { const bytes = rust.history(); let text = ''; for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000)); return btoa(text) })()`), 'base64'))
} finally {
  console.log([...said].filter(([, times]) => times > 1).map(([text, times]) => `[page] ${times} times: ${text.slice(0, 100)}`).join('\n'))
  await game.close()
}
