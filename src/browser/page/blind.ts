// A blind trial, for whoever asks whether 60 steps of the rules a second play better than 30: two matches, A and B, the same but for that. ?blind in the address. The browser's own dice say which is which, anew for each round, and no one is told
// before he has answered: it stands neither on the screen nor in the address, the title, the console or the storage. What he has answered stays in this browser.

import { type Count, counted, type Letter, isTooSmall, LETTERS, NONE, type Pairing, type Ran, sayCount, sayRound, throwDice } from './dice.ts'
import { button } from './fault.ts'
import { ofBrowser } from './kept.ts'
import { sureButton } from './sure.ts'

const KEY = 'generals-ts blind', CHOICE = 'generals-ts blind choice'
const ARMIES = [['America', 'America'], ['China', 'China'], ['GLA', 'GLA']] as const, FOES = [['1', '1 computer'], ['3', '3 computers'], ['7', '7 computers']] as const

/** Stands behind `area` in place of the buttons of the games. `play` gives null when the match did not begin. */
export function bindBlind(area: HTMLElement, play: (match: Pairing, letter: string) => Promise<Ran | null>): HTMLElement {
  const box = document.createElement('section'), about = document.createElement('p'), pair = document.createElement('div'), choices = document.createElement('div'), ends = document.createElement('div'), said = document.createElement('p')
  box.className = 'blind'
  box.hidden = true
  pair.className = 'pair'
  choices.className = 'choices'
  ends.className = 'answers'
  said.role = 'status'
  about.textContent = 'Two matches, A and B. They are the same, but in one the game thinks 60 times a second, and in the other 30 times. Play each as long as you like, go back and forth, then say which one felt better. Order units about, and mind how soon they answer.'

  let sixty = throwDice(), seed = 0, ran = new Map<Letter, Ran>(), count: Count = { ...NONE, ...ofBrowser.read<Count>(KEY) }
  const kept = ofBrowser.read<Record<string, string>>(CHOICE) ?? {}
  const choose = (name: string, label: string, options: readonly (readonly [string, string])[]): HTMLSelectElement => {
    const select = document.createElement('select'), row = document.createElement('label')
    select.append(...options.map(([value, text]) => new Option(text, value)))
    if (options.some(([value]) => value === kept[name])) select.value = kept[name]!
    select.addEventListener('change', () => ofBrowser.set(CHOICE, JSON.stringify(Object.assign(kept, { [name]: select.value }))))
    row.append(label, select)
    choices.append(row)
    return select
  }
  const army = choose('army', 'Your army', ARMIES), foes = choose('foes', 'Against', FOES)

  const matches = LETTERS.map((letter): HTMLButtonElement => {
    const start = button(letter, async () => {
      for (const one of matches) one.disabled = true // One click is enough.
      const now = await play({ steps: letter === sixty ? 60 : 30, seed, army: army.value, foes: Number(foes.value) }, letter)
      for (const one of matches) one.disabled = false
      const before = ran.get(letter) ?? { 30: 0, 60: 0 }
      const hasRun = now !== null && now[30] + now[60] > 0
      if (hasRun) ran.set(letter, { 30: before[30] + now[30], 60: before[60] + now[60] })
      show()
      if (!hasRun && !ran.has(letter)) said.textContent = `You left ${letter} before it had begun, so it does not count yet. Play it once more.`
      start.focus()
    })
    start.className = 'main'
    return start
  })
  pair.append(...matches)
  const answer = (which: Letter | null): void => {
    const { isGood, words } = sayRound(sixty, Object.fromEntries(ran) as Record<Letter, Ran>)
    if (isGood) ofBrowser.set(KEY, JSON.stringify(count = counted(count, sixty, which)))
    pair.hidden = choices.hidden = true
    const isAnswered = isTooSmall(count), next = button(isAnswered ? 'One more round' : 'Next round', begin)
    next.className = isAnswered ? '' : 'main'
    const result = document.createElement('p')
    result.textContent = `${isGood ? which === null ? '' : `You preferred ${which === sixty ? 60 : 30}. ` : ''}${words}`
    said.textContent = sayCount(count)
    ends.replaceChildren(next, sureButton(() => {
      ofBrowser.set(KEY, null)
      count = NONE
      said.textContent = ''
    }, 'Forget all rounds').element)
    about.replaceWith(result)
    result.id = 'told'
    next.focus()
  }
  const answers = [button('A felt better', () => answer('A')), button('B felt better', () => answer('B')), button('I could not tell', () => answer(null))]
  const show = (): void => {
    const missing = LETTERS.filter(letter => !ran.has(letter))
    for (const one of answers) one.disabled = missing.length > 0
    army.disabled = foes.disabled = missing.length < 2 // Both are the same match.
    said.textContent = missing.length === 1 ? `Now play ${missing[0]}.` : ''
  }
  function begin(): void {
    sixty = throwDice()
    seed = crypto.getRandomValues(new Uint32Array(1))[0]! >>> 12
    ran = new Map()
    box.querySelector('#told')?.replaceWith(about)
    pair.hidden = choices.hidden = false
    ends.replaceChildren(...answers)
    show()
  }
  box.append(about, pair, choices, ends, said)
  begin()
  area.after(box)
  return box
}
