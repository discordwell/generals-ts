// The tab 'What happens': on the left what one can put in and all scripts, on the right the one that is chosen, as sentences whose blanks one fills by a click on the map, by a choice or by writing.

import { aboutSentence, BLANKS, blankOf, fill, healed, type Kind, kindOf, type KindOfBlank, say, sayAll, sayBlank, THEN, valueOf, WHEN } from '../../../editor/blanks.ts'
import { freeName, nextArea, nextWayPoint, placeNames, thingNames } from '../../../editor/deeds.ts'
import { type Change, inOrder } from '../../../editor/doc.ts'
import type { Blank, Folder, MapData, Point3, Script, Sentence } from '../../../editor/map.ts'
import { missing, never } from '../../../editor/missing.ts'
import { namesOf, pointsOfWay, rename, textOf, usesOf, wayOf } from '../../../editor/names.ts'
import { type Ground, NEW, PATTERNS, type PatternName } from '../../../editor/patterns.ts'
import { groupOf, playerOf } from '../../../editor/people.ts'
import { find } from '../../../editor/search.ts'
import { clock, endOf } from '../../../editor/trace.ts'
import { type Answer, type Desk, inUse, type Panel, type PanelKind } from './desk.ts'
import { groupCard, groupList, sideTitles, soldierOf, whoIsIn } from './groups.ts'
import { check, choice, make, press, said, text, wear } from './look.ts'
import { type Option, pick } from './pick.ts'
import { renew, soon, underHand } from './renew.ts'

const STYLE = `
.edit .happens { overflow: auto }
.edit .happens h3 { margin: 1rem 0 .3rem; color: var(--dim); font-size: .78rem; font-weight: 600 }
.edit .happens h3:first-child { margin-top: 0 }
.edit .happens .patterns { display: grid; gap: .25rem }
.edit .happens .patterns button { text-align: left; white-space: normal; padding: .3rem .6rem }
.edit .happens .scripts button, .edit .happens .list button { display: block; width: 100%; padding: .2rem .4rem; border: 0; border-radius: .2rem; text-align: left; font-weight: 400; white-space: normal; overflow-wrap: anywhere }
.edit .happens .scripts button:hover:not([aria-pressed=true]), .edit .happens .list button:hover:not([aria-pressed=true]) { background: #2b2a22 }
.edit .happens .scripts button.off { opacity: .55 }
.edit .happens .scripts small, .edit .happens .list small { display: block; color: var(--dim); font-size: .74rem; line-height: 1.2 }
.edit .happens [aria-pressed=true] small { color: inherit }
.edit .happens summary { cursor: pointer; padding: .2rem 0 }
.edit .happens summary small { margin-left: .5rem; color: var(--dim) }
.edit .happens .title { width: 100%; font-size: 1.05rem; font-weight: 600 }
.edit .happens .when { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem .8rem; margin-top: .4rem }
.edit .happens .when select { width: auto }
.edit .happens .sentence { position: relative; padding: .3rem .3rem .3rem .6rem; border-left: 2px solid #3b3a31; margin: .15rem 0; line-height: 1.75 }
.edit .happens .sentence:hover, .edit .happens .sentence:focus-within { border-color: var(--mark) }
.edit .happens .sentence .acts { display: inline-flex; margin-left: .3rem; visibility: hidden }
.edit .happens .sentence:hover .acts, .edit .happens .sentence:focus-within .acts { visibility: visible }
.edit .happens .acts button { padding: 0 .4rem; border: 0; color: var(--dim) }
.edit .happens button.blank { padding: 0 .4rem; border: 1px solid #4a6a86; background: #16232e; color: #a9d4f5; font-weight: 400; white-space: normal; text-align: left; line-height: 1.5 }
.edit .happens button.blank.open { border-color: #a5563a; background: #2e1a13; color: #ffb59a }
.edit .happens button.blank[aria-pressed=true] { background: #a9d4f5; color: #10202c; border-color: #a9d4f5 }
.edit .happens .filling { margin: .35rem 0; line-height: 1.4 }
.edit .happens .filling p, .edit .happens p { margin: .3rem 0; color: var(--dim) }
.edit .happens .filling .row { margin: 0 }
.edit .happens textarea { box-sizing: border-box; width: 100%; min-height: 4.5rem; padding: .3rem .45rem; border: 1px solid var(--edge); border-radius: .25rem; background: #131310; color: inherit; font: inherit; resize: vertical }
.edit .happens .pick .list { max-height: 15rem; overflow: auto; margin-top: .3rem; border: 1px solid #3b3a31; border-radius: .25rem }
.edit .happens .or { margin: .3rem 0; color: var(--dim) }
.edit .happens .more { border: 0; white-space: normal; text-align: left; padding: .2rem .3rem; color: #a9d4f5; font-weight: 400 }
.edit .happens .group, .edit .happens .lacks { margin-top: 1rem; padding-top: .2rem; border-top: 1px solid #3b3a31 }
.edit .happens .who { display: grid; grid-template-columns: 4.2rem 1fr; gap: .4rem; margin: .3rem 0 }
.edit .happens .who .pick { grid-column: 1 / -1 }
.edit .happens.over { padding: .4rem .8rem .5rem; background: #1b1b16f0 }
.edit .happens .time { position: relative; height: 4.65rem; margin: .1rem .3rem 0; border-top: 2px solid #55533f }
.edit .happens .time button { position: absolute; border: 0; padding: 0; background: none; font-size: .78rem; font-weight: 400; color: inherit }
.edit .happens .time button::before { content: ''; position: absolute; left: -4px; bottom: 100%; margin-bottom: .1rem; width: 8px; height: 8px; border-radius: 50%; background: var(--mark) }
.edit .happens .time button.left { transform: translateX(-100%) }
.edit .happens .time button.left::before { left: auto; right: -4px }
.edit .happens .never { color: #ff9c7a; font-size: .8rem }
.edit .happens .never button { border: 0; padding: 0 .35rem; color: inherit; font-weight: 400; text-decoration: underline }
.edit .happens .lack { margin: .4rem 0; padding: .4rem .6rem; border-left: 2px solid #c98a2b; background: #2b2314 }
.edit .happens .lack button { margin: .3rem .4rem 0 0 }
`

