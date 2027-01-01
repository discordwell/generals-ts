// A room in which all lead one army through a mission, in the worker of the engine: what the page's list of it says (crewroom.ts), and what is chosen there. docs/together.md

import { type CrewMission, CREW_SEATS, G, roomForMany, RULES_LARGE_BATTLES, RULES_ORIGINAL, toLower } from '../../engine/all.ts'
import { type Room, SLOTS } from '../../net/protocol.ts'
import type { Link } from '../link.ts'
import type { Box } from './manyseats.ts'

export interface CrewRow {
  place: number
  isOpen: boolean
  name: string
  /** 0xrrggbb: his mouse and his choice have it in the game. */
  color: number
  isReady: boolean
  isHost: boolean
  isHere: boolean
  /** What he does, in the host's words */
  part: string
}
/** `id` as the files of the game call it. */
export interface Named { id: string; name: string }
export interface Campaigns { id: string; name: string; isChallenge: boolean; missions: Named[] }
export interface CrewNow {
  me: number
  isHost: boolean
  /** Between two missions. */
  isOpen: boolean
  mission: Pick<CrewMission, 'campaign' | 'mission' | 'difficulty'>
  isOptimized: boolean
  rows: CrewRow[]
}
/** To the page. `mayBegin`: he is the host of a room, and can have one. */
export interface ToCrewRoom { now: CrewNow | null; mayBegin: boolean }
/** From the page. `mission` null: a match as ever, and '' for the last one that was played, or the first. */
export type CrewWish = { kind: 'mission'; mission: Pick<CrewMission, 'campaign' | 'mission' | 'difficulty'> | '' | null } | { kind: 'rules'; isOptimized: boolean } | { kind: 'part'; place: number; words: string } | { kind: 'sit'; place: number }

const TITLES: ReadonlyMap<string, string> = new Map([['usa', 'USA'], ['china', 'China'], ['gla', 'GLA'], ['training', 'Training']])

/** Those that the menus have: the campaigns, and a ladder for each general of the Challenge. */
function campaigns(): Campaigns[] {
  const fetch = (label: string): string => (label === '' ? '' : G.TheGameText!.fetch(label)), all: Campaigns[] = []
  const has = (map: string): boolean => map !== '' && (G.TheMapCache!.findMap(toLower(map)) !== null || G.TheFileSystem!.doesFileExist(map))
  for (const campaign of G.TheCampaignManager!.m_campaignList) {
    const isChallenge = campaign.m_isChallengeCampaign, general = isChallenge ? G.TheChallengeGenerals?.getPlayerGeneralByCampaignName(campaign.m_name) : null, title = TITLES.get(campaign.m_name)
    if (!title && !general) continue
    const missions: Named[] = []
    // In the order in which one leads to the next: the file has them in any.
    for (let mission = campaign.getNextMission(null); mission && missions.length < 20; mission = campaign.getNextMission(mission)) {
      if (has(mission.m_mapName)) missions.push({ id: mission.m_name, name: [`${missions.length + 1}`, fetch(mission.m_generalName) || fetch(mission.m_locationNameLabel)].filter(Boolean).join(': ') })
    }
    if (missions.length > 0) all.push({ id: campaign.m_name, name: title ?? fetch(general!.getBioName()), isChallenge, missions })
  }
  return all
}

export class CrewSeat {
  private readonly link: Link
  private told = ''
  private box = ''
  private hasCampaigns = false

  constructor(link: Link) {
    this.link = link
    link.on<CrewWish>('crew wish', wish => this.hear(wish))
  }

  /** In each round. Whether the room is one. */
  tell(): boolean {
    const lan = G.TheLAN, room = lan?.getRoom() ?? null, isCrew = room !== null && lan!.isCrew()
    const mayBegin = room !== null && !isCrew && room.me === room.host && room.phase === 'room' && !room.main && !room.battle && !lan!.isMany() && !lan!.GetMyGame().isGameInProgress()
    if (isCrew || mayBegin) this.sayCampaigns()
    if (isCrew || this.box !== '') this.place(isCrew)
    const text = JSON.stringify({ now: isCrew ? this.nowOf(room) : null, mayBegin } satisfies ToCrewRoom)
    if (text !== this.told) this.link.send('crew', JSON.parse(text))
    this.told = text
    return isCrew
  }
  private sayCampaigns(): void {
    if (this.hasCampaigns) return
    this.hasCampaigns = true
    this.link.send('crew campaigns', campaigns())
  }
  private place(isCrew: boolean): void {
    const corners = roomForMany(isCrew ? CREW_SEATS : 0), isFree = isCrew && corners !== null && G.TheWindowManager!.m_modalHead === null
    const width = G.TheDisplay!.getWidth(), height = G.TheDisplay!.getHeight()
    const box: Box = isFree ? { left: corners.left / width, top: corners.top / height, right: corners.right / width, bottom: corners.bottom / height } : null, text = JSON.stringify(box)
    if (text !== this.box) this.link.send('crew box', box)
    this.box = isCrew ? text : ''
  }
  private nowOf({ seats, me, host, phase }: Room): CrewNow {
    const lan = G.TheLAN!, { campaign, mission, difficulty } = lan.crew()!, parts = lan.parts()
    return {
      me, isHost: me === host, isOpen: phase === 'room', mission: { campaign, mission, difficulty }, isOptimized: lan.getRoom()!.values.get('rules') === String(RULES_LARGE_BATTLES),
      rows: seats.filter(({ place, kind }) => place < SLOTS && (kind === 'player' || (kind === 'open' && place < CREW_SEATS))).map(({ place, kind, name, isReady, isHere }) => ({
        place, isOpen: kind === 'open', name, color: lan.colorIn(place), isReady, isHost: place === host, isHere, part: parts[place] ?? '',
      })),
    }
  }

  private hear(wish: CrewWish): void {
    const lan = G.TheLAN, room = lan?.getRoom()
    if (!lan || !room) return
    if (wish.kind === 'part') return room.me === room.host ? lan.RequestPart(wish.place, wish.words) : undefined
    if (room.phase !== 'room') return
    if (wish.kind === 'sit') return lan.RequestSlot(wish.place)
    if (room.me !== room.host) return
    if (wish.kind === 'rules') return lan.isCrew() ? lan.RequestCrew(lan.crew(), wish.isOptimized ? RULES_LARGE_BATTLES : RULES_ORIGINAL) : undefined
    if (wish.mission === null) return lan.RequestCrew(null)
    if (wish.mission !== '') return lan.RequestCrew({ ...wish.mission, rankPoints: 0 })
    const [first] = campaigns()
    const last = lan.lastCrew() ?? (first && { campaign: first.id, mission: first.missions[0]!.id, difficulty: 1, rankPoints: 0 })
    if (last) lan.RequestCrew(last)
  }
}
