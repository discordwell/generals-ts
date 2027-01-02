// The editor of maps and missions, on the page: what lies around the map. The document is here, with its undo (src/editor/doc.ts), and every deed goes from here to the worker that shows the map (stage.ts), or comes from there when a tool has done it.

import { COUNTRIES, type CountryName, countryOf, isCountry } from '../../../editor/countries.ts'
import { copy, freeName, paste, placeNames, remove, thingNames, type Clip } from '../../../editor/deeds.ts'
import { type Change, inOrder, MapDoc } from '../../../editor/doc.ts'
import { outcome, type Played } from '../../../editor/trace.ts'
import { LIMITED, readLimit, writeLimit } from '../../../engine/prorules.ts'
import { type Area, isRoadEnd, isWayPoint, type MapData, type Props, type Thing, type Value } from '../../../editor/map.ts'
import { besideOf, readMap, writeMap } from '../../../editor/mapfile.ts'
import { namesOf, rename, textOf } from '../../../editor/names.ts'
import { groupOf } from '../../../editor/people.ts'
import { type Start, startMap } from '../../../editor/start.ts'
import { writeZip } from '../../../formats/zip.ts'
import { type Files, type Said, unpackFile } from '../../../packs/pack.ts'
import { saveFile } from '../../desktop-page.ts'
import { PackPlace } from '../packs.ts'
import type { Link } from '../../link.ts'
import { type Games, NAMES } from '../folders.ts'
import { type TheirMap, theirSounds } from './theirprints.ts'
import { type Answer, type Desk, folderOf, inUse, type Origin, type Panel, type PanelKind, type Whose } from './desk.ts'
import { CAMPAIGN_TAB, takeCampaign } from './campaign.ts'
import { newMap } from '../../../editor/newmap.ts'
import { HAPPENS } from './happens.ts'
import { LessonCard } from './lessoncard.ts'
import { check, choice, dress, field, make, press, text } from './look.ts'
import { renew, soon, watchHand } from './renew.ts'
import { type OnShelf, Shelf } from './shelf.ts'
import { Theirs } from './theirs.ts'
import type { Beside, Brush, Chosen, FromStage, GameNames, Kind, MapEntry, Shows, Swatch, Tool, ToStage } from './words.ts'

const NOBODY: Chosen = { things: [], areas: [] }
const TITLES: Record<string, string> = { STRUCTURE: 'Buildings', INFANTRY: 'Soldiers', VEHICLE: 'Vehicles', SHRUBBERY: 'Trees and bushes', MISC_MAN_MADE: 'Made by people', MISC_NATURAL: 'Rocks and the like', DEBRIS: 'Wrecks', AUDIO: 'Sounds', TEST: 'Others', FOR_REVIEW: 'Others' }
const isMac = /^Mac/.test(navigator.platform)

const BRUSHES: readonly (readonly [does: Brush, name: string, title: string])[] = [
  ['raise', 'Raise', 'Hold the button down. 1'], ['lower', 'Lower', 'Hold the button down. 2'], ['flatten', 'Flatten', 'All becomes as high as where you begin. 3'], ['soften', 'Smooth', 'Hold the button down. 4'],
  ['ramp', 'Ramp', 'Pull from the foot to the top. 5'], ['paint', 'Paint', 'With the texture that is chosen below. 6'],
]
const STROKES = [
  ['river', 'River', 'Click where it goes, and Enter ends it. 7'], ['road', 'Road', 'Click where it goes, and Enter ends it. Over water it has a bridge. 8'], ['wood', 'Wood', 'Hold the button down. 9'], ['village', 'Village', 'Click, and pull to turn it. 0'],
] as const
/** Beside 'Map': whoever adds one writes it in here. */
const PANELS: readonly PanelKind[] = [HAPPENS, CAMPAIGN_TAB]

export class Editor implements Desk {
  private declare readonly link: Link
  private declare readonly canvas: HTMLCanvasElement
  declare readonly isGenerals: boolean
  private readonly root = make('div', { className: 'edit' })
  private readonly top = make('div', { className: 'top' })
  private readonly left = make('div', { className: 'left' })
  private readonly right = make('div', { className: 'right' })
  private readonly map = make('div', { className: 'map', tabIndex: 0 })
  private readonly below = make('div', { className: 'below' })
  private readonly place = make('span')
  private readonly note = make('span')
  private readonly kindList = make('div', { className: 'kinds' })
  private readonly ended = new AbortController()
  shelf: Shelf | null = null
  private lists: Extract<FromStage, { is: 'lists' }> = { is: 'lists', maps: [], kinds: [], sides: [], names: { lists: {}, armies: [], soldiers: {} }, grounds: [], roads: [] }
  private kindOf = new Map<string, Kind>()
  private open: MapDoc | null = null
  /** Only while a map is open */
  get doc(): MapDoc { return this.open! }
  private panel: { kind: PanelKind; now: Panel } | null = null
  private opened: OnShelf | null = null
  /** Only while a map is open */
  get kept(): OnShelf { return this.opened! }
  private stop = (): void => {}
  chosen: Chosen = NOBODY
  played: Played | null = null
  private tool: Tool = { is: 'choose' }
  private shows: Shows = { names: true, ways: true, areas: true, steep: false }
  /** Whether the left side has the brushes for the ground */
  private isGround = false
  private brush: { radius: number; strength: number; texture: string } = { radius: 6, strength: 0.4, texture: '' }
  private readonly swatches = new Map<string, Swatch>()
  private readonly swatchList = make('div', { className: 'swatches' })
  private clip: Clip | null = null
  private owner = ''
  private isPlaying = false
  private wanted = ''
  private asks: ((answer: Answer | null) => void) | null = null

  private declare readonly games: Games
  /** From the first question on */
  private theirs: Theirs | null = null

  constructor(link: Link, canvas: HTMLCanvasElement, isGenerals: boolean, games: Games) {
    this.isGenerals = isGenerals
    this.games = games
    this.link = link
    this.canvas = canvas
    dress()
    watchHand()
    this.root.append(make('div', { className: 'return' }, press('Back to the editor (F5)', () => this.playOrBack())))
    canvas.after(this.root)
    link.on<FromStage>('edit', words => this.hear(words))
    this.bindKeys()
    this.bindMap()
    this.below.append(this.place, this.note)
    this.say('Looking at your maps')
    this.tell({ do: 'lists' })
  }
  end(): void {
    this.ended.abort()
    this.stop()
    this.theirs?.end()
    this.root.remove()
  }
  private tell(words: ToStage): void { this.link.send('edit', words) }
  get kinds(): readonly Kind[] { return this.lists.kinds }
  get sides(): readonly string[] { return this.lists.sides }
  get names(): GameNames { return this.lists.names }
  lookAt(x: number, y: number): void { this.tell({ do: 'look at', x, y }) }
  choose(chosen: Chosen): void {
    this.chosen = chosen
    this.tell({ do: 'chosen', chosen })
    const thing = this.doc.map.things.get(chosen.things[0] ?? 0), corner = this.doc.map.areas.get(chosen.areas[0] ?? 0)?.points[0], at = thing ?? corner
    if (at) this.lookAt(at.x, at.y)
    soon(this.draw)
  }
  say(words: string, isWrong = false): void {
    this.note.textContent = words
    this.note.className = isWrong ? 'wrong' : ''
  }

