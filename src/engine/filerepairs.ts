// Ours and not translated: the repairs of the original's known faults that lie in the player's own files (Pro.repairs, prorules.ts). Each is a rule over all that is loaded and asks what a thing is and not its name. They are put in
// when a game starts, before its map is read, and taken back at its end. docs/repairs.md says what each fault is.

import {
  type AIUpdateModuleData, AutoAcquireStates, clearDeathTypeFlag, DeathType, DeliverPayloadNugget, type DemoTrapUpdateModuleData, type DieModuleData, G, KindOfType, LocomotorSetType, NAMEKEY, type LocomotorTemplate, PI, STEALTH_NOT_WHILE_ATTACKING, STEALTH_NOT_WHILE_RIDERS_ATTACKING,
  STEALTH_NOT_WHILE_USING_ABILITY, type StealthUpdateModuleData, type ThingTemplate, WeaponAffectsMaskType, WeaponAntiMaskType, type WeaponTemplate, type CommandSet, type CommandSetUpgradeModuleData, GUICommandType,
} from './all.ts'

const { KINDOF_CAN_ATTACK, KINDOF_CLEANUP_HAZARD, KINDOF_INFANTRY, KINDOF_SELECTABLE, KINDOF_SPAWNS_ARE_THE_WEAPONS, KINDOF_STRUCTURE, KINDOF_UNATTACKABLE } = KindOfType

let changes: (() => void)[] = []
/** Another value for as long as the game lasts */
function change<T extends object, K extends keyof T>(of: T, name: K, value: T[K]): void {
  const old = of[name]
  if (old === value) return
  of[name] = value
  changes.push(() => void (of[name] = old))
}
function changeKind(thing: ThingTemplate, kind: KindOfType, is: boolean): void {
  if (thing.isKindOf(kind) === is) return
  const kinds = thing.m_kindof.clone()
  kinds.set(kind, is)
  change(thing, 'm_kindof', kinds)
}

function* things(): Generator<ThingTemplate> { for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) yield thing }
const modulesOf = (thing: ThingTemplate) => thing.getBehaviorModuleInfo().m_info
const has = (thing: ThingTemplate, name: RegExp): boolean => modulesOf(thing).some(({ first }) => name.test(first))
function* dataOf<Data>(thing: ThingTemplate, name: string): Generator<Data> { for (const { first, second } of modulesOf(thing)) if (first === name) yield second as unknown as Data }

/** Some members of a mob in the files run as civilians do, and a hurt civilian stays slow. */
const isOfMobsOnly = (way: LocomotorTemplate): boolean => !waysOfOthers.has(way)
/** How everybody else runs in panic */
let waysOfOthers: ReadonlySet<LocomotorTemplate | null> = new Set()
function findWaysOfOthers(): void { waysOfOthers = new Set([...things()].filter(thing => !has(thing, /^MobMemberSlavedUpdate$/)).flatMap(thing => thing.friend_getAIModuleInfo()?.m_locomotorTemplates.get(LocomotorSetType.LOCOMOTORSET_PANIC) ?? [])) }

function repairWeapon(weapon: WeaponTemplate): void {
  // Some have a weapon that hits nothing, so that whoever sits in them or on them shoots at aircraft. For that nobody has to turn, or to stop.
  if ((weapon.m_antiMask & WeaponAntiMaskType.WEAPON_ANTI_GROUND) === 0 && weapon.m_projectileName === '' && weapon.m_primaryDamage < 0.01) change(weapon, 'm_aimDelta', PI)
}

