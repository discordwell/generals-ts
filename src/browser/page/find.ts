// How the page comes to the games: the player chooses or drops a folder above them, however far, and at the next visit they are found where they were.

import { button, type Say } from './fault.ts'
import { addGames, findGames, type Game, type GameFile, GAMES, type Games, missingArchives, missingLine, NAMES, placeLine, playable, replaceGames } from './folders.ts'
import { ofBrowser } from './kept.ts'
import { folderOf, type Home, remember, remembered } from './remember.ts'
import { type Entry, entryOfDropped, entryOfHandle, type Found, search, searchList } from './search.ts'
import type { FromSearch } from './searchworker.ts'
import { isDisc } from './whole.ts'

declare global {
  interface FileSystemDirectoryHandle {
    queryPermission?(options: { mode: 'read' }): Promise<PermissionState>
    requestPermission?(options: { mode: 'read' }): Promise<PermissionState>
  }
  interface Window {
    /** Only Chromium has it. */
    showDirectoryPicker?(options: { id: string }): Promise<FileSystemDirectoryHandle>
  }
  interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileSystemFileHandle | FileSystemDirectoryHandle | null>
  }
}

/** The name of the script of searchworker.ts. */
declare const SEARCH: string

/** What the player has chosen, and where that is if the browser gives it again at the next visit. */
interface Choice {
  /** Without it `home` is looked through, by a worker. */
  entry?: Entry
  home?: Home
}
const choiceOf = (chosen: FileSystemDirectoryHandle): Choice => ({ home: { chosen, way: [] } })
const PLACE = placeLine(navigator.platform)
const NOTHING = `No game in that folder. ${PLACE}`
const DISC = `That is a disc, and the game is packed in it. ${/^Mac/.test(navigator.platform) ? 'Install it on a Windows PC, then copy both folders from there.' : 'Install it first, then choose its folder.'}`
/** Is there when the games lie in a folder that the browser refuses: then the next visit takes the older way at once. */
const REFUSED = 'generals-ts refused'
const keepRefusal = (is: boolean): void => ofBrowser.set(REFUSED, is ? 'true' : null)

export class Finder {
  /** What has been found so far. The two may come one after the other. */
  readonly games: Games = { zeroHour: null, generals: null }
  /** Whether it looks at the moment. */
  onBusy: (isBusy: boolean) => void = () => {}
  /** After each find. */
  onFound: () => void = () => {}
  /** Whether the player has come by the link of a room that plays Zero Hour. */
  isInvited: () => boolean = () => false
  /** When a search has ended and no archive is missing. */
  onWhole: () => void = () => {}

  /** Where they lie: below which choices, and the way from there. */
  private readonly places: Record<Game, { choices: Choice[]; way: string[] } | null> = { zeroHour: null, generals: null }
  /** Those of the last visit, until they are read. `reading` is null as long as the browser wants a click before it gives them. */
  private last: { homes: Home[]; offers: Game[]; reading: Promise<void> | null } | null = null
  private looking: AbortController | null = null
  /** Whether the browser may have refused a folder: choose(). */
  private isRefused = ofBrowser.get(REFUSED) !== null
  private readonly input: HTMLInputElement
  private readonly say: Say
  /** Takes in the player's own files of a small choice without a game, and says what came of it. */
  private readonly takeOwn: (files: readonly GameFile[]) => Promise<string>

  constructor(input: HTMLInputElement, say: Say, takeOwn: (files: readonly GameFile[]) => Promise<string>) {
    this.input = input
    this.say = say
    this.takeOwn = takeOwn
    input.addEventListener('cancel', () => {
      this.isRefused = false
      this.onBusy(false)
    })
    input.addEventListener('change', async () => {
      await this.look((found, signal) => searchList(input.files!, found, signal))
      if (this.isRefused && playable(this.games).length > 0) keepRefusal(true)
    })
    addEventListener('keydown', event => {
      if (event.key === 'Escape' && document.querySelector('dialog[open]') === null) this.stop()
    })
  }

  /** What can be played, now or after a click. */
  get offers(): Game[] {
    return this.last?.offers ?? playable(this.games)
  }
  get isLooking(): boolean { return this.looking !== null }
  /** Whether a game is there without another question. */
  get isAtHand(): boolean {
    return playable(this.games).length > 0 || (this.last !== null && this.last.reading !== null)
  }

