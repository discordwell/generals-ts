// The campaign of a pack in the engine's worker (docs/campaigns.md): an entry in the game's own list of campaigns, whose missions lie as maps in a folder in memory. Where it goes on, what goes along and what stands before a mission is
// said here and shown by the page (storypage.ts). The game itself knows nothing of it but the seams of `Story` in campaignmanager.ts.

import { type Campaign as EngineCampaign, G, GAME_SINGLE_PLAYER, type GameDifficulty, GameMessage_Type, InitRandom, KindOfType, LANRoomFile, type Mission as EngineMission, setOwnPlace, mostArmies, RTS, type Story, toLower } from '../../engine/all.ts'
import { type Along, type Carried, carryInto, MOST_ALONG, NOTHING } from '../../editor/carry.ts'
import { CHANGES, makeWhole, type MapChanges, readChanges, sumOf } from '../../editor/changes.ts'
import type { MapData } from '../../editor/map.ts'
import { besideOf, readMap, writeMap } from '../../editor/mapfile.ts'
import { unpacked } from '../../formats/map.ts'
import { sha256 } from '../../formats/sha256.ts'
import { type Campaign, EARLY, type Ending, type Mission, whereTo } from '../../packs/campaign.ts'
import type { Link } from '../link.ts'
import type { KeptFiles } from '../stored.ts'
import { readMapFolder } from './mapfolder.ts'
import type { PackHere } from './packwork.ts'

type Bytes = Uint8Array<ArrayBuffer>
export type FromStory =
  /** A campaign is there. `files` has the pictures and voices that stand before its missions, by their names in assets/. */
  | { is: 'here'; name: string; author: string; campaign: Campaign; files: ReadonlyMap<string, Bytes> }
  | { is: 'none' }
  /** The menu of the game is what one sees, or no longer. `canInvite`: there are rooms, and it is made for several. */
  | { is: 'menu'; isIn: boolean; canInvite: boolean }
  /** `next` is the mission that comes then, or '' */
  | { is: 'ended'; key: string; ending: Ending; next: string; carried: Carried; difficulty: number }
  /** He goes on from the score, or tries again: this mission is next, and begins when the page says so. */
  | { is: 'before'; key: string }
  | { is: 'failed'; why: string }
export interface BeginStory { key: string; difficulty: number; carried: Carried }

const NAME = 'story'
/** Its name in the game's list: of this pack alone, so a saved game or a room that says it means no other one. */
export const campaignOf = ({ mark }: PackHere): string => `${NAME}_${mark.sum.slice(0, 8)}`
/** In a mission in which each has his own army */
const SECOND = 'Second'

/** A map of the game as somebody has changed it, out of the player's own copy. Throws with a word when that has another one. */
function ofGame(changes: MapChanges): { map: MapData; beside: { name: string; bytes: Uint8Array }[] } {
  const { of: { map: title, sum } } = changes, found = readMapFolder(`${G.TheMapCache!.getMapDir()}\\${title}\\${title}.map`)
  if (!found) throw new Error(`your copy of the game has no map ${title}`)
  const { made, lacks, pieces } = makeWhole(readMap(found.bytes, found.beside, RTS.GENERALS), changes), isSame = sha256(unpacked(found.bytes)) === sum
  if (!made) throw new Error(`your copy of the game has another ${title}: ${lacks} of ${pieces} pieces that were changed are not in it`)
  if (isSame && sumOf(made) !== changes.sum) throw new Error(`the changes of ${title} are broken`)
  return { map: made, beside: found.beside }
}
export class StorySeat implements Story {
  private declare readonly link: Link
  private declare readonly kept: KeptFiles
  /** Flags are where the rules run: here, or in Rust. */
  private declare readonly isFlagSet: (name: string) => boolean
  private here: PackHere | null = null
  private made: EngineCampaign | null = null
  /** '' without one */
  get id(): string { return this.here ? campaignOf(this.here) : '' }
  private hasMaps = false
  private readonly missions = new Map<string, EngineMission>()
  /** The one that is played */
  private key = ''
  private came: Carried = NOTHING
  private ended: { ending: Ending; next: string } | null = null
  /** The game in which that was is no longer there. */
  private isBehind = false
  /** The score screen waits for the page. */
  private waiting: (() => void) | null = null
  private wasInMenu = false
  /** In a room: what is so when the mission that runs is behind them */
  private after: (() => void) | null = null

  constructor(link: Link, kept: KeptFiles, isFlagSet: (name: string) => boolean) {
    this.link = link
    this.kept = kept
    this.isFlagSet = isFlagSet
  }
  private tell(words: FromStory): void { this.link.send('story', words) }
  private get campaign(): Campaign { return this.here!.pack.campaign! }

