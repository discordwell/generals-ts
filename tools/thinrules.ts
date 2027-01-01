// What tools/thin.ts does with pro rules (--pro NAMES --only rules): the player gets each factory of his side and each superweapon, and for what the rules forbid there is no button, no shortcut and no countdown. Of what he may have only so
// many the button goes out when he has them. And what he sends past the buttons does nothing. Everything is chosen by what the rules say of it.
import type { Hands } from './thinpowers.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic
declare const eyes: import('./eyes.ts').Eyes

/** Runs in the worker. His makers, and then the superweapons. */
function putMakers({ x, y }: { x: number; y: number }): { makers: number[]; weapons: number[] } {
  const { Coord3D, G, KindOfType, GUICommandType, MAX_COMMANDS_PER_SET, kindsOf } = Engine
  type Template = NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>
  const me = G.ThePlayerList!.getLocalPlayer()!
  let builder = 0
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_DOZER)) builder = it.getID()
  const put = (template: Template, atX: number, atY: number): number => {
    const site = eyes.site(builder, template.getName(), atX, atY) ?? { x: atX, y: atY }, it = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    it.setPosition(new Coord3D(site.x, site.y, G.TheTerrainLogic!.getGroundHeight(site.x, site.y)))
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
    for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    for (const module of it.getBehaviorModules()) module.getSpecialPower()?.setReadyFrame(G.TheGameLogic!.getFrame())
    return it.getID()
  }
  const makes = (it: Template): boolean => {
    const set = G.TheControlBar!.findCommandSet(it.friend_getCommandSetString())
    return Array.from({ length: set ? MAX_COMMANDS_PER_SET : 0 }, (_, i) => set!.getCommandButton(i)).some(button => button?.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD)
  }
  const makers: Template[] = [], weapons: Template[] = []
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    if (!it.isKindOf(KindOfType.KINDOF_STRUCTURE) || !it.isBuildableItem()) continue
    if (it.getDefaultOwningSide() === me.getSide() && makes(it) && !it.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) makers.push(it)
    if ((kindsOf(it) & 7) !== 0 && !weapons.some(other => kindsOf(other) === kindsOf(it))) weapons.push(it)
  }
  const ids = { makers: makers.map((it, i) => put(it, x + i * 170, y)), weapons: weapons.map((it, i) => put(it, x + i * 170, y + 250)) }
  rust.again()
  return ids
}

interface Offer { thing: string; id: number; isForbidden: boolean; isLimited: boolean }
/** Runs in the worker. What a set of buttons has for its owner, and what the rules say of each. */
function offersOf(id: number): Offer[] {
  const { COUNTED, G, GUICommandType, MAX_COMMANDS_PER_SET, Pro, isForbidden, kindsOf } = Engine
  const it = G.TheGameLogic!.findObjectByID(id as 0)!, set = G.TheControlBar!.findCommandSet(it.getCommandSetString()), all: Offer[] = []
  for (let i = 0; set && i < MAX_COMMANDS_PER_SET; i++) {
    const button = set.getCommandButton(i), thing = button?.getThingTemplate()
    const type = button?.getCommandType()
    if (!thing || (type !== GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT && type !== GUICommandType.GUI_COMMAND_UNIT_BUILD)) continue
    all.push({ thing: thing.getName(), id: thing.getTemplateID(), isForbidden: isForbidden(it.getControllingPlayer(), thing), isLimited: COUNTED.some(([kind, rule]) => (kindsOf(thing) & kind) !== 0 && Pro[rule] === 1) })
  }
  return all
}

export async function rules({ game, look, lookAround, selectIt, click, wait, check, shot }: Hands, at: { x: number; y: number }): Promise<void> {
  const put = await game.ask(putMakers, at)
  await wait(10)
  const dozer = (await lookAround()).mine.find(it => it.role === 'dozer')!.id
  const queueOf = async (id: number): Promise<number> => (await lookAround()).mine.find(it => it.id === id)?.queue ?? -1
  /** Sends what the client would not send. */
  const send = (kind: string, words: number[]): Promise<void> => game.ask(({ kind, words }) => {
    const message = Engine.G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type[kind as 'MSG_QUEUE_UNIT_CREATE'])
    for (const word of words) message.appendIntegerArgument(word)
  }, { kind, words })
  let [forbidden, limited] = [0, 0]
  for (const maker of [dozer, ...put.makers]) {
    const name = (await look(maker))!.name
    await selectIt(maker)
    await wait(6)
    const offers = await game.ask(offersOf, maker), seen = (await lookAround()).buttons.filter(it => it.row === 'bar')
    for (const offer of offers.filter(it => it.isForbidden)) {
      forbidden++
      check(!seen.some(it => it.thing === offer.thing), `${name} has no button for ${offer.thing}, which is forbidden`)
      if (maker === dozer) continue
      await send('MSG_QUEUE_UNIT_CREATE', [offer.id, 9000 + forbidden])
      await wait(6)
      check((await queueOf(maker)) === 0, `${name} does not make ${offer.thing} either when the order is sent without a button`)
    }
    const allowed = offers.filter(it => !it.isForbidden), there = allowed.filter(offer => seen.some(it => it.thing === offer.thing))
    // What he has no science for has no button either.
    check(there.length > 0, `${name} has buttons for the others: ${there.length} of ${allowed.length}`)
    for (const offer of there.filter(it => it.isLimited)) {
      const button = (await lookAround()).buttons.find(it => it.thing === offer.thing)!
      if (maker === dozer || !button.isEnabled) continue
      limited++
      await click(button.x, button.y)
      await wait(8)
      const then = (await lookAround()).buttons.find(it => it.thing === offer.thing)
      check((await queueOf(maker)) === 1 && then?.isEnabled === false, `${name} makes one ${offer.thing}, and its button goes out: ${await queueOf(maker)} are ordered`)
      await send('MSG_QUEUE_UNIT_CREATE', [offer.id, 9500])
      await wait(6)
      check((await queueOf(maker)) <= 1, `and no second one by an order without a button: ${await queueOf(maker)}`)
    }
    await shot(`rules-${name}`)
  }
  check(forbidden > 0, `his side has something that is forbidden: ${forbidden}, and ${limited} of which he may have one`)
  for (const weapon of put.weapons) {
    await selectIt(weapon)
    await wait(6)
    const { buttons } = await lookAround(), name = (await look(weapon))!.name
    const power = await game.ask(id => {
      const { G, isPowerForbidden } = Engine, it = G.TheGameLogic!.findObjectByID(id as 0)!
      const power = it.getBehaviorModules().map(module => module.getSpecialPower()?.getSpecialPowerTemplate()).find(power => power)!
      return { isForbidden: isPowerForbidden(it, power), timers: it.getBehaviorModules().filter(module => module.getSpecialPower()).map(module => module.getSpecialPower()!.getReadyFrame()) }
    }, weapon)
    check(buttons.some(it => it.row === 'bar' && /SPECIAL_POWER/.test(it.command)) === !power.isForbidden, `${name} has ${power.isForbidden ? 'no button to fire it' : 'its button'}`)
  }
  await shot('rules-weapons')
}
