// Maps for more than eight, in the worker of the engine: which there are, where their places lie and which color each has, and what the menu of a skirmish has for the one who sits here. The page draws the places (places.ts), beside the list of
// maps and in a room, and begins a match of so many from the menu (src/rust/match/offer.ts). Who sits where in a room says manyseats.ts.

import { allColours, colourEach } from '../../engine/manycolours.ts'
import { File_access } from '../../engine/enums.ts'
import { chosenSpeed, G, isForMany, LanMapSelectMenuFile, placesInList, ROWS, RULES_ORIGINAL, type SkirmishGameInfo, SkirmishGameOptionsMenuFile, SkirmishMapSelectMenuFile, teamsOfMap, toLower } from '../../engine/all.ts'
import { type Asked, type Choice, seedByChance } from '../../rust/match/asked.ts'
import type { Link } from '../link.ts'
import { layNumbers } from './laynumbers.ts'
import type { Box } from './manyseats.ts'

export interface LargeMap {
  /** As the lists of the game have it, and its folder */
  path: string
  folder: string
  name: string
  places: number
}
/** While the menu of a skirmish is open: the maps that lie beside the game's own, smallest first, and which one is chosen there, if it is one of them. */
export interface LargeMenu { maps: LargeMap[]; chosen: string | null; /** By whose rules no more than eight play */ isOriginal: boolean }
/** To the page, for what it asks with PlacesWanted */
export interface PlacesOfMap {
  path: string
  /** How wide the map is for its height */
  ratio: number
  /** Where the numbers of its places stand, and how large they are, in hundredths of the picture's width */
  numbers: ReturnType<typeof layNumbers>
  /** 0xrrggbb, as they have them in a match with all places taken */
  colors: number[]
  /** To which team each belongs when there are so many, or nothing */
  teams: number[]
  /** What one sees from above: points of four bytes, red, green, blue and 255 */
  picture: { width: number; height: number; points: Uint8ClampedArray<ArrayBuffer> } | null
}
export interface PlacesWanted { path: string; teams: number }
/** Where the list of maps has made way for the picture of the map that is chosen in it. Null: nowhere */
export type PlacesInList = { path: string; box: NonNullable<Box> } | null

/** As it is written, where its name is that of the map */
function folderOf(path: string, name: string): string {
  const folder = path.split('\\').at(-2) ?? ''
  return name.toLowerCase() === folder ? name : folder
}

export class LargeSeat {
  private readonly link: Link
  private told = 'null'
  private box = 'null'
  /** The other seven rows of the menu when somebody last chose something for a match of many, as long as he shows that he means it. Who changes them afterwards means them. */
  private meant: string | null = null
  /** What has been worked out of a map: whose color is whose takes some 100 ms with 64. */
  private readonly known = new Map<string, Omit<PlacesOfMap, 'teams'>>()

  constructor(link: Link, run: (work: () => void) => void) {
    this.link = link
    link.on<PlacesWanted>('places', wanted => run(() => link.send('places', this.placesOf(wanted))))
    link.on<boolean>('large meant', is => run(() => void (this.meant = is && G.TheSkirmishGameInfo ? rowsOf(G.TheSkirmishGameInfo) : null)))
    // The large button of the menu begins what was chosen last.
    SkirmishGameOptionsMenuFile.beginsElsewhere = () => {
      const is = this.meant !== null && this.meant === rowsOf(G.TheSkirmishGameInfo!)
      if (is) link.send('large meant')
      return is
    }
    link.on<Choice>('large match', choice => run(() => G.TheSkirmishGameInfo && link.send('large match', askedFrom(G.TheSkirmishGameInfo, choice))))
  }

  /** In each round. `game`: of the menu of a skirmish, when it is open */
  tell(game: SkirmishGameInfo | null): void {
    if (!game) this.meant = null
    const now = game && { maps: largeMaps(), chosen: isForMany(G.TheMapCache!.findMap(game.getMap())) ? toLower(game.getMap()) : null, isOriginal: game.getRules() === RULES_ORIGINAL } satisfies LargeMenu, text = JSON.stringify(now)
    if (text !== this.told) this.link.send('large menu', now)
    this.told = text
    const list = placesInList(SkirmishMapSelectMenuFile.mapList ?? LanMapSelectMenuFile.mapList), width = G.TheDisplay!.getWidth(), height = G.TheDisplay!.getHeight()
    const place: PlacesInList = list && { path: list.map, box: { left: list.box.left / width, top: list.box.top / height, right: list.box.right / width, bottom: list.box.bottom / height } }, box = JSON.stringify(place)
    if (box !== this.box) this.link.send('places in list', place)
    this.box = box
  }

