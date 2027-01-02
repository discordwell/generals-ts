// The rules of a game are chosen where the rest of it is, in the menu of a skirmish or in a room. The game's own window has no place for them, so the page has them beside it: "Optimized" or "Original", and one of the ready sets of
// src/engine/prorules.ts, with a dialog behind it that has each rule. Who may not choose sees the same.

import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../engine/large.ts'
import { PRO_RULES, type ProRule, readProRules, RULES_OF_GENERALS, writeProRules } from '../../engine/prorules.ts'
import { proSetsOf, withPlaces } from '../../packs/pro.ts'
import { hasReach, REACHES, USUAL_REACH } from '../../engine/reach.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import type { More } from './more.ts'
import { logoOf } from './brand.ts'
import { listOf, type Own, ownSets, type SetNow, takeSet, titleOf, writeSet } from './sets.ts'

/** What the worker says of the menu that is open: the rules of its game, and whether this player may choose them. */
export interface RulesNow {
  rules: number
  proRules: string
  /** How far out the camera may go: src/engine/reach.ts */
  reach: number
  /** Its balance set, where it has one: docs/balance.md */
  set: SetNow | null
  isMine: boolean
  /** In a room: whether they stay as they are for all its games. */
  isFixed: boolean | null
  isGenerals: boolean
  /** What the places of its map limit, if this game can have that: docs/maps.md */
  limits: string[]
}

const LOCK = '<svg viewBox="0 0 12 15"><path d="M2.75 8V4a3.25 3.25 0 0 1 6.5 0v4" fill="none" stroke="currentcolor" stroke-width="1.5"/><rect y="7" width="12" height="8" rx="1.5"/></svg>'

