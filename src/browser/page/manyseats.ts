// A room for more than eight, in the worker of the engine: what the page's list of it says (manyroom.ts), and what is chosen there. Up to eight the game's own window has all of that.

import { canStartWith, chooseMapForMany, G, LANPreferences, MAX_SLOTS, PLAYERTEMPLATE_RANDOM, roomForMany, ROWS, StartPressed, toLower } from '../../engine/all.ts'
import { dealt } from '../../net/dealt.ts'
import { type Room, SLOTS, slotsIn } from '../../net/protocol.ts'
import { usualMatch } from '../../rust/match/asked.ts'
import type { Link } from '../link.ts'

export type Level = 'easy' | 'medium' | 'hard' | 'brutal'
export interface Row {
  /** From 0 on */
  place: number
  kind: 'open' | 'closed' | 'player' | 'computer'
  name: string
  /** 0xrrggbb, or null as long as the host's page has not dealt them out */
  color: number | null
  /** The number of his army among those of Choices, -1 for one by chance */
  army: number
  level: string
  team: number
  isReady: boolean
  isHost: boolean
  /** Has a connection. */
  isHere: boolean
  /** Plays another match beside this one, and nobody waits for him. */
  isBeside: boolean
}
export interface Seats {
  rows: Row[]
  /** Of those who watch */
  watching: string[]
  me: number
  isHost: boolean
  /** Nobody plays now, so there is something to choose. */
  isOpen: boolean
  /** The name of the map, where it lies, and how many it has room for */
  map: string
  path: string
  starts: number
  /** How many, or 0 */
  teams: number
  /** Of each at the beginning, what else there is to choose, and whether superweapons are limited */
  cash: number
  cashes: number[]
  isLimited: boolean
  /** When the host means to start, by the clock of the relay's machine */
  startsAt: number | null
  /** Whoever has never chosen a name is asked for it. */
  asksName: boolean
}
/** To the page. Null: no room for so many is open. Another letter has where it is. */
export type ToManyRoom = Seats | null
/** In parts of the picture, from 0 to 1. Null: something else lies there. */
export type Box = { left: number; top: number; right: number; bottom: number } | null
/** What one can choose from, said once. */
export type Armies = [number: number, name: string][]

/** From the page */
export type Wish =
  | { kind: 'name'; name: string } | { kind: 'army'; army: number }
  /** To an open slot, or null: to those who watch */
  | { kind: 'sit'; place: number | null }
  | { kind: 'count'; count: number } | { kind: 'map' } | { kind: 'fill'; level: Level | null } | { kind: 'slot'; place: number; becomes: 'open' | 'closed' | Level }
  | { kind: 'teams'; teams: number } | { kind: 'cash'; cash: number } | { kind: 'limit'; is: boolean } | { kind: 'starts'; at: number | null } | { kind: 'start without' }

/** As the game's own list of them has them, one of each side. */
function armies(): Armies {
  const store = G.ThePlayerTemplateStore!, game = G.TheLAN!.GetMyGame(), seen = new Set<string>(), all: Armies = [[PLAYERTEMPLATE_RANDOM, G.TheGameText!.fetch('GUI:Random')]]
  for (let i = 0; i < store.getPlayerTemplateCount(); ++i) {
    const side = store.getNthPlayerTemplate(i)!.getSide()
    if (!canStartWith(game, i) || seen.has(side)) continue
    seen.add(side)
    all.push([i, G.TheGameText!.fetch(`SIDE:${side}`)])
  }
  return all
}

/** Milliseconds that somebody has nothing to do before the battle behind the list is loaded, and that the picture stands still for it at most */
const CALM = 2000, LOADS = 30_000
/** Whether he has nothing to do but wait. Not while a match runs or is counted in: whoever watches may be in it in the next moment, and the battle would be loaded in front of his match, or in its place. */
export const onlyWaits = ({ phase, values, seats, host, me }: Room): boolean => phase === 'room' && !values.get('timer') && (me === host || me >= SLOTS || seats[me]!.isReady)

export class ManySeats {
  /** Whoever waits in a room for many does so for half an hour. So the battle behind the menu goes on there, which a page that comes by a link leaves out at first to be there sooner. */
  hasBattle = false
  private waitsSince = Infinity
  private stillSince: number | null = null
  /** The frame of the battle behind the menu up to which its ground is known to be seen. -1: none of it */
  private lit = -1
  private readonly link: Link
  private room: Room | null = null
  private box = ''
  private hasArmies = false
  private hasAsked = false

  constructor(link: Link) {
    this.link = link
    link.on<Wish>('many room', wish => this.hear(wish))
  }