  private placesOf({ path, teams }: PlacesWanted): PlacesOfMap | null {
    const map = G.TheMapCache!.findMap(path)
    if (!map) return null
    let known = this.known.get(path)
    if (!known) {
      const { lo, hi } = map.m_extent, ratio = (hi.x - lo.x) / (hi.y - lo.y), points = Array.from({ length: map.m_numStarts }, (_, i) => map.m_waypoints.get(`Player_${i + 1}_Start`)!), settings = G.TheMultiplayerSettings!
      const colors = allColours(Array.from({ length: ROWS }, (_, i) => settings.getColor(i)!.getColor()))
      known = {
        path, ratio, numbers: layNumbers(points.map(({ x, y }) => ({ x: (x - lo.x) / (hi.x - lo.x), y: 1 - (y - lo.y) / (hi.y - lo.y) })), ratio),
        colors: colourEach(points, colors).map(color => colors[color]!), picture: pictureOf(path),
      }
      this.known.set(path, known)
    }
    return { ...known, teams: teams > 1 ? teamsOfMap(path, teams) : [] }
  }
}

/** His own row counts for both. */
const rowsOf = (game: SkirmishGameInfo): string => [game.getMap(), ...Array.from({ length: ROWS - 1 }, (_, i) => game.getSlot(i + 1)!).map(it => [it.getState(), it.getColor(), it.getPlayerTemplate(), it.getTeamNumber()].join())].join(';')

let maps: { of: number; all: LargeMap[] } = { of: -1, all: [] }
/** Those beside the game's own: what a player has in his own folder a match of many would not find. */
function largeMaps(): LargeMap[] {
  const cache = G.TheMapCache!
  if (maps.of === cache.size) return maps.all
  const all = [...cache].filter(([path, map]) => isForMany(map) && map.m_isOfficial && path.startsWith(`${cache.getMapDir().toLowerCase()}\\`))
  maps = { of: cache.size, all: all.map(([path, map]) => {
      const name = map.m_displayName.replace(/ \(\d+\)$/, '')
      return { path, folder: folderOf(path, name), name, places: map.m_numStarts }
    }).sort((a, b) => a.places - b.places || (a.name < b.name ? -1 : 1)) }
  return maps.all
}

/** Bytes before the first point */
const HEAD = 18
/** The small picture that lies beside a map */
function pictureOf(path: string): PlacesOfMap['picture'] {
  const name = path.replace(/\.map$/, '.tga')
  const file = G.TheFileSystem!.doesFileExist(name) ? G.TheFileSystem!.openFile(name, File_access.READ | File_access.BINARY) : null
  if (!file) return null
  // As tools/maps/picture.ts writes it: four bytes a point, blue before green and red, the lowest row first
  const bytes = file.readEntireAndClose(), width = bytes[12]! | bytes[13]! << 8, height = bytes[14]! | bytes[15]! << 8
  if (bytes[2] !== 2 || bytes[16] !== 32 || bytes.length < HEAD + width * height * 4) return null
  const points = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = HEAD + ((height - 1 - y) * width + x) * 4
    points.set([bytes[from + 2]!, bytes[from + 1]!, bytes[from]!, 255], (y * width + x) * 4)
  }
  return { width, height, points }
}

/** What he has chosen for himself in the menu holds in the match of many as well: his name, color and army, the cash, the speed, and what stands beside the window. */
function askedFrom(game: SkirmishGameInfo, choice: Choice): Asked {
  const me = game.getSlot(0)!, army = me.getPlayerTemplate() >= 0 ? G.ThePlayerTemplateStore!.getNthPlayerTemplate(me.getPlayerTemplate())!.getName().replace(/^Faction/, '') : ''
  return {
    ...choice, army, seed: seedByChance(),
    menu: { name: me.getName(), color: me.getColor(), cash: game.getStartingCash().countMoney(), limit: game.getSuperweaponRestriction(), speed: chosenSpeed(), reach: game.getReach(), proRules: game.getProRules(), balance: game.getBalance() },
  }
}
