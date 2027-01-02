// Whether that is so what a trait waits for (src/formats/conditions.ts has the list of it), as this engine or the twins of the one in Rust know it of a thing. Only whoever draws asks, and no rule.

import type { ByMatch } from '../formats/conditions.ts'
import { G, JetAIUpdate, LOGICFRAMES_PER_SECOND, ModelConditionFlagType, type Object, Relationship } from './all.ts'

/** How somebody stood when he came to rest, in which frame that was, and when he was looked at last */
const rests = new WeakMap<Object, { x: number; y: number; angle: number; health: number; since: number; seen: number }>()
const AFTER = 5 * LOGICFRAMES_PER_SECOND, STEP = 0.05
const { MODELCONDITION_JETAFTERBURNER, MODELCONDITION_JETEXHAUST } = ModelConditionFlagType

/** `knows`: whoever looks is on its side, or only watches. What others may not see they do not learn here either. */
const ANSWERS: Readonly<Record<ByMatch, (thing: Object, knows: boolean) => boolean>> = {
  /** A plane that needs a runway stands nowhere else than in its place, but for the moment before it takes off. Whoever knows of its order sees by that when it is over, and others when it goes. Repair and blows are seen in its health. */
  parked(thing, knows) {
    const ai = thing.getAI()
    if (!(ai instanceof JetAIUpdate) || !ai.friend_needsRunway()) return false
    const { x, y } = thing.getPosition()!, angle = thing.getOrientation(), health = thing.getBodyModule()?.getHealth() ?? 0, now = G.TheGameLogic!.getFrame(), flags = thing.getDrawable()!.getModelConditionFlags()
    const isBusy = thing.isEffectivelyDead() || thing.isDisabled() || flags.test(MODELCONDITION_JETAFTERBURNER) || flags.test(MODELCONDITION_JETEXHAUST) || (knows && !ai.isIdle()), rest = rests.get(thing)
    // Whom nobody has looked at for so long may have stood there all the while.
    const isNews = !rest || now - rest.seen > AFTER
    if (rest) rest.seen = now
    if (!isNews && !isBusy && health === rest.health && Math.hypot(x - rest.x, y - rest.y) < STEP && Math.abs(angle - rest.angle) < STEP) return now - rest.since >= AFTER
    rests.set(thing, { x, y, angle, health, since: isNews && !isBusy ? -Infinity : now, seen: now })
    return isNews && !isBusy
  },
}

/** What the row of a thing says to these questions: the first is bit 0. */
export function answersOf(thing: Object, asks: readonly { name: ByMatch }[]): number {
  if (asks.length === 0) return 0
  const viewer = G.ThePlayerList!.getLocalPlayer()!, owner = thing.getControllingPlayer()
  const knows = !viewer.isPlayerActive() || owner === viewer || owner?.getRelationship(viewer.getDefaultTeam()) === Relationship.ALLIES
  return asks.reduce((bits, { name }, at) => (ANSWERS[name](thing, knows) ? bits | (1 << at) : bits), 0) >>> 0
}
