// What a match has made of each thing, for its picture alone (docs/own-models.md, "Only while something is so"): how much it has shot, whether it was badly hurt once, where it has been. No rule reads it, and no checksum knows it, but it is the
// same on every machine, and a saved game has it in a block of its own. rust/object/src/stories.rs notes the same in the other engine, and its twins here have what that one tells.

import { G, KindOfType, LOGICFRAMES_PER_SECOND, type Object, ref, Snapshot, type Xfer, XferMode } from './all.ts'

/** What is told of a thing. In the two lowest bits how many of `STEPS` it has reached: an enemy may know that there are some, and not how many. */
export const TOLD = {
  SHOT: 3,
  /** It was really damaged once. */
  HURT: 1 << 2,
  /** It has finished a building. */
  BUILT: 1 << 3,
  /** He has been in a house that belongs to nobody, and has left it. */
  HOUSED: 1 << 4,
  /** It has driven over a parked car. */
  CRUSHED: 1 << 5,
  /** He has come out of a tunnel a short while ago. For his own side and for whoever watches: an enemy would learn that there is a tunnel. */
  TUNNEL: 1 << 6,
  /** Only where the letters of a machine that plays for all tell it: a plane of his own side has an order, also while it stands in its place. */
  ORDERED: 1 << 7,
} as const
/** So many vehicles, aircraft and houses that shoot, for each of the three marks */
export const STEPS = [1, 3, 6] as const
/** So many seconds somebody has earth on him from a tunnel. */
const TUNNEL_SECONDS = 120

interface Story { shot: number; told: number; /** Until this frame he has just come out of a tunnel. */ tunnel: number }
const stories = new WeakMap<Object, Story>()
function note(thing: Object, does: (story: Story) => void): void {
  if (thing.m_toldStory !== null) return // Another engine plays, and says it.
  const story = stories.get(thing) ?? { shot: 0, told: 0, tunnel: 0 }
  does(story)
  stories.set(thing, story)
}

/** `TOLD` */
export function storyOf(thing: Object): number {
  if (thing.m_toldStory !== null) return thing.m_toldStory
  const story = stories.get(thing)
  return story ? story.told | (story.tunnel > G.TheGameLogic!.getFrame() ? TOLD.TUNNEL : 0) : 0
}
/** HURT, BUILT, HOUSED or CRUSHED: for the rest of its life */
export function markStory(thing: Object, mark: number): void {
  if (!((stories.get(thing)?.told ?? 0) & mark)) note(thing, story => void (story.told |= mark))
}
/** It has shot this one. Soldiers do not count, or some would have all their marks within a minute. */
export function noteShot(thing: Object, victim: Object): void {
  const is = (kind: KindOfType): boolean => victim.isKindOf(kind)
  if (!is(KindOfType.KINDOF_VEHICLE) && !is(KindOfType.KINDOF_AIRCRAFT) && !(is(KindOfType.KINDOF_STRUCTURE) && (is(KindOfType.KINDOF_CAN_ATTACK) || is(KindOfType.KINDOF_FS_BASE_DEFENSE)))) return
  note(thing, story => {
    story.shot = Math.min(STEPS[2], story.shot + 1)
    story.told = (story.told & ~TOLD.SHOT) | STEPS.filter(step => step <= story.shot).length
  })
}
export const noteTunnel = (thing: Object): void => note(thing, story => void (story.tunnel = G.TheGameLogic!.getFrame() + TUNNEL_SECONDS * LOGICFRAMES_PER_SECOND))
/** A car of the map, which nobody drives */
export const isParkedCar = (thing: Object): boolean => thing.isKindOf(KindOfType.KINDOF_VEHICLE) && thing.getControllingPlayer()?.isPlayableSide() !== true

/** What a saved game needs of it, or null. Of a twin it is as much as was told. */
function kept(thing: Object): Story | null {
  const told = thing.m_toldStory, now = G.TheGameLogic!.getFrame()
  const story = told === null ? stories.get(thing) : { shot: STEPS[(told & TOLD.SHOT) - 1] ?? 0, told: told & ~(TOLD.TUNNEL | TOLD.ORDERED), tunnel: told & TOLD.TUNNEL ? now + TUNNEL_SECONDS * LOGICFRAMES_PER_SECOND : 0 }
  return story && (story.told !== 0 || story.shot !== 0 || story.tunnel > now) ? story : null
}
export function hasStories(): boolean {
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (kept(it)) return true
  return false
}
/** Not in the C++, which passes over a block that it does not know. Behind the things themselves: how many have a story, and of each its number, its shots, what is told, and for how many seconds he still has just come out of a tunnel. */
export const STORIES_BLOCK_STRING = 'CHUNK_Stories'
export class StoriesSnapshot extends Snapshot {
  override crc(): void {}
  override xfer(xfer: Xfer): void {
    const version = ref<number>(1)
    xfer.xferVersion(version, 1)
    const logic = G.TheGameLogic!, now = logic.getFrame(), all: [Object, Story][] = []
    if (xfer.getXferMode() !== XferMode.XFER_LOAD) {
      for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
        const story = kept(it)
        if (story) all.push([it, story])
      }
      all.sort(([a], [b]) => a.getID() - b.getID())
    }
    const count = ref(all.length)
    xfer.xferInt(count)
    for (let at = 0; at < count.value; at++) {
      const [thing, story] = all[at] ?? [null, null], id = ref(thing?.getID() ?? 0), shot = ref(story?.shot ?? 0), told = ref(story?.told ?? 0), seconds = ref(story ? Math.max(0, Math.floor((story.tunnel - now) / LOGICFRAMES_PER_SECOND)) : 0)
      xfer.xferInt(id)
      xfer.xferUnsignedByte(shot)
      xfer.xferUnsignedByte(told)
      xfer.xferInt(seconds)
      const loaded = story ? null : logic.findObjectByID(id.value)
      if (loaded) stories.set(loaded, { shot: shot.value, told: told.value & ~(TOLD.TUNNEL | TOLD.ORDERED), tunnel: seconds.value > 0 ? now + Math.min(seconds.value, TUNNEL_SECONDS) * LOGICFRAMES_PER_SECOND : 0 })
    }
  }
  override loadPostProcess(): void {}
}
