/**
 * Plays one game over a line in several engines, one for each player and one that watches, and compares the whole state: nothing of one player's machine may reach the logic.
 *
 *   node judge/netplay.ts <folder of Zero Hour, with Generals in ZH_Generals> <map> [--slots H:H:CH] [--last 3000] [--seed 1] [--pace 0.3] [--wild 0.1] [--garbage 0.02] [--nonsense 0.05] [--change 1:computer:900,1:back:1800] [--every 30] [--detail 77-79] [--large] [--pro NAME,NAME2] [--balance FILE] [--generals] [--over 150/5/20] [--out folder] [--at-once 4] [--seats slot-0,second,client-0]
 *
 * <map> is a name, or the number of the map among all for so many. --large plays by the rules for large battles, --pro with rules of src/engine/prorules.ts, --balance with a set (docs/balance.md) out of a file, or one by chance with `chance:SEED`, --generals the first game out of its own folder. With --over the maker plays over the real relay and clients in invented time: milliseconds there and back, packets lost of a hundred, and seconds for which his line breaks off. At the end the recording of one of the players is played and compared, too. The slots are those of judge/orders.ts. One engine makes the game: people whose choices follow from the seed give orders for all slots, and the orders go through the bytes of the line. --garbage is the part of the orders that is
 * spoilt on the way, --cheat how many orders each player gives in a frame for what the rules of --pro forbid (judge/cheater.ts; best with judge/world.ts --ruled), and --nonsense how many orders each player gives in a frame that are well formed and make no sense, as somebody would who means ill. --change says what the relay writes of the player of a slot in a frame: CHANGES in src/net/line.ts. The others get the finished stream, each as another player with another machine: all of them, or those of --seats.
 */
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import {
  AudioAffect, BuildAssistant_LocalLegalToBuildOptions, Clock, CommandTranslator, CommandTranslator_CommandEvaluateType, Coord3D, CRC_RECALC, G, GameLogicRandomValue, GameMessage_Type, HeadlessGameEngine,
  KEYNAME, Matrix3D, mountFolder, NAMEKEY, type Object as GameObject, orderToBytes, ParseAsciiStringToGameInfo, type Player, playGenerals, RandomValue, RecorderModeType, setStringInRegistry, SkirmishGameInfo, startNetworkGame,
  StaticGameLODLevel, Version, XferDisk, REPAIRS,
} from '../src/engine/all.ts'
import { Client } from '../src/net/client.ts'
import type { FrameChange, FrameEntry, Line, LineEvent } from '../src/net/line.ts'
import { Relay } from '../src/net/relay.ts'
import { compile } from '../src/packs/compile.ts'
import { listOfFile, setByChance } from './balances.ts'
import { cheat, giveGifts, Warden } from './cheater.ts'
import { Dice } from './dice.ts'
import { nodeFolder, textFile } from './disk.ts'
import type { XferJudge } from './dump.ts'
import { line as connection, runRelay, World } from './lines.ts'
import { XferNetwork } from './netdump.ts'
import { buttonsOf, mapFor, messageOf, nonsense, Person, worldNow } from './people.ts'
import { start } from './start.ts'
import { giveView, updateView } from './view.ts'

