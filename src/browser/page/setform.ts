// The form beside the text of a balance set (sets.ts): somebody chooses a side and who of it he means by name and picture, and has each number with the game's own beside it. Both are views of one file, and that is the text: what is done here goes into it at once
// (src/packs/strokes.ts), and what is written there stands here as soon as the worker has read it (src/packs/form.ts). Names, pictures and numbers come out of the player's own copy, and nothing of them stays.

import type { Chosen, Choice, Form, Shown, Sort, Wish } from '../../packs/form.ts'
import { put } from '../../packs/pen.ts'
import { ban, limit, write } from '../../packs/strokes.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import { made } from './made.ts'

const SORTS: Record<Sort, string> = { new: 'New ones', unit: 'Units', building: 'Buildings', upgrade: 'Upgrades', point: "General's points", power: 'Powers' }
/** Where the word of the file says too little beside a slider */
const LABELS: Record<string, string> = { time: 'Building time', every: 'Every', turn: 'Turning', worth: 'Experience it gives', experience: 'Experience it needs', radius: 'Radius', outerDamage: 'Damage farther out', outerRadius: 'Radius farther out', minRange: 'Least range', scatterInfantry: 'Scatter at soldiers', shell: 'Speed of its shot', atOnce: 'At once' }
const labelOf = (name: string): string => LABELS[name] ?? name[0]!.toUpperCase() + name.slice(1)

// ---- numbers

const ENDS = 100, TIMES = 4, FROM_NOTHING: Record<string, number> = { s: 10, '%': 2 }
/** A slider goes from a quarter of a number to four times as much, with the game's own in the middle, and where that is nothing from there on. */
class Scale {
  private readonly number: Shown
  private readonly base: number
  private readonly top: number
  constructor(number: Shown) {
    this.number = number
    this.base = number.own ? number.own[0]! : number.now[0]!
    this.top = Math.min(number.most, FROM_NOTHING[number.unit] ?? 100)
  }
  get least(): number { return this.base === 0 ? 0 : -ENDS }
  numberAt(at: number): number {
    const { base, top, number: { unit, isWhole, least, most } } = this
    if (at === 0) return base
    const n = (base === 0 ? top * at / ENDS : base * TIMES ** (at / ENDS)) * (unit === '%' ? 100 : 1)
    // Two digits that count, the second one in halves
    const step = Math.max(isWhole || unit === '%' ? 1 : 0.01, 10 ** (Math.floor(Math.log10(Math.abs(n))) - 1) / 2), even = Math.round(n / step) * step
    return Math.min(most, Math.max(least, Number((unit === '%' ? even / 100 : even).toPrecision(6))))
  }
  placeOf(n: number): number {
    const { base, top, least } = this
    return Math.round(Math.min(ENDS, Math.max(least, base === 0 ? ENDS * n / top : n / base <= 0 ? -ENDS : ENDS * Math.log(n / base) / Math.log(TIMES))))
  }
}
const inField = (n: number, unit: string): string => String(unit === '%' ? Number((n * 100).toPrecision(4)) : Number(n.toPrecision(5)))
const spelled = (n: number, unit: string): string => (unit === '$' ? `$${inField(n, unit)}` : unit === 's' ? `${inField(n, unit)} s` : `${inField(n, unit)}${unit}`)
const writtenAs = (all: readonly number[], unit: string): string => (all.length > 1 ? `[${all.map(n => inField(n, unit)).join(', ')}]` : unit === '%' ? `"${inField(all[0]!, unit)}%"` : inField(all[0]!, unit))

