// The tab 'Campaign': the missions in their order, what one reads and hears before each, where it goes on, and what comes along. It is kept as it is made, and goes out as a pack (docs/campaigns.md).

import { type Draft, type DraftMission, draftOfPack, freePath, type MapFolder, packOfDraft, pathName, withChange, withMission, withOrder, withoutMission } from '../../../editor/campaignwork.ts'
import { inOrder, MapDoc } from '../../../editor/doc.ts'
import { alignedTo, CHANGES, changesOf, deedFor, makeWhole, readChanges, writeChanges } from '../../../editor/changes.ts'
import type { MapData } from '../../../editor/map.ts'
import { besideOf, readMap, writeMap } from '../../../editor/mapfile.ts'
import { namesOf, textOf } from '../../../editor/names.ts'
import { groupsOf, playerOf } from '../../../editor/people.ts'
import { unpacked } from '../../../formats/map.ts'
import { sha256 } from '../../../formats/sha256.ts'
import { EARLY } from '../../../packs/campaign.ts'
import { type Files, packFile, type Said, unpackFile } from '../../../packs/pack.ts'
import { SORTS } from '../../../packs/assets.ts'
import { saveFile } from '../../desktop-page.ts'
import { pictureFor } from '../brand.ts'
import { type Desk, folderOf, type Origin, type Panel, type PanelKind } from './desk.ts'
import { copyText } from '../copytext.ts'
import { allDrafts, dropDraft, keepDraft, keepTried, SENT, type Tried } from './drafts.ts'
import { check, choice, field, make, press, said, text, wear } from './look.ts'
import { renew, soon } from './renew.ts'
import type { OnShelf, Shelf } from './shelf.ts'

const STYLE = `
.edit .saga { overflow: auto }
.edit .left.saga .field { grid-template-columns: 4.6rem 1fr }
.edit .saga li { display: block; padding: 0; border: 0 }
.edit .saga h3 { margin: 1rem 0 .3rem; color: var(--dim); font-size: .78rem; font-weight: 600 }
.edit .saga h3:first-child { margin-top: 0 }
.edit .saga ol { display: grid; gap: .2rem; margin: 0; padding: 0; list-style: none }
.edit .saga li button { display: block; width: 100%; padding: .3rem .5rem; text-align: left; font-weight: 400; white-space: normal; overflow-wrap: anywhere }
.edit .saga li small { display: block; color: var(--dim); font-size: .74rem; line-height: 1.25 }
.edit .saga [aria-pressed=true] small { color: inherit }
.edit .saga textarea { box-sizing: border-box; width: 100%; min-height: 9rem; padding: .4rem .5rem; border: 1px solid var(--edge); border-radius: .25rem; background: #131310; color: inherit; font: inherit; line-height: 1.45; resize: vertical }
.edit .saga img { display: block; width: 100%; max-height: 10rem; object-fit: cover; border-radius: .3rem; margin: .3rem 0 }
.edit .saga audio { width: 100%; height: 2rem }
.edit .saga p { margin: .3rem 0; color: var(--dim) }
.edit .saga .wrong { margin: .4rem 0; padding: .4rem .6rem; border-left: 2px solid #c98a2b; background: #2b2314 }
`
const PEOPLE = [['1 1', 'one'], ['1 2', 'one or two'], ['2 2', 'two'], ['1 4', 'one to four']] as const

/** A map of his as it is now, with all that he has done to it */
export async function mapOnShelf(shelf: Shelf, id: string, isGenerals: boolean): Promise<{ on: OnShelf; map: MapData } | null> {
  const on = (await shelf.all()).find(one => one.id === id)
  if (!on) return null
  const deeds = await shelf.deeds(id)
  return { on, map: new MapDoc(readMap(on.bytes, on.beside, isGenerals), deeds, Math.min(on.at, deeds.length)).map }
}