function repairThing(thing: ThingTemplate): void {
  // What burns to death, and what flies off a wreck, is no target.
  if (has(thing, /^LifetimeUpdate$/) && !thing.isKindOf(KINDOF_SELECTABLE) && (thing.isKindOf(KINDOF_INFANTRY) || !thing.m_kindof.any())) changeKind(thing, KINDOF_UNATTACKABLE, true)
  // A building without any weapon draws no fire as one that has some.
  if (thing.isKindOf(KINDOF_STRUCTURE) && !thing.m_weaponTemplateSets.some(set => set.hasAnyWeapons())) changeKind(thing, KINDOF_CAN_ATTACK, false)
  // Whoever goes into buildings to sabotage them has no use for a rank.
  if (has(thing, /^Sabotage/)) change(thing, 'm_isTrainable', false)
  // What sticks to somebody is not thrown off him.
  if (has(thing, /^StickyBombUpdate$/)) change(thing.getBehaviorModuleInfo(), 'm_info', modulesOf(thing).filter(({ first }) => first !== 'PhysicsBehavior'))
  // The cannon of a battle plan goes on looking for enemies after an order to attack.
  if (has(thing, /^BattlePlanUpdate$/)) for (const set of thing.m_weaponTemplateSets) change(set, 'm_autoChooseMask', set.m_autoChooseMask.map(mask => (mask === 0 ? 0xffffffff : mask)))

  for (const data of dataOf<DemoTrapUpdateModuleData>(thing, 'DemoTrapUpdate')) {
    const ignored = data.m_ignoreKindOf.clone()
    ignored.set(KINDOF_STRUCTURE)
    ignored.set(KINDOF_CLEANUP_HAZARD)
    change(data, 'm_ignoreKindOf', ignored)
  }
  // Nobody gets out of a vehicle that is crushed.
  for (const { m_dieMuxData: dies } of dataOf<DieModuleData>(thing, 'EjectPilotDie')) change(dies, 'm_deathTypes', clearDeathTypeFlag(clearDeathTypeFlag(dies.m_deathTypes, DeathType.DEATH_CRUSHED), DeathType.DEATH_SPLATTED))
  for (const data of dataOf<StealthUpdateModuleData>(thing, 'StealthUpdate')) {
    // Whoever shoots is seen, also when he does it out of a building that is hidden.
    if (data.m_stealthLevel & STEALTH_NOT_WHILE_ATTACKING) change(data, 'm_stealthLevel', data.m_stealthLevel | STEALTH_NOT_WHILE_RIDERS_ATTACKING)
    // Hidden by a power of the player he is seen while he captures or hacks, as he is while he shoots.
    if (data.m_grantedBySpecialPower) change(data, 'm_stealthLevel', data.m_stealthLevel | STEALTH_NOT_WHILE_USING_ABILITY)
  }

  for (const { m_newCommandSet, m_newCommandSetAlt } of dataOf<CommandSetUpgradeModuleData>(thing, 'CommandSetUpgrade')) for (const name of [m_newCommandSet, m_newCommandSetAlt]) keepPowers(G.TheControlBar!.findCommandSet(thing.friend_getCommandSetString()), G.TheControlBar!.findCommandSet(name))

  const ai: AIUpdateModuleData | null = thing.friend_getAIModuleInfo()
  if (ai) {
    // A gun that deploys shoots at whom it is told to, and not first at whoever comes near while it deploys.
    if (has(thing, /^DeployStyleAIUpdate$/)) change(ai, 'm_autoAcquireEnemiesWhenIdle', ai.m_autoAcquireEnemiesWhenIdle | AutoAcquireStates.AAS_Idle_Not_While_Attacking)
    // Whoever blows himself up where he stands does not turn his gun to the front for it.
    const weapons = thing.m_weaponTemplateSets.flatMap(set => set.m_template.map((weapon, slot) => ({ weapon, slot }))), slotsOf = (isOwn: boolean): number => weapons.reduce((slots, { weapon, slot }) => (weapon?.getDamageDealtAtSelfPosition() === isOwn ? slots | 1 << slot : slots), 0)
    const ownSlots = slotsOf(true) & ~slotsOf(false)
    for (const turret of ai.m_turretData) if (turret && turret.m_turretWeaponSlots & ~ownSlots) change(turret, 'm_turretWeaponSlots', turret.m_turretWeaponSlots & ~ownSlots)
    // Members of a mob who are hurt and have been left behind run as fast as the others, or they never catch up, and die of it.
    if (has(thing, /^MobMemberSlavedUpdate$/)) for (const way of ai.m_locomotorTemplates.get(LocomotorSetType.LOCOMOTORSET_PANIC) ?? []) if (way && isOfMobsOnly(way)) change(way, 'm_maxSpeedDamaged', way.m_maxSpeed)
    // The soldiers of a defence shoot at buildings by themselves as little as other defences do.
    if (thing.isKindOf(KINDOF_INFANTRY) && thing.isKindOf(KINDOF_SPAWNS_ARE_THE_WEAPONS)) change(ai, 'm_autoAcquireEnemiesWhenIdle', ai.m_autoAcquireEnemiesWhenIdle & ~AutoAcquireStates.AAS_Idle_Attack_Buildings)
    // An upgrade makes nobody slower.
    const { LOCOMOTORSET_NORMAL, LOCOMOTORSET_NORMAL_UPGRADED } = LocomotorSetType, ways = ai.m_locomotorTemplates, usual = ways.get(LOCOMOTORSET_NORMAL), upgraded = ways.get(LOCOMOTORSET_NORMAL_UPGRADED)
    if (usual?.[0] && upgraded?.[0] && upgraded[0].m_maxSpeed < usual[0].m_maxSpeed) change(ai, 'm_locomotorTemplates', new Map([...ways, [LOCOMOTORSET_NORMAL_UPGRADED, usual]]))
  }
}