/** A row of the form. `show` gives it other numbers and leaves what somebody has in his hand. */
interface Row { element: HTMLElement; show(number: Shown): void }
function rowOf(first: Shown, change: (number: Shown, now: readonly number[]) => void): Row {
  let number = first
  const element = made('div', '', 'number'), name = made('span', labelOf(number.name)), own = made('span', '', 'own'), label = `${labelOf(number.name)}${number.path.length > 1 ? `, ${number.path[0]}` : ''}`
  name.title = number.says
  const back = button('↺', () => change(number, number.own!))
  back.className = 'back'
  back.ariaLabel = back.title = `${label}: back to the game's own`
  const scale = new Scale(first), slider = made('input'), fields = number.now.map((_, i) => {
    const field = made('input')
    Object.assign(field, { type: 'text', inputMode: 'decimal', autocomplete: 'off' })
    field.ariaLabel = number.now.length > 1 ? `${label}, rank ${i}` : label
    field.addEventListener('change', () => {
      const n = Number(field.value.replace(',', '.').replace(/[^\d.-]/g, '')) / (number.unit === '%' ? 100 : 1)
      if (field.value.trim() === '' || !Number.isFinite(n)) return show(number)
      change(number, number.now.map((old, j) => (i === j ? Math.min(number.most, Math.max(number.least, number.isWhole ? Math.round(n) : n)) : old)))
    })
    return field
  })
  if (number.now.length === 1) {
    Object.assign(slider, { type: 'range', min: String(scale.least), max: String(ENDS), step: '1' })
    slider.ariaLabel = label
    slider.addEventListener('input', () => change(number, [scale.numberAt(Number(slider.value))]))
  }
  const show = (now: Shown): void => {
    number = now
    const { unit } = number, isOther = number.own !== null && number.now.some((n, i) => n !== number.own![i])
    for (const [i, field] of fields.entries()) field.value = inField(number.now[i]!, unit)
    // One in his hand stays where he holds it, though the number is an even one.
    if (number.now.length === 1 && scale.numberAt(Number(slider.value)) !== number.now[0]) slider.value = String(scale.placeOf(number.now[0]!))
    slider.ariaValueText = spelled(number.now[0]!, unit)
    own.textContent = number.own === null ? '' : number.own.map(n => spelled(n, unit)).join(', ')
    own.title = "The game's own"
    element.classList.toggle('other', isOther)
    back.style.visibility = isOther ? '' : 'hidden'
  }
  const unit = made('span', number.unit === '$' ? '' : number.unit, 'unit')
  if (number.now.length > 1) {
    const many = made('span', '', 'many')
    many.append(...fields)
    element.append(name, many, own, back)
  } else element.append(name, slider, ...fields, unit, own, back)
  show(number)
  return { element, show }
}

// ---- the form

/** What somebody had chosen last, for the next time that he opens it */
let wish: Wish = { side: '', kind: null, name: '', isForAll: true }, sort: Sort = 'unit'
const pictures = new Map<string, ImageBitmap | null>()

export interface SetForm {
  readonly element: HTMLElement
  /** The text is another one. */
  look(): void
  sides(all: readonly (readonly [name: string, side: string])[]): void
}

