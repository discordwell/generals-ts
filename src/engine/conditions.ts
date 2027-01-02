// Whether that is so what a trait waits for (src/formats/conditions.ts has the list of it), as this engine or the twins of the one in Rust know it of a thing. Only whoever draws asks, and no rule.

import type { ByMatch } from '../formats/conditions.ts'
import { type BehaviorModule, BodyDamageType, G, JetAIUpdate, LOGICFRAMES_PER_SECOND, ModelConditionFlagType, type Object, ObjectStatusTypes, Relationship, STEPS, storyOf, TOLD, type UpgradeCenter, UpgradeMaskType, type UpgradeTemplate, W3DModelDraw, type W3DModelDrawModuleData, WeaponSetUpgrade } from './all.ts'

/** What is so for all things that are drawn by the same data: asked once for each. */
export function ofKind(ask: (state: W3DModelDrawModuleData['m_conditionStates'][number]) => boolean): (data: W3DModelDrawModuleData) => boolean {
  const known = new WeakMap<W3DModelDrawModuleData, boolean>()
  return data => {
    let is = known.get(data)
    if (is === undefined) known.set(data, (is = data.m_conditionStates.some(ask)))
    return is
  }
}
/** Whether the game's own picture of him is another one behind the upgrade. Some have the upgrade and go on with what they had, though others with the same model do not; and a machine that plays for all tells their enemies nothing of it. */
export const showsArms = ofKind(state => state.m_conditionsYesVec.some(flags => flags.test(ModelConditionFlagType.MODELCONDITION_WEAPONSET_PLAYER_UPGRADE)))

/** How somebody stood when he came to rest, in which frame that was, and when he was looked at last */
const rests = new WeakMap<Object, { x: number; y: number; angle: number; health: number; since: number; seen: number }>()
const AFTER = 5 * LOGICFRAMES_PER_SECOND, STEP = 0.05
const { MODELCONDITION_JETAFTERBURNER, MODELCONDITION_JETEXHAUST, MODELCONDITION_WEAPONSET_PLAYER_UPGRADE } = ModelConditionFlagType

/** `knows`: whoever looks is on its side, or only watches. What others may not see they do not learn here either. */
const ANSWERS: Readonly<Record<ByMatch, (thing: Object, knows: boolean, value: string) => boolean>> = {
  /** A plane that needs a runway stands nowhere else than in its place, but for the moment before it takes off. Whoever knows of its order sees by that when it is over, and others when it goes. Repair and blows are seen in its health. */
  parked(thing, knows) {
    const ai = thing.getAI()
    if (!(ai instanceof JetAIUpdate) || !ai.friend_needsRunway()) return false
    const { x, y } = thing.getPosition()!, angle = thing.getOrientation(), health = thing.getBodyModule()?.getHealth() ?? 0, now = G.TheGameLogic!.getFrame(), flags = thing.getDrawable()!.getModelConditionFlags()
    const isBusy = thing.isEffectivelyDead() || thing.isDisabled() || flags.test(MODELCONDITION_JETAFTERBURNER) || flags.test(MODELCONDITION_JETEXHAUST) || (knows && (!ai.isIdle() || (storyOf(thing) & TOLD.ORDERED) !== 0)), rest = rests.get(thing)
    // Whom nobody has looked at for so long may have stood there all the while.
    const isNews = !rest || now - rest.seen > AFTER
    if (rest) rest.seen = now
    if (!isNews && !isBusy && health === rest.health && Math.hypot(x - rest.x, y - rest.y) < STEP && Math.abs(angle - rest.angle) < STEP) return now - rest.since >= AFTER
    rests.set(thing, { x, y, angle, health, since: isNews && !isBusy ? -Infinity : now, seen: now })
    return isNews && !isBusy
  },
  /** `3`, or `1-3`: until the next step takes its place */
  shot(thing, _, value) {
    const [from, until] = value.split('-').map(step => STEPS.findIndex(own => own === Number(step)) + 1), step = storyOf(thing) & TOLD.SHOT
    return step >= from! && (until === undefined || step < until)
  },
  healed: thing => (storyOf(thing) & TOLD.HURT) !== 0 && thing.getBodyModule()?.getDamageState() === BodyDamageType.BODY_PRISTINE,
  built: thing => (storyOf(thing) & TOLD.BUILT) !== 0,
  housed: thing => (storyOf(thing) & TOLD.HOUSED) !== 0,
  crushed: thing => (storyOf(thing) & TOLD.CRUSHED) !== 0,
  hijacked: thing => thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_HIJACKED),
  tunnel: (thing, knows) => knows && (storyOf(thing) & TOLD.TUNNEL) !== 0,
  /** His own side knows all upgrades. Of the others one sees what the game shows: another weapon in his hand. */
  has(thing, knows, value) {
    const upgrade = upgradeOf(value), draw = thing.getDrawable()
    if (!upgrade || !draw) return false
    if (knows) return thing.hasUpgrade(upgrade) || thing.getControllingPlayer()?.hasUpgradeComplete(upgrade) === true
    const brings = (module: BehaviorModule): boolean => {
      if (!(module instanceof WeaponSetUpgrade)) return false
      module.getUpgradeActivationMasks(activation, conflicting)
      return activation.testForAny(upgrade.getUpgradeMask())
    }
    return thing.getBehaviorModules().some(brings) && draw.getModelConditionFlags().test(MODELCONDITION_WEAPONSET_PLAYER_UPGRADE) && draw.getDrawModules().some(module => module instanceof W3DModelDraw && showsArms(module.getW3DModelDrawModuleData()))
  },
}

const activation = new UpgradeMaskType(), conflicting = new UpgradeMaskType()
const known = new WeakMap<UpgradeCenter, Map<string, UpgradeTemplate | null>>()
/** By its name in small letters */
function upgradeOf(name: string): UpgradeTemplate | null {
  const center = G.TheUpgradeCenter!, all = known.get(center) ?? new Map<string, UpgradeTemplate | null>()
  known.set(center, all)
  let found = all.get(name)
  if (found === undefined) {
    for (found = center.firstUpgradeTemplate(); found && found.getUpgradeName().toLowerCase() !== name;) found = found.friend_getNext()
    all.set(name, found)
  }
  return found
}

/** What the row of a thing says to these questions: the first is bit 0. */
export function answersOf(thing: Object, asks: readonly { name: ByMatch; value: string }[]): number {
  if (asks.length === 0) return 0
  const viewer = G.ThePlayerList!.getLocalPlayer()!, owner = thing.getControllingPlayer()
  const knows = !viewer.isPlayerActive() || owner === viewer || owner?.getRelationship(viewer.getDefaultTeam()) === Relationship.ALLIES
  return asks.reduce((bits, { name, value }, at) => (ANSWERS[name](thing, knows, value) ? bits | (1 << at) : bits), 0) >>> 0
}