type Part = 'when' | 'then' | 'otherwise'
/** Where a sentence stands. `row` is which of several 'or' it belongs to, and 0 for deeds. */
interface Place { readonly part: Part; readonly row: number; readonly at: number }
/** With all their blanks, also where the map is older than some of them */
const sentencesAt = (script: Script, { part, row }: Pick<Place, 'part' | 'row'>): readonly Sentence[] => (part === 'when' ? script.when[row] ?? [] : script[part]).map(one => healed(tableOf(part), one))
const withSentences = (script: Script, { part, row }: Pick<Place, 'part' | 'row'>, all: readonly Sentence[]): Script =>
  part === 'when' ? { ...script, when: all.length > 0 ? script.when.length > row ? script.when.map((old, n) => n === row ? all : old) : [...script.when, all] : script.when.filter((_, n) => n !== row) } : { ...script, [part]: all }
const tableOf = (part: Part): ReadonlyMap<string, Kind> => part === 'when' ? WHEN : THEN
const isSame = (a: Place | null, b: Place): boolean => a !== null && a.part === b.part && a.row === b.row && a.at === b.at
const nameOfPlace = ({ part, row, at }: Place): string => `${part} ${row} ${at}`

class Happens implements Panel {
  readonly left = make('div', { className: 'happens' })
  readonly right = make('div', { className: 'happens' })
  readonly below = make('div', { className: 'happens over' })
  private declare readonly desk: Desk
  /** The script that is chosen, or 0 */
  private script = 0
  private open: Place & { readonly blank: number } | null = null
  /** Where the next sentence goes, while he looks for it */
  private adding: Place | null = null
  /** What is open in the cards of groups and sides */
  private card = ''
  private wish = ''
  /** Each question is asked once: an answer to an older one counts no more. */
  private question = 0
  /** What has just been opened wants to be written in. */
  private isAsking = false

  constructor(desk: Desk) {
    this.desk = desk
    wear('happens', STYLE)
    this.redraw()
  }
  end(): void { this.leaveBlank() }
  private get map(): MapData { return this.desk.doc.map }
  private textOf = (name: string): string | undefined => [...this.map.texts.values()].find(one => one.name === name)?.text

  redraw(): void { soon(this.draw) }
  private readonly draw = (): void => {
    if (this.script !== 0 && !this.map.scripts.has(this.script)) this.choose(0)
    this.drawLeft()
    this.drawRight()
    this.drawBelow()
    if (this.isAsking) this.right.querySelector<HTMLElement>('.filling input, .filling textarea')?.focus({ preventScroll: true })
    this.isAsking = false
  }
  private choose(script: number): void {
    this.leaveBlank()
    this.adding = null
    this.script = script
    this.card = ''
  }
  private show(script: number): void {
    this.choose(script)
    this.redraw()
  }
  /** What a click on the map would have answered is no question any more. */
  private leaveBlank(): void {
    this.question++
    void this.desk.ask(null)
    this.open = null
  }
  private turn = (card: string): void => {
    this.card = card
    this.redraw()
  }

