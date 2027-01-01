// What tools/thin.ts does with special powers (--only powers): a soldier takes a building of the enemy's, a particle cannon burns one and its beam is driven on, a missile falls on another one, and a battle plan helps a tank. All by the
// buttons of the control bar. Whoever does it is chosen by what he can do.
import type { Button, Eyes, Look } from './eyes.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic
declare const eyes: Eyes

interface Seen { id: number; name: string; x: number; y: number; z: number; health: number; isSelected: boolean; screenX: number; screenY: number }
/** What thin.ts can do for it */
export interface Hands {
  game: { ask<Result, Argument>(does: (argument: Argument) => Result, argument: Argument): Promise<Result>; page: { mouse: { move(x: number, y: number): Promise<void> } } }
  look(id: number): Promise<Seen | null>
  lookAt(x: number, y: number): Promise<void>
  lookAround(): Promise<Look>
  onScreen(x: number, y: number): Promise<{ x: number; y: number }>
  selectIt(id: number): Promise<void>
  click(x: number, y: number): Promise<void>
  wait(frames: number): Promise<void>
  check(is: boolean, what: string): void
  shot(name: string): Promise<void>
  said(): Promise<string>
}
interface Put { soldier: number; house: number; cannon: number; silo: number; center: number; tank: number; targets: number[] }

/** Runs in the worker. */
function putPowers({ x, y, enemyX, enemyY }: { x: number; y: number; enemyX: number; enemyY: number }): Put | string {
  const {
    BattlePlanUpdateModuleData, Coord3D, G, KindOfType, MissileLauncherBuildingUpdateModuleData, OCLSpecialPowerModuleData, ParticleUplinkCannonUpdateModuleData, SpecialAbilityUpdateModuleData, SpecialPowerType, UnpauseSpecialPowerUpgradeModuleData, UpgradeStatusType,
  } = Engine
  type Template = NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>
  const me = G.ThePlayerList!.getLocalPlayer()!
  const foe = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).find(player => player !== me && player.isPlayableSide())
  const datas = (it: Template): unknown[] => it.getBehaviorModuleInfo().m_info.map(({ second }) => second)
  const has = (Data: new () => object) => (it: Template): boolean => datas(it).some(data => data instanceof Data)
  const find = (isOne: (it: Template) => boolean): Template | null => {
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (isOne(it) && it.isBuildableItem()) return it
    return null
  }
  const isBuilding = (it: Template): boolean => it.isKindOf(KindOfType.KINDOF_STRUCTURE) && it.isKindOf(KindOfType.KINDOF_SELECTABLE)
  const soldier = find(it => it.isKindOf(KindOfType.KINDOF_INFANTRY) && datas(it).some(data => data instanceof SpecialAbilityUpdateModuleData && data.m_specialPowerTemplate?.getSpecialPowerType() === SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING))
  const house = find(it => isBuilding(it) && it.isKindOf(KindOfType.KINDOF_FS_POWER) && it.isKindOf(KindOfType.KINDOF_CAPTURABLE))
  const cannon = find(has(ParticleUplinkCannonUpdateModuleData)), silo = find(it => has(MissileLauncherBuildingUpdateModuleData)(it) && has(OCLSpecialPowerModuleData)(it)), center = find(has(BattlePlanUpdateModuleData))
  const tank = find(it => it.isKindOf(KindOfType.KINDOF_VEHICLE) && it.isKindOf(KindOfType.KINDOF_CAN_ATTACK) && it.isKindOf(KindOfType.KINDOF_SELECTABLE) && !it.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !it.isKindOf(KindOfType.KINDOF_TRANSPORT) && !it.isKindOf(KindOfType.KINDOF_DRONE) && !it.isKindOf(KindOfType.KINDOF_DOZER) && !it.isKindOf(KindOfType.KINDOF_HARVESTER))
  if (!foe || !soldier || !house || !cannon || !silo || !center || !tank) return Object.entries({ foe, soldier, house, cannon, silo, center, tank }).filter(([, it]) => !it).map(([name]) => name).join()

  const builder = (() => {
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_DOZER)) return it.getID()
    return 0
  })()
  const put = (template: Template, player: typeof me, atX: number, atY: number): number => {
    const site = template.isKindOf(KindOfType.KINDOF_STRUCTURE) ? eyes.site(builder, template.getName(), atX, atY) ?? { x: atX, y: atY } : { x: atX, y: atY }
    const it = G.TheThingFactory!.newObject(template, player.getDefaultTeam())!
    it.setPosition(new Coord3D(site.x, site.y, G.TheTerrainLogic!.getGroundHeight(site.x, site.y)))
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
    for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    for (const module of it.getBehaviorModules()) module.getSpecialPower()?.setReadyFrame(G.TheGameLogic!.getFrame())
    return it.getID()
  }
  for (const data of datas(soldier)) {
    if (!(data instanceof UnpauseSpecialPowerUpgradeModuleData)) continue
    for (const name of data.m_upgradeMuxData.m_activationUpgradeNames) me.addUpgrade(G.TheUpgradeCenter!.findUpgrade(name), UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
  }
  const made: Put = {
    house: put(house, foe, x + 160, y), soldier: 0, cannon: put(cannon, me, x - 200, y), silo: put(silo, me, x - 200, y + 200), center: put(center, me, x, y + 250), tank: put(tank, me, x + 40, y - 60),
    targets: [put(house, foe, enemyX, enemyY), put(house, foe, enemyX + 130, enemyY), put(house, foe, enemyX, enemyY + 400)],
  }
  // As many power plants as all of it wants
  const wants = [cannon, silo, center].reduce((sum, it) => sum - it.getEnergyProduction(), 0), gives = house.getEnergyProduction()
  for (let left = Math.ceil(wants / gives) + 1; left > 0; left--) put(house, me, x - 420, y + left * 40)
  const { x: houseX, y: houseY } = G.TheGameLogic!.findObjectByID(made.house as 0)!.getPosition()!
  made.soldier = put(soldier, me, houseX - 110, houseY)
  rust.again()
  return made
}