/** The machine of a player: all of it that must make no difference. */
interface Seat {
  name: string
  slot: number
  /** The windows, the control bar, the camera and the drawables live too, so many rounds of them for each frame of the logic, and somebody chooses units and moves the mouse over the map. */
  client?: number
  /** The least detail, a slow machine and no sound. */
  isPoor?: boolean
  /** Has played other games before, and the engine goes on from there: playOthers. */
  isSecond?: boolean
  /** Plays the recording of this seat, and no stream. */
  recording?: string
}
/** In the file the bytes of an order are written as text. */
type Written = { slot: number; bytes: string } | FrameChange
interface Stream { settings: string; frames: Written[][] }

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    slots: { type: 'string', default: 'H:H' }, last: { type: 'string', default: '3000' }, seed: { type: 'string', default: '1' }, money: { type: 'string', default: '1000000' }, pace: { type: 'string', default: '0.3' },
    wild: { type: 'string', default: '0.1' }, garbage: { type: 'string', default: '0.02' }, nonsense: { type: 'string', default: '0.05' }, cheat: { type: 'string', default: '0' }, warden: { type: 'string' }, change: { type: 'string', default: '' }, every: { type: 'string', default: '30' }, detail: { type: 'string' }, large: { type: 'boolean', default: false }, pro: { type: 'string', default: '' }, balance: { type: 'string' }, generals: { type: 'boolean', default: false },
    out: { type: 'string' }, seat: { type: 'string' }, over: { type: 'string' }, 'at-once': { type: 'string', default: '4' }, seats: { type: 'string' },
  },
})
const [game, wanted] = positionals
if (!game || !wanted) throw new Error('usage: node judge/netplay.ts <folder of Zero Hour> <map> [--slots H:H:CH] [--last 3000] [--seed 1]')
const seed = Number(values.seed), last = Number(values.last)
const slots = values.slots.split(':').map(slot => slot.split(','))
/** Each game has a folder of its own, by the words that were said for it: two that are played side by side would write into each other's stream. */
const out = values.out ?? join('build/netplay', process.argv.slice(3).join(' ').replace(/[^\w.:-]+/g, '_')), file = join(out, 'stream.json')

/** All that has been said until now, and what is said goes into the next frame. */
class OwnLine implements Line {
  readonly delay = 33
  readonly slot: number
  readonly frames: FrameEntry[][] = []
  private said: FrameEntry[] = []
  sums = new Map<number, number>()
  constructor(slot: number, frames: FrameEntry[][] | null) {
    this.slot = slot
    if (frames) this.frames = frames
    this.isMade = frames !== null
  }
  private readonly isMade: boolean
  say(entry: FrameEntry): void { this.said.push(entry) }
  take(frame: number): readonly FrameEntry[] | null {
    if (!this.isMade) {
      this.frames[frame - 1] = this.said
      this.said = []
    }
    return this.frames[frame - 1] ?? null
  }
  due(): number { return 1 }
  wait(): number { return 0 }
  time(): number { return this.frames.length }
  send(...orders: Uint8Array[]): void { if (!this.isMade) for (const bytes of orders) this.say({ slot: this.slot, bytes }) }
  ran(frame: number, sum: number | null): void { if (sum !== null) this.sums.set(frame, sum) }
  loaded(): void {}
  chat(): void {}
  askPause(): void {}
  leave(): void {}
  events(): LineEvent[] { return [] }
}

let map = wanted

function startEngine(): void {
  mountFolder('', nodeFolder(resolve(game!)))
  if (values.generals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(resolve(game!, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['port', '-headless'])
  map = mapFor(wanted!, slots.length)
  // Else the first round of the client opens the main menu.
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false, m_shellMapOn: false })
}

let behind: string | undefined
function setOf(balance = ''): string {
  const [, chance] = /^chance:(\d+)$/.exec(balance) ?? []
  if (chance !== undefined) return `${compile(setByChance(new Dice(Number(chance)), 40)).list}:`
  return balance === '' ? '' : listOfFile(balance)
}
function settings(): string {
  const list = slots.map(([kind = 'H', template = '-1', start = '-1', team = '-1'], i) =>
    kind.startsWith('H') ? `H${'ABCDEFGH'[i]},0,0,TT,${i},${template},${start},${team},1` : `${kind},${i},${template},${start},${team}`)
  while (list.length < 8) list.push('X')
  // The first game knows neither a limit of superweapons nor another cash than that of its rules.
  return `${values.generals ? '' : 'US=1;'}M=07maps/${map};MC=0;MS=0;SD=${seed};C=100;${values.generals ? '' : `SR=0;SC=${values.money};O=N;`}S=${list.join(':')}:${values.large ? `R1:F${REPAIRS}:` : ''}${values.pro ? `P${values.pro}:` : ''}${behind ??= setOf(values.balance)};`
}