/** `text`: what stands beside it now. `change` puts another one there, and says that it has come from here. */
export function setForm(link: Link, text: () => string, change: (text: string) => void): SetForm {
  const element = made('div', '', 'form'), head = made('div', '', 'head'), sides = made('select'), sorts = made('select'), faces = made('div', '', 'faces'), one = made('div', '', 'one'), waits = made('p', '', 'waits')
  sides.ariaLabel = 'Side'
  sorts.ariaLabel = 'What'
  faces.role = 'radiogroup'
  faces.ariaLabel = 'Who'
  head.append(sides, sorts)
  element.append(head, faces, one, waits)
  let asked = 0, form: Form | null = null, rows = new Map<string, Row>(), ticks: ReturnType<typeof ticksOf> | null = null, shown = { who: '', form: '' }
  const ask = (next: Partial<Wish> = {}): void => {
    wish = { ...wish, ...next }
    link.send('form', { id: ++asked, text: text(), wish })
  }

  const drawn = new Map<HTMLCanvasElement, string>()
  const draw = (canvas: HTMLCanvasElement, name: string): void => {
    drawn.set(canvas, name)
    const picture = pictures.get(name)
    if (!picture) return
    Object.assign(canvas, { width: picture.width, height: picture.height })
    canvas.getContext('2d')!.drawImage(picture, 0, 0)
  }
  link.on<Map<string, ImageBitmap>>('unit pictures', all => {
    for (const [name, picture] of all) pictures.set(name, picture)
    for (const [canvas, name] of drawn) if (canvas.isConnected) draw(canvas, name)
    else drawn.delete(canvas)
  })
  const fetchPictures = (choices: readonly Choice[]): void => {
    const missing = [...new Set(choices.map(({ picture }) => picture).filter(name => name !== '' && !pictures.has(name)))]
    for (const name of missing) pictures.set(name, null)
    if (missing.length > 0) link.send('unit pictures', missing)
  }

  // ---- whom

  let listed = ''
  const showFaces = ({ choices, chosen }: Form): void => {
    const there = (Object.keys(SORTS) as Sort[]).filter(sort => choices.some(choice => choice.sort === sort)), its = choices.filter(choice => choice.sort === sort)
    sorts.replaceChildren(...there.map(it => new Option(SORTS[it], it, false, it === sort)))
    const now = JSON.stringify(its)
    if (now !== listed) {
      listed = now
      const top = faces.scrollTop, hadFocus = faces.contains(document.activeElement)
      faces.replaceChildren(...its.map(choice => {
        const label = made('label', '', choice.isChanged ? 'face changed' : 'face'), input = made('input'), canvas = made('canvas')
        Object.assign(input, { type: 'radio', name: 'chosen', value: `${choice.kind} ${choice.name}` })
        input.addEventListener('change', () => ask({ kind: choice.kind, name: choice.name }))
        draw(canvas, choice.picture)
        label.title = choice.title
        label.append(input, canvas, made('span', choice.title))
        return label
      }))
      faces.scrollTop = top
      if (hadFocus) faces.querySelector<HTMLInputElement>(`[value="${CSS.escape(`${chosen?.kind} ${chosen?.name}`)}"]`)?.focus()
      fetchPictures(choices)
    }
    for (const input of faces.querySelectorAll('input')) {
      const is = input.value === `${chosen?.kind} ${chosen?.name}`
      if (is && !input.checked) input.closest('label')!.scrollIntoView({ block: 'nearest' })
      input.checked = is
    }
  }

  // ---- what of him

  const changeNumber = (number: Shown, now: readonly number[]): void => {
    const { spoken } = form!.chosen!, isOwn = number.own !== null && now.every((n, i) => n === number.own![i])
    rows.get(number.path.join(' '))!.show({ ...number, now })
    change(write(text(), spoken, number, writtenAs(now, number.unit), isOwn))
  }
  const ticksOf = (first: Chosen): { element: HTMLElement; show(now: Chosen): void } => {
    const element = made('div', '', 'ticks'), banned = made('label'), isBanned = made('input'), limited = made('label'), isLimited = made('input'), most = made('input')
    isBanned.type = isLimited.type = 'checkbox'
    Object.assign(most, { type: 'number', min: '1', max: '999', value: '4' })
    most.ariaLabel = 'So many at once'
    isBanned.addEventListener('change', () => change(ban(text(), form!.chosen!.spoken, isBanned.checked)))
    const say = (): void => change(limit(text(), form!.chosen!.spoken, isLimited.checked ? Math.min(999, Math.max(1, Math.round(Number(most.value)) || 1)) : null))
    isLimited.addEventListener('change', () => {
      most.disabled = !isLimited.checked
      say()
    })
    most.addEventListener('input', () => { if (most.value !== '') say() })
    banned.append(isBanned, 'Banned')
    limited.append(isLimited, 'At most')
    element.append(banned, ...(first.most === undefined ? [] : [limited, most, 'at once']))
    const show = (now: Chosen): void => {
      isBanned.checked = now.isBanned
      isLimited.checked = now.most != null
      most.disabled = now.most == null
      if (now.most != null && document.activeElement !== most) most.value = String(now.most)
    }
    show(first)
    return { element, show }
  }
  /** Another one, which is a copy of this one until somebody changes it */
  const another = ({ title, maker }: Chosen): HTMLElement => {
    const around = made('details', '', 'another'), name = made('input'), make = button('Make it', () => {
      const own = name.value.trim()
      if (own === '') return name.focus()
      sort = 'new'
      change(put(text(), [own], `{ like: ${JSON.stringify(title)}${maker === '' ? '' : `, at: ${JSON.stringify(maker)}`} }`))
      ask({ kind: 'Object', name: '', title: own, isForAll: true })
    })
    name.placeholder = name.ariaLabel = 'Its name'
    name.maxLength = 60
    name.addEventListener('keydown', event => { if (event.key === 'Enter') make.click() })
    around.append(made('summary', 'A new one like this…'), name, make)
    return around
  }
  const showOne = (chosen: Chosen | null): void => {
    const now = chosen ? `${chosen.kind} ${chosen.name}` : '', form = now + JSON.stringify([chosen?.isForAll, chosen?.hasOthers, chosen?.parts.map(({ numbers }) => numbers.map(({ path }) => path))])
    // The same as before with other numbers: what somebody has in his hand stays there.
    if (chosen && form === shown.form) {
      ticks!.show(chosen)
      return chosen.parts.forEach(({ numbers }) => numbers.forEach(number => rows.get(number.path.join(' '))!.show(number)))
    }
    const top = now === shown.who ? one.scrollTop : 0, wasOpen = new Set([...one.querySelectorAll('details[open] > summary')].map(({ textContent }) => textContent))
    shown = { who: now, form }
    rows = new Map()
    if (!chosen) return one.replaceChildren()
    const title = made('div', '', 'title'), canvas = made('canvas')
    draw(canvas, chosen.picture)
    title.append(canvas, made('b', chosen.title))
    if (chosen.hasOthers) {
      const whose = made('select')
      whose.ariaLabel = 'Whose'
      whose.append(new Option('of every side', 'all', false, chosen.isForAll), new Option(`of ${sides.selectedOptions[0]?.text ?? 'this side'} alone`, 'one', false, !chosen.isForAll))
      whose.addEventListener('change', () => ask({ isForAll: whose.value === 'all' }))
      title.append(whose)
    }
    const parts = chosen.parts.map(({ title, isFirst, numbers }) => {
      const part = made(isFirst ? 'div' : 'details', '', 'part')
      if (title !== '') part.append(made(isFirst ? 'h3' : 'summary', title))
      if (part instanceof HTMLDetailsElement) part.open = wasOpen.has(title)
      for (const number of numbers) {
        const row = rowOf(number, changeNumber)
        rows.set(number.path.join(' '), row)
        part.append(row.element)
      }
      return part
    })
    ticks = ticksOf(chosen)
    one.replaceChildren(title, ticks.element, ...parts, ...(chosen.kind === 'Object' ? [another(chosen)] : []))
    one.scrollTop = top
  }

  link.on<{ id: number; form: Form }>('form', ({ id, form: now }) => {
    if (id !== asked) return // There is a newer text.
    element.inert = now.mistake !== null
    waits.textContent = now.mistake ? `Line ${now.mistake.line} of the text is not right yet, and the form waits for it.` : ''
    if (now.mistake) return
    form = now
    const { chosen, choices } = now
    if (!chosen) {
      // To begin with whomever the text speaks of, or else the first one.
      const its = choices.filter(choice => choice.sort === sort), next = its.find(({ isChanged }) => isChanged) ?? its[0] ?? choices[0]
      if (!next) return
      ;({ sort } = next)
      return ask({ kind: next.kind, name: next.name })
    }
    wish = { side: wish.side, kind: chosen.kind, name: chosen.name, isForAll: wish.isForAll }
    ;({ sort } = chosen)
    showFaces(now)
    showOne(chosen)
  })
  sides.addEventListener('change', () => ask({ side: sides.value, title: form?.chosen?.title ?? '' }))
  sorts.addEventListener('change', () => {
    sort = sorts.value as Sort
    ask({ kind: null, name: '' })
  })
  return {
    element,
    look: () => { if (wish.side !== '') ask() },
    sides(all) {
      if (!all.some(([, side]) => side === wish.side)) wish.side = all[0]?.[1] ?? ''
      sides.replaceChildren(...all.map(([name, side]) => new Option(name, side, false, side === wish.side)))
      ask()
    },
  }
}
