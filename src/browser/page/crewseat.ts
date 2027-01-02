// A room in which all lead one army through a mission, in the worker of the engine: what the page's list of it says (crewroom.ts), and what is chosen there. docs/together.md

import { type CrewMission, CREW_SEATS, enterRoom, G, LANPreferences, mostArmies, roomForMany, RULES_LARGE_BATTLES, RULES_ORIGINAL, missionsInOrder, titleOfCampaign, toLower } from '../../engine/all.ts'
import { type Room, SLOTS } from '../../net/protocol.ts'
import type { Link } from '../link.ts'
import type { Box } from './manyseats.ts'

export interface CrewRow {
  place: number
  isOpen: boolean
  name: string
  /** 0xrrggbb: his mouse and his choice have it in the game. Null: with an army each they have that of his army, and the map, which gives the first one's, is not known before they play. */
  color: number | null
  /** Which of two he leads, from 0, or null where all lead one. Who sits behind the second leads one with somebody. */
  army: number | null
  isReady: boolean
  isHost: boolean
  isHere: boolean
  /** What he does, in the host's words */
  part: string
}
/** `id` as the files of the game call it. `armies`: so many can have one of their own there. */
/** `about`: what one reads before it */
export interface Named { id: string; name: string; armies: number; about?: string }
export interface Campaigns { id: string; name: string; isChallenge: boolean; missions: Named[] }
/** Of the Generals Challenge: the sides that a second one can lead, by their numbers */
export interface General { side: number; name: string }
/** What the host chooses */
export type Chosen = Pick<CrewMission, 'campaign' | 'mission' | 'difficulty' | 'armies' | 'side'>
export interface CrewNow {
  me: number
  isHost: boolean
  /** Between two missions. */
  isOpen: boolean
  mission: Chosen
  isOptimized: boolean
  /** He has never chosen a name, and is asked for one. */
  asksName: boolean
  rows: CrewRow[]
}
/** To the page. `mayBegin`: he is the host of a room, and can have one. */
export interface ToCrewRoom { now: CrewNow | null; mayBegin: boolean }
/** From the page. `mission` null: a match as ever, and '' for the last one that was played, or the first. */
export type CrewWish = { kind: 'mission'; mission: Chosen | '' | null } | { kind: 'rules'; isOptimized: boolean } | { kind: 'part'; place: number; words: string } | { kind: 'sit'; place: number } | { kind: 'name'; name: string }

/** Those that the menus have: the campaigns, and a ladder for each general of the Challenge. */
function campaigns(): Campaigns[] {
  const fetch = (label: string): string => (label === '' ? '' : G.TheGameText!.fetch(label)), all: Campaigns[] = []
  const has = (map: string): boolean => map !== '' && (G.TheMapCache!.findMap(toLower(map)) !== null || G.TheFileSystem!.doesFileExist(map))
  for (const campaign of G.TheCampaignManager!.m_campaignList) {
    const name = titleOfCampaign(campaign.m_name)
    if (name === '') continue
    const missions = missionsInOrder(campaign).filter(({ m_mapName }) => has(m_mapName)).map(({ m_name, m_mapName, m_generalName, m_locationNameLabel }, i) => ({ id: m_name, name: [`${i + 1}`, fetch(m_generalName) || fetch(m_locationNameLabel)].filter(Boolean).join(': '), armies: mostArmies(m_mapName) }))
    if (missions.length > 0) all.push({ id: campaign.m_name, name, isChallenge: campaign.m_isChallengeCampaign, missions })
  }
  return all
}

/** Those who have a ladder, in the order of the menu */
const generals = (): General[] => (G.TheChallengeGenerals?.getChallengeGenerals() ?? []).filter(it => it.getCampaign() !== '').map(it => ({ side: G.ThePlayerTemplateStore!.getTemplateNumByName(it.getPlayerTemplateName()), name: G.TheGameText!.fetch(it.getBioName()) })).filter(({ side }) => side >= 0)

/** The campaign of the pack that is played now, and '' for none */
interface Own { readonly id: string; forSeveral(): Omit<Campaigns, 'isChallenge'> | null }

export class CrewSeat {
  private readonly link: Link
  private told = ''
  private box = ''
  /** With which one of a pack the page has been told the campaigns. It may come with the room, when the friend is there already. */
  private saidWith: string | null = null
  /** The room that he waits for is for the campaign of his pack. */
  private isInviting = false
  /** Null: no such room */
  private asksName: boolean | null = null

  /** That of the pack of this page (story.ts) */
  private declare readonly own: Own

  constructor(link: Link, own: Own) {
    this.link = link
    this.own = own
    link.on<CrewWish>('crew wish', wish => this.hear(wish))
  }