function gameOf(settings: string): SkirmishGameInfo {
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('these settings are not understood')
  return info
}

/** A map.ini that changes what it can of the rules. */
function otherRules(): string {
  const text: string[] = [], block = (head: string, ...lines: string[]): void => void text.push(head, ...lines, 'End')
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) block(`Upgrade ${upgrade.getUpgradeName()}`, 'BuildTime = 1.0', 'BuildCost = 7')
  for (const key of G.TheArmorStore!.m_armorTemplates.keys()) block(`Armor ${KEYNAME(key)}`, 'Armor = DEFAULT 60%')
  for (const key of G.TheObjectCreationListStore!.m_ocls.keys()) block(`ObjectCreationList ${KEYNAME(key)}`)
  for (const side of G.ThePlayerTemplateStore!.m_playerTemplates) block(`PlayerTemplate ${side.getName()}`, 'StartMoney = 77', 'IntrinsicSciencePurchasePoints = 5')
  for (const { m_name } of G.TheWeaponStore!.m_weaponTemplateVector) block(`Weapon ${m_name}`, 'WeaponBonus = VETERAN DAMAGE 300%')
  for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) block(`Object ${thing.getName()}`, 'BuildTime = 1.0')
  block('MultiplayerSettings', 'MaxBeaconsPerPlayer = 1')
  block('GameData', 'WeaponBonus = VETERAN DAMAGE 300%')
  block('Object OfThisMapOnly', 'BuildCost = 1')
  return text.join('\r\n')
}

/** A mission alone, and then another match: on another map, from other places, with other rules, and with a sabotage at its end. Nothing of them may be left. */
function playOthers(): void {
  const draws = RandomValue.TheJudgeLogicDraws, other = map === 'alpine assault' ? 'desert fury' : 'alpine assault'
  XferDisk.files.set(`maps\\${other}\\map.ini`, Buffer.from(otherRules(), 'latin1'))
  const line = new OwnLine(0, null), logic = G.TheGameLogic!
  const missions = G.TheCampaignManager!.m_campaignList.flatMap(({ m_name, m_missions }) => m_missions.map(mission => `mission ${m_name} ${mission.m_name}`))
  start(missions[seed % missions.length]!)
  for (let rounds = 0; rounds < 300; rounds++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
  }
  G.TheChallengeGenerals?.setCurrentPlayerTemplateNum(0) // Only the menus and a saved game know whom somebody has chosen last.
  startNetworkGame(gameOf(settings().replace(/SD=\d+/, `SD=${seed + 1}`).replace(`maps/${map}`, `maps/${other}`).replace(/;S=.*$/, ';S=HA,0,0,TT,0,-1,1,-1,1:HB,0,0,TT,1,-1,0,-1,1:X:X:X:X:X:X:;')), 0, line)
  const speak = peopleSay([['H'], ['H']], new Dice(seed + 7), (slot, bytes) => line.say({ slot, bytes }))
  while (logic.isInGame() || logic.getFrame() === 0) {
    if (logic.getFrame() === 1500) {
      for (const slot of [0, 1]) G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!.getEnergy()!.setPowerSabotagedTillFrame(100000)
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
    }
    step(null)
    if (logic.isInGame() && logic.getFrame() > 0) speak()
  }
  RandomValue.TheJudgeLogicDraws = draws
}

