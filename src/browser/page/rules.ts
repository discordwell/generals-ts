// The rules of a game are chosen where the rest of it is, in the menu of a skirmish or in a room. The game's own window has no place for them, so the page has them beside it: large battles or not, and one of the ready sets of
// src/engine/prorules.ts, with a dialog behind it that has each rule. Who may not choose sees the same.

import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../engine/large.ts'
import { PRO_RULES, PRO_SETS, type ProRule, readProRules, RULES_OF_GENERALS, writeProRules } from '../../engine/prorules.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'

/** What the worker says of the menu that is open: the rules of its game, and whether this player may choose them. */
export interface RulesNow {
  rules: number
  proRules: string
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
  title.textContent = 'Rules'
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

export function watchRules(link: Link, canvas: HTMLElement, corner: HTMLElement): void {
  const box = document.createElement('input')
  box.type = 'checkbox'
  const label = document.createElement('label')
  label.append(box, 'Large battles')
  const sets = document.createElement('select')
  const set = document.createElement('label')
  set.append('Rules', sets)
  let now: RulesNow | null = null
  let dialog: HTMLDialogElement | null = null
  const canChange = (): boolean => now !== null && now.isMine && now.isFixed !== true
  const send = (proRules: string): void => link.send('rules', { rules: box.checked ? RULES_LARGE_BATTLES : RULES_ORIGINAL, proRules })
  const more = button('', () => {
    dialog = openRules(now!, canChange(), send)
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
  label.hidden = set.hidden = more.hidden = lock.hidden = true
  corner.append(label, set, more, lock)
  box.addEventListener('change', () => {
    send(now!.proRules)
    canvas.focus()
  })
  sets.addEventListener('change', () => {
    send(sets.value)
    canvas.focus()
  })
  link.on<RulesNow | null>('rules', told => {
    // Somebody else has the choice now, or the game has begun.
    if (dialog?.open && (told === null || told.isMine !== now?.isMine || told.isFixed !== now.isFixed || (!told.isMine && told.proRules !== now.proRules))) dialog.close()
    now = told
    label.hidden = set.hidden = more.hidden = now === null
    // Whoever cannot turn it sees it only when it is shut.
    lock.hidden = !now?.isFixed && !(now?.isMine && now.isFixed === false)
    if (now === null) return
    box.checked = now.rules === RULES_LARGE_BATTLES
    box.disabled = sets.disabled = !canChange()
    const known = new Map<string, string>()
    for (const [name, rules] of PRO_SETS) {
      const text = now.isGenerals ? setForGenerals(rules) : rules
      if (!known.has(text)) known.set(text, name)
    }
    if (!known.has(now.proRules)) known.set(now.proRules, 'Own')
    sets.replaceChildren(...[...known].map(([text, name]) => new Option(name, text, false, text === now!.proRules)))
    lock.disabled = now.isFixed === true
    lock.ariaLabel = lock.title = now.isFixed ? 'Fixed' : 'Fix'
  })
}

/** The first game has one China, and none of the generals. */
const setForGenerals = (rules: string): string => writeProRules(Object.fromEntries(Object.entries(readProRules(rules)!).filter(([rule]) => RULES_OF_GENERALS.has(rule))))