  /** A room of his own, as NETWORK in the menu makes one, and in it the campaign */
  invite(): void {
    enterRoom('')
    this.isInviting = true
  }
  /** In each round. Whether the room is one. */
  tell(): boolean {
    const lan = G.TheLAN, room = lan?.getRoom() ?? null, isCrew = room !== null && lan!.isCrew()
    const mayBegin = room !== null && !isCrew && room.me === room.host && room.phase === 'room' && !room.main && !room.battle && !lan!.isMany() && !lan!.GetMyGame().isGameInProgress()
    if (isCrew || mayBegin) this.sayCampaigns()
    if (this.isInviting && mayBegin) this.hear({ kind: 'mission', mission: '' })
    this.isInviting &&= lan != null && !mayBegin
    if (isCrew || this.box !== '') this.place(isCrew)
    if (!isCrew) this.asksName = null
    const text = JSON.stringify({ now: isCrew ? this.nowOf(room) : null, mayBegin } satisfies ToCrewRoom)
    if (text !== this.told) this.link.send('crew', JSON.parse(text))
    this.told = text
    return isCrew
  }
  private sayCampaigns(): void {
    if (this.saidWith === this.own.id) return
    this.saidWith = this.own.id
    const own = this.own.forSeveral()
    this.link.send('crew campaigns', [...own && own.missions.length > 0 ? [{ ...own, isChallenge: false }] : [], ...campaigns()])
    this.link.send('crew generals', generals())
  }
  private place(isCrew: boolean): void {
    const corners = roomForMany(isCrew ? CREW_SEATS : 0), isFree = isCrew && corners !== null && G.TheWindowManager!.m_modalHead === null
    const width = G.TheDisplay!.getWidth(), height = G.TheDisplay!.getHeight()
    const box: Box = isFree ? { left: corners.left / width, top: corners.top / height, right: corners.right / width, bottom: corners.bottom / height } : null, text = JSON.stringify(box)
    if (text !== this.box) this.link.send('crew box', box)
    this.box = isCrew ? text : ''
  }
  /** Once in a room, as its own window does (askForName in langameoptionsmenu.ts), which lies below this list. */
  private hasToAsk(): boolean {
    const lan = G.TheLAN!, hasToAsk = !lan.m_hasAskedName && new LANPreferences().get('UserName') === undefined
    lan.m_hasAskedName = true
    return hasToAsk
  }
  private nowOf({ seats, me, host, phase }: Room): CrewNow {
    const lan = G.TheLAN!, { campaign, mission, difficulty, armies, side } = lan.crew()!, parts = lan.parts()
    return {
      me, isHost: me === host, isOpen: phase === 'room', mission: { campaign, mission, difficulty, armies, side }, isOptimized: lan.getRoom()!.values.get('rules') === String(RULES_LARGE_BATTLES),
      asksName: this.asksName ??= this.hasToAsk(),
      rows: seats.filter(({ place, kind }) => place < SLOTS && (kind === 'player' || (kind === 'open' && place < CREW_SEATS))).map(({ place, kind, name, isReady, isHere }) => ({
        place, isOpen: kind === 'open', name, color: armies < 2 ? lan.colorIn(place) : phase === 'room' ? null : G.TheCrew?.armyColor(place) ?? null,
        army: armies < 2 || kind === 'open' ? null : phase === 'room' ? seats.filter(it => it.kind === 'player' && it.place < place).length % armies : G.TheCrew?.armyOf(place) ?? null,
        isReady, isHost: place === host, isHere, part: parts[place] ?? '',
      })),
    }
  }

  private hear(wish: CrewWish): void {
    const lan = G.TheLAN, room = lan?.getRoom()
    if (!lan || !room) return
    if (wish.kind === 'part') return room.me === room.host ? lan.RequestPart(wish.place, wish.words) : undefined
    if (room.phase !== 'room') return
    if (wish.kind === 'sit') return lan.RequestSlot(wish.place)
    if (wish.kind === 'name') return lan.RequestNameChange(wish.name)
    if (room.me !== room.host) return
    if (wish.kind === 'rules') return lan.isCrew() ? lan.RequestCrew(lan.crew(), wish.isOptimized ? RULES_LARGE_BATTLES : RULES_ORIGINAL) : undefined
    if (wish.mission === null) return lan.RequestCrew(null)
    if (wish.mission !== '') return lan.RequestCrew({ ...wish.mission, rankPoints: 0 })
    const all = campaigns(), first = all.find(({ isChallenge, missions }) => !isChallenge && missions.length > 1) ?? all[0] // The training is a campaign of one mission, and stands before them.
    const own = this.own.forSeveral(), [ofPack] = own?.missions ?? []
    // On the page of a pack it is that campaign which one wants to play.
    if (own && ofPack) return lan.RequestCrew({ campaign: own.id, mission: ofPack.id, difficulty: 1, rankPoints: 0, armies: ofPack.armies, side: -1 })
    const last = lan.lastCrew() ?? (first && { campaign: first.id, mission: first.missions[0]!.id, difficulty: 1, rankPoints: 0, armies: 1, side: -1 })
    if (last) lan.RequestCrew(last)
  }
}