  // ---- Left: what one can put in, and all that happens

  private drawLeft(): void {
    const { map } = this, scripts = inOrder(map.scripts).sort((a, b) => a.at - b.at || a.id - b.id), sides = new Map(sideTitles(this.desk)), dead = new Set(never(map))
    const line = (script: Script): HTMLElement => make('button', { type: 'button', className: script.isActive && !dead.has(script) ? '' : 'off', ariaPressed: String(script.id === this.script), data: { key: `script ${script.id}` }, onclick: () => this.show(script.id) }, script.name || 'without a name',
      make('small', { textContent: dead.has(script) ? 'never: nobody switches it on or calls it' : script.when.map(all => all.map(one => sayAll(WHEN, one, this.textOf)).join(' And ')).join(' Or ').slice(0, 110) }))
    const list = make('div', { className: 'scripts' }), draw = (): void => {
      const words = this.wish.toLowerCase().split(/\s+/).filter(word => word !== '')
      const isFound = (script: Script): boolean => words.every(word => `${script.name} ${script.comment} ${script.when.flat().map(one => sayAll(WHEN, one, this.textOf)).join(' ')} ${[...script.then, ...script.otherwise].map(one => sayAll(THEN, one, this.textOf)).join(' ')}`.toLowerCase().includes(word))
      if (words.length > 0) {
        const found = scripts.filter(isFound)
        return list.replaceChildren(...found.slice(0, 200).map(line), ...found.length === 0 ? [make('p', { textContent: 'In no script.' })] : [])
      }
      const owners = [...map.sides.values()].filter(side => scripts.some(script => script.side === side.id))
      list.replaceChildren(...owners.flatMap(side => {
        const own = scripts.filter(script => script.side === side.id), folders = inOrder(map.folders).filter(folder => folder.side === side.id).sort((a, b) => a.at - b.at || a.id - b.id)
        const inFolder = (folder: Folder): HTMLElement => make('details', { data: { of: `folder ${folder.id}` }, open: own.some(({ id, folder: at }) => id === this.script && at === folder.id) }, make('summary', { textContent: folder.name }, make('small', { textContent: `${own.filter(one => one.folder === folder.id).length}${folder.isActive ? '' : ', switched off'}` })), ...own.filter(one => one.folder === folder.id).map(line))
        return [...owners.length > 1 ? [make('h3', { textContent: `Scripts of ${sides.get(textOf(side.props.playerName)) ?? 'nobody'}` })] : [], ...own.filter(one => one.folder === 0).map(line), ...folders.map(inFolder)]
      }), ...scripts.length === 0 ? [make('p', { textContent: 'Nothing happens yet. Press one of the above.' })] : [])
    }
    draw()
    renew(this.left, 'all', make('h3', { textContent: 'Put in' }),
      make('div', { className: 'patterns' }, ...(Object.keys(PATTERNS) as PatternName[]).map(name => press(PATTERNS[name].title, () => void this.put(name), PATTERNS[name].about)), press('Something of your own', () => this.write())),
      make('h3', { textContent: 'All that happens' }), text(this.wish, () => {}, { type: 'search', placeholder: 'Find a word in it', oninput: event => {
        this.wish = (event.currentTarget as HTMLInputElement).value
        draw()
      } }), list)
  }
  private get ground(): Ground { return { map: this.map, newId: () => this.desk.doc.newId(), soldierOf: side => soldierOf(this.desk, side) } }
  private async put(name: PatternName): Promise<void> {
    // What stands on the right stays until it is in: whoever clicks there wants that and not this.
    this.leaveBlank()
    this.redraw()
    const { asks, title, make } = PATTERNS[name], spots: ([number, number] | null)[] = [], question = ++this.question
    for (const { says, isOptional } of asks) {
      const answer = this.desk.ask('place')
      this.desk.say(says)
      const spot = await answer
      if (question !== this.question) return
      if (!spot && !isOptional) return this.desk.say('')
      spots.push(spot && [Math.round(spot.x), Math.round(spot.y)])
    }
    try {
      const { changes, show } = make(this.ground, spots)
      this.choose(show)
      this.desk.doc.do(title, changes)
      this.desk.say(`${title} is in. Change on the right what shall be different.`)
    } catch (error) { this.desk.say((error as Error).message, true) }
  }
  private write(): void {
    const { doc } = this.desk, side = playerOf(this.map) ?? inOrder(this.map.sides)[0]
    if (!side) return this.desk.say('There is nobody on this map yet. Say who is in it.', true)
    const id = doc.newId(), at = Math.max(-1, ...[...this.map.scripts.values()].filter(script => script.side === side.id).map(script => script.at)) + 1
    this.choose(0)
    this.script = id
    this.adding = { part: 'when', row: 0, at: 0 }
    this.isAsking = true
    doc.do('A new script', [{ in: 'scripts', was: null, is: { ...NEW, name: freeName(new Set(namesOf(this.map, 'script')), 'Something 1'), when: [], id, side: side.id, folder: 0, at } }])
  }

