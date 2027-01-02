// Balance sets (docs/balance.md) beside the menu: what the one of this game makes different, for everybody, and for whoever chooses it the dialog in which he writes his own, as a text and beside it as a form (setform.ts). Whatever stands in a set is shown as text and never as HTML:
// it may come from a stranger.

import type { Word } from '../../packs/compile.ts'
import type { Difference } from '../../packs/differences.ts'
import { saveFile } from '../desktop-page.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import { ofBrowser } from './kept.ts'
import { made } from './made.ts'
import { setForm } from './setform.ts'

/** The set of a game, as the worker has looked at it */
export interface SetNow {
  name: string
  version: string
  /** Of two sets with one name this tells which. */
  sign: string
  what: Difference[]
  /** As its writer has written it */
  text: string
}
export interface SetSaid {
  set: SetNow | null
  pro: string
  mistakes: Word[]
  notes: Word[]
  isTaken: boolean
}

const BEGIN = `{
  name: "My set", version: 1,
  // Seconds, or a share of the game's own: "+25%", "-50%", "x2"
  "Ranger": { price: 200, time: 4 },
  ban: [],
  limit: {},
}
`
/** The sets that somebody has written or brought, the last one first. */
const MOST = 12
const KEPT = 'sets'
export interface Own { name: string; text: string }
export const ownSets = (): Own[] => ofBrowser.read<Own[]>(KEPT) ?? []
const keepOwn = (own: Own): void => ofBrowser.set(KEPT, JSON.stringify([own, ...ownSets().filter(({ name }) => name !== own.name)].slice(0, MOST)))

/** "Raptor (USA): reload 12 s → 4 s" */
export function listOf(what: readonly Difference[]): HTMLElement {
  const list = made('ul', '', 'what')
  list.append(...what.map(({ title, sides, what }) => {
    const line = made('li'), name = made('b', title)
    line.append(name, `${sides.length === 0 ? '' : ` (${sides.join(', ')})`}: ${what.join(', ')}`)
    return line
  }))
  return list
}
export const titleOf = ({ name, version, sign }: SetNow): string => `${name} ${version} · ${sign}`

/** One that somebody has written here before is taken. It may be for the other game, or for another language: then `refused` hears it, and nothing has changed. */
export function takeSet(link: Link, text: string, refused: () => void): void {
  link.on<SetSaid>('set', ({ mistakes }) => { if (mistakes.length > 0) refused() })
  link.send('set', { text, isTaken: true, isTest: false })
}

/** The line in which two texts part */
const firstOther = (one: string, other: string): number => {
  let at = 0
  while (at < one.length && one[at] === other[at]) at++
  return other.slice(0, at).split('\n').length
}