  /** The pack that is played now */
  take(here: PackHere | null): void {
    if (here === this.here) return
    this.here = here?.pack.campaign ? here : null
    this.missions.clear()
    this.hasMaps = false
    this.waiting = null
    this.made = null
    if (!this.here) return this.tell({ is: 'none' })
    const { name, author, assets, campaign } = this.here.pack, made = this.made = G.TheCampaignManager!.newCampaign(this.id), { m_ownStrings } = G.TheGameText!
    made.m_story = this
    made.m_campaignNameLabel = `${NAME}:name`
    m_ownStrings.set(made.m_campaignNameLabel, name)
    for (const [key, { name }] of campaign!.missions) {
      // A room says campaign and mission in a line of words, so there is no space in them.
      const mission = made.newMission(`m${this.missions.size + 1}`)
      mission.m_mapName = this.pathOf(key)
      mission.m_locationNameLabel = `${NAME}:${key}`.toLowerCase()
      m_ownStrings.set(mission.m_locationNameLabel, name)
      this.missions.set(key, mission)
    }
    const wanted = [...campaign!.missions.values()].flatMap(({ briefing: { picture, voice } }) => [picture, voice]).filter(file => file !== '')
    this.tell({ is: 'here', name, author, campaign: campaign!, files: new Map(wanted.flatMap(file => assets.has(file) ? [[file, assets.get(file)!]] : [])) })
    this.wasInMenu = false
    if (G.TheLAN) this.forSeveral() // It has come with the room, which looks for the maps now.
  }
  /** Between two frames */
  look(): void {
    if (!this.here) return
    if (this.after && !G.TheGameLogic!.isInGame()) {
      this.after()
      this.after = null
    }
    // A game that runs then is another one: loaded from a file, or once more in a room. Nobody has begun it here.
    if (!G.TheGameLogic!.isInGame()) this.isBehind = this.ended !== null
    else if (this.isBehind && !G.TheGameLogic!.isInShellGame()) {
      this.ended = null
      this.isBehind = false
    }
    const { m_playIntro, m_afterIntro } = G.TheWritableGlobalData!, isInMenu = !this.waiting && !m_playIntro && !m_afterIntro && (G.TheShell?.isShellActive() ?? false) && !G.TheGameLogic!.isLoadingMap() && (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame()) && G.TheShell!.getScreenCount() <= 1
    if (isInMenu !== this.wasInMenu) this.tell({ is: 'menu', isIn: isInMenu, canInvite: LANRoomFile.enter !== null && this.isForSeveral })
    this.wasInMenu = isInMenu
  }

  /** He goes back to the menu in place of the next mission. */
  leave(): void {
    if (!this.waiting) return
    this.waiting = null
    this.key = ''
    G.TheCampaignManager!.setCampaign('')
    G.TheShell!.showShell()
  }
  /** The page says so, when somebody has read what stands before it. */
  begin({ key, difficulty, carried }: BeginStory): void {
    const mission = this.missions.get(key), manager = G.TheCampaignManager!
    if (!mission) return
    try {
      this.lay(this.campaign.missions.get(key)!, carried)
    } catch (error) {
      return this.tell({ is: 'failed', why: `${this.campaign.missions.get(key)!.name} cannot be played: ${(error as Error).message}` })
    }
    this.starts(key, carried)
    manager.m_currentCampaign = this.made
    manager.m_currentMission = mission
    manager.setGameDifficulty(difficulty as GameDifficulty)
    G.TheScriptEngine!.setGlobalDifficulty(difficulty as GameDifficulty)
    G.TheWritableGlobalData!.m_pendingFile = mission.m_mapName
    const { waiting } = this
    this.waiting = null
    if (waiting) return waiting()
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    G.TheShell!.hideShell()
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
    for (const number of [GAME_SINGLE_PLAYER, difficulty, 0]) message.appendIntegerArgument(number)
    InitRandom(0)
  }

  private starts(key: string, carried: Carried): void {
    this.key = key
    this.came = carried
    this.ended = null
    this.isBehind = false
  }

  // ---- With several, in a room (crewseat.ts)

  /** Whether one of its missions is made for several. Then they can play all of them with one army: the one leads to the other. */
  private get isForSeveral(): boolean { return [...this.campaign.missions.values()].some(({ people }) => people[1] > 1) }
  /** Its missions for a room. That knows a mission by its map, so all of them lie ready then. */
  forSeveral(): { id: string; name: string; missions: { id: string; name: string; armies: number; about: string }[] } | null {
    if (!this.here || !this.isForSeveral) return null
    const all = [...this.campaign.missions.values()]
    if (!this.hasMaps) for (const mission of all) {
      try {
        this.lay(mission, NOTHING)
      } catch (error) { console.warn(error) } // His copy of the game has not that map: then the mission is not offered.
    }
    this.hasMaps = true
    return { id: this.id, name: this.here.pack.name, missions: all.filter(({ key }) => G.TheMapCache!.findMap(toLower(this.pathOf(key)))).map(({ key, name, armies, briefing }) => ({ id: this.missions.get(key)!.m_name, name, armies: armies === 'own' ? mostArmies(this.pathOf(key)) : 1, about: briefing.text })) }
  }