  // ---- Below: what happened when he played it last

  private drawBelow(): void {
    const { played } = this.desk, { map } = this
    if (!played || map.scripts.size === 0) return renew(this.below, 'played')
    const seen = new Set(played.scripts.map(({ id }) => id)), not = inOrder(map.scripts).filter(({ id }) => !seen.has(id)), end = endOf(map, played), line = make('div', { className: 'time' })
    /** Where the last name ends in each row, in parts of the whole: names do not lie over each other. */
    const ends = [0, 0, 0]
    for (const { id, at: [first = 0], count } of played.scripts.toSorted((a, b) => a.at[0]! - b.at[0]!)) {
      const script = map.scripts.get(id), part = Math.min(1, first / Math.max(1, played.seconds)), wide = ((script?.name.length ?? 0) + 6) * 0.011
      if (!script) continue
      const row = script.then.every(({ name }) => name === 'SET_MILLISECOND_TIMER') ? -1 : ends.findIndex(end => end <= part) // Who only sets a clock has a point and no name: what happens then is the news.
      const point = make('button', { type: 'button', title: `${clock(first)} ${script.name}${count > 1 ? `, ${count} times in all` : ''}`, onclick: () => this.show(id) }, ...row < 0 ? [] : [`${clock(first)} ${script.name}`])
      point.style.left = `${part * 100}%`
      point.style.top = `${Math.max(0, row) * 1.25 + 0.7}rem`
      if (part > 0.8) point.classList.add('left')
      if (row >= 0) ends[row] = part > 0.8 ? 2 : part + wide
      line.append(point)
    }
    renew(this.below, 'played', make('h3', { textContent: `What happened when you played it last (${clock(played.seconds)}${end ? `, ${end}` : ''})` }), line,
      make('div', { className: 'never' }, ...not.length > 0 ? ['Never: ', ...not.slice(0, 8).map(({ id, name }) => press(name, () => this.show(id))), ...not.length > 8 ? [` and ${not.length - 8} more`] : []] : ['Everything has happened.']))
  }

  // ---- Right: the script that is chosen, or the mission

  private drawRight(): void {
    const script = this.map.scripts.get(this.script)
    if (script) return renew(this.right, `script ${script.id}`, ...this.ofScript(script), this.lacks())
    const groups = groupList(this.desk), [, id = ''] = /^group (\d+)/.exec(this.card) ?? [], group = textOf(this.map.teams.get(Number(id))?.props.teamName)
    renew(this.right, 'mission', make('h2', { textContent: 'The mission' }), make('small'), this.lacks(), whoIsIn(this.desk, this.card, this.turn), make('section', {}, make('h3', { textContent: 'Groups' }),
      ...groups.length > 0 ? [pick(groups, group, name => this.turn(this.cardOf(name)))] : [make('p', { textContent: 'There is none yet. An ambush or a wave makes one, and so does "Make a group of them" for what you choose under Map.' })], ...group ? [this.group(group)] : []))
  }
  /** `card` holds the group, by its number, and what is open in it. */
  private cardOf(group: string, open = ''): string { return `group ${groupOf(this.map, group)?.id ?? 0}\n${open}` }
  private group(name: string): HTMLElement {
    const [card, inner = ''] = this.card.split('\n')
    return groupCard(this.desk, name, inner, open => this.turn(`${card}\n${open}`)) ?? make('p', { textContent: `There is no group "${name}".` })
  }
  private lacks(): HTMLElement {
    const all = missing(this.map, usesOf(this.map)), { doc } = this.desk, shown = all.filter(({ at }) => this.script === 0 || !at || at.in === 'scripts' && at.id === this.script), list = shown.length > 0 || this.script === 0 ? shown : all
    return make('section', { className: 'lacks' }, make('h3', { textContent: all.length === 0 ? 'Nothing is missing.' : `Still missing (${all.length})` }), ...list.slice(0, 12).map(({ says, at, cure }) => make('div', { className: 'lack' }, says, make('br'),
      at ? press('Show me', () => this.showIt(at)) : null,
      cure ? press(cure.says, () => {
        if (cure.pattern) void this.put(cure.pattern)
        else doc.do(cure.says, cure.make!(this.ground))
      }) : null)), ...list.length > 12 ? [make('p', { textContent: `And ${list.length - 12} more.` })] : [])
  }
  private showIt({ in: list, id }: { readonly in: string; readonly id: number }): void {
    if (list === 'scripts') return this.show(id)
    if (list === 'things') return this.desk.choose({ things: [id], areas: [] })
    if (list === 'areas') return this.desk.choose({ things: [], areas: [id] })
    const group = this.map.teams.get(id)
    if (!group) return
    this.choose(0)
    this.turn(`group ${id}`)
  }