/** People for all slots of a kind with H, who say their orders. */
function peopleSay(slots: string[][], spoil: Dice, say: (slot: number, bytes: Uint8Array) => void, isGone = (_slot: number): boolean => false): () => Person[] {
  let people: Person[] | null = null
  return () => {
    people ??= slots.flatMap(([kind], slot) => {
      if (!kind!.startsWith('H')) return []
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!
      return [new Person(player, new Dice(seed * 1000 + slot), { pace: Number(kind!.slice(1)) || Number(values.pace), wild: Number(values.wild), leaves: Infinity }, (_, type, args) => {
        if (isGone(slot)) return
        const bytes = orderToBytes(messageOf(player, type, args))
        if (!bytes) throw new Error(`an order of type ${type} has no way over the line`)
        if (spoil.chance(Number(values.garbage))) bytes[spoil.below(bytes.length)] = spoil.below(256)
        say(slot, bytes)
      })]
    })
    const world = worldNow()
    for (const person of people) person.frame(world)
    return people
  }
}

/** The next frame, as GameEngine.update runs it. False when the line has no more. */
function step(hands: Hands | null): boolean {
  const logic = G.TheGameLogic!
  if (!logic.m_isWaitingForOthers) {
    if (hands && logic.isInGame() && G.TheNetwork!.isInGame()) hands.round()
    else G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheNetwork!.UPDATE()
    if (!G.TheNetwork!.isFrameDataReady()) return false
  }
  logic.UPDATE()
  return true
}

/** Plays until the last frame. `speak` comes behind each frame. */
function play(settings: string, line: OwnLine, dump: XferJudge, speak: () => void, hands: Hands | null): void {
  const info = gameOf(settings)
  startNetworkGame(info, line.slot, line)
  const logic = G.TheGameLogic!
  while (logic.getFrame() < last || !logic.isInGame()) {
    if (!step(hands) || !G.TheNetwork) break
    if (logic.getFrame() === 0 || !G.TheNetwork.isInGame()) continue
    dump.frame()
    speak()
  }
}

/**
 * The maker plays over the real relay (src/net) in invented time, as the page does it: rounds of the engine for 60 pictures a second, frames when they are due. The other players only send what their people say.
 * A line loses packets, and the maker's breaks off for a while.
 */
class RelayedGame implements Pick<OwnLine, 'say' | 'frames' | 'sums'> {
  readonly frames: FrameEntry[][] = []
  readonly sums = new Map<number, number>()
  private readonly world = new World(seed)
  private readonly clients = new Map<number, Client>()
  private readonly delays: number[] = []
  private mostDue = 0
  private windows = 0

  constructor(over: string) {
    const [roundTrip = 50, loss = 0, broken = 0] = over.split('/').map(Number)
    const { world } = this
    const relay = new Relay(world.bytes)
    runRelay(world, relay)
    const middle = (last * 1000) / 60
    let code = ''
    for (const [slot, [kind]] of slots.entries()) {
      if (!kind!.startsWith('H')) continue
      const breaks: [number, number][] = slot === 0 && broken ? [[middle, middle + broken * 1000]] : []
      const client = new Client({ connect: connection(world, relay, { roundTrip, loss: loss / 100, jitter: 10, sockets: 3, breaks }, `${slot}`), code, token: world.bytes(16), name: `${slot}`, now: () => world.now, life: slot + 1 })
      this.clients.set(slot, client)
      this.wait(() => client.room !== null)
      if (slot === 0) {
        code = client.room!.code
        for (let i = 1; i < client.room!.seats.length; i++) if (!slots[i]?.[0]!.startsWith('H')) client.tell({ kind: 'slot', slot: i, becomes: slots[i] ? 'computer' : 'closed' })
        this.wait(() => client.room!.seats.filter(seat => seat.kind === 'open').length === this.others)
      }
      if (client.slot !== slot) throw new Error(`the player of slot ${slot} sits in ${client.slot}`)
    }
    const host = this.clients.get(0)!
    this.wait(() => host.room!.seats.every(({ kind }) => kind !== 'open'))
    // Whoever comes takes it back from the others, and it counts only for the room as it is.
    this.wait(() => {
      for (const client of this.clients.values()) if (client.room!.seats[client.room!.me]?.isReady === false) client.ready()
      return host.room!.seats.every(({ kind, isReady, place }) => kind !== 'player' || isReady || place === 0)
    })
    host.tell({ kind: 'start', isWithout: false })
    this.wait(() => [...this.clients.values()].every(({ setup }) => setup !== null))
  }
  private get others(): number { return slots.filter(([kind], slot) => slot > 0 && kind!.startsWith('H')).length }
  private step(): void {
    this.world.runTo(this.world.now + 1000 / 60)
    for (const [slot, client] of this.clients) if (slot > 0) this.idle(client)
  }
  private wait(until: () => boolean): void {
    for (let rounds = 0; !until(); rounds++) {
      if (rounds > 3000) throw new Error(`the room does not come: ${JSON.stringify([...this.clients.values()].map(({ closed, room }) => [closed, room?.phase, room?.seats.map(({ kind, place, isReady }) => `${place} ${kind} ${isReady}`)]))}`)
      for (const client of this.clients.values()) client.step()
      this.world.runTo(this.world.now + 1000 / 60)
    }
  }
  /** Of the other players the engine is not here. */
  private idle(client: Client): void {
    if (client.progress.ran === 0) client.loaded(100)
    for (let left = client.due(this.world.now, 100); left > 0; left--) {
      const frame = client.progress.ran + 1
      if (client.take(frame)) client.ran(frame, this.sums.get(frame) ?? null)
    }
  }
  say(entry: FrameEntry): void {
    const client = this.clients.get(entry.slot)!
    if ('change' in entry) client.leave()
    else client.send(entry.bytes)
  }

