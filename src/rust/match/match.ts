// A match of many armies that the address of the page has asked for (asked.ts). This part is in the worker of the engine: it begins the game as the menu does, and looks after the camera, the numbers and what the list says (list.ts, in the page). The game itself knows nothing of it.

import type { Link } from '../../browser/link.ts'
import { startSkirmish } from '../../browser/page/skirmish.ts'
import { canStartWith, ControlBarObserverFile, Coord3D, DiplomacyFile, G, GWS_ENTRY_FIELD, KindOfType, type ObjectID, ObjectShroudStatus, RULES_LARGE_BATTLES, SkirmishGameInfo, teamsOfMap, toLower, WideCharStringToMultiByte } from '../../engine/all.ts'
import { colourEach } from '../../engine/manycolours.ts'
import type { Row } from '../../warmap/person.ts'
import { type Line, type Spot, Story } from '../../warmap/story.ts'
import type { RustLogic } from '../logic.ts'
import type { Asked } from './asked.ts'
import { Camera } from './camera.ts'
import type { Fight, Place } from './director.ts'
import { Signs } from './signs.ts'
import { LONGER, type Needed, STEP } from './strength.ts'
import { type Member, type Standing, Tally } from './tally.ts'

/** To the page, every second */
export interface ToList { standings: Standing[]; isWatching: boolean; isFollowing: boolean; /** The game's own window of the players lies there, or the page's buttons beside the Escape menu. */ isCovered: boolean; /** What he presses are letters now, in the chat or for the name of a saved game. */ isTyping: boolean; frame: number; /** For whoever watches: where most fight */ fights: readonly Fight[]; /** And what goes on */ line: Line | null }
/** To the menu of the next game (offer.ts) */
export interface ToOffer extends Needed { armies: number }
/** From there: the camera goes back to where most fight, to the base of this number, or to this place. */
export interface FromList { look: number | Place | null }

const CASH = 10000
/** So many frames at thirty a second are ten seconds. */
const LOOKS = 300
const pathOfMap = (folder: string): string => toLower(`${G.TheMapCache!.getMapDir()}\\${folder}\\${folder}.${G.TheMapCache!.getMapExtension()}`)
/** Without the signs that part the words of a slot */
const nameInSlot = (name: string): string => WideCharStringToMultiByte(name.replace(/[,:;=]/g, ' ').trim() || 'Player')
/** The list lies where the page has its buttons while the Escape menu is open, and took their clicks: whoever hosted so many could neither end the match nor remove anybody. */
export function isListCovered(): boolean {
  const window = DiplomacyFile.theWindow
  return (window !== null && !window.winIsHidden()) || G.TheInGameUI!.isQuitMenuVisible()
}
/** A part of the picture's width, behind which the list does not reach */
const BESIDE_LIST = 0.23
/** And so for whoever watches, whose list is wider, and who has the line that says what goes on at the upper edge: a part of the height */
const BESIDE_WIDE = 0.3, BELOW_LINE = 0.085

/** Of a seed always the same numbers, from 0 to 1. */
class Chance {
  private state: number
  constructor(seed: number) { this.state = seed }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0
    let it = Math.imul(this.state ^ this.state >>> 15, this.state | 1)
    it ^= it + Math.imul(it ^ it >>> 7, it | 61)
    return ((it ^ it >>> 14) >>> 0) / 2 ** 32
  }
}

/** All armies equally often, and whoever has the same one as far away from each other as can be. `given`: who has chosen his. */
export function dealOut(armies: readonly number[], places: readonly Place[], chance: { next(): number }, given: readonly (number | null)[] = []): number[] {
  const most = Math.ceil(places.length / armies.length), has: (number | null)[] = places.map((_, at) => given[at] ?? null)
  for (const at of places.keys()) {
    if (has[at] !== null) continue
    const far = (army: number): number => {
      const same = places.filter((_, other) => has[other] === army)
      return same.length >= most ? -1 : Math.min(1e6, ...same.map(it => Math.hypot(it.x - places[at]!.x, it.y - places[at]!.y))) * (0.8 + 0.4 * chance.next())
    }
    const room = armies.map(far)
    has[at] = armies[room.indexOf(Math.max(...room))]!
  }
  return has as number[]
}