  /** All that is done says what it makes of the script as it is then, and not as it was when the button was drawn: between the two somebody may have left a field in which he wrote. */
  private set(name: string, { id }: Script, more: (now: Script) => Partial<Script>, changes: readonly Change[] = []): void {
    const was = this.map.scripts.get(id)
    if (was) this.desk.doc.do(name, [...changes, { in: 'scripts', was, is: { ...was, ...more(was) } }])
  }
  private ofScript(script: Script): Node[] {
    const { doc } = this.desk, switched = script.isSubroutine ? 'called' : script.isActive ? 'on' : 'off'
    const level = (name: string, key: 'easy' | 'medium' | 'hard'): HTMLElement => check(name, script[key], is => this.set('For whom it happens', script, () => ({ [key]: is })))
    const groups = [...new Set(this.sentencesOf(script).flatMap(one => one.blanks).filter(blank => kindOf(blank) === 'TEAM').map(blank => valueOf(blank) as string))].filter(name => name !== '' && !name.startsWith('<'))
    const when = script.when.flatMap((_, row) => [...row > 0 ? [make('div', { className: 'or', textContent: 'or' })] : [], ...this.part(script, 'when', row)])
    return [
      make('div', { className: 'row' }, press('All of the mission', () => this.show(0))), text(script.name, name => name.trim() !== '' && name.trim() !== script.name && doc.do('Rename', rename(this.map, 'script', script.name, freeName(new Set(namesOf(this.map, 'script')), name.trim()))), { className: 'title', ariaLabel: 'Name' }),
      make('div', { className: 'when' }, choice([['once', 'once'], ['again', 'each time']], script.isOnce ? 'once' : 'again', to => this.set('How often', script, () => ({ isOnce: to === 'once' }))),
        choice([['on', 'from the beginning'], ['off', 'when switched on'], ['called', 'when called']], switched, to => this.set('From when', script, () => ({ isActive: to !== 'off', isSubroutine: to === 'called' }))), level('easy', 'easy'), level('medium', 'medium'), level('hard', 'hard')),
      make('h3', { textContent: 'When' }), ...when, ...script.when.length === 0 ? [this.more(script, { part: 'when', row: 0, at: 0 }, 'say when')] : [], ...script.when.length > 0 ? [this.more(script, { part: 'when', row: script.when.length, at: 0 }, 'or when')] : [],
      make('h3', { textContent: 'Then' }), ...this.part(script, 'then', 0),
      ...script.otherwise.length > 0 || this.adding?.part === 'otherwise' ? [make('h3', { textContent: 'And as long as it is not so' }), ...this.part(script, 'otherwise', 0)] : [make('button', { type: 'button', className: 'more', textContent: '+ what happens as long as it is not so', onclick: () => this.add({ part: 'otherwise', row: 0, at: 0 }) })],
      ...groups.map(name => groupCard(this.desk, name, this.card, this.turn) ?? make('p', { textContent: `There is no group "${name}".` })),
      make('h3', { textContent: 'For yourself' }), text(script.comment, comment => this.set('A note', script, () => ({ comment })), { placeholder: 'A note that nobody else sees' }),
      make('div', { className: 'row' }, press('Copy', () => this.copy(script.id)), press('Delete', () => doc.do(`Delete ${script.name}`, [{ in: 'scripts', was: this.map.scripts.get(script.id)!, is: null }]))),
    ]
  }
  private sentencesOf = ({ when, then, otherwise }: Script): Sentence[] => [...when.flat(), ...then, ...otherwise]
  private copy(old: number): void {
    const id = this.desk.doc.newId(), script = this.map.scripts.get(old)!
    this.choose(id)
    this.desk.doc.do(`Copy ${script.name}`, [{ in: 'scripts', was: null, is: { ...script, id, at: script.at + 0.5, name: freeName(new Set(namesOf(this.map, 'script')), script.name) } }])
  }