  /**
   * Chromium hands out no folder in which or above which a system keeps files of its own: a whole disk C, Program Files, the player's own folder, on a Mac the Library in it, and Steam lies there on each system.
   * It says so itself, but the page hears the same as if the player had chosen nothing. Behind that comes the older way to choose, which has no such limit, but does not remember the folder.
   * `isRefused`: whether the folder is known to be one of these.
   */
  async choose(isRefused = this.isRefused): Promise<void> {
    this.end()
    this.say('')
    this.isRefused = isRefused
    if (window.showDirectoryPicker === undefined || isRefused) {
      this.onBusy(true) // The browser reads the folder before it hands it over.
      this.input.value = '' // Or the same folder could not be chosen twice.
      return this.input.click()
    }
    // Its window offers "Choose a different folder" first, and whoever takes the same one again goes around in a circle.
    this.say('If the browser does not take that folder, press Cancel there. Then this page has another way.')
    const folder = await window.showDirectoryPicker({ id: 'game' }).catch(() => null)
    if (folder) {
      keepRefusal(false)
      return this.find([choiceOf(folder)])
    }
    this.isRefused = true
    this.say('', document.querySelector<HTMLTemplateElement>('#refused')!.content.firstElementChild!.cloneNode(true) as HTMLElement)
  }

  /** It is read by the older way, which is quicker and has all folders. The newer one is for the next visit: it says no to some, and the player may see that long after the games are found. */
  /** `isOther`: it is something else than a game, as a pack, and somebody else takes it. */
  async drop(items: DataTransferItem[], isOther?: Promise<boolean>): Promise<void> {
    this.say('')
    // Both have to be asked before the first wait, or the browser has forgotten what was dropped. Chromium ends a page that asks for the newer one at a plain address, as between two computers at home.
    const dropped = items.map(item => ({ entry: item.webkitGetAsEntry(), handle: isSecureContext ? item.getAsFileSystemHandle?.().catch(() => null) : null })).filter(({ entry }) => entry !== null)
    const choices = dropped.map(({ entry }): Choice => ({ entry: entryOfDropped(entry!) }))
    if (await isOther) return
    await this.find(choices)
    for (const [i, { handle }] of dropped.entries()) {
      const given = await handle
      if (given?.kind === 'directory') Object.assign(choices[i]!, choiceOf(given as FileSystemDirectoryHandle))
    }
    await this.keep()
  }

  /** Of the last visit. Only Chromium gives a folder again. */
  async findLast(): Promise<void> {
    const kept = window.showDirectoryPicker && (await remembered())
    if (!kept) return
    const allowed = await Promise.all(kept.homes.map(async ({ chosen }) => (await chosen.queryPermission?.({ mode: 'read' })) === 'granted'))
    this.last = { ...kept, reading: null }
    if (allowed.every(Boolean)) this.last.reading = this.readLast()
  }

  /** At the click on Play: whether the game is there. The browser may ask the player for one folder after the other before that. */
  async isReady(game: Game): Promise<boolean> {
    if (this.last?.reading === null) {
      for (const { chosen } of this.last.homes) {
        if ((await chosen.requestPermission?.({ mode: 'read' }).catch(console.warn)) === 'granted') continue
        this.forgetLast()
        return false
      }
      this.last.reading ??= this.readLast()
    }
    await this.last?.reading
    const isThere = playable(this.games).includes(game)
    if (isThere) this.stop() // What it still looks for is another game.
    return isThere
  }

  private async readLast(): Promise<void> {
    const { homes } = this.last!
    const folders = await Promise.all(homes.map(folderOf))
    if (folders.includes(null)) {
      this.forgetLast()
      void this.find([...new Set(homes.map(({ chosen }) => chosen))].map(choiceOf), 'The game is no longer there. Choose its folder again.')
      return
    }
    await this.find(folders.map((folder, i) => ({ entry: entryOfHandle(folder!), home: homes[i]! })))
    this.forgetLast()
  }
  private forgetLast(): void {
    this.last = null
    this.onFound()
  }

  /** The player has enough of it. What was found stays. */
  private stop(): void {
    this.looking?.abort()
  }
  /** Something else is chosen. */
  private end(): void {
    this.stop()
    this.looking = null
    this.onBusy(false)
  }