  private pathOf(key: string): string {
    const folder = `_${NAME}${[...this.campaign.missions.keys()].indexOf(key)}`
    return `${G.TheMapCache!.getUserMapDir()}\\${folder}\\${folder}.map`
  }
  /** Puts the map of the mission into its folder, with what comes along. */
  private lay({ key, map, people, armies }: Mission, carried: Carried): void {
    const path = this.pathOf(key), folder = path.slice(0, path.lastIndexOf('\\') + 1), files = [...this.here!.pack.maps].filter(([name]) => name.startsWith(`${map}/`)).map(([name, bytes]) => ({ name: name.slice(map.length + 1), bytes: bytes as Uint8Array }))
    const own = files.find(({ name }) => name.toLowerCase() === `${map}.map`.toLowerCase()), changes = files.find(({ name }) => name === CHANGES), isAlone = carried.money === 0 && carried.units.length === 0 && Object.keys(carried.counters).length === 0
    if (!own && !changes) throw new Error(`there is no ${map}.map in maps/${map}`)
    let bytes = own?.bytes, beside = files.filter(file => file !== own && file !== changes && !/^mapcache\.ini$/i.test(file.name))
    if (!bytes || !isAlone) {
      const whole = own ? { map: readMap(own.bytes, beside, RTS.GENERALS), beside } : ofGame(readChanges(changes!.bytes)), made = isAlone ? whole.map : carryInto(whole.map, carried)
      bytes = writeMap(made)
      beside = besideOf(made, whole.beside) as typeof beside
    }
    this.kept.bring(path, bytes as Bytes)
    for (const { name, bytes } of beside) this.kept.bring(folder + name, bytes as Bytes)
    if (!this.isForSeveral) return
    const cache = G.TheMapCache!
    cache.delete(toLower(path))
    cache.addMap(cache.getUserMapDir(), toLower(path), { sizeHigh: 0, sizeLow: bytes.length, timestampHigh: 0, timestampLow: 0 }, false)
    // Whoever stands near the way point `Second` is the second one's.
    const second = armies === 'own' && people[1] > 1 ? [...readMap(bytes).things.values()].find(({ props }) => props.waypointName === SECOND) : undefined
    setOwnPlace(path, second ? [second.x, second.y] : null)
  }

  // ---- What the game asks of a story

  ends(isWon: boolean): void {
    // In a room, or out of a saved game, nobody has begun it here: the game's own list says which one it is.
    const current = [...this.missions].find(([, mission]) => mission === G.TheCampaignManager!.getCurrentMission())?.[0] ?? ''
    if (current !== this.key) this.starts(current, NOTHING)
    if (this.ended || this.key === '') return
    const ending: Ending = !isWon ? 'lost' : this.isFlagSet(EARLY) ? 'early' : 'won', next = whereTo(this.campaign, this.key, ending)
    // Who tries again comes with what he came with.
    const carried = next === this.key ? this.came : this.collect(this.campaign.missions.get(this.key)!)
    this.ended = { ending, next }
    this.tell({ is: 'ended', key: this.key, ending, next, carried, difficulty: G.TheCampaignManager!.getGameDifficulty() })
    // All of them have seen the same, so the next map is the same with each.
    if (G.TheCrew && next !== '' && next !== this.key) {
      this.lay(this.campaign.missions.get(next)!, carried)
      const [key] = [next]
      this.after = () => this.starts(key, carried)
    }
  }
  next(): EngineMission | null { return this.missions.get(this.ended?.next ?? this.key) ?? null }
  before(begin: () => void): void {
    this.waiting = begin
    this.tell({ is: 'before', key: this.ended?.next ?? this.key })
  }

  private collect({ carries: { units, money, counters } }: Mission): Carried {
    const me = G.ThePlayerList!.getLocalPlayer()!, along: Along[] = []
    if (units !== '') for (let it = G.TheGameLogic!.getFirstObject(); it && along.length < MOST_ALONG; it = it.getNextObject()) {
      if (it.getControllingPlayer() !== me || it.isEffectivelyDead() || it.isKindOf(KindOfType.KINDOF_DRONE) || !it.isKindOf(KindOfType.KINDOF_SELECTABLE) || ![KindOfType.KINDOF_INFANTRY, KindOfType.KINDOF_VEHICLE].some(kind => it!.isKindOf(kind))) continue
      if (units !== '*' && it.getTeam()?.getName() !== units) continue
      const body = it.getBodyModule()
      along.push({ kind: it.getTemplate()!.getName(), name: it.getName(), rank: it.getVeterancyLevel(), health: body && body.getMaxHealth() > 0 ? 100 * body.getHealth() / body.getMaxHealth() : 100 })
    }
    return { money: money ? me.getMoney()!.countMoney() : 0, group: units === '*' ? '' : units, units: along, counters: Object.fromEntries(counters.map(name => [name, G.TheScriptEngine!.getCounter(name)?.value ?? 0])) }
  }
}