  private hear(words: FromStage): void {
    switch (words.is) {
      case 'lists':
        this.lists = words
        this.kindOf = new Map(words.kinds.map(kind => [kind.name, kind]))
        this.say('')
        return void this.offer()
      case 'swatches':
        for (const swatch of words.all) this.swatches.set(swatch.name, swatch)
        return this.drawSwatches()
      case 'map': {
        const { wantsMap } = this
        this.wantsMap = null
        if (wantsMap) return wantsMap(words)
        const entry = this.lists.maps.find(({ path }) => path === words.path)
        return void this.begin({ id: crypto.randomUUID(), title: entry?.title ?? words.path, path: words.path, isOfGame: entry?.isOfGame ?? false, bytes: words.bytes, beside: words.beside, at: 0, changed: Date.now() }, true)
      }
      case 'open':
        this.say('')
        this.root.dataset.state = 'open'
        return this.map.focus()
      case 'deed':
        this.open?.do(words.deed.name, words.deed.changes, 'stage')
        return
      case 'chosen':
        this.chosen = words.chosen
        return soon(this.draw)
      case 'at':
        this.mouse = [words.x, words.y]
        if (words.height !== 0) this.place.textContent = `${Math.round(words.x)}, ${Math.round(words.y)}   height ${words.height.toFixed(1)}`
        return
      case 'answer': {
        const asks = this.asks, { map } = this.doc
        this.asks = null
        this.take({ is: 'choose' })
        return asks?.({ thing: words.thing === null ? null : map.things.get(words.thing) ?? null, area: words.area === null ? null : map.areas.get(words.area) ?? null, x: words.x, y: words.y })
      }
      case 'playing': return
      case 'over':
        this.isPlaying = false
        this.played = words.played
        this.say(outcome(this.doc.map, words.played))
        this.lesson?.played()
        this.panel?.now.redraw()
        this.root.classList.remove('playing')
        this.tell({ do: 'chosen', chosen: this.chosen })
        this.tell({ do: 'shows', shows: this.shows })
        this.take({ is: 'choose' })
        return this.map.focus()
      case 'failed':
        this.wantsMap?.(null)
        this.wantsMap = null
        return this.say(words.why, true)
    }
  }

  // ---- Which map

