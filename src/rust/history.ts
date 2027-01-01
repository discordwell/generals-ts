// What is needed to play a game of the engine in Rust again without a page: how it began, the orders of each step, and the sums that it has said. Rust has the same itself (`History` in rust/line/src/game.rs), but after a fault
// nobody can ask it any more, so the page keeps it too, for the file with which a player hands over a fault (src/browser/page/faultlog.ts).

/** Bytes are in base 64. `handed`: what src/rust/handed.ts has written. */
export interface Played {
  handed: string
  orders: [step: number, bytes: string][]
  sums: [step: number, sum: number][]
  steps: number
  /** At this step it went on with the state of another machine, without the orders before that: then another player's file is needed. 0: it never did. */
  tookAt: number
}
/** What is new: with `handed` a game begins, and behind `tookAt` the steps count anew from there. */
export type News = Omit<Played, 'handed'> & { handed: string | null }

const AT_ONCE = 90
const inBase64 = (bytes: Uint8Array): string => {
  let text = ''
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(text)
}

export class Kept {
  /** There is something that should be told: orders before they are carried out, since they may be what breaks. */
  onNews: (() => void) | null = null
  private handed: string | null = null
  private orders: Played['orders'] = []
  private sums: Played['sums'] = []
  private steps = 0
  private tookAt = 0

  begins(handed: Uint8Array): void {
    if (!this.onNews) return
    Object.assign(this, { handed: inBase64(handed), orders: [], sums: [], steps: 0, tookAt: 0 })
    this.onNews()
  }
  step(orders: Uint8Array): void {
    if (!this.onNews) return
    if (orders.length > 0) this.orders.push([this.steps, inBase64(orders)])
    if (++this.steps % AT_ONCE === 0 || orders.length > 0) this.onNews()
  }
  says(step: number, sum: number): void {
    if (this.onNews) this.sums.push([step, sum])
  }
  takes(step: number): void {
    if (!this.onNews) return
    if (step > this.steps) this.tookAt = step
    this.steps = step
    this.onNews()
  }
  news(): News {
    const { handed, orders, sums, steps, tookAt } = this
    Object.assign(this, { handed: null, orders: [], sums: [] })
    return { handed, orders, sums, steps, tookAt }
  }
}

/** Puts together what was told bit by bit. */
export function joined(before: Played | undefined, { handed, orders, sums, steps, tookAt }: News): Played | undefined {
  const game = handed === null ? before : { handed, orders: [], sums: [], steps: 0, tookAt: 0 }
  if (!game) return undefined
  // What was played before another state came is not what the others have played.
  if (steps < game.steps) Object.assign(game, { orders: game.orders.filter(([step]) => step < steps), sums: game.sums.filter(([step]) => step <= steps) })
  game.orders.push(...orders)
  game.sums.push(...sums)
  return Object.assign(game, { steps, tookAt })
}