  play(info: SkirmishGameInfo, dump: XferJudge, speak: () => void): void {
    const { world } = this, client = this.clients.get(0)!, logic = G.TheGameLogic!
    Clock.timeGetTime = () => world.now >>> 0
    Clock.QueryPerformanceCounter = () => world.now
    const take = client.take.bind(client), ran = client.ran.bind(client)
    client.take = frame => {
      const entries = take(frame)
      if (entries) this.frames[frame - 1] = [...entries]
      return entries
    }
    client.ran = (frame, sum) => {
      if (sum !== null) this.sums.set(frame, sum)
      ran(frame, sum)
    }
    startNetworkGame(info, 0, client)
    G.TheFramePacer!.m_between = true
    const update = logic.update.bind(logic)
    logic.update = () => {
      update()
      if (logic.getFrame() === 0 || !G.TheNetwork?.isInGame() || logic.getFrame() > last) return
      dump.frame()
      speak()
    }
    while (logic.getFrame() < last || !logic.isInGame()) {
      this.step()
      G.TheFramePacer!.update(1 / 60, 30)
      const before = logic.getFrame()
      G.TheGameEngine!.update()
      if (!G.TheNetwork) break
      const count = logic.getFrame() - before
      if (count > this.mostDue && before > 0) this.mostDue = count
      if (count > 0 && before > 0) this.delays.push(client.delay)
      if (G.TheNetwork.getHeld()) this.windows++
    }
  }
  toString(): string {
    const sorted = this.delays.toSorted((a, b) => a - b), at = (part: number): number => Math.round(sorted[Math.floor(sorted.length * part)] ?? 0)
    return `ms from order to frame: middle ${at(0.5)}, 95 of 100 ${at(0.95)}; at most ${this.mostDue} frames in a round, the clock stood still for ${Math.round(this.windows / 60)} s`
  }
}

/** Somebody at a screen who gives no orders: what the client asks the logic while he chooses units and buttons and moves the mouse. */
class Hands {
  private readonly dice = new Dice(seed + 5)
  private readonly rounds: number
  private commands: CommandTranslator | null = null
  constructor(rounds: number) { this.rounds = rounds }

