// Whether somebody gets into the room of his link, asked before anything is loaded. Hundreds may have the link of an evening, and most come too late: each of them would load the game, choose a folder and read only then that the room is
// full, and all of it over the line of whoever hosts.

import { MOST, USUAL_SLOTS } from '../../net/protocol.ts'
import type { Entry } from '../../net/room.ts'
import { codeOfLink, forgetLastRoom, hasSeat, knownWord, lastRoom } from './room.ts'

/** Milliseconds from one question to the next, as long as the start page is there. Somebody may have gone, or the match is over. */
const AGAIN = 20_000
/** So long the page waits for an answer. Without one it lets him go there and see. */
const PATIENCE = 2000

const WORDS: Readonly<Record<Entry, string>> = {
  open: '', watch: 'All places are taken. You can watch.', late: 'A match is on. You can watch it.', take: 'A match is on. You can take over the army of a computer, or watch.', full: 'This room is full. You can join here as soon as somebody leaves.', locked: 'This room is locked. Ask the host to unlock it.', none: 'This room is gone. Ask for a new link.',
}
const SHUT: ReadonlySet<Entry> = new Set(['full', 'locked', 'none'])
/** 2027-01-01, the lead for the owner: the page behind a friend's link looked like everybody's, so the one line says whose room it is, in these words. The name is as the relay has it, and a stranger has written it. */
export const invited = (name: string): string => `You are invited to ${name === '' ? 'a friend' : name}'s room.`
function nameIn(word: string): string {
  try {
    return decodeURIComponent(word).slice(0, MOST.player)
  } catch {
    return ''
  }
}

export class Door {
  /** One line for the start page, or ''. */
  line = ''
  /** Nobody new gets in. */
  isShut = false
  /** More than eight can play there, and the engine has to have room for them from its beginning. */
  isForMany = false
  /** Somebody is missing in the match there, and it could be he: claim.ts. */
  isMissing = false
  /** Without a link: there is a room that this player has not left (lastRoom). */
  canGoBack = false
  /** The first answer has not come yet. */
  isAsking: boolean
  private readonly isWanted: () => boolean
  private readonly changed: () => void

  /** `isWanted`: the start page is there, for somebody who wants to play. */
  constructor(isWanted: () => boolean, changed: () => void) {
    this.isWanted = isWanted
    this.changed = changed
    this.isAsking = this.isStrange
    void this.ask()
    setInterval(() => void this.ask(), AGAIN)
  }
  /** Whoever has a place there comes back to it, and the room knows him. */
  private get isStrange(): boolean {
    return this.isWanted() && codeOfLink() !== '' && !hasSeat()
  }
  private async ask(): Promise<void> {
    const [last = ''] = this.isWanted() && codeOfLink() === '' ? (await lastRoom()).split('#') : []
    const code = codeOfLink() || last, { isStrange } = this, seat = knownWord(code)
    if (code === '' || !this.isWanted()) return this.hear('open')
    const [answer = '', slots, missing, host = ''] = (await fetch(new URL(`/${code.slice(0, 2)}/room/${code}`, document.baseURI), { ...(seat && { headers: { seat } }), cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) }).then(answer => (answer.ok ? answer.text() : ''), () => '')).split(' ')
    this.isAsking = false
    if (!this.isWanted()) return
    this.isMissing = missing === 'missing' && last === ''
    if (isStrange || last !== '') this.isForMany = Number(slots) > USUAL_SLOTS
    if (last === '') return isStrange && answer in WORDS ? this.hear(answer as Entry, true, invited(nameIn(host))) : this.hear('open', true)
    if (answer === 'none') forgetLastRoom()
    this.canGoBack = answer in WORDS && answer !== 'none'
    this.changed()
  }
  /** The host has given him his place. */
  letIn(): void {
    this.isMissing = false
    this.hear('open')
  }
  private hear(entry: Entry, isAnswer = false, invitation = ''): void {
    const { line } = this
    this.canGoBack = false
    this.isShut = SHUT.has(entry)
    this.line = [this.isShut ? '' : invitation, WORDS[entry]].filter(Boolean).join(' ')
    if (isAnswer || this.line !== line) this.changed()
  }
}