/** A pack with a campaign, as a file that somebody opens: his maps and a draft. Throws with a word when it is none. Gives the map of its first mission. */
export async function takeCampaign(shelf: Shelf, file: Uint8Array<ArrayBuffer>, isGenerals: boolean, ofGame: (folder: string) => Promise<Pick<OnShelf, 'path' | 'bytes' | 'beside'> | null>): Promise<string> {
  const maps: OnShelf[] = [], changed: { id: string; title: string; bytes: Uint8Array }[] = [], files: Files = await unpackFile(file)
  const { draft, mistakes } = draftOfPack(files, () => crypto.randomUUID(), (title, all) => {
    const own = all.find(({ name }) => name.toLowerCase() === `${title}.map`.toLowerCase()), id = crypto.randomUUID()
    const changes = all.find(({ name }) => name === CHANGES)
    if (!own && changes) changed.push({ id, title, bytes: changes.bytes })
    if (own) maps.push({ id, title, path: '', isOfGame: false, bytes: own.bytes, beside: all.filter(one => one !== own).map(({ name, bytes }) => ({ name, bytes })), at: 0, changed: Date.now() })
    return id
  })
  if (draft && (draft.isGenerals ?? false) !== isGenerals) throw new Error(`it is a campaign for ${isGenerals ? 'Zero Hour' : 'Generals'}, the other game`)
  if (!draft) throw new Error(mistakes.length > 0 ? `${mistakes[0]!.file}, line ${mistakes[0]!.line}: ${mistakes[0]!.text}` : 'there is no campaign in it')
  // First all of it is made whole: of a campaign that cannot be opened nothing stays behind.
  const whole = []
  for (const { id, title, bytes } of changed) {
    const changes = readChanges(bytes), found = await ofGame(changes.of.map)
    if (!found) throw new Error(`your copy of the game has no map ${changes.of.map}`)
    const old = readMap(found.bytes, found.beside, isGenerals), { made, lacks, pieces } = makeWhole(old, changes)
    if (!made) throw new Error(`your copy of the game has another ${changes.of.map}: ${lacks} of ${pieces} pieces that were changed are not in it`)
    whole.push({ id, title, found, old, made })
  }
  for (const map of maps) await shelf.put({ ...map, isGenerals })
  for (const { id, title, found, old, made } of whole) {
    // It lies there like any map of the game that he has changed, and the first step back is the map as it was.
    const map: OnShelf = { id, title, path: found.path, bytes: found.bytes, beside: found.beside, isOfGame: true, isGenerals, at: 0, changed: Date.now() }, doc = new MapDoc(readMap(found.bytes, found.beside, isGenerals))
    await shelf.put(map)
    await new Promise<void>((kept, fail) => {
      const stop = shelf.keep(map, doc, error => { stop(); error ? fail(error) : kept() })
      doc.do(`The changes of ${draft.name}`, deedFor(old, made))
    })
  }
  await keepDraft(draft)
  return draft.missions[0]!.map
}

/** What of a map goes into a pack: all of it if it is his own, and only the changes of one of the game's */
function filesOf(on: OnShelf, map: MapData, origin: Origin | null, folder: string, isGenerals: boolean): { name: string; bytes: Uint8Array }[] {
  if (!origin) return [{ name: `${folder}.map`, bytes: writeMap(map) }, ...besideOf(map, on.beside)]
  const old = readMap(origin.bytes, origin.beside, isGenerals)
  return [{ name: CHANGES, bytes: writeChanges(changesOf(old, origin.isHere ? map : alignedTo(old, map), folderOf(origin.path), sha256(unpacked(origin.bytes)))) }]
}

class CampaignTab implements Panel {
  readonly left = make('div', { className: 'saga' })
  readonly right = make('div', { className: 'saga' })
  private declare readonly desk: Desk
  private all: Draft[] = []
  private draft: Draft | null = null
  /** The mission that is open on the right */
  private key = ''
  /** As it was before each change, to take back */
  private readonly before: Draft[] = []
  private mistakes: Said[] = []
  private maps: OnShelf[] = []
  private readonly known = new Map<string, MapData>()

  constructor(desk: Desk) {
    this.desk = desk
    wear('saga', STYLE)
    desk.knowTheirs() // So that it is done when he saves.
    void this.load()
  }
  redraw(): void { soon(this.draw) }