  private find(choices: Choice[], nothing?: string): Promise<void> {
    const entries = choices.flatMap(({ entry }) => entry ?? [])
    return this.look(entries.length > 0 ? (found, signal) => search(entries, found, signal) : (found, signal) => searchBeside(choices.map(({ home }) => home!.chosen), found, signal), choices, nothing)
  }

  /** Looks until both games are whole, everything is looked through, or the player stops it. */
  private async look(search: (found: Found, signal: AbortSignal) => Promise<GameFile[]>, choices: Choice[] = [], nothing = NOTHING): Promise<void> {
    this.end()
    const looking = (this.looking = new AbortController())
    const { signal } = looking
    const best: Games = { zeroHour: null, generals: null }
    const isWhole = (game: Game): boolean => best[game] !== null && missingArchives(game, best[game]).length === 0
    const stop = button('Stop', () => this.stop())
    stop.className = 'link'
    const tell = (): void => {
      const open = GAMES.filter(game => !isWhole(game))
      this.say(open.length === 1 ? `Looking for ${NAMES[open[0]!]}` : 'Looking', stop)
    }
    const soon = setTimeout(tell, 400)
    let line = ''
    this.onBusy(true)
    try {
      const rest = await search((files, chosen, way) => {
        const before = { ...this.games }
        addGames(best, findGames(files))
        replaceGames(this.games, best)
        const place = { choices: chosen === null ? choices : [choices[chosen]!], way }
        for (const game of GAMES) if (this.games[game] !== before[game]) this.places[game] = place
        this.onFound()
        if (GAMES.every(isWhole)) this.stop()
        else if (stop.isConnected) tell()
      }, signal)
      if (signal.aborted) line = ''
      else if (best.zeroHour ?? best.generals) line = missingLine({ zeroHour: best.zeroHour ?? this.games.zeroHour, generals: best.generals ?? this.games.generals }, this.isInvited())
      else {
        const own = await this.takeOwn(rest)
        // The folder of the saved games has the name of the game.
        line = own === '' ? (isDisc(rest) ? DISC : nothing) : playable(this.games).length > 0 ? own : `${own} The game itself is in another folder. ${PLACE}`
      }
    } catch (error) {
      console.warn(error)
      line = 'Cannot read that folder. Is its disk still there? If so, choose it once more.'
    }
    clearTimeout(soon)
    if (this.looking !== looking) return
    this.looking = null
    this.onBusy(false)
    // At a later visit nobody has asked, and which of the two is not there is known.
    const isAsBefore = this.last?.offers.every(game => playable(this.games).includes(game)) ?? false
    if (!isAsBefore) this.say(line)
    else if (stop.isConnected) this.say('')
    if (line === '' && (best.zeroHour ?? best.generals)) this.onWhole()
    await this.keep()
  }

  /** For the next visit, as far as the browser gives the folders again. */
  private async keep(): Promise<void> {
    const homesOf = (game: Game): Home[] => {
      const place = this.places[game]
      return place?.choices.flatMap(({ home }) => (home ? [{ chosen: home.chosen, way: [...home.way, ...place.way] }] : [])) ?? []
    }
    const homes = { zeroHour: homesOf('zeroHour'), generals: homesOf('generals') }
    const offers = playable({ zeroHour: homes.zeroHour.length > 0 ? this.games.zeroHour : null, generals: homes.generals.length > 0 ? this.games.generals : null })
    if (offers.length === 0) return
    const isOne = this.places.zeroHour === this.places.generals
    await remember({ homes: offers.includes('zeroHour') && !isOne ? [...homes.zeroHour, ...homes.generals] : homes.generals, offers }).catch(console.warn)
  }
}

/** Ends with `signal`, whatever the browser is doing there. */
function searchBeside(folders: FileSystemDirectoryHandle[], found: Found, signal: AbortSignal): Promise<GameFile[]> {
  const worker = new Worker(new URL(SEARCH, document.baseURI), { type: 'module' })
  return new Promise<GameFile[]>((resolve, reject) => {
    signal.addEventListener('abort', () => resolve([]))
    worker.onerror = ({ message }) => reject(new Error(message))
    worker.onmessage = ({ data }: MessageEvent<FromSearch>) => ('rest' in data ? resolve(data.rest) : found(data.files, data.chosen, data.way))
    worker.postMessage(folders)
  }).finally(() => worker.terminate())
}