/** The dialog in which one writes. `done` has the text when it is taken. `canTest`: a game can begin at once, as nobody has to agree. */
export function writeSet(link: Link, text: string | null, canTest: boolean, done: (taken: Own | null) => void): HTMLDialogElement {
  const dialog = made('dialog', '', 'write')
  for (const kind of ['keydown', 'keyup', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
  let taken: Own | null = null
  dialog.addEventListener('close', () => {
    clearTimeout(waiting)
    dialog.remove()
    done(taken)
  })
  const area = made('textarea'), said = made('div', '', 'said')
  area.value = text ?? ownSets()[0]?.text ?? BEGIN
  area.spellcheck = false
  area.ariaLabel = 'Rule set'

  let waiting: ReturnType<typeof setTimeout> | undefined
  const look = (isTaken = false, isTest = false): void => {
    clearTimeout(waiting)
    link.send('set', { text: area.value, isTaken, isTest })
    if (!isTaken) form.look()
  }
  const form = setForm(link, () => area.value, text => {
    const line = firstOther(area.value, text)
    area.value = text
    // Where it has become another one, so that he sees what his hand has written
    area.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(area).lineHeight))
    clearTimeout(waiting)
    waiting = setTimeout(() => look(), 150)
  })
  area.addEventListener('input', () => {
    clearTimeout(waiting)
    waiting = setTimeout(() => look(), 400)
  })
  link.on<SetSaid>('set', ({ set, pro, mistakes, notes, isTaken }) => {
    const lines = made('ul', '', 'what')
    lines.append(...[...mistakes.map(word => [word, 'wrong'] as const), ...notes.map(word => [word, 'note'] as const)].map(([{ line, text }, kind]) => {
      const item = made('li', '', kind), to = button(`Line ${line}`, () => goTo(line))
      to.className = 'link'
      item.append(to, ` ${text}`)
      return item
    }))
    said.replaceChildren(lines, ...(set ? [listOf(set.what)] : []))
    use.disabled = test.disabled = mistakes.length > 0
    if (!isTaken || mistakes.length > 0) return
    taken = { name: set?.name ?? (pro === '' ? '' : 'Own'), text: set?.text ?? area.value }
    if (set) keepOwn(taken)
    dialog.close()
  })
  const goTo = (line: number): void => {
    const from = area.value.split('\n').slice(0, line - 1).reduce((sum, each) => sum + each.length + 1, 0)
    area.focus()
    area.setSelectionRange(from, from + (area.value.split('\n')[line - 1]?.length ?? 0))
  }
  const put = (text: string): void => {
    area.value = text
    look()
  }

  const input = made('input')
  input.type = 'file'
  input.accept = '.json5,.json,.txt,.zip'
  input.hidden = true
  /** A set, or the one file of a pack: docs/pack-brand.md */
  const bring = (file: File | undefined): void => {
    if (!file) return
    if (!/\.zip$/i.test(file.name)) return void file.slice(0, 0x20000).text().then(put)
    link.send('open pack', file)
    dialog.close()
  }
  input.addEventListener('change', () => bring(input.files?.[0]))
  for (const kind of ['dragover', 'drop'] as const) area.addEventListener(kind, event => {
    event.preventDefault()
    event.stopPropagation()
    if (kind === 'drop') bring(event.dataTransfer?.files[0])
  })
  const sides = made('select')
  sides.ariaLabel = sides.title = "All units of a side with the game's own numbers"
  sides.append(new Option('All of a side…', ''))
  sides.addEventListener('change', () => {
    if (sides.value !== '') link.send('sheet', sides.value)
    sides.value = ''
  })
  link.on<{ sides?: [string, string][]; text?: string }>('sheet', ({ sides: all, text }) => {
    if (all) {
      sides.append(...all.map(([name, side]) => new Option(name, side)))
      form.sides(all)
    }
    if (text !== undefined) put(text)
  })
  const use = button('Use', () => look(true))
  use.className = 'main'
  const test = button('Test', () => look(true, true))
  test.hidden = !canTest
  const buttons = made('div', '', 'buttons')
  buttons.append(sides, button('Open', () => input.click()), button('Save', () => saveFile('set.json5', new Blob([area.value], { type: 'text/plain' }))), button('Cancel', () => dialog.close()), test, use)
  const views = made('div', '', 'views'), right = made('div')
  right.append(area, said)
  views.append(form.element, right)
  dialog.append(made('h2', 'Rule set'), views, buttons, input)
  document.body.append(dialog)
  dialog.showModal()
  link.send('sheet', null)
  look()
  return dialog
}

/** What is wrong with a pack that its author has opened, with the file and the line, or that all of it is as it should be */
export function showSaid(name: string, why: string, said: readonly { file: string; line: number; text: string }[]): void {
  const dialog = made('dialog', '', 'write'), list = made('ul', '', 'what'), done = button('Done', () => dialog.close()), buttons = made('div', '', 'buttons')
  for (const kind of ['keydown', 'keyup', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
  dialog.addEventListener('close', () => dialog.remove())
  done.className = 'main'
  buttons.append(done)
  if (why !== '') list.append(made('li', why, 'wrong'))
  list.append(...said.map(({ file, line, text }) => made('li', `${file}${line > 1 ? `, line ${line}` : ''}: ${text}`, 'wrong')))
  if (list.children.length === 0) list.append(made('li', 'Nothing is wrong with it.'))
  const around = made('div', '', 'said')
  around.append(list)
  dialog.append(made('h2', name || 'This is no pack that can be played'), around, buttons)
  document.body.append(dialog)
  dialog.showModal()
}