  private async load(): Promise<void> {
    const { shelf, kept } = this.desk
    if (!shelf) return this.left.replaceChildren(make('p', { textContent: 'This browser keeps nothing, and a campaign has to be kept. A private window is mostly the reason.' }))
    const [all, maps] = await Promise.all([allDrafts(), shelf.ofGame(this.desk.isGenerals)])
    this.all = all.filter(({ isGenerals }) => isGenerals === true === this.desk.isGenerals)
    this.maps = maps
    this.draft = this.all.find(({ missions }) => missions.some(({ map }) => map === kept.id)) ?? this.all[0] ?? null
    this.key = this.draft?.missions.find(({ map }) => map === kept.id)?.key ?? this.draft?.missions[0]?.key ?? ''
    await this.read()
  }
  /** What the map of the mission that is open says: its groups and counters */
  private async read(): Promise<void> {
    const mission = this.draft?.missions.find(({ key }) => key === this.key), { shelf, kept } = this.desk
    this.redraw()
    if (mission && mission.map !== kept.id && !this.known.has(mission.map)) {
      const found = await mapOnShelf(shelf!, mission.map, this.desk.isGenerals).catch(() => null)
      if (found) this.known.set(mission.map, found.map)
      this.redraw()
    }
  }
  private mapOf(id: string): MapData | null { return id === this.desk.kept.id ? this.desk.doc.map : this.known.get(id) ?? null }

  /** All that is done says what it makes of the campaign as it is then, and not as it was when the button was drawn: between the two somebody may have left a field in which he wrote. */
  private set(change: (now: Draft) => Draft): void {
    const { draft } = this, next = draft && change(draft)
    if (!draft || next === draft) return
    this.before.push(draft)
    this.keep(next!)
  }
  private undo(): void {
    const old = this.before.pop()
    if (old) this.keep(old)
  }
  private keep(draft: Draft): void {
    this.draft = { ...draft, changed: Date.now() }
    this.all = [this.draft, ...this.all.filter(({ id }) => id !== draft.id)]
    this.mistakes = []
    if (!draft.missions.some(({ key }) => key === this.key)) this.key = draft.missions[0]?.key ?? ''
    keepDraft(this.draft).catch(error => this.desk.say(`The campaign could not be kept: ${error}`, true))
    void this.read()
  }
  private change(key: string, more: (now: DraftMission) => Partial<DraftMission>): void {
    this.set(draft => {
      const mission = draft.missions.find(one => one.key === key)
      return mission ? withChange(draft, key, more(mission)) : draft
    })
  }
  private attempt(act: () => void): void {
    try {
      act()
    } catch (error) { this.desk.say((error as Error).message, true) }
  }
  private show(key: string): void {
    this.key = key
    void this.read()
  }

  private readonly draw = (): void => {
    renew(this.left, this.draft?.id ?? '', ...this.ofCampaign())
    renew(this.right, `${this.draft?.id} ${this.key}`, ...this.ofMission())
    if (this.isNews) this.left.querySelector('.wrong')?.scrollIntoView({ block: 'nearest' })
    this.isNews = false
  }
  /** What is wrong has just been found. */
  private isNews = false

  // ---- Left: the campaign