/** What people fight for and have a word for: bridges, and buildings of the map that help whoever has them. */
function placesOfMap(): Spot[] {
  const places: Spot[] = []
  for (let bridge = G.TheTerrainLogic!.getFirstBridge(); bridge; bridge = bridge.getNext()) {
    const { from, to } = bridge.peekBridgeInfo()
    places.push({ what: 'bridge', x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })
  }
  for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
    const { x, y } = thing.getPosition()!
    if (thing.isKindOf(KindOfType.KINDOF_TECH_BUILDING)) places.push({ what: 'tech', x, y })
  }
  return places
}

export class Match {
  private readonly link: Link
  private readonly logic: RustLogic
  private readonly count: number
  private tally: Tally | null = null
  private camera: Camera | null = null
  private counted = 0

  /** In the place of the menu. */
  static begin({ count, map, seed, me, army, level, teams, menu }: Asked, link: Link, logic: RustLogic): Match {
    const found = G.TheMapCache!.findMap(pathOfMap(map))
    if (!found) throw new Error(`There is no map ${map}.`)
    const places = Array.from({ length: Math.min(count, found.m_numPlayers) }, (_, at) => found.m_waypoints.get(`Player_${at + 1}_Start`)!), all = G.TheMultiplayerSettings!
    // Both engines have these 64 in a game of more than eight (src/engine/manycolours.ts).
    if (places.length > 8) all.addColorsForMany()
    const colours = colourEach(places, Array.from({ length: all.getNumColors() }, (_, at) => all.getColor(at)!.getColor() & 0xffffff), places.map((_, at) => (at === me - 1 && menu && menu.color >= 0 ? menu.color : null)))
    // An easy one has its few buildings after three minutes, and then only saves money.
    const chance = new Chance(seed), levels = places.map(() => (level !== '' ? level[0]!.toUpperCase() : chance.next() < 0.5 ? 'M' : 'H'))
    const templates = G.ThePlayerTemplateStore!, armies = Array.from({ length: templates.getPlayerTemplateCount() }, (_, at) => at).filter(at => canStartWith(G.TheSkirmishGameInfo ??= new SkirmishGameInfo(), at))
    const chosen = armies.find(at => templates.getNthPlayerTemplate(at)!.getName().toLowerCase() === `faction${army}`.toLowerCase())
    const dealt = dealOut(armies, places, chance, chosen === undefined ? [] : places.map((_, at) => (at === me - 1 ? chosen : null)))
    const sides = teams > 1 ? teamsOfMap(pathOfMap(map), teams) : []
    startSkirmish({
      map, seed, cash: CASH, speed: 30, rules: RULES_LARGE_BATTLES, ...menu,
      slots: places.map((_, at) => (at === me - 1 ? `H${nameInSlot(menu?.name ?? '')},0,0,TT,${colours[at]},${dealt[at]},${at},${sides[at] ?? -1},1` : `C${levels[at]},${colours[at]},${dealt[at]},${at},${sides[at] ?? -1}`)).join(':'),
    })
    return new Match(places.length, link, logic)
  }

