// What happened in a mission that was just tried: which script went off, and when. The editor puts a sentence of the original's into each script that does nothing in the game (DEBUG_STRING) and that the page hears of. So both engines tell it, and neither knows of an editor.

import { say, THEN } from './blanks.ts'
import type { MapData, Script } from './map.ts'

/** `at` has the first seconds in which it went off, and `count` how often in all. */
export interface Happened { readonly id: number; readonly at: readonly number[]; readonly count: number }
export interface Played { readonly seconds: number; readonly scripts: readonly Happened[] }

const MARK = 'editor:'
/** So many times are kept for each. One that goes off in each frame has thousands. */
const KEPT = 20

/** The same mission, and each script says when it goes off. What a script does as long as its condition is not so is no news: that is most of the time. */
export const traced = (map: MapData): MapData => ({ ...map, scripts: new Map([...map.scripts].map(([id, script]) => [id, { ...script, then: [say(THEN, 'DEBUG_STRING', `${MARK}${id}`), ...script.then] }])) })

export class Trace {
  private readonly all = new Map<number, { id: number; at: number[]; count: number }>()
  /** What a sentence of a script says, and in which second of the game */
  hear(words: string, second: number): void {
    if (!words.startsWith(MARK)) return
    const id = Number(words.slice(MARK.length)), one = this.all.get(id) ?? { id, at: [], count: 0 }
    if (one.at.length < KEPT) one.at.push(second)
    one.count++
    this.all.set(id, one)
  }
  done(seconds: number): Played { return { seconds, scripts: [...this.all.values()] } }
}

const ends = (script: Script, ...names: string[]): boolean => script.then.some(({ name }) => names.includes(name))
/** How it ended, by the first script that says so */
export function endOf(map: MapData, { scripts }: Played): 'won' | 'lost' | null {
  for (const { id } of scripts) {
    const script = map.scripts.get(id)
    if (script && ends(script, 'VICTORY', 'QUICKVICTORY')) return 'won'
    if (script && ends(script, 'DEFEAT', 'LOCALDEFEAT')) return 'lost'
  }
  return null
}
/** In one line, for whoever does not look at all that happens */
export const outcome = (map: MapData, played: Played): string => `You have played for ${clock(played.seconds)}${{ won: ', and won', lost: ', and lost', none: '' }[endOf(map, played) ?? 'none']}. "What happens" shows when each thing came.`
export const clock = (second: number): string => `${Math.floor(second / 60)}:${String(Math.floor(second % 60)).padStart(2, '0')}`