const POWERS: ReadonlySet<GUICommandType> = new Set([GUICommandType.GUI_COMMAND_SPECIAL_POWER, GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT])
/** An upgrade that changes the buttons of a building takes none of its powers away and moves none of them where its place is free. */
function keepPowers(before: CommandSet | null, after: CommandSet | null): void {
  if (!before || !after || before === after) return
  const buttons = [...after.m_command]
  before.m_command.forEach((button, place) => {
    if (!button || !POWERS.has(button.getCommandType())) return
    const now = buttons.indexOf(button), to = buttons[place] === null ? place : now >= 0 ? now : buttons.indexOf(null)
    if (to < 0 || to === now) return
    if (now >= 0) buttons[now] = null
    buttons[to] = button
  })
  if (buttons.some((button, i) => button !== after.m_command[i])) change(after, 'm_command', buttons)
}

/** For a game with the repairs, or back to what the files say */
export function repairFiles(isOn: boolean): void {
  for (const undo of changes.reverse()) undo()
  changes = []
  if (!isOn) return
  for (const weapon of G.TheWeaponStore!.m_weaponTemplateVector) repairWeapon(weapon)
  findWaysOfOthers()
  for (const thing of things()) repairThing(thing)
  // The shells of a barrage do not shoot each other down.
  for (const list of G.TheObjectCreationListStore!.m_ocls.values()) for (const nugget of list.m_nuggets) {
    const weapon = nugget instanceof DeliverPayloadNugget ? nugget.m_data.m_visiblePayloadWeaponTemplate : null
    if (weapon) change(weapon, 'm_affectsMask', weapon.m_affectsMask | WeaponAffectsMaskType.WEAPON_DOESNT_AFFECT_SIMILAR)
  }

  // Whoever can be driven over by all is driven over by whoever touches him.
  const squish = [...things()].flatMap(modulesOf).find(({ first }) => first === 'SquishCollide')?.clone()
  if (squish) {
    // With a name of its own: a saved game finds each module by it, and a man may have that of the other one already.
    squish.m_moduleTag = 'ModuleTag_SquishCollide'
    squish.second = Object.assign(Object.create(Object.getPrototypeOf(squish.second)), squish.second)
    squish.second.setModuleTagNameKey(NAMEKEY(squish.m_moduleTag))
  }
  if (squish) for (const thing of things()) if (thing.isKindOf(KINDOF_INFANTRY) && thing.isKindOf(KINDOF_SELECTABLE) && thing.m_crushableLevel === 0 && !has(thing, /^SquishCollide$/)) change(thing.getBehaviorModuleInfo(), 'm_info', [...modulesOf(thing), squish.clone()])
}