  /** Beside a match that another machine plays, and that this page only shows (src/guest). `names`: of the people in it, by their slots. `rowOf`: what that machine says of a player to whoever watches. */
  static beside(count: number, names: ReadonlyMap<number, string>, link: Link, logic: RustLogic, rowOf?: (player: number) => Row | null): Match {
    return new Match(count, link, logic, names, rowOf)
  }
  /** It is over, and so are its list and its numbers. */
  end(): void {
    this.rest()
    this.hasEnded = true
  }
  /** This game is over. When the page loads it again, or one of as many, all begins anew. */
  private rest(): void {
    if (!this.tally) return
    this.signs?.end()
    this.camera?.end()
    this.giveBack()
    Reflect.deleteProperty(G.TheControlBar!, 'populateObserverList')
    this.logic.onFight = this.logic.onLaunch = this.logic.onHit = null
    this.tally = this.camera = this.signs = this.story = null
    this.attacks.clear()
    this.known.clear()
    this.link.send('match', { standings: [], isWatching: false, isFollowing: false, isCovered: false, isTyping: false, frame: 0, fights: [], line: null } satisfies ToList)
  }
  /** Whether what runs now is a game of so many, and not the next one from the menu */
  private isOurs(): boolean {
    const logic = G.TheGameLogic!
    if (this.hasEnded || logic.isLoadingMap() || logic.getFrame() < 2) return false
    return this.names ? logic.isInGame() && !logic.isInShellGame() : logic.isInSkirmishGame() && G.TheGameInfo?.getNumPlayers() === this.count
  }
  /** What the steps have taken since this frame, in milliseconds of steps of which there are thirty a second, and how much of the time that was in the worst ten seconds */
  private needed = { ms: 0, from: 0, worst: 0 }
  /** Behind each step of the rules in this page: so many milliseconds. It says what such a match needs here, for the next time (strength.ts). */
  took(ms: number): void {
    if (this.names || !this.tally) return
    const frame = G.TheGameLogic!.getFrame(), { from } = this.needed
    this.needed.ms += this.logic.steps === 60 ? ms * LONGER / 2 : ms
    if (frame < from) this.needed = { ms: 0, from: frame, worst: 0 }
    if (frame < from + LOOKS) return
    const worst = Math.max(this.needed.worst, this.needed.ms / ((frame - from) * STEP))
    this.needed = { ms: 0, from: frame, worst }
    this.link.send('match needs', { armies: this.count, load: worst, minutes: frame / 1800 } satisfies ToOffer)
  }
  private frame = 0
  /** What belongs to the game's own windows */
  private giveBack = (): void => {}
  private hasEnded = false
  private isCovered = false
  private isTyping = false
  /** At how many the camera had been when they were counted last: the bar and the list say at once who is in the picture. */
  private places = 0
  private signs: Signs | null = null
  /** Of whoever watches */
  private story: Story | null = null
  private strikes: (Place & { by: number })[] = []
  /** Null: this page has begun it itself. */
  private readonly names: Map<number, string> | null
  private readonly rowOf: ((player: number) => Row | null) | undefined

  private constructor(count: number, link: Link, logic: RustLogic, names: ReadonlyMap<number, string> | null = null, rowOf?: (player: number) => Row | null) {
    this.count = count
    this.rowOf = rowOf
    this.link = link
    this.logic = logic
    this.names = names && new Map(names)
    link.on<FromList>('match', ({ look }) => {
      if (look !== null && typeof look === 'object') {
        this.camera?.show(look)
        this.counted = 0
        return
      }
      const member = this.tally?.members.find(it => it.number === look)
      const place = member && this.placeOf(member)
      if (place && this.camera) {
        this.camera.show(place)
        this.showInBar(member)
      } else if (place) G.TheTacticalView!.lookAt(new Coord3D(place.x, place.y, 0))
      else if (!member) this.camera?.follow()
      this.counted = 0
    })
  }

  /** Somebody has another name from now on. */
  rename(slot: number, name: string): void {
    this.names?.set(slot, name)
    const member = this.tally?.members.find(it => it.number === slot + 1)
    if (member) member.army = name
  }

  /** Before each picture, and between two of them */
  step(): void {
    const logic = G.TheGameLogic!
    // Within one round a saved game may have been loaded.
    const isOurs = this.isOurs(), isAnother = logic.getFrame() < this.frame
    this.frame = logic.getFrame()
    if (!isOurs || isAnother) this.rest()
    if (!isOurs) return
    if (!this.tally) this.start()
    // Who plays looks where he likes. Who is out watches the others.
    if (!this.camera && !this.tally!.me) this.watch()
    this.camera?.step()
    const now = performance.now(), isCovered = isListCovered(), isTyping = ((G.TheWindowManager!.winGetFocus()?.winGetStyle() ?? 0) & GWS_ENTRY_FIELD) !== 0, places = this.camera?.places ?? 0
    if (now - this.counted < 1000 && isCovered === this.isCovered && isTyping === this.isTyping && places === this.places) return
    this.isCovered = isCovered
    this.isTyping = isTyping
    this.places = places
    this.counted = now
    this.tally!.count()
    this.look(now)
    this.camera?.crowd(this.tally!.stands)
    this.camera?.lookForFights()
    const standings = this.tally!.standings(), fights = this.camera?.fights ?? []
    const line = this.story?.hear({ at: logic.getFrame() / 30, persons: standings, fights, stands: this.tally!.stands, strikes: this.strikes.splice(0) }) ?? null
    this.link.send('match', { standings, isWatching: this.camera !== null, isFollowing: this.camera?.isPlayers === false, isCovered, isTyping, frame: logic.getFrame(), fights, line } satisfies ToList)
  }

