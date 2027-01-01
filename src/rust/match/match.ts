// A match of many armies that the address of the page has asked for (asked.ts). This part is in the worker of the engine: it begins the game as the menu does, and looks after the camera, the numbers and what the list says (list.ts, in the page). The game itself knows nothing of it.

import type { Link } from '../../browser/link.ts'
import { startSkirmish } from '../../browser/page/skirmish.ts'
import { ControlBarObserverFile, Coord3D, G, type ObjectID, ObjectShroudStatus, RULES_LARGE_BATTLES, toLower } from '../../engine/all.ts'
import { colourEach } from '../../engine/manycolours.ts'
import type { RustLogic } from '../logic.ts'
import type { Asked } from './asked.ts'
import { Camera } from './camera.ts'
import { Signs } from './signs.ts'
import { type Member, type Standing, Tally } from './tally.ts'

/** To the page, when something of it is another than before */
export interface ToList { standings: Standing[]; isWatching: boolean; isFollowing: boolean; frame: number }
/** From there: the camera goes back to where most fight, or to the base of this number. */
export interface FromList { look: number | null }

const CASH = 10000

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

export class Match {
  private readonly link: Link
  private readonly logic: RustLogic
  private readonly count: number
  private tally: Tally | null = null
  private camera: Camera | null = null
  private counted = 0
  private told = ''

  /** In the place of the menu. */
  static begin({ count, map, seed, me, army }: Asked, link: Link, logic: RustLogic): Match {
    const found = G.TheMapCache!.findMap(toLower(`${G.TheMapCache!.getMapDir()}\\${map}\\${map}.${G.TheMapCache!.getMapExtension()}`))
    if (!found) throw new Error(`There is no map ${map}.`)
    const places = Array.from({ length: Math.min(count, found.m_numPlayers) }, (_, at) => found.m_waypoints.get(`Player_${at + 1}_Start`)!), all = G.TheMultiplayerSettings!
    // Both engines have these 64 in a game of more than eight (src/engine/manycolours.ts).
    if (places.length > 8) all.addColorsForMany()
    const colours = colourEach(places, Array.from({ length: all.getNumColors() }, (_, at) => all.getColor(at)!.getColor() & 0xffffff))
    // An easy one has its few buildings after three minutes, and then only saves money.
    const chance = new Chance(seed), levels = places.map(() => (chance.next() < 0.5 ? 'M' : 'H'))
    const templates = G.ThePlayerTemplateStore!, chosen = Array.from({ length: templates.getPlayerTemplateCount() }, (_, at) => templates.getNthPlayerTemplate(at)!).findIndex(it => it.isPlayableSide() && it.getName().toLowerCase() === `faction${army}`.toLowerCase())
    startSkirmish({ map, seed, slots: places.map((_, at) => (at === me - 1 ? `HPlayer,0,0,TT,${colours[at]},${chosen},${at},-1,1` : `C${levels[at]},${colours[at]},-1,${at},-1`)).join(':'), cash: CASH, speed: 30, rules: RULES_LARGE_BATTLES })
    return new Match(places.length, link, logic)
  }

  private constructor(count: number, link: Link, logic: RustLogic) {
    this.count = count
    this.link = link
    this.logic = logic
    link.on<FromList>('match', ({ look }) => {
      const member = this.tally?.members.find(it => it.number === look)
      const place = member && this.placeOf(member)
      if (place && this.camera) {
        this.camera.show(place.x, place.y)
        this.showInBar(member)
      } else if (place) G.TheTacticalView!.lookAt(new Coord3D(place.x, place.y, 0))
      else if (!member) this.camera?.follow()
      this.told = ''
    })
  }

  /** Before each picture, and between two of them */
  step(): void {
    const logic = G.TheGameLogic!
    if (!logic.isInSkirmishGame() || logic.isLoadingMap() || logic.getFrame() < 2) return
    if (!this.tally) this.start()
    // Who plays looks where he likes. Who is out watches the others.
    if (!this.camera && !this.tally!.me) this.watch()
    this.camera?.step()
    const now = performance.now()
    if (now - this.counted < 1000) return
    this.counted = now
    this.tally!.count()
    this.look(now)
    const told: ToList = { standings: this.tally!.standings(), isWatching: this.camera !== null, isFollowing: this.camera?.isPlayers === false, frame: 0 }, text = JSON.stringify(told)
    if (text === this.told) return
    this.told = text
    this.link.send('match', { ...told, frame: logic.getFrame() })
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
    const tally = (this.tally = new Tally(this.count)), signs = new Signs(tally, member => this.placeOf(member))
    this.logic.onFight = (x, y, shots) => this.camera?.see(x, y, shots)
    this.logic.onHit = (victim, source) => {
      const me = tally.me, by = tally.of(source.getControllingPlayer())
      if (!me || !by || by === me || victim.getControllingPlayer() !== me.player) return
      this.attacks.set(by, performance.now())
      signs.attacks(source)
    }
  }

  private watch(): void {
    const tally = this.tally!
    let last = -1
    // While nobody fights the camera goes from one base to the next one to it.
    const unseen = new Set(tally.members)
    const visit = (): { x: number; y: number } | null => {
      const from = tally.members[last], left = [...unseen].filter(it => it.isAlive), near = (it: { x: number; y: number }): number => (from ? Math.hypot(it.x - from.x, it.y - from.y) : 0)
      const next = left.length > 0 ? left.reduce((best, it) => (near(it) < near(best) ? it : best)) : null
      if (!next) return null
      unseen.delete(next)
      if (unseen.size === 0) for (const it of tally.members) unseen.add(it)
      last = tally.members.indexOf(next)
      return next
    }
    // It has room for eight. The list beside the picture (list.ts) takes its place.
    G.TheControlBar!.populateObserverList = () => {}
    ControlBarObserverFile.ObserverPlayerListWindow?.winHide(true)
    this.camera = new Camera(visit, () => (this.counted = 0))
  }
}
