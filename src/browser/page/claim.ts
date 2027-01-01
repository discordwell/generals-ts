// Whoever was playing in the match of this room and comes from another computer, or with another browser, has nothing by which the room knows him. Here he says his name, and the host says whether it is he (src/net/claims.ts). It is the one line
// of the start page, and stands there only as long as somebody is missing in the match.

import type { Answer } from '../../net/claims.ts'
import { button } from './fault.ts'
import { codeOfLink, keepSeat, ownWord } from './room.ts'

/** Milliseconds from one question to the next. */
const AGAIN = 2000
const PATIENCE = 5000

const WORDS: Readonly<Record<Answer, (name: string) => string>> = {
  asked: () => 'The host is asked. Stay on this page.', yes: () => 'The host has let you in.', no: () => 'The host has said no.',
  nobody: name => `Nobody called ${name} is missing. Write the name that you had in the match.`, here: name => `${name} is still connected. Close the game on the other computer.`,
}

export class Claim {
  /** He has said that he was playing. Until then there is only the button. */
  isOn = false
  /** In the line of the start page. */
  readonly element = document.createElement('span')
  private readonly name = document.createElement('input')
  private readonly ask = button('Ask the host', () => void this.say())
  private readonly line = document.createElement('span')
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly changed: () => void
  private readonly isIn: () => void

  /** `isIn`: the place is his, and he can join. */
  constructor(changed: () => void, isIn: () => void) {
    this.changed = changed
    this.isIn = isIn
    this.element.className = 'claim'
    this.name.placeholder = this.name.ariaLabel = 'Your name in the match'
    this.name.maxLength = 12
    this.name.addEventListener('keydown', ({ key }) => key === 'Enter' && void this.say())
    this.element.append(button('I was playing', () => this.begin()))
  }
  private begin(): void {
    this.isOn = true
    this.element.replaceChildren(this.name, this.ask, this.line)
    this.changed()
    this.name.focus()
  }
  private async say(): Promise<void> {
    const name = this.name.value.trim(), code = codeOfLink()
    clearTimeout(this.timer)
    if (name === '' || code === '') return this.name.focus()
    const seat = await ownWord(), where = new URL(`/${code.slice(0, 2)}/room/${code}`, document.baseURI)
    const answer = await fetch(where, { headers: { seat, name: encodeURIComponent(name) }, cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) }).then(answer => answer.ok ? answer.text() : '', () => '')
    if (code !== codeOfLink() || this.name.value.trim() !== name) return
    // Without an answer the relay may be about to start again.
    if (answer in WORDS) this.line.textContent = WORDS[answer as Answer](name)
    if (answer === 'yes') {
      this.element.replaceChildren(this.line)
      keepSeat(code, seat)
      return this.isIn()
    }
    if (answer === 'asked' || answer === 'here' || answer === '') this.timer = setTimeout(() => void this.say(), AGAIN)
  }
}
