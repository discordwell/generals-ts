// The rules of a game are chosen where the rest of it is, in the menu of a skirmish or in a room. The game's own window has no place for them, so the page has them beside it: "Optimized" or "Original", and one of the ready sets of
// src/engine/prorules.ts, with a dialog behind it that has each rule. Who may not choose sees the same.

import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../engine/large.ts'
import { PRO_RULES, type ProRule, proSetsOf, readProRules, RULES_OF_GENERALS, writeProRules } from '../../engine/prorules.ts'
import { hasReach, REACHES, USUAL_REACH } from '../../engine/reach.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import type { More } from './more.ts'

/** What the worker says of the menu that is open: the rules of its game, and whether this player may choose them. */
export interface RulesNow {
  rules: number
  proRules: string
  /** How far out the camera may go: src/engine/reach.ts */
  reach: number
  isMine: boolean
  /** In a room: whether they stay as they are for all its games. */
  isFixed: boolean | null
  isGenerals: boolean
}

const LOCK = '<svg viewBox="0 0 12 15"><path d="M2.75 8V4a3.25 3.25 0 0 1 6.5 0v4" fill="none" stroke="currentcolor" stroke-width="1.5"/><rect y="7" width="12" height="8" rx="1.5"/></svg>'

const NAMES: Record<ProRule, string> = {
  noSuperweapons: 'No superweapons', silos: 'Silo for upgrades', oneCannon: 'One cannon, Superweapon Gen.', noAuroras: 'No Auroras', noDemoBikes: 'No Terrorists on cycles', noDemolitions: 'No Demolitions upgrade',
  noNukeMigs: 'No nuclear MiGs', noNeutron: 'No neutron weapons', noStealthComanches: 'No stealth Comanches', carpetBombing: 'Air Force carpet bombs', noAircraft: 'No aircraft', truce: 'Truce', startingMoney: 'Starting money',
  combatChinooks: 'Combat Chinooks', humvees: 'Humvees', battleBuses: 'Battle Buses', nukeCannons: 'Nuke Cannons', hackers: 'Hackers', blackMarkets: 'Black Markets', dropZones: 'Supply Drop Zones',
}
/** Of the rules with a number: what each choice says. The first one is that there is no such rule. */
const atMost: [number, string][] = [[0, 'Any'], ...[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((n): [number, string] => [n, `${n} at most`])]
const CHOICES: Partial<Record<ProRule, [number, string][]>> = {
  silos: [[0, 'Nobody'], [1, 'China, Tank'], [2, 'All of China']],
  carpetBombing: [[0, 'Any rank'], ...[2, 3, 4, 5].map((n): [number, string] => [n, `From ${n} stars`])],
  truce: [[0, 'None'], ...[5, 10, 15, 20, 30].map((n): [number, string] => [n, `${n} minutes`])],
  startingMoney: [[0, 'Original'], ...[5, 10, 20, 50, 100].map((n): [number, string] => [n, `$${n}000`])],
}

const OF_ONE_CHINA: [number, string][] = [[0, 'Nobody'], [1, 'China']]

/** The dialog with each rule by itself. */
function openRules({ proRules, isGenerals }: RulesNow, canChange: boolean, choose: (proRules: string) => void): HTMLDialogElement {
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
  /** Somebody has changed them, here or at the host's. */
  onChange(): void
}

export function watchRules(link: Link, canvas: HTMLElement, corner: HTMLElement, { plate, say }: More): Rules {
  // The owner's words, asked for on 2026-12-31: "Rules: Optimized / Original", in this order.
  const ways = document.createElement('select')
  ways.append(new Option('Optimized', String(RULES_LARGE_BATTLES)), new Option('Original', String(RULES_ORIGINAL)))
  ways.ariaLabel = 'Rules'
  const way = document.createElement('label')
  way.append('Rules', ways)
  const sets = document.createElement('select')
  sets.ariaLabel = 'Pro rules'
  const set = document.createElement('div')
  const name = document.createElement('label')
  name.append('Pro rules', sets)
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
  }
  const canChange = (): boolean => now !== null && now.isMine && now.isFixed !== true
  const send = (proRules: string, reach = now!.reach): void => link.send('rules', { rules: Number(ways.value), proRules, reach })
  const more = button('', () => {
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
  way.hidden = set.hidden = height.hidden = lock.hidden = true
  set.append(name, more)
  corner.prepend(way, lock)
  plate.prepend(set, height)
  ways.addEventListener('change', () => {
    send(now!.proRules)
    canvas.focus()
  })
  sets.addEventListener('change', () => {
    send(sets.value)
    canvas.focus()
  })
  heights.addEventListener('change', () => {
    send(now!.proRules, Number(heights.value))
    canvas.focus()
  })
  link.on<RulesNow | null>('rules', said => {
    // Somebody else has the choice now, or the game has begun.
    if (dialog?.open && (said === null || said.isMine !== now?.isMine || said.isFixed !== now.isFixed || (!said.isMine && said.proRules !== now.proRules))) dialog.close()
    now = said
    told.onChange()
    way.hidden = set.hidden = now === null
    // By the original's rules, and with pro rules, there is nothing to choose.
    height.hidden = now === null || !hasReach(now.rules, now.proRules)
    // Whoever cannot turn it sees it only when it is shut.
    lock.hidden = !now?.isFixed && !(now?.isMine && now.isFixed === false)
    if (now === null) return
    ways.value = String(now.rules)
    ways.disabled = sets.disabled = !canChange()
    const known = proSetsOf(now.isGenerals)
    if (!known.has(now.proRules)) known.set(now.proRules, 'Own')
    sets.replaceChildren(...[...known].map(([text, name]) => new Option(name, text, false, text === now!.proRules)))
    const nameOf = (reach: number): string => (reach === USUAL_REACH ? 'Usual height' : `Up to ${reach / 100} times as high`)
    heights.replaceChildren(...[...new Set([...REACHES, now.reach])].map(reach => new Option(nameOf(reach), String(reach), false, reach === now!.reach)))
    heights.disabled = !canChange()
    say('camera', height.hidden || now.reach === USUAL_REACH ? '' : `Camera ${now.reach / 100} times`)
    say('pro rules', now.proRules === '' ? '' : `Pro rules ${known.get(now.proRules)}`)
    lock.disabled = now.isFixed === true
    lock.ariaLabel = lock.title = now.isFixed ? 'Fixed' : 'Fix'
  })
  return told
}