const NAMES: Record<ProRule, string> = {
  noSuperweapons: 'No superweapons', silos: 'Silo for upgrades', oneCannon: 'One cannon, Superweapon Gen.', noAuroras: 'No Auroras', noDemoBikes: 'No Terrorists on cycles', noDemolitions: 'No Demolitions upgrade',
  noNukeMigs: 'No nuclear MiGs', noNeutron: 'No neutron weapons', noStealthComanches: 'No stealth Comanches', carpetBombing: 'Air Force carpet bombs', noAircraft: 'No aircraft', truce: 'Truce', startingMoney: 'Starting money',
  combatChinooks: 'Combat Chinooks', humvees: 'Humvees', battleBuses: 'Battle Buses', nukeCannons: 'Nuke Cannons', hackers: 'Hackers', blackMarkets: 'Black Markets', dropZones: 'Supply Drop Zones', units: 'Soldiers, vehicles, aircraft', placedDefences: 'Limits of this map',
}
/** Of the rules with a number: what each choice says. The first one is that there is no such rule. */
const atMost: [number, string][] = [[0, 'Any'], ...[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((n): [number, string] => [n, `${n} at most`])]
const CHOICES: Partial<Record<ProRule, [number, string][]>> = {
  silos: [[0, 'Nobody'], [1, 'China, Tank'], [2, 'All of China']],
  carpetBombing: [[0, 'Any rank'], ...[2, 3, 4, 5].map((n): [number, string] => [n, `From ${n} stars`])],
  truce: [[0, 'None'], ...[5, 10, 15, 20, 30].map((n): [number, string] => [n, `${n} minutes`])],
  units: [[0, 'Any'], ...[50, 100, 200, 300, 500, 1000].map((n): [number, string] => [n, `${n} each`])],
  startingMoney: [[0, 'Original'], ...[5, 10, 20, 50, 100].map((n): [number, string] => [n, `$${n}000`])],
}

const OF_ONE_CHINA: [number, string][] = [[0, 'Nobody'], [1, 'China']]

/** Of the choice: what is no text of pro rules. The set that is in force, one of his own by its place, and the dialog for another one */
const THIS = '?', OWN = '?own ', WRITE = '?write'

const hasPlaces = (proRules: string): boolean => readProRules(proRules)!.placedDefences === 1

/** The dialog with each rule by itself. */
function openRules({ proRules, isGenerals, limits }: RulesNow, canChange: boolean, choose: (proRules: string) => void): HTMLDialogElement {
  const rules = readProRules(proRules)!
  const dialog = document.createElement('dialog')
  dialog.className = 'rules'
  for (const kind of ['keydown', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
  dialog.addEventListener('close', () => dialog.remove())
  const title = document.createElement('h2')
  title.textContent = 'Pro rules'
  const rows = document.createElement('div')
  const controls = new Map<ProRule, HTMLInputElement | HTMLSelectElement>()
  const show = (): void => {
    for (const [rule, control] of controls) control.disabled = !canChange || ((rule === 'silos' || rule === 'oneCannon') && !rules.noSuperweapons)
  }
  for (const rule of Object.keys(NAMES) as ProRule[]) {
    if (isGenerals ? !RULES_OF_GENERALS.has(rule) : rule === 'startingMoney') continue // Zero Hour's own menu has it.
    if (rule === 'placedDefences' && limits.length === 0) continue
    let control: HTMLInputElement | HTMLSelectElement
    if (PRO_RULES[rule] === 1) {
      control = document.createElement('input')
      control.type = 'checkbox'
      control.checked = rules[rule] === 1
    } else {
      control = document.createElement('select')
      const choices = isGenerals && rule === 'silos' ? OF_ONE_CHINA : CHOICES[rule] ?? atMost
      control.append(...choices.map(([n, words]) => new Option(words, String(n))))
      if (!control.querySelector(`[value="${rules[rule]}"]`)) control.append(new Option(String(rules[rule]), String(rules[rule])))
      control.value = String(rules[rule])
    }
    control.addEventListener('change', () => {
      rules[rule] = control instanceof HTMLInputElement ? Number(control.checked) : Number(control.value)
      show()
      choose(writeProRules(rules))
    })
    controls.set(rule, control)
    const row = document.createElement('label')
    row.className = 'setting'
    row.append(NAMES[rule], control)
    if (rule === 'placedDefences') row.title = limits.join('\n')
    rows.append(row)
  }
  show()
  const buttons = document.createElement('div')
  buttons.className = 'buttons'
  const done = button('Done', () => dialog.close())
  done.className = 'main'
  buttons.append(done)
  dialog.append(title, rows, buttons)
  document.body.append(dialog)
  dialog.showModal()
  return dialog
}

export interface Rules {
  readonly now: RulesNow | null
  readonly canChange: boolean
  choose(proRules: string): void
  /** The logo of its pack is there now. */
  redraw(): void
  /** Somebody has changed them, here or at the host's. */
  onChange(): void
}

export function watchRules(link: Link, canvas: HTMLElement, corner: HTMLElement, { plate, say, open }: More): Rules {
  // The owner's words, asked for on 2026-12-31: "Rules: Optimized / Original", in this order.
  const ways = document.createElement('select')
  ways.append(new Option('Optimized', String(RULES_LARGE_BATTLES)), new Option('Original', String(RULES_ORIGINAL)))
  ways.ariaLabel = 'Rules'
  const way = document.createElement('label')
  way.append('Rules', ways)
  const sets = document.createElement('select')
  sets.ariaLabel = 'Rule set'
  const set = document.createElement('div')
  const name = document.createElement('label')
  name.append('Rule set', sets)
  const heights = document.createElement('select')
  heights.ariaLabel = 'Camera'
  const height = document.createElement('label')
  height.append('Camera', heights)
  let now: RulesNow | null = null
  let dialog: HTMLDialogElement | null = null
  const told: Rules = {
    get now() {
      return now
    },
    get canChange() {
      return canChange()
    },
    choose: proRules => send(proRules),
    onChange() {},
    redraw() {
      shown = ''
      if (now) show()
    },
  }
  const canChange = (): boolean => now !== null && now.isMine && now.isFixed !== true
  const send = (proRules: string, reach = now!.reach): void => link.send('rules', { rules: Number(ways.value), proRules, reach })
  /** What another set makes different stands below the choice, and is open for whoever has not chosen it. */
  const what = document.createElement('details')
  what.className = 'changes'
  const write = (begin: string | null): void => {
    dialog = writeSet(link, begin, now!.isFixed === null, taken => {
      if (!taken) show() // The choice stands as it was.
      canvas.focus()
    })
  }
  const more = button('', () => {
    if (now!.set && canChange()) return write(now!.set.text)
    dialog = openRules(now!, canChange(), proRules => send(proRules))
    dialog.addEventListener('close', () => canvas.focus())
  })
  more.textContent = '…'
  more.className = 'more'
  more.ariaLabel = more.title = 'Each rule'
  const lock = button('', () => {
    link.send('fix rules')
    canvas.focus()
  })
  lock.className = 'lock'
  lock.innerHTML = LOCK
  way.hidden = set.hidden = what.hidden = height.hidden = lock.hidden = true
  set.append(name, more)
  corner.prepend(way, lock)
  plate.prepend(set, what, height)
  ways.addEventListener('change', () => {
    send(now!.proRules)
    canvas.focus()
  })
  let own: Own[] = []
  sets.addEventListener('change', () => {
    const { value } = sets
    if (value === WRITE) return write(null)
    if (value.startsWith(OWN)) {
      const { text } = own[Number(value.slice(OWN.length))]!
      takeSet(link, text, () => { if (canChange()) write(text) })
    } else if (value !== THIS) {
      if (now!.set) link.send('no set')
      send(value)
    }
    canvas.focus()
  })
  heights.addEventListener('change', () => {
    send(now!.proRules, Number(heights.value))
    canvas.focus()
  })
  let shown = ''
  const show = (): void => {
    const isLimited = hasPlaces(now!.proRules)
    const known = new Map([...proSetsOf(now!.isGenerals)].map(([text, name]) => [withPlaces(text, isLimited), name]))
    if (!known.has(now!.proRules)) known.set(now!.proRules, 'Own')
    own = canChange() ? ownSets() : []
    const { set } = now!
    sets.replaceChildren(
      ...[...known].map(([text, name]) => new Option(name, text, false, !set && text === now!.proRules)), ...(set ? [new Option(set.name, THIS, false, true)] : []),
      ...own.flatMap(({ name }, i) => (name === set?.name ? [] : [new Option(name, `${OWN}${i}`)])), ...(canChange() ? [new Option('Write one…', WRITE)] : []),
    )
    what.hidden = set === null
    if (!set) what.replaceChildren()
    if (set && shown !== set.sign) {
      const summary = document.createElement('summary')
      summary.append(...logoOf(set.name), titleOf(set))
      what.replaceChildren(summary, listOf(set.what))
      what.open = true
      if (!canChange()) open()
    }
    shown = set?.sign ?? ''
    say('pro rules', set ? set.name : withPlaces(now!.proRules, false) === '' ? '' : `Pro rules ${known.get(now!.proRules)}`)
    say('limits', isLimited ? 'Limits of this map' : '')
  }
  link.on<RulesNow | null>('rules', said => {
    // Somebody else has the choice now, or the game has begun.
    if (dialog?.open && (said === null || said.isMine !== now?.isMine || said.isFixed !== now.isFixed || (!said.isMine && said.proRules !== now.proRules))) dialog.close()
    now = said
    // Without such places the game says nothing of them.
    if (canChange() && now!.limits.length === 0 && hasPlaces(now!.proRules)) return send(withPlaces(now!.proRules, false))
    told.onChange()
    way.hidden = set.hidden = now === null
    if (now === null) what.hidden = true
    // By the original's rules, and with pro rules, there is nothing to choose.
    height.hidden = now === null || !hasReach(now.rules, now.proRules)
    // Whoever cannot turn it sees it only when it is shut.
    lock.hidden = !now?.isFixed && !(now?.isMine && now.isFixed === false)
    if (now === null) return
    ways.value = String(now.rules)
    ways.disabled = sets.disabled = !canChange()
    show()
    const nameOf = (reach: number): string => (reach === USUAL_REACH ? 'Usual height' : `Up to ${reach / 100} times as high`)
    heights.replaceChildren(...[...new Set([...REACHES, now.reach])].map(reach => new Option(nameOf(reach), String(reach), false, reach === now!.reach)))
    heights.disabled = !canChange()
    say('camera', height.hidden || now.reach === USUAL_REACH ? '' : `Camera ${now.reach / 100} times`)
    lock.disabled = now.isFixed === true
    lock.ariaLabel = lock.title = now.isFixed ? 'These rules stay for every match in this room.' : 'Keep these rules for every match in this room. Nobody can change them again.'
  })
  return told
}