  private begin(): void {
    const { kept } = this.desk, empty: Draft = { id: crypto.randomUUID(), name: 'My campaign', author: this.all[0]?.author ?? '', says: '', version: 1, missions: [], files: {}, changed: Date.now(), ...this.desk.isGenerals && { isGenerals: true } }
    this.before.length = 0
    this.keep(withMission(empty, kept.title, kept.id))
  }
  private ofCampaign(): (Node | string)[] {
    const { draft, all, desk: { kept } } = this
    if (!draft) return [make('h3', { textContent: 'Campaign' }), make('p', { textContent: 'Missions in an order, with what one reads before each. This map becomes the first one.' }), make('div', { className: 'row' }, Object.assign(press('Begin a campaign', () => this.begin()), { className: 'main' }))]
    const nameOf = (key: string): string => draft.missions.find(one => one.key === key)?.name ?? '', others = this.maps.filter(({ id }) => id !== kept.id)
    const ways = ({ won, early, lost }: DraftMission): string => [`won: ${won === '' ? 'the end' : nameOf(won)}`, ...early === '' ? [] : [`early: ${nameOf(early)}`], ...lost === '' ? [] : [`lost: ${nameOf(lost)}`]].join(', ')
    const at = draft.missions.findIndex(({ key }) => key === this.key), move = (by: number): void => this.set(now => withOrder(now, this.key, by))
    const earlier = press('↑', () => move(-1), 'Earlier'), later = press('↓', () => move(1), 'Later')
    earlier.disabled = at <= 0
    later.disabled = at < 0 || at === draft.missions.length - 1
    return [
      make('h3', { textContent: 'Campaign' }), all.length > 1 ? choice(all.map(({ id, name }) => [id, name]), draft.id, id => {
        this.before.length = 0
        this.draft = this.all.find(one => one.id === id)!
        this.show(this.draft.missions[0]?.key ?? '')
      }) : '',
      field('Name', text(draft.name, name => this.set(now => ({ ...now, name: name.trim() || 'My campaign' })))), field('By', text(draft.author, author => this.set(now => ({ ...now, author: author.trim() })), { placeholder: 'your name' })), field('In a sentence', text(draft.says, says => this.set(now => ({ ...now, says: says.trim() })))),
      make('h3', { textContent: 'Missions' }), make('ol', {}, ...draft.missions.map((mission, n) => make('li', {}, make('button', { type: 'button', ariaPressed: String(mission.key === this.key), data: { key: mission.key }, onclick: () => this.show(mission.key) }, `${n + 1}. ${mission.name}`, make('small', { textContent: ways(mission) }))))),
      make('div', { className: 'row' }, earlier, later, press('Add this map', () => this.attempt(() => this.add(kept)))),
      others.length > 0 ? field('Add another', choice([['', 'a map of yours'], ...others.map(({ id, title }): [string, string] => [id, title])], '', id => this.attempt(() => this.add(others.find(one => one.id === id)!)))) : '',
      make('div', { className: 'row' }, Object.assign(press('Play the campaign', () => void this.play(), 'In a page beside this one'), { className: 'main' }), press('Give it to a friend', () => void this.give(), 'As one file')),
      ...this.mistakes.slice(0, 8).map(({ file, text }) => make('div', { className: 'wrong', textContent: `${file}: ${text}` })),
      make('div', { className: 'row' }, this.before.length > 0 ? press('Take the last change back', () => this.undo()) : null, press('Another campaign', () => this.begin()), press('Delete it', () => void this.drop())),
    ]
  }
  private add(map: OnShelf): void {
    this.set(now => {
      const draft = withMission(now, map.title, map.id)
      this.key = draft.missions.at(-1)!.key
      return draft
    })
  }
  private async drop(): Promise<void> {
    const { draft } = this
    if (!draft || !confirm(`Delete the campaign ${draft.name} from this browser? Its maps stay.`)) return
    await dropDraft(draft.id)
    this.before.length = 0
    this.draft = null
    await this.load()
  }
  /** As one file, or null with what is wrong. A map that cannot go out to others is wrong only there: he himself may play it. */
  private async pack(draft: Draft, isForOthers: boolean): Promise<Tried | null> {
    const maps = new Map<string, MapFolder>(), stay: Said[] = [], { shelf, kept, doc } = this.desk
    for (const id of new Set(draft.missions.map(({ map }) => map))) {
      const found = id === kept.id ? { on: kept, map: doc.map } : await mapOnShelf(shelf!, id, this.desk.isGenerals)
      if (!found) continue
      const { origin, stays } = await this.desk.whoseIs(found.on, found.map)
      if (stays !== '') stay.push({ file: draft.missions.find(({ map }) => map === id)!.name, line: 1, text: stays })
      maps.set(id, { title: found.on.title, files: folder => filesOf(found.on, found.map, stays === '' ? origin : null, folder, this.desk.isGenerals) })
    }
    const lost = draft.missions.filter(({ map }) => !maps.has(map)).map(({ name }): Said => ({ file: name, line: 1, text: 'its map is no longer in this browser' }))
    const { files, mistakes } = packOfDraft(draft, maps)
    stay.push(...await this.desk.theirSounds(files))
    this.mistakes = [...isForOthers ? stay : [], ...lost, ...draft.author === '' ? [{ file: 'By', line: 1, text: 'who has made it? Write your name.' }] : [], ...mistakes.filter(({ text }) => !/says no author/.test(text) && (lost.length === 0 || !/there is no folder/.test(text)))]
    this.isNews = true
    this.redraw()
    return this.mistakes.length === 0 ? { file: packFile(files), staysHere: stay.length > 0 } : null
  }
  /** The first time it takes some seconds, and whatever goes wrong is said. */
  private async making(draft: Draft, isForOthers: boolean): Promise<Tried | null> {
    this.desk.say('Looking at its maps')
    try {
      const pack = await this.pack(draft, isForOthers)
      this.desk.say('')
      return pack
    } catch (error) {
      this.desk.say(`The campaign could not be made: ${(error as Error).message}`, true)
      return null
    }
  }
  private async give(): Promise<void> {
    const { draft } = this, pack = draft && await this.making(draft, true)
    if (!draft || !pack) return
    const name = `${pathName(draft.name, 'campaign')}.zip`, save = (): void => saveFile(name, new Blob([pack.file], { type: 'application/zip' }))
    save()
    if (this.draft?.id === draft.id) this.keep({ ...this.draft, version: draft.version + 1 })
    // Nobody else comes to a page of this machine.
    const link = /^(localhost|127\.|\[::1)/.test(location.hostname) ? '' : new URL(`?pack=${SENT}`, location.href).href
    const copy: HTMLButtonElement = press('Copy link', () => void copyText(link).then(() => { copy.textContent = 'Copied' }))
    const dialog = make('dialog', { className: 'give', onclose: () => dialog.remove() }, make('h2', { textContent: 'Give it to a friend' }),
      make('p', {}, 'Send him the file ', make('b', { textContent: name }), ', which lies with your downloads now', link === '' ? '. He drops it onto the start page of the game, and plays.' : ', and this link:'),
      ...link === '' ? [] : [make('div', { className: 'link' }, make('output', { textContent: link }), copy), make('p', { textContent: 'The page behind it asks him for the file, and he plays. It stays in his browser.' })],
      make('p', {}, make('small', { textContent: 'To play it together you need not send the file: press "Play the campaign", then "With friends", and send the link of the room.' })),
      make('div', { className: 'buttons' }, press('Save the file again', save), Object.assign(press('Good', () => dialog.close()), { className: 'main' })))
    this.left.closest('.edit')!.append(dialog)
    dialog.showModal()
  }
  private async play(): Promise<void> {
    // Who has not clicked a moment ago may open no other page, so it is opened first.
    const page = open('about:blank'), pack = this.draft && await this.making({ ...this.draft, author: this.draft.author || 'you' }, false)
    if (!pack || !page) return page?.close()
    await keepTried(pack)
    page.location.href = new URL('?pack=mine&try=1', location.href).href
  }

  // ---- Right: a mission

  private ofMission(): (Node | string)[] {
    const { draft, desk } = this, mission = draft?.missions.find(({ key }) => key === this.key)
    if (!draft || !mission) return [make('h2', { textContent: desk.kept.title }), make('small')]
    const { briefing, carries } = mission, map = this.mapOf(mission.map), on = this.maps.find(({ id }) => id === mission.map) ?? (mission.map === desk.kept.id ? desk.kept : null), others = draft.missions.filter(({ key }) => key !== mission.key).map(({ key, name }): [string, string] => [key, name])
    const player = map && playerOf(map), groups = map && player ? groupsOf(map, player).map(({ props }) => textOf(props.teamName)).filter(name => name !== `team${textOf(player.props.playerName)}`) : [], counters = map ? [...new Set([...namesOf(map, 'counter'), ...carries.counters])] : carries.counters
    const people = mission.people.join(' '), change = (more: (now: DraftMission) => Partial<DraftMission>): void => this.change(mission.key, more)
    return [
      make('h2', { textContent: mission.name }), make('small', { textContent: mission.map === desk.kept.id ? 'This map' : on ? `The map ${on.title}` : 'Its map is no longer in this browser.' }),
      on && on.id !== desk.kept.id ? make('div', { className: 'row' }, press('Open its map', () => void desk.openMap(on.id))) : '',
      field('Name', text(mission.name, name => change(now => ({ name: name.trim() || now.name })))),
      make('h3', { textContent: 'Before it one reads' }), this.briefingOf(mission), ...this.fileOf('picture', mission), ...this.fileOf('voice', mission),
      make('h3', { textContent: 'And then' }), field('Won', choice([['', 'the end'], ...others], mission.won, won => change(() => ({ won })))), field('Won early', choice([['', 'as when it is won'], ...others], mission.early, early => change(() => ({ early })))), field('Lost', choice([['', 'try again'], ...others], mission.lost, lost => change(() => ({ lost })))),
      mission.early !== '' && map && !namesOf(map, 'flag').includes(EARLY) ? make('p', { textContent: `It is won early when a script sets the mark "${EARLY}" before it says that it is won. None does so yet: put in "Won early" at "What happens".` }) : '',
      make('h3', { textContent: 'Who and what comes along' }), field('Units', choice([['', 'nobody'], ['*', 'all soldiers and vehicles'], ...[...new Set([...groups, carries.units])].filter(name => name !== '' && name !== '*').map((name): [string, string] => [name, name])], carries.units, units => change(({ carries }) => ({ carries: { ...carries, units } })))),
      check('Money', carries.money, money => change(({ carries }) => ({ carries: { ...carries, money } }))), ...counters.map(name => check(`Counter ${name}`, carries.counters.includes(name), is => change(({ carries }) => ({ carries: { ...carries, counters: [...carries.counters.filter(one => one !== name), ...is ? [name] : []] } })))),
      make('h3', { textContent: 'Who plays' }), field('People', choice(PEOPLE.some(([value]) => value === people) ? PEOPLE : [[people, mission.people.join(' to ')], ...PEOPLE], people, to => change(() => ({ people: to.split(' ').map(Number) as unknown as [number, number] })))),
      mission.people[1] > 1 ? field('Armies', choice([['one', 'one for all'], ['own', 'each his own']], mission.armies, armies => change(() => ({ armies: armies as DraftMission['armies'] })))) : '',
      mission.people[1] > 1 && mission.armies === 'own' && map && !namesOf(map, 'way point').includes('Second') ? make('p', { textContent: 'Put a way point "Second" on its map: what is yours within 200 around it is the second one\'s.' }) : '',
      make('div', { className: 'row' }, press('Take the mission out', () => this.set(now => withoutMission(now, mission.key)))),
    ]
  }
  private briefingOf({ key, briefing }: DraftMission): HTMLElement {
    return make('textarea', { value: briefing.text, placeholder: 'What has happened, and what is to be done. An empty line makes a new paragraph.', maxLength: 4000, ariaLabel: 'Briefing', onchange: said(text => this.change(key, ({ briefing }) => ({ briefing: { ...briefing, text: text.trim() } }))) })
  }
  private fileOf(what: 'picture' | 'voice', { key, briefing }: DraftMission): (Node | string)[] {
    const draft = this.draft!, now = briefing[what], bytes = draft.files[now], { endings, most } = SORTS[what === 'picture' ? 'picture' : 'sound'], input = make('input', { type: 'file', accept: endings.map(ending => `.${ending}`).join(','), hidden: true })
    const take = async (): Promise<void> => {
      const [file] = input.files ?? []
      if (!file) return
      const ending = /\.(\w+)$/.exec(file.name)?.[1]?.toLowerCase() ?? ''
      if (!endings.includes(ending)) return this.desk.say(`A ${what} is a file that ends in ${endings.join(', ')}.`, true)
      if (file.size > most) return this.desk.say(`${file.name} has ${Math.ceil(file.size / (1 << 20))} MB, and ${most >> 20} are the most.`, true)
      const bytes = new Uint8Array(await file.arrayBuffer())
      this.set(now => {
        const name = freePath(Object.keys(now.files), `${pathName(file.name.replace(/\.\w+$/, ''), what)}.${ending}`), briefing = now.missions.find(one => one.key === key)?.briefing
        return briefing ? withChange({ ...now, files: { ...now.files, [name]: bytes } }, key, { briefing: { ...briefing, [what]: name } }) : now
      })
    }
    input.onchange = () => void take()
    const shown = !bytes ? '' : what === 'picture' ? pictureFor(bytes) ?? make('p', { textContent: 'This picture is broken or too large.' }) : make('audio', { controls: true, src: URL.createObjectURL(new Blob([bytes])) })
    return [shown, make('div', { className: 'row' }, press(now === '' ? `Add a ${what}` : `Another ${what}`, () => input.click()), now === '' ? null : press(`No ${what}`, () => this.change(key, ({ briefing }) => ({ briefing: { ...briefing, [what]: '' } }))), input)]
  }
}

export const CAMPAIGN_TAB: PanelKind = { name: 'Campaign', open: desk => new CampaignTab(desk) }
