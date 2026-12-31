/**
 * What the units of the game do to each other, by the engine's own names: the deeds. A turn (a module's update, a state of the AI) looks around, changes what is its own, and does such things to others.
 * The new engine is cut along them: an area may be missing as long as nobody needs more of it than to know that it was called. `*` stands for every class that has a function of this name.
 */
import * as Engine from '../src/engine/all.ts'

export const DEEDS = {
  damage: `Object.attemptDamage Object.kill Object.topple Object.checkAndDetonateBoobyTrap *.fireCurrentWeapon *.fireCurrentWeapon_Coord3D Weapon.fireWeapon Weapon.fireWeapon_Object_Coord3D_ObjectID Weapon.forceFireWeapon
    Weapon.preFireWeapon WeaponStore.createAndFireTempWeapon WeaponStore.handleProjectileDetonation WeaponStore.setDelayedDamage StickyBombUpdate.detonate FlammableUpdate.tryToIgnite *.killAllContained
    *.harmAndForceExitAllContained *.killAllParkedUnits`,
  heal: 'Object.attemptHealing Object.attemptHealingFromSoleBenefactor *.setMaxHealth *.setHealee Player.healAllObjects TunnelTracker.healObjects',
  destroy: 'GameLogic.destroyObject Player.killPlayer',
  make: 'ThingFactory.newObject ObjectCreationList.createInternal ObjectCreationList.createInternal_Object_Coord3D_Coord3D_Real_UnsignedInt ObjectCreationList.createInternal_Object_Object_UnsignedInt BuildAssistant.buildObjectNow BuildAssistant.buildObjectLineNow *.construct',
  order: 'AIUpdateInterface.aiDoCommand *.addTargeter *.transferAttack *.joinTeam *.setAttitude *.wakeUpAndAttemptToTarget *.gainOneBox *.loseOneBox *.setForceWantingState *.onEnslave *.onSlaverDamage *.onSlaverDie *.cancelTask *.beginAssault *.assistAttack',
  inside: '*.addToContain *.removeFromContain *.removeAllContained *.exitObjectViaDoor *.exitObjectByBudding *.exitObjectInAHurry *.onObjectWantsToEnterOrExit *.orderAllPassengersToExit *.orderAllPassengersToIdle *.orderAllPassengersToHackInternet TunnelTracker.onTunnelCreated TunnelTracker.onTunnelDestroyed',
  claim: '*.reserveDoorForExit *.unreserveDoorForExit *.reserveApproachPosition *.advanceApproachPosition *.cancelDock *.onApproachReached *.onEnterReached *.onExitReached *.reserveSpace *.releaseSpace *.reserveRunway *.releaseRunway *.transferRunwayReservationToNextInLineForTakeoff',
  owner: 'Object.setTeam Object.setTemporaryTeam Object.defect Team.setControllingPlayer Team.deleteTeam TeamFactory.createTeam TeamFactory.createInactiveTeam TeamFactory.createTeamOnPrototype Player.transferAssetsFromThat ScriptEngine.transferObjectName',
  money: 'Money.deposit Money.withdraw',
  player: 'Player.addPowerBonus Player.removePowerBonus Player.addRadar Player.removeRadar Player.addUpgrade Player.removeUpgrade Player.addSkillPoints Player.grantScience Player.changeBattlePlan Player.setAttackedBy Player.onUnitCreated Player.onStructureConstructionComplete Player.onStructureUndone Player.setUnitsVisionSpied',
  merit: 'Object.scoreTheKill ExperienceTracker.addExperiencePoints ExperienceTracker.setExperienceAndLevel ExperienceTracker.setVeterancyLevel ScoreKeeper.addMoneyEarned ScoreKeeper.addMoneySpent',
  path: 'Pathfinder.queueForPath',
  touch: 'Object.onCollide',
} as const
export type DeedKind = keyof typeof DEEDS

type Method = (this: object, ...args: unknown[]) => unknown
/** Puts what `replace` gives in the place of each deed, or leaves it where that is null. Gives how many there are. */
export function eachDeed(replace: (name: string, kind: DeedKind, old: Method) => Method | null): number {
  const classes = Object.entries(Engine as Record<string, unknown>).filter((e): e is [string, { prototype: Record<string, unknown> }] => typeof e[1] === 'function' && !!e[1].prototype)
  let count = 0
  for (const [kind, names] of Object.entries(DEEDS)) for (const name of names.split(/\s+/)) {
    const [owner, method] = name.split('.') as [string, string]
    const found = classes.filter(([cls, c]) => (owner === '*' || owner === cls) && Object.hasOwn(c.prototype, method) && typeof c.prototype[method] === 'function')
    if (!found.length) throw new Error(`the engine has no ${name}`)
    for (const [cls, c] of found) {
      const by = replace(`${cls}.${method}`, kind as DeedKind, c.prototype[method] as Method)
      if (by) c.prototype[method] = by
      count++
    }
  }
  return count
}

/** What was handed over, as text: things by their number, coordinates and numbers bit by bit, templates by their name. */
export function said(v: unknown, depth = 0): string {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : `f${bits(v)}`
  if (typeof v === 'boolean' || typeof v === 'string') return String(v)
  if (typeof v !== 'object') return '?'
  if (v instanceof Engine.Object) return `#${v.getID()}`
  if (v instanceof Engine.Coord3D) return `(${bits(v.x)} ${bits(v.y)} ${bits(v.z)})`
  if (v instanceof Engine.Player) return `player ${v.getPlayerIndex()}`
  if (v instanceof Engine.Team) return `team ${v.getID()}`
  if ('getName' in v && typeof v.getName === 'function') return String((v.getName as () => unknown)())
  if ('value' in v) return said(v.value, depth)
  if (Array.isArray(v)) return `[${v.map(x => said(x, depth)).join(' ')}]`
  if (depth > 1) return v.constructor.name
  return `${v.constructor.name}{${Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => `${k}:${said(x, depth + 1)}`).join(' ')}}`
}
const view = new DataView(new ArrayBuffer(4))
const bits = (n: number): string => { view.setFloat32(0, n); return view.getUint32(0).toString(16).padStart(8, '0') }
