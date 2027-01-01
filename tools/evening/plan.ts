// Who comes to the evening, over which line, and what happens to him: for tools/evening.ts.

import type { Line } from '../netns.ts'
import type { BrowserName } from '../workerpage.ts'

/** What happens to somebody in the first match, so many seconds after its start, for so many seconds. */
export type Deed =
  /** His line is gone, and then there again. */
  | { kind: 'cut'; at: number; seconds: number }
  /** His computer sleeps: nothing runs, and nothing answers. */
  | { kind: 'sleep'; at: number; seconds: number }
  /** He loads the page again. */
  | { kind: 'reload'; at: number }
  /** He closes the computer without a word. So many seconds later he opens the link again, or never. */
  | { kind: 'close'; at: number; seconds: number | null }
  /** His computer is gone for good. So many seconds later he sits at another one, which knows nothing of him: with his own link, or with that of the room, and says on the start page who he is, and the host lets him in (src/browser/page/claim.ts). */
  | { kind: 'moves'; at: number; seconds: number; with: 'own link' | 'name' }
  /** He closes the tab, and so many seconds later opens the address alone, without the code of the room: the start page asks him whether he wants to go back (src/browser/page/entry.ts). */
  | { kind: 'tab'; at: number; seconds: number }
  /** He brings up the Escape menu and presses what begins with these words, and once more when it asks "Sure?". With > between them one after the other, also a name in a list: 'Players>Guest 3>Make host'. */
  | { kind: 'press'; at: number; words: string }
  /** He gives up, sees the score, leaves the room by its button and is gone for good. Who is the host then begins the next match. */
  | { kind: 'leave'; at: number }

export interface Guest {
  name: string
  /** What is the matter with him, in words for the table. */
  about: string
  line: Line
  /** Seconds from the moment at which the link is sent until he opens it. Null: when the first match is running. */
  comes: number | null
  /** Each frame takes his computer so many times as long. */
  slower: number
  /** He has an older copy of the host's map under the same name. */
  hasOldMap: boolean
  browser: BrowserName
  /** Draws, with the processor. The others count what they would draw (tools/idlecard.ts). */
  draws: boolean
  deeds: Deed[]
}

const good = (delay: number): Line => ({ delay, loss: 0 })
/** Those whom no evening is without, the worst first. */
const TROUBLED: readonly (Pick<Guest, 'about' | 'line'> & Partial<Guest>)[] = [
  { about: 'far away, loses packets, loads the page again', line: { delay: 150, loss: 2 }, deeds: [{ kind: 'reload', at: 70 }] },
  { about: 'gone for twenty seconds', line: good(50), deeds: [{ kind: 'cut', at: 40, seconds: 20 }] },
  { about: 'on the other side of the world, has an older copy of the map', line: { delay: 300, loss: 1 }, hasOldMap: true },
  { about: 'half a megabit, lets the computer sleep for a minute', line: { delay: 60, loss: 0, rate: 512 }, deeds: [{ kind: 'sleep', at: 100, seconds: 60 }] },
  { about: 'computer half as fast', line: good(40), slower: 2 },
  { about: 'closes the computer, comes again after a minute', line: good(30), deeds: [{ kind: 'close', at: 170, seconds: 60 }] },
  { about: 'comes late', line: good(80), comes: null },
]
/** Of more than sixteen players this part has a trouble of its own. The others are far from each other, and that is all. */
const SHARE = 0.4

/** All but the host. Only Chromium draws on a machine without a screen. `arrive`: within so many seconds all have opened the link. So many of them draw, those with a trouble first. `first`: the trouble of the first one, from 0 on. They have these browsers, one after the other. */
export function guestsOf(size: number, { arrive, draw, first = 0, browsers = ['chromium'] }: { arrive: number; draw: number; first?: number; browsers?: readonly BrowserName[] }): Guest[] {
  const count = size - 1, troubled = count <= TROUBLED.length ? count : Math.max(TROUBLED.length, Math.round(count * SHARE))
  return Array.from({ length: count }, (_, i): Guest => {
    const trouble = i < troubled ? TROUBLED[(first + i) % TROUBLED.length]! : { about: 'well', line: good([20, 35, 60, 90, 130][i % 5]!) }, round = Math.floor(i / TROUBLED.length)
    return {
      name: `Guest ${i + 1}`, slower: 1, hasOldMap: false, browser: browsers[i % browsers.length]!, draws: i < draw && browsers[i % browsers.length] === 'chromium', comes: Math.round((arrive * (i + 1)) / (count + 1)), ...trouble,
      // Not all at the same moment.
      deeds: (trouble.deeds ?? []).map(deed => ({ ...deed, at: deed.at + 25 * round })),
    }
  })
}
