/** Who has drawn the last random numbers of the logic, so that two machines that part can be asked which of them drew one more, and in which function. */
import { G, RandomValue } from '../src/engine/all.ts'

/** So many frames are kept: the relay says after some seconds that two differ. */
const KEPT = 900

export class Draws {
  private readonly frames: { frame: number; draws: { text: string; from: Error }[] }[] = []

  constructor() {
    Error.stackTraceLimit = 12
    RandomValue.TheJudgeDrawLog = (kind, lo, hi, value) => {
      if (kind.startsWith('client')) return
      const frame = G.TheGameLogic!.getFrame()
      if (this.frames.at(-1)?.frame !== frame) this.frames.push({ frame, draws: [] })
      if (this.frames.length > KEPT) this.frames.shift()
      this.frames.at(-1)!.draws.push({ text: `${frame} ${kind} ${lo} ${hi} ${value}`, from: new Error() })
    }
  }
  /** A line for each number: its frame, the bounds, the number, and who called whom. */
  toString(): string {
    return this.frames.flatMap(({ draws }) => draws.map(({ text, from }) => `${text} | ${(from.stack ?? '').split('\n').slice(3).map(line => /at (?:async )?(\S+)/.exec(line)?.[1] ?? line).join(' < ')}\n`)).join('')
  }
}