  // ---- Sentences

  private part(script: Script, part: Part, row: number): Node[] {
    const all = sentencesAt(script, { part, row })
    return [...all.flatMap((sentence, at) => [...at > 0 && part === 'when' ? [make('div', { className: 'or', textContent: 'and' })] : [], this.sentence(script, { part, row, at }, sentence, all.length)]), this.more(script, { part, row, at: all.length }, part === 'when' ? 'and when' : 'one more sentence')]
  }
  private more(script: Script, place: Place, says: string): HTMLElement {
    if (!isSame(this.adding, place)) return make('button', { type: 'button', className: 'more', textContent: `+ ${says}`, onclick: () => this.add(place) })
    const list = make('div', { className: 'list' }), table = tableOf(place.part)
    const take = (kind: Kind): void => {
      const first = kind.kinds.findIndex(one => valueOf(blankOf(one)) === '')
      this.adding = null
      this.set('One more sentence', script, now => withSentences(now, place, sentencesAt(now, place).toSpliced(place.at, 0, say(table, kind.name))))
      // The first blank that is open asks at once.
      if (first >= 0) this.turnTo({ ...place, blank: first })
    }
    let found: Kind[] = []
    const draw = (wish: string): void => {
      found = find(table, wish, this.desk.isGenerals)
      list.replaceChildren(...found.slice(0, 120).map(kind => make('button', { type: 'button', title: kind.menu.join(' / '), onclick: () => take(kind) }, sayAll(table, say(table, kind.name)))), ...found.length === 0 ? [make('p', { textContent: 'No sentence has these words.' })] : [])
    }
    const search = text('', () => {}, { type: 'search', placeholder: 'Find among all sentences', oninput: event => draw((event.currentTarget as HTMLInputElement).value), onkeydown: event => { if (event.key === 'Enter' && found[0]) take(found[0]) } })
    draw('')
    return make('div', { className: 'filling pick', data: { of: nameOfPlace(place) } }, search, list, make('div', { className: 'row' }, press('Not now', () => { this.adding = null; this.redraw() })))
  }
  private add(place: Place): void {
    this.leaveBlank()
    this.adding = place
    this.isAsking = true
    this.redraw()
  }
  private sentence(script: Script, place: Place, sentence: Sentence, count: number): HTMLElement {
    const about = aboutSentence(tableOf(place.part), sentence), put = (name: string, change: (all: readonly Sentence[]) => readonly Sentence[]): void => {
      this.leaveBlank()
      this.set(name, script, now => withSentences(now, place, change(sentencesAt(now, place))))
    }
    const swap = (by: number): void => put('Another order', all => all.with(place.at, all[place.at + by]!).with(place.at + by, all[place.at]!))
    const acts = make('div', { className: 'acts' }, place.at > 0 ? press('↑', () => swap(-1), 'Earlier') : null, place.at < count - 1 ? press('↓', () => swap(1), 'Later') : null, press('×', () => put('Take a sentence out', all => all.toSpliced(place.at, 1)), 'Take it out'))
    const isOpen = isSame(this.open, place), blank = isOpen ? sentence.blanks[this.open!.blank] : undefined
    return make('div', { className: 'sentence', data: { of: nameOfPlace(place) } }, ...about ? about.pieces.map(piece => {
      if (typeof piece === 'string') return piece
      const value = sentence.blanks[piece.blank]!, isPressed = isOpen && this.open!.blank === piece.blank
      return make('button', { type: 'button', className: valueOf(value) === '' ? 'blank open' : 'blank', ariaPressed: String(isPressed), title: BLANKS[piece.kind].title, data: { key: `blank ${piece.blank}` }, onclick: () => isPressed ? this.close() : this.turnTo({ ...place, blank: piece.blank }) }, sayBlank(value, this.textOf))
    }) : [`${sentence.name || sentence.number}: nobody knows this sentence`], acts, blank ? this.filling(script, { ...place, blank: this.open!.blank }, sentence, blank) : null)
  }