export async function powers(hands: Hands, at: { x: number; y: number }): Promise<void> {
  const { game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said } = hands
  const put = await game.ask(putPowers, { x: at.x, y: at.y, enemyX: at.x + 100, enemyY: at.y - 420 })
  if (typeof put === 'string') return check(false, `there is ${put}`)
  await wait(6)
  const button = async (isIt: (it: Button) => boolean): Promise<Button | undefined> => (await lookAround()).buttons.find(it => it.row === 'bar' && /SPECIAL_POWER/.test(it.command) && isIt(it))
  const isMine = (id: number): Promise<boolean> => game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)?.getControllingPlayer() === Engine.G.ThePlayerList!.getLocalPlayer(), id)
  const clickOn = async (id: number): Promise<void> => {
    const { x, y } = (await look(id))!
    await lookAt(x, y)
    await wait(4)
    const { screenX, screenY } = (await look(id))!
    await click(screenX, screenY)
  }

  await selectIt(put.soldier)
  const capture = await button(it => /capture/i.test(it.power))
  check(capture?.isEnabled ?? false, `a soldier has the button to take a building: ${capture?.power}`)
  if (capture) {
    await click(capture.x, capture.y)
    await clickOn(put.house)
    await wait(150)
    await shot('power-capture')
    for (let left = 60; left > 0 && !(await isMine(put.house)); left--) await wait(20)
    check(await isMine(put.house), `he takes the building of the enemy's: ${await said()}`)
    await wait(10)
    await shot('power-captured')
  }

  const [first, second, third] = put.targets as [number, number, number]
  const fire = async (from: number, to: number, name: string): Promise<void> => {
    await selectIt(from)
    await shot(`${name}-ready`)
    const launch = await button(it => it.isEnabled)
    check(launch?.isEnabled ?? false, `${(await look(from))?.name} is ready, with a button`)
    if (!launch) return
    await click(launch.x, launch.y)
    await clickOn(to)
    await wait(20)
    check(!(await button(it => it.power === launch.power))?.isCharged, `it is fired, and its clock begins again. ${await said()}`)
  }
  await fire(put.cannon, first, 'cannon')
  await wait(60)
  await shot('cannon-charges')
  const before = (await look(first))!.health
  for (let left = 40; left > 0 && ((await look(first))?.health ?? 0) === before; left--) await wait(5)
  await shot('cannon-burns')
  check(((await look(first))?.health ?? 0) < before, `the beam burns what he has clicked on: health ${before}, then ${(await look(first))?.health ?? 'gone'}`)
  // Its player clicks again and the beam goes there.
  const next = (await look(second))!, goal = await onScreen(next.x, next.y)
  await click(goal.x, goal.y)
  await click(goal.x, goal.y)
  for (let left = 40; left > 0 && ((await look(second))?.health ?? 0) === next.health; left--) await wait(10)
  await shot('cannon-driven')
  check(((await look(second))?.health ?? 0) < next.health, `a click drives the beam on to the next one: health ${next.health}, then ${(await look(second))?.health ?? 'gone'}`)

  // As long as it burns a click goes to the beam.
  await wait(450)
  await fire(put.silo, third, 'missile')
  const from = (await look(put.silo))!
  await lookAt(from.x, from.y)
  await wait(20)
  await shot('missile-starts')
  const goes = (await look(third))!
  await lookAt(goes.x, goes.y)
  for (let left = 200; left > 0 && ((await look(third))?.health ?? 0) === goes.health; left--) await wait(2)
  await wait(8)
  await shot('missile-falls')
  check(((await look(third))?.health ?? 0) < goes.health, `the missile falls on the third one: health ${goes.health}, then ${(await look(third))?.health ?? 'gone'}`)

  await selectIt(put.center)
  const plans = (await lookAround()).buttons.filter(it => it.row === 'bar' && /plan/i.test(it.power) && it.isEnabled), seen = new Set<string>()
  for (const plan of plans) {
    await selectIt(put.center)
    await click(plan.x, plan.y)
    await wait(600)
    await shot(`plan-${seen.size + 1}`)
    if (await look(put.center)) seen.add(await game.ask(id => JSON.stringify(Engine.G.TheGameLogic!.findObjectByID(id as 0)!.getDrawable()!.getModelConditionFlags()), put.center))
  }
  check(plans.length === 3 && seen.size === 3, `each battle plan puts something else up on the center: ${plans.length} buttons, ${seen.size} looks`)
}
