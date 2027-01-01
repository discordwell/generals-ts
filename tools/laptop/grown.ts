// By how much an old laptop has more to do than at an earlier time: two files that tools/laptop.ts has written with --out.

/** What is compared of a stage: its megabytes behind a garbage collection with what lies on the card, and how many frames of the logic and pictures a second it has. */
export interface Stage { stage: string; rested: { megabytes: number }[]; held: Record<string, number>; frames: number; pictures: number }

/** From one run to the next of the same commit it goes up or down by so much. */
const BY_CHANCE = { megabytes: 100, frames: 2, pictures: 5 }

const megabytesOf = ({ rested, held }: Stage): number => rested.reduce((sum, { megabytes }) => sum + megabytes, 0) + Object.values(held).reduce((sum, bytes) => sum + bytes, 0) / 1e6

export interface Grown { stage: string; text: string; isWorse: boolean }
/** A line for each stage that both have. */
export function grown(before: readonly Stage[], now: readonly Stage[]): Grown[] {
  return now.flatMap(stage => {
    const then = before.find(other => other.stage === stage.stage)
    if (!then) return []
    const more = megabytesOf(stage) - megabytesOf(then), frames = stage.frames - then.frames, pictures = stage.pictures - then.pictures, signed = (value: number, digits = 0): string => `${value < 0 ? '' : '+'}${value.toFixed(digits)}`
    return [{
      stage: stage.stage, isWorse: more > BY_CHANCE.megabytes || frames < -BY_CHANCE.frames || pictures < -BY_CHANCE.pictures,
      text: `${megabytesOf(stage).toFixed(0)} MB (${signed(more)}), ${stage.frames.toFixed(1)} frames (${signed(frames, 1)}) and ${stage.pictures.toFixed(0)} pictures (${signed(pictures)}) a second`,
    }]
  })
}
