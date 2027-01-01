// The word for which a relay lends a room a machine that plays (--pass in tools/relay.ts). Whoever runs the relay gives it to the host of an evening, in an address of his own: https://NAME/#pass=WORD.

import { ofBrowser } from './kept.ts'

const PASS = 'pass'
/** As soon as the page is there, for it is his alone: no link that he copies has it, nor a picture of his window. */
export function takePass(): void {
  const [mark, word] = /^#pass=([\w-]{16,100})$/.exec(location.hash) ?? []
  if (!mark) return
  ofBrowser.set(PASS, word!)
  history.replaceState(history.state, '', location.href.slice(0, -mark.length))
}

/** The rooms for which it was said from here. */
const said = new Set<string>()
/** The host need not do anything for it. `seat` is the word of his place. */
export async function sayPass(code: string, seat: () => Promise<string>): Promise<void> {
  const pass = ofBrowser.get(PASS)
  if (!pass || code === '' || said.has(code)) return
  said.add(code)
  const answer = await seat().then(seat => fetch(new URL(`/${code.slice(0, 2)}/room/${code}`, document.baseURI), { headers: { seat, pass }, cache: 'no-store' })).then(answer => answer.text(), () => '')
  if (answer !== 'yes' && answer !== 'no') said.delete(code) // Once more, when the room says something again.
}
