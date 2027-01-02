// What many matches come to, in one line and in a table.

import type { Sent } from '../../judge/netplayer.ts'
import { type Way, WAYS } from './mixture.ts'
import { CAUSES, type Fault } from './verdict.ts'

/** One match, as it stands in lines.jsonl */
export interface Line {
  night: string
  number: number
  way: Way
  what: string
  faults: Fault[]
  /** Not null: the worker is to blame, and the match does not count. */
  spoilt: string | null
  seconds: number
  /** Megabytes of each player in the worst minute, and how many programs wanted each processor */
  memory?: number[]
  load?: number
  /** Where a machine played: who had given an order that no longer counted, be it in the last moment or before, which is a fault */
  late?: ({ who: number } & Sent)[]
  /** The processor on which it was played, and the one of who sat at another machine */
  processors?: string[]
  at: string
}
/** Each bad match counts once, by the first of its causes. */
const causeOf = ({ faults }: Line): Fault['cause'] => CAUSES.find(cause => faults.some(fault => fault.cause === cause))!
const SAID: Record<Fault['cause'], string> = { 'out of step': 'somebody out of step', ended: 'ended for a cause of ours', 'thrown out': 'somebody thrown out', 'no score': 'no score' }

export function oneLine(all: readonly Line[]): string {
  const counts = all.filter(({ spoilt }) => spoilt === null), bad = counts.filter(({ faults }) => faults.length > 0), nights = [...new Set(all.map(({ night }) => night))]
  const of = (way: Way): string[] => {
    const its = counts.filter(line => line.way === way)
    return its.length === 0 ? [] : [`${its.length - its.filter(({ faults }) => faults.length > 0).length} of ${its.length} good where ${WAYS[way]}`]
  }
  const causes = CAUSES.flatMap(cause => {
    const its = bad.filter(line => causeOf(line) === cause)
    if (its.length === 0) return []
    const parted = its.filter(({ faults }) => faults.every(fault => fault.cause !== 'out of step' || fault.isHealed)), unseen = parted.filter(({ faults }) => faults.every(({ isSeen }) => !isSeen))
    return [`${its.length} ${SAID[cause]}${cause === 'out of step' ? ` (${parted.length} healed, ${unseen.length} of them seen by nobody)` : ''}`]
  })
  const spoilt = all.length - counts.length, across = counts.filter(({ processors = [] }) => processors.length > 1).length
  // A share that has to begin anew on another worker plays some of its matches a second time.
  const different = new Set(counts.map(({ night, number }) => `${night}/${number}`)).size
  return `${nights.join(', ')}: ${counts.length} matches${different < counts.length ? ` (${different} different ones, the others a second time)` : ''}, ${counts.length - bad.length} without anything${causes.length > 0 ? `; ${causes.join(', ')}` : ''}. ${(Object.keys(WAYS) as Way[]).flatMap(of).join(', ')}.${across > 0 ? ` In ${across} somebody sat at another worker.` : ''}${spoilt > 0 ? ` ${spoilt} more do not count, since the worker had no time or no memory.` : ''}`
}

const HEAD = ['night', 'number', 'when', 'seconds', 'verdict', 'cause', 'healed', 'seen', 'name', 'what it was', 'more']
export function table(lines: readonly Line[]): string {
  const plain = (text: string): string => text.replace(/[\t\n]+/g, ' ')
  const rows = lines.toSorted((a, b) => a.night.localeCompare(b.night) || a.number - b.number).flatMap(({ night, number, at, seconds, faults, spoilt, what }) => {
    const before = [night, number, at.slice(0, 19), seconds], verdict = spoilt ? 'does not count' : faults.length > 0 ? 'bad' : 'good'
    return faults.length === 0 ? [[...before, verdict, '', '', '', '', what, '']] : faults.map(({ cause, name, isHealed, isSeen, text }) => [...before, verdict, cause, isHealed === undefined ? '' : isHealed ? 'yes' : 'no', isSeen === undefined ? '' : isSeen ? 'yes' : 'no', name, what, spoilt ? `${spoilt}; ${text}` : text])
  })
  return `${[HEAD, ...rows].map(row => row.map(each => plain(String(each))).join('\t')).join('\n')}\n`
}
