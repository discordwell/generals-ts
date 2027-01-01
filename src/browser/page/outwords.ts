// What out.ts says, without a page.

import type { Beside, Offer, Out } from '../../engine/room.ts'
import { secondsUntil } from './relayclock.ts'

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const many = (count: number, one: string, more: string): string => `${count.toLocaleString('en-US')} ${count === 1 ? one : more}`

export const titleOf = ({ time }: Out): string => (time === '' ? 'You are out.' : `You lasted ${time}.`)
export function scoreLine({ score }: Out): string {
  if (!score) return ''
  const { destroyed, razed, lost, earned } = score
  return `You destroyed ${many(destroyed, 'unit', 'units')} and ${many(razed, 'building', 'buildings')}, lost ${many(lost, 'unit', 'units')} and earned $${earned.toLocaleString('en-US')}.`
}
export const playWords = (others: number): string => (others === 0 ? 'Play another one' : `Play another one with those who are out (${others})`)
/** Behind a match beside which some still play */
export const nextWords = (starts: number): string => `The next match starts in ${clock(secondsUntil(starts))}.`
/** The army of a computer that somebody who comes late can have */
export const offerWords = ({ name, units }: Offer): string => `${name}, ${many(units, 'unit', 'units')}`
/** What stands beside the window of a room beside the first one. */
export function sideWords({ main, starts }: Beside): string {
  if (!main.isPlaying) return 'The big match is over.'
  const seconds = starts === '' ? -1 : secondsUntil(Number(starts))
  return `Side match. ${seconds < 0 ? 'Waiting for one more player.' : seconds > 0 ? `Starts in ${clock(seconds)}.` : 'Starts now.'}`
}
/** And over that, for as long as he may want to go back. '': the first one still runs without him. */
export function firstWords({ main, isNeeded }: Beside): string {
  if (isNeeded) return 'The big match has gone back, and you have your army again.'
  if (main.isPlaying) return ''
  const seconds = main.starts === '' ? 0 : secondsUntil(Number(main.starts))
  return `The big match is over. The next one starts ${seconds > 0 ? `in ${clock(seconds)}` : 'soon'}.`
}