  round(): void {
    const dice = this.dice
    for (let left = dice.between(0, 2 * this.rounds); left > 0.5; left--) G.TheGameClient!.UPDATE()
    updateView()
    G.TheParticleSystemManager!.update()
    if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < 2) return
    // A fault file asks for it at any time. To write the whole state down as a saved game does would not do: that gives a unit without a state one, in the original too, and nobody can save here.
    if (dice.chance(0.1)) G.TheGameLogic!.getCRC(CRC_RECALC)
    if (dice.chance(0.1)) {
      // As a client that has a fault. The dump does not count it.
      const log = RandomValue.TheJudgeDrawLog
      RandomValue.TheJudgeDrawLog = null
      GameLogicRandomValue(0, 1)
      RandomValue.TheJudgeDrawLog = log
      RandomValue.TheJudgeLogicDraws--
    }
    const { all, extent } = worldNow()
    // A picture asks those whom it shows how they roll and lean.
    if (dice.chance(0.5)) for (const object of dice.some(all, 40)) object.getDrawable()?.applyPhysicsXform(new Matrix3D())
    // A number key asks for the living ones of its squad.
    if (dice.chance(0.05)) G.ThePlayerList!.getLocalPlayer()!.getHotkeySquad(dice.below(10))?.getLiveObjects()
    const own = all.filter(o => o.isLocallyControlled() && o.isSelectable() && o.getDrawable())
    if (dice.chance(0.05)) {
      G.TheInGameUI!.deselectAllDrawables()
      for (const object of dice.some(own, dice.chance(0.6) ? 1 : 12)) G.TheInGameUI!.selectDrawable(object.getDrawable())
      G.TheControlBar!.markUIDirty()
    }
    if (!this.commands) for (let data = G.TheMessageStream!.m_firstTranslator; data; data = data.m_next) if (data.m_translator instanceof CommandTranslator) this.commands = data.m_translator
    const target = dice.chance(0.7) ? dice.one(all) : null
    const pos = target ? target.getPosition()!.clone() : new Coord3D(dice.between(extent.lo.x, extent.hi.x), dice.between(extent.lo.y, extent.hi.y), 0)
    if (!target) pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    this.commands!.evaluateContextCommand(target?.getDrawable() ?? null, pos, dice.chance(0.5) ? CommandTranslator_CommandEvaluateType.DO_HINT : CommandTranslator_CommandEvaluateType.EVALUATE_ONLY)
    const one = dice.one(own)
    if (!one) return
    for (const button of buttonsOf(one.getCommandSetString())) {
      G.TheControlBar!.getCommandAvailability(button, one, null)
      const thing = button.getThingTemplate()
      if (!thing) continue
      const builder = one, angle = dice.between(-3, 3), L = BuildAssistant_LocalLegalToBuildOptions
      G.TheBuildAssistant!.isLocationLegalToBuild(pos, thing, angle, L.USE_QUICK_PATHFIND | L.TERRAIN_RESTRICTIONS | L.CLEAR_PATH | L.NO_OBJECT_OVERLAP | L.SHROUD_REVEALED | L.IGNORE_STEALTHED | L.FAIL_STEALTHED_WITHOUT_FEEDBACK, builder, one.getControllingPlayer())
    }
  }
}

const recordingOf = (name: string): string => `${G.TheRecorder!.getReplayDir()}${name}${G.TheRecorder!.getReplayExtention()}`

/** The recording that this player has at the end. */
function playRecording(name: string, dump: XferJudge): void {
  const recorder = G.TheRecorder!, logic = G.TheGameLogic!
  XferDisk.files.set(recordingOf(name), new Uint8Array(readFileSync(join(out, `${name}.rep`))))
  if (!recorder.playbackFile(`${name}${recorder.getReplayExtention()}`)) throw new Error('the recording cannot be opened')
  G.TheMessageStream!.propagateMessages()
  while (recorder.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && logic.getFrame() < last) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
    if (logic.isInGame() && logic.getFrame() > 1) dump.frame()
  }
  if (recorder.m_crcInfo!.sawCRCMismatch()) console.log(`${name}: a checksum in the recording DIFFERS`)
}