  // ---- One blank

  private close(): void {
    this.leaveBlank()
    this.redraw()
  }
  private turnTo(open: Place & { readonly blank: number }): void {
    const script = this.map.scripts.get(this.script), blank = script && sentencesAt(script, open)[open.at]?.blanks[open.blank]
    if (!blank) return
    this.leaveBlank()
    this.adding = null
    this.open = open
    this.isAsking = true
    this.redraw()
    const kind = kindOf(blank)
    if (kind && BLANKS[kind].click) void this.fromMap(kind)
  }
  /** Puts a value into the blank that is open, with what has to be made for it. The next one that is empty opens then, but not for who has gone elsewhere by himself. */
  private put_(value: number | string | Point3, changes: readonly Change[] = []): void {
    const script = this.map.scripts.get(this.script), { open } = this
    if (!script || !open) return
    const all = sentencesAt(script, open), sentence = all[open.at]!, kind = aboutSentence(tableOf(open.part), sentence)?.kinds[open.blank] ?? kindOf(sentence.blanks[open.blank]!)!
    const now = fill(sentence, open.blank, blankOf(kind, value)), next = now.blanks.findIndex(blank => valueOf(blank) === '' && kindOf(blank) !== 'TEXT_STRING')
    this.leaveBlank()
    this.set(`Say ${BLANKS[kind].title}`, script, was => withSentences(was, open, all.with(open.at, now)), changes)
    if (next >= 0 && (underHand()?.closest('.filling') ?? !underHand())) this.turnTo({ ...open, blank: next })
  }
  private filling(script: Script, place: Place & { readonly blank: number }, sentence: Sentence, blank: Blank): HTMLElement {
    const kind = kindOf(blank)
    if (!kind) return make('div', { className: 'filling' }, make('p', { textContent: 'Nobody knows what belongs here.' }))
    const about = BLANKS[kind], now = valueOf(blank), { lists } = this.desk.names, isOpen = (): boolean => isSame(this.open, place) && this.open!.blank === place.blank, put = (value: number | string | Point3): void => { if (isOpen()) this.put_(value) }
    const hint = about.click ? [make('p', { textContent: `Click on the map: ${about.click === 'place' ? 'that place is meant then' : about.click === 'area' ? 'an area, or a place where a new one shall be' : about.click === 'way point' ? 'a way point, or a place where a new one shall be' : 'that one is meant then'}.` })] : []
    const body = (): Node[] => {
      if (kind === 'LOCALIZED_TEXT') return this.words(script, String(now), isOpen)
      if (kind === 'COLOR') return [make('input', { type: 'color', value: `#${((now as number) & 0xffffff).toString(16).padStart(6, '0')}`, onchange: event => put(Number.parseInt((event.currentTarget as HTMLInputElement).value.slice(1), 16)) })]
      if (kind === 'COORD3D') return []
      if (about.holds === 'int' && about.choices && about.choices.length < 9) return [make('div', { className: 'row' }, ...about.choices.map(({ value, says }) => Object.assign(press(says, () => put(value)), { ariaPressed: String(value === now) })))]
      if (about.holds !== 'text') return [text(String(+(Number(now) * (about.times ?? 1)).toFixed(4)), to => put(Number(to) / (about.times ?? 1)), { type: 'number', step: about.holds === 'int' ? '1' : 'any' })]
      const options: Option[] = [
        ...(about.choices ?? []).map(({ value, says }) => ({ value: String(value), says })),
        ...about.named === 'side' ? sideTitles(this.desk).filter(([name]) => name !== '').map(([value, says]) => ({ value, says })) : about.named === 'group' ? groupList(this.desk) : about.named ? namesOf(this.map, about.named).map(value => ({ value, says: value })) : [],
        ...about.ofGame === 'object' ? this.desk.kinds.toSorted(inUse('')).map(({ name, title, side }) => ({ value: name, says: title || name, more: title ? `${side} ${name}` : side })) : about.ofGame ? (lists[about.ofGame] ?? []).map(value => ({ value, says: value })) : kind === 'FACTION_NAME' ? this.desk.sides.map(value => ({ value, says: value })) : [],
      ]
      if (options.length === 0 && !about.named && !about.ofGame) return [text(String(now), put)]
      return [pick(options, String(now), put, about.named !== 'side' && about.named !== 'bridge')]
    }
    return make('div', { className: 'filling', data: { of: `blank ${place.blank}` } }, ...hint, ...body())
  }
  /** What people read. It has a name of its own in the file, and here one sees only its words. */
  private words(script: Script, name: string, isOpen: () => boolean): Node[] {
    const old = [...this.map.texts.values()].find(one => one.name === name), { doc } = this.desk
    const keep = said(text => {
      if (!isOpen() || text === (old?.text ?? '')) return
      if (old) {
        this.leaveBlank()
        return doc.do('Say something else', [{ in: 'texts', was: old, is: { ...old, text } }])
      }
      const free = freeName(new Set([...this.map.texts.values()].map(one => one.name)), `${script.name}: text`)
      this.put_(free, [{ in: 'texts', was: null, is: { id: doc.newId(), name: free, text } }])
    })
    const area = make('textarea', { value: old?.text ?? '', placeholder: 'What everybody reads', onchange: keep, onkeydown: event => {
      if (event.key !== 'Enter' || event.shiftKey) return
      event.preventDefault()
      ;(event.currentTarget as HTMLElement).blur() // So he has said it.
      if (isOpen()) this.close()
    } })
    return [...name !== '' && !old ? [make('p', { textContent: `Now it is the game's own text "${name}".` })] : [], area, make('div', { className: 'row' }, press('Good', () => { if (isOpen()) this.close() }))]
  }