  /** In each round. `isCrew`: the window of the room is made for those who lead one army (crewseat.ts). */
  tell(isCrew: boolean): void {
    this.light()
    const lan = G.TheLAN, isMany = MAX_SLOTS > ROWS && (lan?.isMany() ?? false)
    const room = isMany ? lan!.getRoom() : null
    if (!isCrew) this.place(lan && MAX_SLOTS > ROWS ? roomForMany(room ? slotsIn(room) : 0) : null, isMany)
    if (room === this.room) return
    this.room = room
    if (room && !this.hasArmies) this.link.send('many armies', armies())
    this.hasArmies ||= room !== null
    this.link.send('many seats', room && this.seatsOf(room))
  }
  /** Another box lies over the room, such as one with a question, when it is the only one that hears. */
  private place(corners: ReturnType<typeof roomForMany>, isMany: boolean): void {
    const isFree = corners !== null && isMany && G.TheWindowManager!.m_modalHead === null
    const width = G.TheDisplay!.getWidth(), height = G.TheDisplay!.getHeight()
    const box: Box = isFree ? { left: corners.left / width, top: corners.top / height, right: corners.right / width, bottom: corners.bottom / height } : null
    if (box) this.showBattle()
    const text = JSON.stringify(box)
    if (text === this.box) return
    this.box = text
    this.link.send('many box', box)
  }
  /** It takes the page some seconds, in which no button answers: so only when he has nothing to do but wait, and the picture of before stays. */
  private showBattle(): void {
    const now = performance.now()
    this.waitsSince = onlyWaits(G.TheLAN!.getRoom()!) ? Math.min(this.waitsSince, now) : Infinity
    if (!this.hasBattle || now - this.waitsSince < CALM) return
    this.hasBattle = false
    this.stillSince = now
    this.link.send('still', true)
    G.TheWritableGlobalData!.m_shellMapOn = true
    G.TheShell!.showShellMap(true)
  }
  /** A page for many keeps of the fog what one alone sees (COLUMNS in src/engine/partitionmanager.ts), and behind the menu several look and look away: the ground would be black. */
  private light(): void {
    const logic = G.TheGameLogic!, frame = MAX_SLOTS > ROWS && logic.isInShellGame() && !logic.m_startNewGame ? logic.getFrame() : -1
    if (frame > 1 && (this.lit < 0 || frame < this.lit)) {
      G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
      G.ThePartitionManager!.refreshShroudForLocalPlayer()
    }
    this.lit = frame > 1 ? frame : -1
    if (this.stillSince === null || (this.lit < 4 && performance.now() - this.stillSince < LOADS)) return
    this.stillSince = null
    this.link.send('still', false)
  }
  private seatsOf(room: Room): Seats {
    const { seats, values, host, me, phase } = room, deal = dealt(slotsIn(room), values), settings = G.TheMultiplayerSettings!
    const map = G.TheMapCache!.findMap(G.TheLAN!.GetMyGame().getMap())
    const asksName = !this.hasAsked && new LANPreferences().get('UserName') === undefined
    this.hasAsked = true
    return {
      me, isHost: me === host, isOpen: phase === 'room', map: map?.m_displayName ?? '', path: toLower(G.TheLAN!.GetMyGame().getMap()), starts: map?.m_numStarts ?? 0, teams: G.TheLAN!.teams(), startsAt: G.TheLAN!.startTime(), asksName,
      cash: G.TheLAN!.GetMyGame().getStartingCash().countMoney(), cashes: settings.getStartingMoneyList().map(money => money.countMoney()), isLimited: G.TheLAN!.GetMyGame().getSuperweaponRestriction() > 0, watching: seats.filter(({ place }) => place >= SLOTS).map(({ name }) => name),
      rows: seats.filter(({ place }) => place < SLOTS).map(({ place, kind, name, isReady, isHere, isBeside, values }) => {
        const { color, team } = deal!(place)
        return {
          place, kind, name, color: color < 0 ? null : (settings.getColor(color)?.getColor() ?? 0) & 0xffffff, army: Number(values.get('side') ?? PLAYERTEMPLATE_RANDOM), level: values.get('level') ?? 'easy', team, isReady, isHost: place === host, isHere, isBeside,
        }
      }),
    }
  }

  private hear(wish: Wish): void {
    const lan = G.TheLAN, room = lan?.getRoom()
    if (!lan || !room || room.phase !== 'room') return
    switch (wish.kind) {
      case 'name': return lan.RequestNameChange(wish.name)
      case 'army': return room.me < SLOTS ? lan.RequestChoice(room.me, 'side', wish.army) : undefined
      case 'sit': return wish.place === null ? lan.RequestWatch() : lan.RequestSlot(wish.place)
      case 'count': return this.resize(wish.count)
      case 'map': return chooseMapForMany()
      case 'fill': return wish.level ? lan.RequestFill('computer', wish.level) : lan.RequestFill('open')
      case 'slot': return this.change(room, wish.place, wish.becomes)
      case 'teams': return lan.RequestTeams(wish.teams)
      case 'cash': return lan.RequestGameSetting('cash', wish.cash)
      case 'limit': return lan.RequestGameSetting('limit', wish.is ? 1 : 0)
      case 'starts': return lan.RequestStartTime(wish.at)
      case 'start without': return StartPressed(true)
    }
  }
  private change({ seats }: Room, place: number, becomes: 'open' | 'closed' | Level): void {
    const isComputer = becomes !== 'open' && becomes !== 'closed', tell = G.TheLAN!.m_lobby.tell.bind(G.TheLAN!.m_lobby)
    if (seats[place]!.kind !== (isComputer ? 'computer' : becomes)) tell({ kind: 'slot', slot: place, becomes: isComputer ? 'computer' : becomes })
    if (isComputer) tell({ kind: 'set', place, name: 'level', value: becomes })
  }
  /** Where the map has no room for so many it is one of ours that has. */
  private resize(count: number): void {
    const lan = G.TheLAN!, maps = G.TheMapCache!
    let map = lan.GetMyGame().getMap()
    if ((maps.findMap(map)?.m_numStarts ?? 0) < count) {
      const { map: name } = usualMatch(count)
      map = toLower(`${maps.getMapDir()}\\${name}\\${name}.${maps.getMapExtension()}`)
    }
    lan.RequestMap(map, count)
  }
}