  /** What the game's own bar has for whoever watches: the numbers of one player. It is the one of whom most is in the picture. */
  private showInBar({ player }: Member): void {
    const bar = G.TheControlBar!
    if (bar.getObserverLookAtPlayer() === player) return
    bar.setObserverLookAtPlayer(player)
    ControlBarObserverFile.ObserverPlayerInfoWindow?.winHide(false)
    bar.populateObserverInfoWindow()
  }

  /** Once a second: who is in the picture, and, for somebody who plays, where he has seen whose base and who attacks him. */
  private look(now: number): void {
    const { members, me } = this.tally!
    if (!me) {
      const most = members.reduce((most, it) => (it.near > most.near ? it : most))
      if (most.near > 0) this.showInBar(most)
    }
    for (const it of members) {
      it.isAttacking = now - (this.attacks.get(it) ?? -Infinity) < 20000
      const sign = G.TheGameLogic!.findObjectByID(it.sign as ObjectID)
      if (!me) continue
      if (sign && sign.getShroudedStatus(me.player.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) this.known.set(it, { x: it.x, y: it.y })
    }
  }
  /** When each of the others has hit something of the player's last */
  private readonly attacks = new Map<Member, number>()
  /** Where the player has seen the base of each */
  private readonly known = new Map<Member, { x: number; y: number }>()
  private placeOf(member: Member): { x: number; y: number } | null {
    return !this.tally!.me || member.isMine ? member : this.known.get(member) ?? null
  }

  private start(): void {
    const tally = (this.tally = new Tally(this.count, this.names, this.rowOf)), signs = (this.signs = new Signs(tally, member => this.placeOf(member)))
    // The game says in the upper left corner who has been defeated, and there the list lies.
    const { m_messagePosition } = G.TheInGameUI!, { x, y } = m_messagePosition
    m_messagePosition.x = Math.max(x, Math.round(BESIDE_LIST * G.TheDisplay!.getWidth()))
    this.giveBack = () => void Object.assign(m_messagePosition, { x, y })
    // Some shoot thirty times a second and others once: it is how many fight that counts.
    const shot = new Map<number, number>()
    this.logic.onFight = (at, who) => {
      const now = performance.now()
      if (who === 0) return this.camera?.see(at, 3)
      if (now - (shot.get(who) ?? -Infinity) < 1000) return
      if (shot.size > 20000) shot.clear()
      shot.set(who, now)
      this.camera?.see(at, 1)
    }
    this.logic.onLaunch = (at, player) => {
      this.camera?.launch(at)
      const by = tally.of(player)
      if (by) this.strikes.push({ by: by.number, x: at.x, y: at.y })
    }
    this.logic.onHit = (victim, source, player) => {
      const me = tally.me, by = tally.of(player), whose = by && this.story && tally.of(victim.getControllingPlayer())
      if (whose && whose !== by) this.story!.hit(by.number, whose.number, G.TheGameLogic!.getFrame() / 30)
      if (!me || !by || by === me || victim.getControllingPlayer() !== me.player) return
      this.attacks.set(by, performance.now())
      signs.attacks(source)
    }
  }

  private watch(): void {
    const tally = this.tally!, { m_messagePosition } = G.TheInGameUI!
    Object.assign(m_messagePosition, { x: Math.max(m_messagePosition.x, Math.round(BESIDE_WIDE * G.TheDisplay!.getWidth())), y: Math.max(m_messagePosition.y, Math.round(BELOW_LINE * G.TheDisplay!.getHeight())) })
    this.story = new Story(placesOfMap())
    this.strikes = []
    // While nobody fights it goes from base to base: to where most is being built, of those that it has not seen lately to one that is near.
    const visited = new Map<Member, number>()
    let round = 0, last: Member | null = null
    const visit = (): Member | null => {
      const worth = (it: Member): number => it.sites + 3 / (1 + (last ? Math.hypot(it.x - last.x, it.y - last.y) : 0) / 1500) - 2 * Math.max(0, 8 - round + (visited.get(it) ?? -Infinity))
      const next = tally.alive.reduce<Member | null>((best, it) => (it !== last && (!best || worth(it) > worth(best)) ? it : best), null)
      if (next) visited.set(next, ++round)
      return (last = next)
    }
    // It has room for eight. The list beside the picture (list.ts) takes its place.
    G.TheControlBar!.populateObserverList = () => {}
    ControlBarObserverFile.ObserverPlayerListWindow?.winHide(true)
    this.camera = new Camera(visit, () => void (this.counted = 0))
  }
}