let warden: Warden | null = null
/** In each engine: the map gives its gifts, and the warden looks. */
function watch(): void {
  const logic = G.TheGameLogic!, scripts = G.TheScriptEngine!, update = logic.update.bind(logic), run = scripts.update.bind(scripts)
  const isOn = (): boolean => logic.isInGame() && logic.getFrame() > 1
  const players = (): Player[] => slots.map((_, slot) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!)
  // Where a map gives something, inside the frame: what is drawn behind it a network game puts back and a recording does not.
  scripts.update = () => {
    run()
    if (isOn()) giveGifts(players())
  }
  logic.update = () => {
    update()
    if (!isOn()) return
    warden ??= new Warden(values.warden ?? values.pro, players())
    warden.frame()
  }
}

/** A child of this program: one engine. The first one makes the stream. */
function sit(seat: Seat): void {
  // An order that breaks off is a fault, though the game goes on.
  console.error = error => { throw new Error('FAILED in an order', { cause: error }) }
  if (seat.client) giveView()
  startEngine()
  if (seat.isPoor) {
    Object.assign(G.TheWritableGlobalData!, { m_useTrees: false, m_useShadowVolumes: false, m_useDrawModuleLOD: true })
    G.TheGameLODManager!.m_currentStaticLOD = StaticGameLODLevel.STATIC_GAME_LOD_LOW
    Object.assign(G.TheGameLODManager!, { m_slowDeathScale: 0.5, m_dynamicDebrisSkipMask: 1 })
    G.TheAudio!.setOn(false, AudioAffect.AudioAffect_All)
  }
  if (seat.isSecond) playOthers()
  if (Number(values.cheat)) watch()
  if (seat.recording) {
    const dump = new XferNetwork(textFile(join(out, `${seat.name}.txt`)), values.detail, Number(values.every))
    try {
      playRecording(seat.recording, dump)
    } finally {
      dump.finish()
    }
    return console.log(`${seat.name} of ${seat.recording}: frame ${G.TheGameLogic!.getFrame()}${warden ? `, ${warden}` : ''}`)
  }
  const isMaker = seat.name === 'maker'
  const stream: Stream = isMaker ? { settings: settings(), frames: [] } : JSON.parse(readFileSync(file, 'utf8')) as Stream
  const relayed = isMaker && values.over ? new RelayedGame(values.over) : null
  const line = relayed ?? new OwnLine(seat.slot, isMaker ? null : stream.frames.map(entries => entries.map((entry): FrameEntry => ('change' in entry ? entry : { slot: entry.slot, bytes: Buffer.from(entry.bytes, 'base64') }))))
  const dump = new XferNetwork(textFile(join(out, `${seat.name}.txt`)), values.detail, Number(values.every))
  const mad = new Dice(seed + 99)
  const changes = values.change.split(',').filter(Boolean).map(text => {
    const [slot, change, frame] = text.split(':')
    return { slot: Number(slot), change: change as FrameChange['change'], frame: Number(frame) }
  })
  const isGone = (slot: number): boolean => changes.some(({ slot: other, change, frame }) => other === slot && (change === 'left' || change === 'lost' || change === 'allies') && G.TheGameLogic!.getFrame() > frame)
  let people: Person[] = []
  let said = 0, tried = 0
  const cheater = new Dice(seed + 55)
  const talk = peopleSay(slots, new Dice(seed + 77), (slot, bytes) => {
    said++
    line.say({ slot, bytes })
  }, isGone)
  const speak = (): void => {
    for (const { slot, change, frame } of changes) if (G.TheGameLogic!.getFrame() === frame) line.say({ slot, change })
    people = talk()
    const world = worldNow()
    for (const [slot, [kind]] of slots.entries()) {
      if (!kind!.startsWith('H') || isGone(slot) || !mad.chance(Number(values.nonsense))) continue
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!
      const order = nonsense(player, mad, world)
      if (order.getType() === GameMessage_Type.MSG_SELF_DESTRUCT || order.getType() === GameMessage_Type.MSG_SELL) continue // Or soon nothing would be left.
      const bytes = orderToBytes(order)
      if (bytes) line.say({ slot, bytes })
    }
    for (const [slot, [kind]] of slots.entries()) {
      if (!kind!.startsWith('H') || isGone(slot) || !cheater.chance(Number(values.cheat))) continue
      for (const order of cheat(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!, cheater, world)) {
        const bytes = orderToBytes(order)
        if (!bytes) continue
        tried++
        line.say({ slot, bytes })
      }
    }
  }
  try {
    if (line instanceof OwnLine) play(stream.settings, line, dump, isMaker ? speak : () => {}, seat.client ? new Hands(seat.client) : null)
    else line.play(gameOf(stream.settings), dump, speak)
  } finally {
    dump.finish()
    G.TheRecorder!.stopRecording()
    writeFileSync(join(out, `${seat.name}.rep`), XferDisk.files.get(recordingOf(G.TheRecorder!.getLastReplayFileName()))!)
    if (isMaker) writeFileSync(file, JSON.stringify({ settings: stream.settings, frames: line.frames.map(entries => entries.map(entry => 'change' in entry ? entry : { slot: entry.slot, bytes: Buffer.from(entry.bytes).toString('base64') })) } satisfies Stream))
  }
  const sums = [...line.sums].map(([, sum]) => sum.toString(16))
  console.log(`${seat.name}: frame ${G.TheGameLogic!.getFrame()}, ${isMaker ? `${said} orders, ` : ''}${sums.length} checksums, the last ${sums.at(-1)}`)
  if (warden) console.log(`  ${tried ? `${tried} orders of a cheater, ` : ''}${warden}`)
  if (relayed) console.log(`  ${relayed}`)
  for (const person of people) console.log(`  ${String(person).slice(0, 300)}`)
}

