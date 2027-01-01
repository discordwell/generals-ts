// Many superweapons around a place, all ready in the same frame, and the order to fire all of them: for tools/hundred.ts and tools/nightspeed.ts. All of it runs in the worker of the engine.

import type { Coord3D, Object as Thing, ObjectID, SpecialPowerModuleData, ThingTemplate } from '../src/engine/all.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic

export interface Weapon { id: ObjectID; player: number; kind: number; power: number; options: number; x: number; y: number; why: string; elsewhere: number; shots: number; struck: number }
/** `begun` and `ended` by the clock that both workers have. */
export interface Second { begun: number; ended: number; frames: number; logic: number; most: number; rust: number; drawing: number; things: number; particles: number; lights: number; words: number }
export interface Missile { weapon: Weapon; x: number; y: number; height: number }
export interface Strike { weapons: Weapon[]; missiles: Map<ObjectID, Missile>; known: Set<ObjectID>; seconds: Second[]; now: Second; began: number; ready: number; said: number; sounds: number; marks: number; countAt?: number; things?: { [name: string]: number }; fire(): void; saved?: { struck: [number, number][]; missiles: [ObjectID, Missile][]; known: ObjectID[]; seconds: Second[] } }
declare const strike: Strike

/** All of it runs in the worker, as tools/armies.ts does. Who has no power for his gets plants. */
export function placeWeapons(Engine: EngineType, count: number, middle: Coord3D, readyIn: number): number {
  rust.rest()
  const { Coord3D, G, KindOfType, SpecialPowerType, SpecialPowerModuleData } = Engine
  const logic = G.TheGameLogic!, players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(it => it.isPlayableSide() && !it.isPlayerObserver())
  const put = (template: ThingTemplate, player: (typeof players)[number], around: number, out: number): Thing => {
    const thing = G.TheThingFactory!.newObject(template, player.getDefaultTeam())!, x = Math.fround(middle.x + out * Math.cos(around)), y = Math.fround(middle.y + out * Math.sin(around))
    thing.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    thing.setOrientation(Math.fround(around))
    return thing
  }
  const types: number[] = [SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON, SpecialPowerType.SPECIAL_NEUTRON_MISSILE, SpecialPowerType.SPECIAL_SCUD_STORM]
  const found: { template: ThingTemplate; power: NonNullable<SpecialPowerModuleData['m_specialPowerTemplate']>; kind: number }[] = []
  let plant: ThingTemplate | null = null
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    if (!template.isBuildableItem()) continue
    if (template.isKindOf(KindOfType.KINDOF_FS_POWER) && template.getEnergyProduction() > (plant?.getEnergyProduction() ?? 0)) plant = template
    const modules = template.getBehaviorModuleInfo()
    for (let i = 0; i < modules.getCount() && template.isKindOf(KindOfType.KINDOF_FS_SUPERWEAPON); i++) {
      const data = modules.getNthData(i), power = data instanceof SpecialPowerModuleData ? data.m_specialPowerTemplate : null, kind = power ? types.indexOf(power.getSpecialPowerType()) : -1
      if (power && kind >= 0) found[kind] ??= { template, power, kind }
    }
  }
  if (found.filter(Boolean).length !== types.length || !plant) throw new Error('these files have not all three kinds')
  const optionsOf = (template: ThingTemplate): number => {
    const set = G.TheControlBar!.findCommandSet(template.friend_getCommandSetString())
    for (let i = 0; i < 18; i++) if (set?.getCommandButton(i)?.getSpecialPowerTemplate()) return set.getCommandButton(i)!.getOptions()
    return 0
  }
  // First the power for all of them, and one plant more for what stands there already: whoever has too little of it for a moment stops loading.
  let plants = 0
  for (const [at, player] of players.entries()) {
    let wanted = 0
    for (let i = at; i < count; i += players.length) wanted -= found[i % 3]!.template.getEnergyProduction()
    for (let i = wanted > 0 ? -2 : Infinity; i * plant.getEnergyProduction() < wanted; i++, plants++) put(plant, player, plants * 0.05, 2150 + Math.floor(plants / 126) * 150)
  }
  const weapons: Weapon[] = []
  for (let i = 0; i < count; i++) {
    const { template, power, kind } = found[i % 3]!, player = players[i % players.length]!, thing = put(template, player, (i / count) * 2 * Math.PI, 1300 + (i % 4) * 190)
    thing.getSpecialPowerModule(power)!.setReadyFrame(logic.getFrame() + readyIn)
    // The blows lie around the middle, each a little further out than the one before, so that one can count them.
    const turn = i * 2.399, out = 22 * Math.sqrt(i)
    weapons.push({ id: thing.getID(), player: player.getPlayerIndex(), kind, power: power.getID(), options: optionsOf(template), x: middle.x + out * Math.cos(turn), y: middle.y + out * Math.sin(turn), why: '', elsewhere: 0, shots: 0, struck: 0 })
  }
  Object.assign(globalThis, { strike: { weapons, missiles: new Map(), known: new Set(), seconds: [], began: 0, said: 0, sounds: 0, marks: 0, ready: logic.getFrame() + readyIn } satisfies Omit<Strike, 'now' | 'fire'> })
  // Nobody can aim at what he has never seen.
  for (const player of new Set([...players, G.ThePlayerList!.getLocalPlayer()!])) G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())
  rust.again()
  return plants
}

/** The order of a click on the button of each, all in one frame, from whoever it belongs to. */
export function fire(Engine: EngineType): void {
  const { Coord3D, G, GameMessage, GameMessage_Type, INVALID_ANGLE } = Engine
  strike.began = G.TheGameLogic!.getFrame()
  for (const weapon of strike.weapons) {
    const thing = G.TheGameLogic!.findObjectByID(weapon.id), module = thing?.getSpecialPowerModule(G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(weapon.power)), energy = thing?.getControllingPlayer()?.getEnergy()
    if (!module?.isReady()) weapon.why = !module ? 'it is gone' : `ready in frame ${module.getReadyFrame()} and not in ${strike.began}, ${thing!.isDisabled() ? 'disabled' : 'not disabled'}, power ${energy!.getProduction()} of ${energy!.getConsumption()}`
    const order = new GameMessage(GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION)
    order.friend_setPlayerIndex(weapon.player)
    order.appendIntegerArgument(weapon.power)
    order.appendLocationArgument(new Coord3D(Math.fround(weapon.x), Math.fround(weapon.y), G.TheTerrainLogic!.getGroundHeight(weapon.x, weapon.y)))
    order.appendRealArgument(INVALID_ANGLE)
    order.appendObjectIDArgument(0 as ObjectID)
    order.appendIntegerArgument(weapon.options)
    order.appendObjectIDArgument(weapon.id)
    G.TheCommandList!.appendMessage(order)
  }
}