  /** A click on the map fills the blank. What he clicks on gets a name if it has none, and where nothing is a new area or way point comes. */
  private async fromMap(kind: KindOfBlank): Promise<void> {
    const question = ++this.question, { click } = BLANKS[kind]
    for (;;) {
      const answer = await this.desk.ask(click!)
      if (question !== this.question || !answer) return
      const found = this.meant(kind, answer)
      if (found) return this.put_(found.value, found.changes)
      this.desk.say(`That is no ${BLANKS[kind].title}. Click on another one.`, true)
    }
  }
  private meant(kind: KindOfBlank, { thing, area, x, y }: Answer): { value: string | Point3; changes: Change[] } | null {
    const { map, desk: { doc, kinds } } = this, at = { x: Math.round(x), y: Math.round(y), z: 0 }
    switch (kind) {
      case 'COORD3D': return { value: at, changes: [] }
      case 'TRIGGER_AREA': {
        if (area) return { value: area.name, changes: [] }
        const name = freeName(placeNames(map), 'Area 1'), points = [[-100, -100], [100, -100], [100, 100], [-100, 100]].map(([dx, dy]) => ({ x: at.x + dx!, y: at.y + dy!, z: 0 }))
        return { value: name, changes: [{ in: 'areas', was: null, is: { id: doc.newId(), name, layer: '', number: nextArea(map), isWater: false, isRiver: false, riverStart: 0, points } }] }
      }
      case 'WAYPOINT': {
        if (thing && 'waypointID' in thing.props) return { value: textOf(thing.props.waypointName), changes: [] }
        const name = freeName(placeNames(map), 'Point 1')
        return { value: name, changes: [{ in: 'things', was: null, is: { id: doc.newId(), name: '*Waypoints/Waypoint', x: at.x, y: at.y, z: 0, angle: 0, flags: 0, props: { waypointID: nextWayPoint(map), waypointName: name } } }] }
      }
      case 'WAYPOINT_PATH': {
        if (!thing || !('waypointID' in thing.props)) return null
        const old = wayOf(thing), name = old ?? freeName(new Set(namesOf(map, 'way')), 'Way 1')
        return { value: name, changes: old ? [] : pointsOfWay(map, thing).map((was): Change => ({ in: 'things', was, is: { ...was, props: { ...was.props, waypointPathLabel1: name } } })) }
      }
      case 'TEAM': {
        const name = thing ? textOf(thing.props.originalOwner) : ''
        return name === '' ? null : { value: name, changes: [] }
      }
      case 'UNIT': case 'BRIDGE': {
        if (!thing || 'waypointID' in thing.props) return null
        const old = textOf(thing.props.objectName), name = old || freeName(thingNames(map), `${kinds.find(({ name }) => name === thing.name)?.title || 'Thing'} 1`)
        return { value: name, changes: old ? [] : [{ in: 'things', was: thing, is: { ...thing, props: { ...thing.props, objectName: name } } }] }
      }
      default: return null
    }
  }
}

export const HAPPENS: PanelKind = { name: 'What happens', open: desk => new Happens(desk) }