if (values.seat) sit(JSON.parse(values.seat) as Seat)
else {
  mkdirSync(out, { recursive: true })
  const run = promisify(execFile)
  const sitDown = async (seat: Seat): Promise<void> => {
    const { stdout } = await run(process.execPath, [import.meta.filename, ...process.argv.slice(2), '--out', out, '--seat', JSON.stringify(seat)], { maxBuffer: 1 << 28 }).catch((error: { stdout: string; stderr: string }) => ({ stdout: `${seat.name} FAILED: ${error.stdout}${error.stderr.slice(0, 3000)}` }))
    process.stdout.write(stdout)
    if (/FAILED|DIFFERS/.test(stdout)) process.exitCode = 1
  }
  await sitDown({ name: 'maker', slot: 0 })
  if (process.exitCode) process.exit()
  const seats: Seat[] = [...slots.flatMap(([kind], slot) => (kind!.startsWith('H') ? [{ name: `slot-${slot}`, slot }] : [])), { name: 'watcher', slot: -1 }, { name: 'second', slot: 0, isSecond: true },
    { name: 'client-0', slot: 0, client: 1 }, { name: 'client-watcher', slot: -1, client: 2, isPoor: true }].filter(({ name }) => !values.seats || values.seats.split(',').includes(name))
  const waiting = seats.slice()
  await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => { for (let seat; (seat = waiting.shift());) await sitDown(seat) }))
  seats.push({ name: 'recording', slot: -1, recording: seats[0]!.name })
  await sitDown(seats.at(-1)!)
  for (const { name } of seats) {
    const { stdout } = await run(process.execPath, [join(import.meta.dirname, 'compare.ts'), join(out, 'maker.txt'), join(out, `${name}.txt`)]).catch((error: { stdout: string }) => ({ stdout: error.stdout }))
    console.log(`${name}: ${stdout.trim()}`)
    if (!stdout.includes('the same in all')) process.exitCode = 1
  }
}