  private async offer(): Promise<void> {
    this.shelf ??= await Shelf.open().catch(error => {
      console.warn('The editor keeps nothing in this browser.', error)
      return null
    })
    const mine = await this.shelf?.ofGame(this.isGenerals) ?? []
    const list = (title: string, all: readonly { title: string; more: string; open(): void; remove?: () => void }[], empty: string): HTMLElement => {
      const lines = make('ul'), draw = (wish: string): void => lines.replaceChildren(...all.filter(({ title }) => title.toLowerCase().includes(wish.toLowerCase())).map(({ title, more, open, remove }) => make('li', {}, make('button', { type: 'button', onclick: open }, title, make('small', { textContent: more })), remove ? press('Delete', remove) : null)))
      draw('')
      return make('section', {}, make('h2', { textContent: title }), all.length > 12 ? text('', () => {}, { placeholder: 'Search', oninput: event => draw((event.target as HTMLInputElement).value) }) : null, all.length > 0 ? lines : make('p', { textContent: empty }))
    }
    const file = make('input', { type: 'file', accept: '.map,.zip', hidden: true }), rank = ({ isMission, players }: MapEntry): number => (isMission ? 0 : players > 1 ? 1 : 2) // At the end those that the game never shows: scenes, and trials of its makers.
    file.onchange = () => {
      const [one] = file.files ?? []
      if (one) void this.openFile(one).catch(error => this.say(`${one.name} cannot be opened: ${error instanceof Error ? error.message : error}.`, true))
    }
    const open = make('div', { className: 'open' },
      make('div', { className: 'row' }, Object.assign(press('New map', () => this.askNew()), { className: 'main' }), press('Open a map or a campaign from your disk', () => file.click()), press('Learn it in five minutes', () => this.learn()), this.isGenerals ? null : press('Take "Two Wolves" apart', () => void this.openExample('wolves').catch(error => this.say(`It cannot be opened: ${error instanceof Error ? error.message : error}`, true)), 'A mission for one or two that was made here from an empty map, with all that happens in it'), file),
      list('Yours', mine.map(map => ({
        title: map.title, more: new Date(map.changed).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), open: () => void this.begin(map, false),
        remove: () => void (confirm(`Delete ${map.title} from this browser?`) && this.shelf!.remove(map.id).then(() => this.offer())),
      })), 'Nothing yet. Open a map, and what you do to it is kept here.'),
      list('Maps of your game', this.lists.maps.toSorted((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, undefined, { numeric: true })).map((map: MapEntry) => ({ title: map.title, more: map.players > 1 ? `${map.players} players` : map.isMission ? 'Mission' : '', open: () => {
        this.say(`Opening ${map.title}`)
        this.tell({ do: 'read', path: map.path })
      } })), 'No map was found.'))
    this.root.dataset.state = 'offer'
    this.root.replaceChildren(this.root.firstElementChild!, make('div', { className: 'top' }, make('b', { textContent: 'Maps' }), make('small'), this.open ? press('Back', () => this.arrange()) : null, this.note), open)
  }

  /** A map, a map with what lies beside it, or a whole campaign */
  private async openFile(file: File): Promise<void> {
    const bytes = new Uint8Array(await file.arrayBuffer()), take = (title: string, bytes: Uint8Array, beside: Beside[]): Promise<void> => this.begin({ id: crypto.randomUUID(), title, path: '', isOfGame: false, bytes, beside, at: 0, changed: Date.now() }, true)
    if (!/\.zip$/i.test(file.name)) return take(file.name.replace(/\.map$/i, ''), bytes, [])
    const files = await unpackFile(bytes)
    if ([...files.keys()].some(path => /(^|\/)campaign\.json5$/i.test(path))) {
      if (!this.shelf) throw new Error('this browser keeps nothing, as in a private window, and a campaign has several maps')
      return this.openMap(await takeCampaign(this.shelf, bytes, this.isGenerals, folder => this.mapOfGame(folder)), CAMPAIGN_TAB)
    }
    const [path, map] = [...files].find(([path]) => /\.map$/i.test(path)) ?? []
    if (!path || !map) throw new Error('there is no map in it')
    const folder = path.slice(0, path.lastIndexOf('/') + 1), name = path.slice(folder.length)
    return take(name.replace(/\.map$/i, ''), map, [...files].flatMap(([other, bytes]) => other !== path && other.startsWith(folder) && !other.slice(folder.length).includes('/') ? [{ name: other.slice(folder.length), bytes }] : []))
  }
  /** A pack of this repository, which lies beside the page, as if somebody had opened its file */
  private async openExample(name: string): Promise<void> {
    this.say('It is coming')
    const place = new PackPlace(`examples/${name}`), { versions: [newest] } = await place.shelf(), bytes = newest && await place.pack(newest)
    if (!bytes) throw new Error('it does not come')
    await this.openFile(new File([bytes], `${name}.zip`))
  }
  private wantsMap: ((map: Extract<FromStage, { is: 'map' }> | null) => void) | null = null
  /** One of the game's own maps by its folder, or null */
  private async mapOfGame(folder: string): Promise<Extract<FromStage, { is: 'map' }> | null> {
    const entry = this.lists.maps.find(({ path, isOfGame }) => isOfGame && path.toLowerCase().endsWith(`\\${folder}\\${folder}.map`.toLowerCase()))
    return entry ? new Promise(answer => {
      this.wantsMap = answer
      this.tell({ do: 'read', path: entry.path })
    }) : null
  }
  knowTheirs(): void { this.theirs ??= new Theirs(this.games) }
  async whoseIs(on: OnShelf, map: MapData): Promise<Whose> {
    this.knowTheirs()
    const theirs = this.theirs!, file = writeMap(map), { width, height } = map.ground
    const stays = ({ game, folder }: TheirMap, more = ''): string => `Its map has too much of “${titleOf(folder)}” from ${NAMES[game]} in it, which is Electronic Arts': you can play it here, but it cannot go out to others.${more}`
    const entryOf = (folder: string): MapEntry | undefined => this.lists.maps.find(({ path, isOfGame }) => isOfGame && folderOf(path).toLowerCase() === folder.toLowerCase()), titleOf = (folder: string): string => entryOf(folder)?.title ?? folder
    let origin: Origin | null = on.isOfGame ? { ...on, isHere: true } : null
    if (!origin) {
      const behind = await theirs.behind(file), [nearest] = behind
      for (const { folder, isTurned } of behind) {
        const found = isTurned ? null : await this.mapOfGame(folder)
        if (!found) continue
        const { ground } = readMap(found.bytes, [], this.isGenerals)
        if (ground.width !== width || ground.height !== height) continue // Changes are those of a map that has kept its size.
        origin = { ...found, isHere: false }
        break
      }
      if (nearest && !origin) return { origin, stays: stays(nearest, entryOf(nearest.folder) ? ` Change “${titleOf(nearest.folder)}” from the list of your maps instead, and only your changes go out.` : '') }
      if (!origin) return { origin, stays: '' }
    }
    // What he has changed goes out, and that may be another map of theirs.
    const [other] = await theirs.behind(file, origin.bytes)
    return { origin, stays: other ? stays(other) : '' }
  }
  theirSounds(files: Files): Promise<Said[]> { return theirSounds(files, [this.games.zeroHour, this.games.generals]) }
  async openMap(id: string, tab: PanelKind | null = this.panel?.kind ?? null): Promise<void> {
    const map = (await this.shelf?.all())?.find(one => one.id === id)
    if (!map) return this.say('That map is no longer in this browser.', true)
    await this.begin(map, false)
    if (tab) this.turnTo(tab)
  }

  /** A new map out of a few choices. All of it can be changed by hand afterwards. */
  private askNew(): void {
    const wish: Start = { size: 160, country: 'green', hills: 0.5, hour: 2, you: 'FactionAmerica', enemy: 'FactionGLA', seed: Math.floor(Math.random() * 1e6), river: true, road: true, village: 2, woods: 0.5, ambushes: 0 }, now = { ...wish }, name = text('My mission', () => {})
    const pick = <K extends keyof Start>(title: string, key: K, all: readonly (readonly [Start[K], string])[]): HTMLElement => field(title, choice(all.map(([value, says]) => [String(value), says]), String(wish[key]), to => { now[key] = all.find(([value]) => String(value) === to)![0] }))
    const armies = this.lists.names.armies.filter(({ isPlayed }) => isPlayed).map(({ name, title }) => [name, title] as const)
    const dialog = make('dialog', { className: 'newmap' }, make('h2', { textContent: 'New map' }), field('Name', name),
      pick('Size', 'size', [[100, 'Small'], [160, 'Middle'], [240, 'Large'], [340, 'Very large']]), pick('Country', 'country', Object.entries(COUNTRIES).map(([name, { title }]) => [name as CountryName, title])), pick('Ground', 'hills', [[0, 'Level'], [0.5, 'Soft hills'], [1, 'Hilly']]),
      pick('Time', 'hour', [[1, 'Morning'], [2, 'Afternoon'], [3, 'Evening'], [4, 'Night']]), pick('You', 'you', armies), pick('Enemy', 'enemy', armies), make('h3', { textContent: 'To begin with' }),
      pick('River', 'river', [[false, 'None'], [true, 'One']]), pick('Road', 'road', [[false, 'None'], [true, 'One, with bridges']]), pick('Village', 'village', [[0, 'None'], [2, 'Small'], [3, 'Larger'], [5, 'A town']]), pick('Woods', 'woods', [[0, 'None'], [0.5, 'Some'], [1, 'Many']]),
      pick('Ambushes', 'ambushes', [[0, 'None'], [1, 'One'], [2, 'Two'], [3, 'Three'], [5, 'Five']]),
      make('div', { className: 'buttons' }, press('Cancel', () => dialog.close()), Object.assign(press('Make it', () => {
        dialog.close()
        this.say('Making the map')
        setTimeout(() => this.makeNew(name.value.trim() || 'My mission', now)) // First the page says so.
      }), { className: 'main' })))
    dialog.onclose = () => dialog.remove()
    this.root.append(dialog)
    dialog.showModal()
  }
  /** A level map with nothing on it, and a card that says what comes next */
  private learn(): void {
    const map = newMap({ size: 100, country: 'green', hills: 0, hour: 2, you: 'FactionAmerica', enemy: 'FactionGLA', seed: 1 })
    void this.begin({ id: crypto.randomUUID(), title: 'My first mission', path: '', isOfGame: false, bytes: writeMap(map), beside: [], at: 0, changed: Date.now() }, true).then(() => {
      this.lesson = new LessonCard(this.doc)
      this.root.append(this.lesson.element)
    })
  }
  private lesson: LessonCard | null = null
  private makeNew(title: string, wish: Start): void {
    try {
      const rooms = new Map(this.lists.kinds.map(({ name, room }) => [name, room])), { armies, soldiers } = this.lists.names
      const map = startMap(wish, {
        knows: name => rooms.has(name),
        roomOf: ({ name }) => rooms.get(name) ?? 10, widthOf: road => this.lists.roads.find(({ name }) => name === road)?.width ?? 40,
        soldierOf: side => { const army = armies.find(({ name }) => name === side.props.playerFaction)?.side ?? ''; return soldiers[army] ?? Object.entries(soldiers).find(([name]) => army.startsWith(name))?.[1] ?? Object.values(soldiers)[0] ?? '' },
      })
      void this.begin({ id: crypto.randomUUID(), title, path: '', isOfGame: false, bytes: writeMap(map), beside: besideOf(map, []), at: 0, changed: Date.now() }, true)
    } catch (error) {
      console.error(error)
      this.say(`The map could not be made: ${error instanceof Error ? error.message : error}`, true)
    }
  }

  private async begin(map: OnShelf, isNew: boolean): Promise<void> {
    this.say(`Opening ${map.title}`)
    let data: MapData
    try {
      data = readMap(map.bytes, map.beside, this.isGenerals)
    } catch (error) {
      return this.say(`${map.title} cannot be read: ${error instanceof Error ? error.message : error}`, true)
    }
    const deeds = isNew ? [] : await this.shelf?.deeds(map.id).catch(() => []) ?? []
    this.stop()
    this.lesson?.end()
    this.lesson = null
    this.open = new MapDoc(data, deeds, Math.min(map.at, deeds.length))
    this.opened = map
    this.chosen = NOBODY
    this.played = null
    const stops = [this.doc.hear((deed, by) => {
      this.say('') // That was about the one before.
      if (by !== 'stage') this.tell({ do: 'deed', deed })
      soon(this.draw)
    })]
    if (this.shelf) {
      if (isNew) void this.shelf.put(Object.assign(map, { isGenerals: this.isGenerals }))
      stops.push(this.shelf.keep(map, this.doc, error => error && this.say('This browser cannot keep it. Save it to your disk.', true)))
    }
    this.stop = () => stops.forEach(stop => stop())
    this.owner = this.owners()[0]?.[0] ?? ''
    const country = countryOf(data.ground.textures)
    this.drawn = { country, road: COUNTRIES[country].road, bridge: COUNTRIES[country].bridge }
    this.panel?.now.end?.()
    this.panel = null
    this.arrange()
    this.root.dataset.state = 'opening'
    this.tell({ do: 'open', map: data, beside: map.beside, camera: null })
  }

  // ---- The parts around the map

  /** What a change can be seen in */
  private readonly draw = (): void => {
    this.drawTop()
    this.drawRight()
  }
  private arrange(): void {
    this.drawTop()
    this.below.append(this.note) // The list of maps has had it in its own head.
    if (!this.panel) this.drawLeft()
    this.drawRight()
    this.root.replaceChildren(this.root.firstElementChild!, this.top, ...(this.panel ? [this.panel.now.left, this.map, this.panel.now.right, ...this.panel.now.below ? [this.panel.now.below] : []] : [this.left, this.map, this.right]), this.below, ...this.lesson && !this.lesson.isOver ? [this.lesson.element] : [])
  }
  /** Null is the map itself. */
  private turnTo(kind: PanelKind | null): void {
    this.panel?.now.end?.()
    this.panel = kind && { kind, now: kind.open(this) }
    if (this.panel) {
      this.panel.now.left.classList.add('left')
      this.panel.now.right.classList.add('right')
      this.take({ is: 'choose' })
    }
    this.arrange()
  }
  private drawTop(): void {
    const doc = this.doc, undo = press('Undo', () => this.undo(), 'Ctrl+Z'), redo = press('Redo', () => this.redo(), 'Ctrl+Y')
    undo.disabled = doc.at === 0
    redo.disabled = doc.at === doc.deeds.length
    if (doc.at > 0) undo.title = `${doc.deeds[doc.at - 1]!.name} (Ctrl+Z)`
    const play = press('Play', () => this.playOrBack(), 'F5')
    play.className = 'main'
    const tab = (name: string, kind: PanelKind | null): HTMLButtonElement => Object.assign(press(name, () => this.turnTo(kind)), { ariaPressed: String((this.panel?.kind ?? null) === kind) })
    renew(this.top, 'top', press('Maps', () => void this.offer()), make('b', { textContent: this.opened?.title ?? '' }), make('small', { textContent: doc.at > 0 ? `${doc.at} ${doc.at === 1 ? 'change' : 'changes'}` : '' }),
      ...(PANELS.length > 0 ? [tab('Map', null), ...PANELS.map(kind => tab(kind.name, kind))] : []), undo, redo, press('Save to disk', () => this.save()), press('Play from here', () => this.playOrBack(true)), play)
  }
  private save(): void {
    const name = (this.opened?.title ?? 'map').replace(/[^\w .-]+/g, ' ').trim() || 'map'
    const { map } = this.doc, files = [{ name: `${name}.map`, bytes: writeMap(map) }, ...besideOf(map, this.opened?.beside ?? [])]
    if (files.length === 1) return saveFile(files[0]!.name, new Blob([files[0]!.bytes as Uint8Array<ArrayBuffer>]))
    // With its texts and whatever else lies beside it, as the folder that the game looks for
    void writeZip(files.map(file => ({ name: `${name}/${file.name}`, content: file.bytes as Uint8Array<ArrayBuffer>, time: new Date() }))).then(zip => saveFile(`${name}.zip`, zip))
  }

  private take(tool: Tool): void {
    this.tool = tool
    this.map.dataset.tool = tool.is
    this.tell({ do: 'tool', tool })
    for (const button of this.left.querySelectorAll<HTMLElement>('[data-is]')) button.ariaPressed = String(button.dataset.is === (tool.is === 'area' && tool.isWater ? 'water' : tool.is === 'put' ? `put ${tool.name}` : tool.is === 'brush' ? tool.does : tool.is))
  }
  private propsOfNew(): Props { return { originalOwner: this.owner, objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false } }
  private drawLeft(): void {
    const tool = (name: string, tool: Tool, title: string): HTMLButtonElement => {
      const button = press(name, () => this.take(tool), title)
      button.dataset.is = tool.is === 'area' && tool.isWater ? 'water' : tool.is
      return button
    }
    const show = (name: string, key: keyof Shows): HTMLElement => check(name, this.shows[key], is => {
      this.shows = { ...this.shows, [key]: is }
      this.tell({ do: 'shows', shows: this.shows })
    })
    const turn = (name: string, isGround: boolean): HTMLElement => Object.assign(press(name, () => {
      this.isGround = isGround
      this.drawLeft()
    }), { ariaPressed: String(this.isGround === isGround) })
    const head = make('div', { className: 'tools head' }, turn('Things', false), turn('Ground', true))
    if (this.isGround) {
      const shown = this.swatches.size > 0
      this.left.replaceChildren(head, make('div', { className: 'tools' }, ...BRUSHES.map(([does, name, title]) => {
        const button = press(name, () => this.takeBrush(does), title)
        button.dataset.is = does
        return button
      })), this.strokes(), this.slider('Width', 'radius', 1, 40, 1), this.slider('Strength', 'strength', 0.05, 1, 0.05), show('What is too steep', 'steep'), text(this.wantedGround, () => {}, { placeholder: 'Find a texture', type: 'search', oninput: event => {
        this.wantedGround = (event.target as HTMLInputElement).value
        this.drawSwatches()
      } }), this.swatchList)
      if (!shown) this.brush.texture ||= this.doc.map.ground.textures[0]?.name ?? ''
      this.drawSwatches()
      return this.takeBrush('raise')
    }
    const search = text(this.wanted, () => {}, { placeholder: 'Find a thing', type: 'search', oninput: event => {
      this.wanted = (event.target as HTMLInputElement).value
      this.drawKinds()
    } })
    this.left.replaceChildren(head,
      make('div', { className: 'tools' }, tool('Choose', { is: 'choose' }, 'Click or pull a box. 1'), tool('Way', { is: 'way' }, 'Each click is the next point. Esc ends the way. 2'), tool('Area', { is: 'area', isWater: false, level: 0 }, 'Each click is a corner. Enter closes it. 3'),
        tool('Water', { is: 'area', isWater: true, level: 7 }, 'Each click is a corner. Enter closes it. 4')),
      make('div', {}, show('Names', 'names'), show('Way points', 'ways'), show('Areas', 'areas')),
      field('Whose', choice(this.owners(), this.owner, owner => {
        this.owner = owner
        if (this.tool.is === 'put') this.take({ ...this.tool, props: this.propsOfNew() })
      })),
      search, this.kindList)
    this.drawKinds()
    this.take({ is: 'choose' })
  }
  private wantedGround = ''
  private slider(name: string, key: 'radius' | 'strength', min: number, max: number, step: number): HTMLElement {
    const input = make('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(this.brush[key]) })
    input.oninput = () => {
      this.brush[key] = Number(input.value)
      if (this.stroke) this.takeStroke(this.stroke)
      else if (this.tool.is === 'brush') this.takeBrush(this.tool.does)
    }
    input.dataset.key = key
    return field(name, input)
  }
  private takeBrush(does: Brush): void {
    this.stroke = null
    this.take({ is: 'brush', does, ...this.brush })
  }
  /** What is drawn with one stroke, and out of which country and with which road */
  private stroke: 'river' | 'road' | 'wood' | 'village' | null = null
  private drawn: { country: CountryName; road: string; bridge: string } = { country: 'green', road: '', bridge: '' }
  private takeStroke(what: NonNullable<Editor['stroke']>): void {
    const { radius, strength } = this.brush, { country, road, bridge } = this.drawn
    this.take(what === 'river' ? { is: 'line', draws: 'river', width: Math.max(4, radius * 2) } : what === 'road' ? { is: 'line', draws: 'road', kind: road, bridge } : what === 'wood' ? { is: 'wood', radius, strength, country } : { is: 'village', size: Math.min(6, Math.max(1, Math.round(radius / 3))), country })
    this.stroke = what
    for (const button of this.left.querySelectorAll<HTMLElement>('[data-is]')) if (button.dataset.is === what) button.ariaPressed = 'true'
  }
  private strokes(): HTMLElement {
    const again = (): void => { if (this.stroke) this.takeStroke(this.stroke) }, names = (isBridge: boolean): [string, string][] => this.lists.roads.filter(one => one.isBridge === isBridge).map(({ name }): [string, string] => [name, name]).sort((a, b) => a[0].localeCompare(b[0]))
    return make('div', { className: 'strokes' }, make('div', { className: 'tools' }, ...STROKES.map(([what, name, title]) => {
      const button = press(name, () => this.takeStroke(what), title)
      button.dataset.is = what
      return button
    })),
      field('Country', choice(Object.entries(COUNTRIES).map(([name, { title }]) => [name, title]), this.drawn.country, name => {
        if (!isCountry(name)) return
        this.drawn = { country: name, road: COUNTRIES[name].road, bridge: COUNTRIES[name].bridge }
        this.drawLeft()
      })),
      field('Road', choice(names(false), this.drawn.road, road => { this.drawn.road = road; again() })), field('Bridge', choice(names(true), this.drawn.bridge, bridge => { this.drawn.bridge = bridge; again() })))
  }
  /** Those of this map first, then all others of the game by their sort. Their pictures come when they are needed. */
  private drawSwatches(): void {
    const own = new Set(this.doc.map.ground.textures.map(({ name }) => name)), wish = this.wantedGround.toLowerCase(), all = this.lists.grounds.filter(({ name, title }) => `${name} ${title}`.toLowerCase().includes(wish)), parts: Node[] = [], lacks: string[] = []
    const draw = (title: string, some: readonly Swatch[]): void => {
      if (some.length === 0) return
      parts.push(make('h3', { textContent: title }), make('div', {}, ...some.map(({ name, title }) => {
        const picture = this.swatches.get(name)?.picture, button = make('button', { type: 'button', title, ariaPressed: String(this.brush.texture === name), onclick: () => {
          this.brush.texture = name
          this.takeBrush('paint')
          this.drawSwatches()
        } })
        if (!this.swatches.has(name)) lacks.push(name)
        if (picture) {
          const canvas = make('canvas', { width: 32, height: 32 })
          canvas.getContext('2d')!.putImageData(new ImageData(picture, 32, 32), 0, 0)
          button.append(canvas)
        }
        return button
      })))
    }
    draw('On this map', all.filter(({ name }) => own.has(name)))
    const others = all.filter(({ name }) => !own.has(name)), sorts = new Map<string, Swatch[]>()
    for (const one of others) sorts.set(one.sort.replace(/_\d+$/, ''), [...sorts.get(one.sort.replace(/_\d+$/, '')) ?? [], one])
    for (const [sort, some] of [...sorts].sort(([a], [b]) => a.localeCompare(b))) draw(sort.charAt(0) + sort.slice(1).toLowerCase().replaceAll('_', ' '), some)
    this.swatchList.replaceChildren(...parts)
    // A few at a time, so that the worker goes on showing the map.
    if (lacks.length > 0) this.tell({ do: 'swatches', names: lacks.slice(0, 12) })
  }
  private drawKinds(): void {
    const wish = this.wanted.toLowerCase().split(/\s+/).filter(word => word !== ''), side = this.sideOfOwner()
    const all = this.lists.kinds.filter(({ name, title, side: own }) => wish.every(word => `${title} ${name}`.toLowerCase().includes(word)) && (wish.length > 0 || own === side || own === '' || own === 'Civilian'))
    const parts: Node[] = []
    for (const [sort, title] of Object.entries(TITLES)) {
      const some = all.filter(kind => kind.sort === sort).sort(inUse(side)).slice(0, wish.length > 0 ? 120 : 60)
      if (some.length === 0) continue
      parts.push(make('h3', { textContent: title }), ...some.map(({ name, title }) => {
        const button = make('button', { type: 'button', title: name, ariaPressed: String(this.tool.is === 'put' && this.tool.name === name), data: { is: `put ${name}` }, onclick: () => this.take({ is: 'put', name, props: this.propsOfNew() }) }, title || name, title ? make('small', { textContent: name }) : null)
        return button
      }))
    }
    this.kindList.replaceChildren(...(parts.length > 0 ? parts : [make('h3', { textContent: 'Nothing is called so.' })]))
  }
  /** Whose something can be: the team of each side, and its groups */
  private owners(): [value: string, text: string][] {
    const { map } = this.doc, words = (value: Value | undefined): string => (typeof value === 'string' ? value : typeof value === 'object' && 'text' in value ? value.text : '')
    const sides = new Map(inOrder(map.sides).map(({ props }) => [words(props.playerName), words(props.playerDisplayName) || words(props.playerName) || 'Nobody']))
    return inOrder(map.teams).map(({ props }): [string, string] => {
      const name = words(props.teamName), owner = words(props.teamOwner)
      return [name, name === `team${owner}` ? sides.get(owner) ?? owner : `${sides.get(owner) ?? owner}: ${name}`]
    }).sort((a, b) => Number(a[1].includes(': ')) - Number(b[1].includes(': ')) || a[1].localeCompare(b[1]))
  }
  private sideOfOwner(): string {
    const { map } = this.doc, team = [...map.teams.values()].find(({ props }) => props.teamName === this.owner), side = [...map.sides.values()].find(({ props }) => props.playerName === team?.props.teamOwner)
    return String(side?.props.playerFaction ?? '').replace(/^Faction/, '')
  }

  // ---- What is chosen

  private setAll(name: string, things: readonly Thing[], change: (thing: Thing) => Thing): void {
    this.doc.do(name, things.map((was): Change => ({ in: 'things', was, is: change(was) })))
  }
  private setProp(things: readonly Thing[], key: string, value: Value | null): void {
    this.setAll('Change', things, thing => {
      const { [key]: _, ...rest } = thing.props
      return { ...thing, props: value === null ? rest : { ...rest, [key]: value } }
    })
  }
  /** A group has a name by which sentences speak of it. Whose they were, his it is. Tents and trees that a box has taken along stay out, when there is anybody who can go somewhere. */
  private makeGroup(all: readonly Thing[]): void {
    const moves = all.filter(({ name }) => /^(INFANTRY|VEHICLE)$/.test(this.kindOf.get(name)?.sort ?? '')), things = moves.length > 0 ? moves : all
    this.chosen = { things: things.map(({ id }) => id), areas: [] }
    this.tell({ do: 'chosen', chosen: this.chosen })
    const { map } = this.doc, old = groupOf(map, textOf(things[0]!.props.originalOwner)), name = freeName(new Set(namesOf(map, 'group')), 'Group 1')
    this.doc.do('A new group', [
      { in: 'teams', was: null, is: { id: this.doc.newId(), props: { teamName: name, teamOwner: textOf(old?.props.teamOwner), teamIsSingleton: true } } },
      ...things.map((was): Change => ({ in: 'things', was, is: { ...was, props: { ...was.props, originalOwner: name } } })),
    ])
  }
  /** A new name goes into every sentence that speaks of it. Who has had none is spoken of nowhere. */
  private call(named: 'thing' | 'way point', one: Thing, old: string, name: string): void {
    const key = named === 'thing' ? 'objectName' : 'waypointName', isOnly = [...this.doc.map.things.values()].filter(({ props }) => props[key] === old).length === 1
    if (name === '' || old === '' || !isOnly) return this.setProp([one], key, name === '' ? null : name)
    this.doc.do('Name', rename(this.doc.map, named, old, name))
  }
  private drawRight(): void {
    if (this.panel) return this.panel.now.redraw()
    const { map } = this.doc, things = this.chosen.things.flatMap(id => map.things.get(id) ?? []), areas = this.chosen.areas.flatMap(id => map.areas.get(id) ?? [])
    const draw = (...inside: (Node | string | null)[]): void => renew(this.right, [...things, ...areas].map(({ id }) => id).join(' '), ...inside)
    const act = make('div', { className: 'row' }, press('Copy', () => this.copy(), 'Ctrl+C'), press('Delete', () => this.remove(), 'Del'))
    const [one] = things
    if (things.length === 0 && areas.length === 0) return draw(...this.ofMap())
    if (things.length + areas.length > 1 || !one) {
      const [area] = areas
      if (things.length === 0 && areas.length === 1) return draw(...this.ofArea(area!), act)
      const placed = things.filter(thing => !isWayPoint(thing) && !isRoadEnd(thing))
      return draw(make('h2', { textContent: `${things.length + areas.length} chosen` }), make('small'), ...(placed.length > 0 ? this.ofThings(placed) : []), act, ...(placed.length > 0 ? [make('div', { className: 'row' }, press('Make a group of them', () => this.makeGroup(placed), 'Sentences speak of groups.'))] : []))
    }
    if (isWayPoint(one)) return draw(...this.ofPoint(one), act)
    if (isRoadEnd(one)) return draw(make('h2', { textContent: one.flags & 48 ? 'Bridge' : 'Road' }), make('small', { textContent: one.name }), act)
    const kind = this.kindOf.get(one.name)
    draw(make('h2', { textContent: kind?.title || one.name }), make('small', { textContent: kind?.title ? one.name : '' }),
      field('Name', text(String(one.props.objectName ?? ''), name => this.call('thing', one, String(one.props.objectName ?? ''), name.trim() === '' ? '' : freeName(thingNames(map), name.trim())))),
      field('Turned to', text(String(Math.round(one.angle * 180 / Math.PI)), degrees => this.setAll('Turn', [one], thing => ({ ...thing, angle: Number(degrees) * Math.PI / 180 || 0 })), { type: 'number' })),
      field('Above ground', text(String(one.z), z => this.setAll('Raise', [one], thing => ({ ...thing, z: Number(z) || 0 })), { type: 'number' })),
      ...this.ofThings([one]), act)
  }
  private ofMap(): Node[] {
    const { map } = this.doc, things = [...map.things.values()], { ground } = map, count = (all: number, one: string, more: string): string => `${all} ${all === 1 ? one : more}`
    return [make('h2', { textContent: this.opened?.title ?? '' }), make('small', { textContent: this.opened?.isOfGame ? 'A map of the game. Yours is a copy.' : '' }),
      field('Name', text(this.opened?.title ?? '', name => this.rename(name.trim()))),
      ...[`${ground.width - 2 * ground.border - 1} by ${ground.height - 2 * ground.border - 1} cells`, count(things.filter(thing => !isWayPoint(thing) && !isRoadEnd(thing)).length, 'thing', 'things'), count(things.filter(isWayPoint).length, 'way point', 'way points'),
        count(map.areas.size, 'area', 'areas'), count(map.teams.size, 'group', 'groups'), count(map.scripts.size, 'script', 'scripts')].map(line => make('div', { textContent: line }))]
  }
  /** The name of the map, by which its file is called too. It is no step that one takes back. */
  private rename(title: string): void {
    const { opened } = this
    if (!opened || title === '' || title === opened.title) return soon(this.draw)
    Object.assign(opened, { title })
    this.shelf?.put({ ...opened }).catch(error => this.say(`The name could not be kept: ${error}`, true))
    soon(this.draw)
  }
  private ofThings(things: readonly Thing[]): Node[] {
    /** What all of them say, or null where they differ */
    const all = <T extends Value>(key: string, usual: T): T | null => { const first = (things[0]!.props[key] ?? usual) as T; return things.every(({ props }) => (props[key] ?? usual) === first) ? first : null }
    const pick = (name: string, key: string, usual: number, options: readonly (readonly [number, string])[]): HTMLElement => {
      const value = all(key, usual), list = options.map(([value, text]) => [String(value), text] as const)
      return field(name, choice(value === null || !options.some(([one]) => one === value) ? [[String(value ?? ''), value === null ? 'different' : String(value)], ...list] : list, String(value ?? ''), to => to !== '' && this.setProp(things, key, Number(to))))
    }
    const is = (name: string, key: string, usual: boolean): HTMLElement => {
      const value = all(key, usual), line = check(name, value ?? false, to => this.setProp(things, key, to))
      line.querySelector('input')!.indeterminate = value === null
      return line
    }
    const owner = all('originalOwner', ''), owners = this.owners(), { map } = this.doc, team = owner === null ? undefined : groupOf(map, owner), isOwn = team !== undefined && team !== null && owner !== `team${textOf(team.props.teamOwner)}`
    return [
      field('Whose', choice(owner !== null && owners.some(([value]) => value === owner) ? owners : [[owner ?? '', owner === null ? 'different' : owner || 'nobody'], ...owners], owner ?? '', to => this.setProp(things, 'originalOwner', to))),
      isOwn ? field('Group', text(owner!, name => name.trim() !== '' && name.trim() !== owner && this.doc.do('Name', rename(map, 'group', owner!, freeName(new Set(namesOf(map, 'group')), name.trim()))))) : null,
      field('Health %', text(String(all('objectInitialHealth', 100) ?? ''), to => to !== '' && this.setProp(things, 'objectInitialHealth', Math.max(0, Math.round(Number(to)) || 0)), { type: 'number', min: '0' })),
      pick('Rank', 'objectVeterancy', 0, [[0, 'None'], [1, 'Veteran'], [2, 'Elite'], [3, 'Heroic']]),
      pick('Until something happens', 'objectAggressiveness', 0, [[-2, 'Sleeps'], [-1, 'Only hits back'], [0, 'As usual'], [1, 'Looks out'], [2, 'Attacks who comes near']]),
      is('Can be destroyed', 'notIndestructible', true), is('Has power', 'objectPowered', true), is('Works', 'objectEnabled', true), is('Can be sold', 'notUnsellable', true),
    ].flatMap(line => line ?? []).map(line => this.turnedRound(line, things))
  }
  /** Two of the original's words say what is not. Here stands what is. */
  private turnedRound(line: HTMLElement, things: readonly Thing[]): HTMLElement {
    for (const [name, key] of [['Can be destroyed', 'objectIndestructible'], ['Can be sold', 'objectUnsellable']] as const) {
      if (line.textContent !== name) continue
      const box = line.querySelector('input')!, not = things.filter(({ props }) => props[key] === true).length
      box.checked = not === 0
      box.indeterminate = not > 0 && not < things.length
      box.onchange = event => this.setProp(things, key, !(event.currentTarget as HTMLInputElement).checked)
    }
    return line
  }
  private ofPoint(point: Thing): Node[] {
    const { map } = this.doc, label = (key: string): string => String(point.props[key] ?? '')
    return [make('h2', { textContent: 'Way point' }), make('small'),
      field('Name', text(label('waypointName'), name => name.trim() !== '' && this.call('way point', point, label('waypointName'), freeName(placeNames(map), name.trim())))),
      ...[1, 2, 3].map(n => field(n === 1 ? 'Name of its way' : '', text(label(`waypointPathLabel${n}`), name => this.setWay(point, `waypointPathLabel${n}`, name.trim()))))]
  }
  /** A way has its name on each of its points. */
  private setWay(point: Thing, key: string, name: string): void {
    const { map } = this.doc, points = new Map([...map.things.values()].filter(isWayPoint).map(thing => [Number(thing.props.waypointID), thing])), seen = new Set([Number(point.props.waypointID)])
    for (const at of seen) for (const { from, to } of map.links.values()) if (from === at || to === at) [from, to].forEach(one => seen.add(one))
    this.setProp([...seen].flatMap(at => points.get(at) ?? []), key, name === '' ? null : name)
  }
  /** What each player may build there at most, where the pro rule for it is on (docs/maps.md). It stands in the name. */
  private limitOf(name: string, call: (name: string) => unknown): Node[] {
    const limit = readLimit(name), what = choice([['', 'None'], ...LIMITED.map((it): [string, string] => [it, `${it[0]!.toUpperCase()}${it.slice(1)}`])], limit?.what ?? '', chosen => {
      const kind = LIMITED.find(it => it === chosen)
      call(kind ? writeLimit({ most: limit?.most ?? 2, what: kind, place: limit?.place ?? name }) : limit?.place || 'Area 1')
    })
    what.title = 'What each player may build here, in a match with the pro rule "Limits of this map"'
    return [field('Limit', what), ...(limit ? [field('At most', text(String(limit.most), to => /^\d{1,2}$/.test(to.trim()) && call(writeLimit({ ...limit, most: Number(to) })), { type: 'number' }))] : [])]
  }
  private ofArea(area: Area): Node[] {
    const { map } = this.doc, set = (name: string, is: Area): void => this.doc.do(name, [{ in: 'areas', was: area, is }])
    const call = (name: string): unknown => name.trim() !== '' && this.doc.do('Name', rename(map, 'area', area.name, freeName(placeNames(map), name.trim())))
    return [make('h2', { textContent: area.isWater ? 'Water' : 'Area' }), make('small', { textContent: `${area.points.length} corners` }),
      field('Name', text(area.name, call)),
      ...(area.isWater ? [] : this.limitOf(area.name, call)),
      ...(area.isWater ? [field('Height', text(String(area.points[0]?.z ?? 0), to => set('Height of the water', { ...area, points: area.points.map(({ x, y }) => ({ x, y, z: Math.round(Number(to)) || 0 })) }), { type: 'number' }))] : [])]
  }

  private widen(by: number): void {
    const input = this.left.querySelector<HTMLInputElement>('input[data-key=radius]')
    if (!input) return
    input.value = String(Number(input.value) + by)
    input.dispatchEvent(new Event('input'))
  }
  /** One thing after the other: what is half done, the tool, and at last what is chosen */
  private escape(): void {
    const isIdle = this.tool.is === 'choose'
    this.asks?.(null)
    this.asks = null
    this.take({ is: 'choose' })
    if (!isIdle) return
    this.chosen = NOBODY
    this.tell({ do: 'chosen', chosen: NOBODY })
    soon(this.draw)
  }

  // ---- Deeds

  undo(): void { const name = this.open?.undo(); if (name) this.say(`Undone: ${name}`) }
  redo(): void { const name = this.open?.redo(); if (name) this.say(`Done again: ${name}`) }
  private remove(): void {
    const { things, areas } = this.chosen
    this.doc.do(things.length + areas.length === 1 ? 'Delete' : `Delete ${things.length + areas.length}`, remove(this.doc.map, this.chosen))
  }
  private copy(): void {
    this.clip = copy(this.doc.map, this.chosen) ?? this.clip
    if (this.clip) this.say(`${isMac ? '⌘' : 'Ctrl+'}V puts it where the mouse is.`)
  }
  private paste(): void {
    if (!this.clip) return
    const { changes, picked } = paste(this.doc.map, () => this.doc.newId(), this.clip, this.mouse)
    this.doc.do('Paste', changes)
    this.chosen = picked
    this.tell({ do: 'chosen', chosen: picked })
    soon(this.draw)
  }
  /** Where it is on the map */
  private mouse: [number, number] = [0, 0]

  /** For a panel: what does he click on next? Null when he does something else. */
  ask(what: Extract<Tool, { is: 'ask' }>['for'] | null): Promise<Answer | null> {
    const old = this.asks
    this.asks = null
    old?.(null)
    if (what === null) {
      if (this.tool.is === 'ask') this.take({ is: 'choose' })
      if (old) this.say('')
      return Promise.resolve(null)
    }
    return new Promise(answer => {
      this.take({ is: 'ask', for: what })
      this.asks = answer
      this.say(`Click on ${what === 'area' ? 'an area' : what === 'place' ? 'a place' : `a ${what}`}.`)
    })
  }

  playOrBack(isFromHere = false): void {
    if (this.isPlaying) return this.tell({ do: 'back' })
    if (!this.open || this.root.dataset.state !== 'open') return
    this.isPlaying = true
    this.root.classList.add('playing')
    this.canvas.focus()
    this.tell({ do: 'play', map: this.doc.map, isFromHere })
  }

  // ---- Mouse and keys

  private bindMap(): void {
    const { map } = this, { signal } = this.ended
    const where = (event: MouseEvent): { x: number; y: number } => {
      const { left, top, width, height } = this.canvas.getBoundingClientRect(), scale = Math.min(width / this.canvas.width, height / this.canvas.height)
      return { x: (event.clientX - left - (width - this.canvas.width * scale) / 2) / (this.canvas.width * scale), y: (event.clientY - top - (height - this.canvas.height * scale) / 2) / (this.canvas.height * scale) }
    }
    const point = (what: 'down' | 'move' | 'up' | 'double', event: MouseEvent): void => this.tell({ do: 'pointer', what, button: event.button, ...where(event), shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey })
    map.addEventListener('pointerdown', event => {
      map.focus()
      map.setPointerCapture(event.pointerId)
      point('down', event)
    }, { signal })
    map.addEventListener('pointermove', event => point('move', event), { signal })
    map.addEventListener('pointerup', event => point('up', event), { signal })
    map.addEventListener('dblclick', event => point('double', event), { signal })
    map.addEventListener('wheel', event => {
      event.preventDefault()
      this.tell({ do: 'wheel', notches: -Math.sign(event.deltaY) * Math.min(1, Math.abs(event.deltaY) / 60), ...where(event) })
    }, { signal, passive: false })
    // The game hears nothing of what is done in the editor.
    for (const kind of ['mousedown', 'mousemove', 'wheel', 'contextmenu', 'auxclick', 'keydown'] as const) this.root.addEventListener(kind, event => {
      event.stopPropagation()
      if (kind === 'contextmenu') event.preventDefault()
    }, { signal })
  }
  private readonly held = new Set<string>()
  private scroll(): void {
    const is = (...codes: string[]): number => Number(codes.some(code => this.held.has(code)))
    this.tell({ do: 'scroll', x: is('ArrowRight', 'KeyD') - is('ArrowLeft', 'KeyA'), y: is('ArrowUp', 'KeyW') - is('ArrowDown', 'KeyS'), turn: is('KeyE') - is('KeyQ') })
  }
  private bindKeys(): void {
    const { signal } = this.ended
    addEventListener('keydown', event => {
      if (event.code === 'F5' && !event.shiftKey && !event.ctrlKey && !event.metaKey && (this.isPlaying || this.root.dataset.state === 'open')) {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) this.playOrBack()
        return
      }
      if (this.isPlaying) return
      // Where he writes it is for that field, and ends below at the editor itself.
      if ((event.target as HTMLElement).matches?.('input, select, textarea')) return
      event.stopPropagation()
      if (this.root.dataset.state !== 'open') return
      const hasCtrl = event.ctrlKey || event.metaKey, acts: Record<string, () => void> = hasCtrl
        ? { KeyZ: () => (event.shiftKey ? this.redo() : this.undo()), KeyY: () => this.redo(), KeyC: () => this.copy(), KeyV: () => this.paste(), KeyS: () => this.save(), KeyX: () => { this.copy(); this.remove() }, KeyD: () => { this.copy(); this.paste() } }
        : {
            Delete: () => this.remove(), Backspace: () => this.remove(), Enter: () => this.tell({ do: 'finish' }),
            Escape: () => this.escape(),
            BracketLeft: () => this.widen(-1), BracketRight: () => this.widen(1),
            ...(this.isGround && !this.panel ? Object.fromEntries(BRUSHES.map(([does], i) => [`Digit${i + 1}`, () => this.takeBrush(does)]).concat(STROKES.map(([what], i) => [`Digit${(i + 7) % 10}`, () => this.takeStroke(what)]))) : {
            Digit1: () => this.take({ is: 'choose' }), Digit2: () => this.take({ is: 'way' }), Digit3: () => this.take({ is: 'area', isWater: false, level: 0 }), Digit4: () => this.take({ is: 'area', isWater: true, level: 7 }),
            }),
          }
      const act = acts[event.code]
      if (act) {
        event.preventDefault()
        return act()
      }
      if (hasCtrl || !/^(Arrow|Key[WASDQE]$)/.test(event.code)) return
      event.preventDefault()
      this.held.add(event.code)
      this.scroll()
    }, { capture: true, signal })
    addEventListener('keyup', event => {
      if (!this.held.delete(event.code)) return
      this.scroll()
    }, { capture: true, signal })
    addEventListener('blur', () => {
      this.held.clear()
      this.scroll()
    }, { signal })
  }
}
