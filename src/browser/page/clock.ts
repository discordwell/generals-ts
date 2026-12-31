// The time, how long the game has lasted, and how many pictures came in the last second, in the corner of the picture.

export interface Clock {
  /** With each picture. */
  count(): void
  /** The frame of the logic, or null when there is no game or nobody wants to know. In a game against others the milliseconds from an order to the frame in which it counts. */
  show(frame: number | null, delay: number | null): void
  end(): void
}

/** Milliseconds from one picture of the screen to the next, as most of the last ones took, whoever is late now and then. To be told the time of each. */
export function watchScreen(): (time: number) => number {
  const last: number[] = []
  let before = NaN
  return time => {
    if (last.push(time - before) > 15) last.shift()
    before = time
    return last.toSorted((a, b) => a - b)[last.length >> 1]! || 1000 / 60
  }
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
