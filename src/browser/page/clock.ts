// The time, how long the game has lasted, and how many pictures came in the last second, in the corner of the picture; and how many the screen has.

import { everyOf } from '../sparing.ts'

export interface Clock {
  /** With each picture. */
  count(): void
  /** The frame of the logic, or null when there is no game or nobody wants to know. In a game against others the milliseconds from an order to the frame in which it counts. */
  show(frame: number | null, delay: number | null): void
  end(): void
}

/** So many pictures of the screen are looked at, and one in so many is enough to say how soon they can come: where the card or this thread has too much to do most of them come late, and the screen is the same. */
const LOOKED_AT = 180, ENOUGH = 10
/** When so many follow each other and not one comes as soon as that, the window is on another screen. */
const GONE = 40

/** Milliseconds from one picture of the screen to the next when nobody is late. To be told the time of each. */
export function watchScreen(): (time: number) => number {
  const last: number[] = []
  let before = NaN, step = 1000 / 60, slow = 0
  return time => {
    const gap = time - before
    before = time
    if (!(gap > 1 && gap < 2000)) return step // The first one, or nobody saw the page.
    slow = gap > 1.25 * step ? slow + 1 : 0
    if (slow === GONE) last.splice(0, last.length - GONE)
    if (last.push(gap) > LOOKED_AT) last.shift()
    const quick = last.toSorted((a, b) => a - b)[Math.floor(last.length / ENOUGH)]!, same = last.filter(gap => gap > 0.8 * quick && gap < 1.3 * quick)
    return (step = same.reduce((sum, gap) => sum + gap, 0) / same.length) // Some browsers say whole milliseconds only.
  }
}

/** As many a second as screens have. What is measured is a little beside it. */
const RATES = [50, 60, 72, 75, 85, 90, 100, 120, 144, 165, 180, 200, 240]
/** So many pictures a second there are at most on a screen with this step, where the player wants no more than `most` */
export function rateOf(step: number, most: number): number {
  const rate = 1000 / step, usual = RATES.find(usual => Math.abs(rate / usual - 1) < 0.02) ?? Math.round(rate)
  return Math.round(usual / everyOf(1000 / usual, most, Infinity))
}

/**
 * While the settings are open the highest frame rate says what it is on the screen where the window stands, also when that goes to another one.
 * 2027-01-02: the owner wants it in these words, "Highest (120)".
 */
export function sayRate(dialog: HTMLDialogElement, option: HTMLOptionElement): void {
  const name = option.textContent!.replace(/ \(.*/, '')
  let where = '', stepOf = watchScreen(), seen = 0, best = Infinity
  const look = (time: number): void => {
    if (!dialog.open) return
    requestAnimationFrame(look)
    const { width, height, availLeft = 0, availTop = 0 } = screen as Screen & { availLeft?: number; availTop?: number }, now = [width, height, availLeft, availTop].join()
    if (now !== where) [where, stepOf, seen, best] = [now, watchScreen(), 0, Infinity]
    const step = stepOf(time)
    if (++seen % 30 > 0 || step > 0.9 * best) return // A game behind the settings may hold some of them up.
    best = step
    option.textContent = `${name} (${rateOf(step, Number(option.value))})`
  }
  requestAnimationFrame(look)
}

const two = (part: number): string => String(part).padStart(2, '0')

export function watchClock(): Clock {
  const line = document.createElement('div')
  line.className = 'clock'
  line.hidden = true
  document.querySelector('#stage')!.append(line)
  let pictures = 0
  let since = performance.now()
  return {
    count: () => void pictures++,
    show(frame, delay) {
      const now = performance.now()
      if (now - since < 1000) return
      const perSecond = Math.round((pictures * 1000) / (now - since))
      pictures = 0
      since = now
      line.hidden = frame === null
      if (frame === null) return
      const time = new Date()
      const seconds = Math.floor(frame / 30)
      line.textContent = `${two(time.getHours())}:${two(time.getMinutes())} · ${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)} · ${perSecond} fps${delay === null ? '' : ` · ${delay} ms`}`
    },
    end: () => line.remove(),
  }
}
