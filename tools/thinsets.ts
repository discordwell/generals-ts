// What tools/thin.ts does with the balance set rules/wizards.json5 (--set rules/wizards.json5 --only wizards): three wizards, whom no game had before, come out of the Barracks by their buttons, and each does what the set says.
import type { Look, Thing } from './eyes.ts'
import type { Hands } from './thinpowers.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic

interface Put { tank: number; house: number }
/** Runs in the worker: a tank of his own that is half broken, and a building of the enemy's. */
function putTargets({ x, y, farX, farY }: { x: number; y: number; farX: number; farY: number }): Put | null {
  const { Coord3D, G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  const foe = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!).find(player => player !== me && player.isPlayableSide())
  type Template = NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>
  const find = (...kinds: (keyof typeof KindOfType)[]): Template | null => {
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (it.isBuildableItem() && !it.isKindOf(KindOfType.KINDOF_AIRCRAFT) && kinds.every(kind => it!.isKindOf(KindOfType[kind]))) return it
    return null
  }
  const tank = find('KINDOF_VEHICLE', 'KINDOF_CAN_ATTACK', 'KINDOF_SELECTABLE'), house = find('KINDOF_STRUCTURE', 'KINDOF_FS_POWER', 'KINDOF_SELECTABLE')
  if (!foe || !tank || !house) return null
  const put = (template: Template, player: typeof me, atX: number, atY: number): number => {
    const it = G.TheThingFactory!.newObject(template, player.getDefaultTeam())!
    it.setPosition(new Coord3D(atX, atY, G.TheTerrainLogic!.getGroundHeight(atX, atY)))
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
    for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    return it.getID()
  }
  const made = { tank: put(tank, me, x, y), house: put(house, foe, farX, farY) }
  const body = G.TheGameLogic!.findObjectByID(made.tank as 0)!.getBodyModule()!
  body.internalChangeHealth(-body.getMaxHealth() / 2)
  rust.again()
  return made
}
const isOf = (title: string) => ({ name }: { name: string }): boolean => new RegExp(`^Pack_${title}\\d*$`).test(name)

/** A game with wizards on the map is saved and loaded: they are there again, and go on earning. */
async function saved({ game, look, lookAround, wait, check }: Hands, gold: Thing): Promise<void> {
  const count = async (): Promise<number> => (await lookAround()).mine.filter(({ name }) => name.startsWith('Pack_')).length, before = await count()
  await game.ask(() => {
    const { AvailableGameInfo, G, SaveFileType } = Engine, info = new AvailableGameInfo(), state = G.TheGameState!
    state.saveGame('wizards.sav', 'wizards', SaveFileType.SAVE_FILE_TYPE_NORMAL)
    info.filename = 'wizards.sav'
    state.getSaveGameInfoFromFile(state.getFilePathInSaveDirectory('wizards.sav'), info.saveGameInfo)
    state.loadGame(info)
  }, null)
  await wait(30)
  const { money } = await lookAround()
  await wait(300)
  const earned = (await lookAround()).money - money
  check(await count() === before && (await look(gold.id)) !== null && earned >= 100 && earned <= 150, `a saved game with them has all ${before} of them again, and the one of gold earns $${earned} in ten seconds as before`)
}

export async function wizards(hands: Hands): Promise<void> {
  const { game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said } = hands
  const barracks = (await lookAround()).mine.find(it => it.role === 'barracks' && it.isReady)
  if (!barracks) return check(false, 'there is a Barracks')
  const train = async (title: string): Promise<Thing | undefined> => {
    await selectIt(barracks.id)
    const before = await lookAround(), button = before.buttons.find(it => it.command === 'UNIT_BUILD' && isOf(title)({ name: it.thing }))
    if (!button) return void check(false, `the Barracks have a button for a ${title}: ${before.buttons.map(it => it.thing || it.command).join(', ')}`)
    await shot(`button-${title}`)
    await click(button.x, button.y)
    const find = (now: Look): Thing | undefined => now.mine.find(it => isOf(title)(it) && !it.isInside)
    for (let left = 60; left > 0 && !find(await lookAround()); left--) await wait(20)
    await wait(60)
    const after = await lookAround(), unit = find(after)
    check(unit !== undefined, `${title} comes out for ${button.cost}, ${before.money} dollars before and ${after.money} after. ${unit ? '' : await said()}`)
    return unit
  }
  const gold = await train('GoldWizard')
  if (!gold) return
  const poor = (await lookAround()).earned
  await wait(300)
  const earned = (await lookAround()).earned - poor
  check(earned >= 100 && earned <= 150, `he earns $${earned} in ten seconds, where the set says 25 every two`)
  const fire = await train('FireWizard'), white = await train('WhiteWizard')
  if (!fire || !white) return
  for (let left = 20; left > 0 && !(await lookAround()).mine.find(it => it.id === white.id)?.isStealthed; left--) await wait(20)
  check((await lookAround()).mine.find(it => it.id === white.id)?.isStealthed === true && (await lookAround()).mine.find(it => it.id === fire.id)?.isStealthed === false, 'the white one is hidden, and the one of fire is not')

  const home = (await look(barracks.id))!
  // A place on the map that he cannot see
  const far = await game.ask(({ x, y }) => {
    const { CellShroudStatus, Coord3D, G, Region3D } = Engine, map = new Region3D(), me = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    G.TheTerrainLogic!.getExtent(map)
    for (let away = 500; away < 3000; away += 50) for (let turn = 0; turn < 24; turn++) {
      const at = new Coord3D(x + away * Math.cos(turn * Math.PI / 12), y + away * Math.sin(turn * Math.PI / 12), 0)
      const isInside = at.x > map.lo.x + 300 && at.x < map.hi.x - 300 && at.y > map.lo.y + 300 && at.y < map.hi.y - 300
      if (isInside && !G.TheTerrainLogic!.isCliffCell(at.x, at.y) && !G.TheTerrainLogic!.isUnderwater(at.x, at.y) && G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(me, at) !== CellShroudStatus.CELLSHROUD_CLEAR) return { x: at.x, y: at.y }
    }
    return null
  }, home)
  if (!far) return check(false, 'there is a place that he does not see')
  const put = await game.ask(putTargets, { x: home.x - 20, y: home.y - 190, farX: far.x, farY: far.y })
  if (!put) return check(false, 'there are a tank and a building')
  await wait(30)
  const cast = async (wizard: Thing, x: number, y: number): Promise<void> => {
    await selectIt(wizard.id)
    const find = async () => (await lookAround()).buttons.find(it => it.command === 'SPECIAL_POWER' && it.power.startsWith('Pack_'))
    // The clock of a spell begins when he comes out of the Barracks.
    for (let left = 140; left > 0 && !(await find())?.isEnabled; left--) await wait(20)
    const button = await find()
    if (!button?.isEnabled) return check(false, `${wizard.name} has a spell: ${(await lookAround()).buttons.map(it => `${it.command} ${it.power} ${it.isEnabled}`).join(', ')}`)
    await click(button.x, button.y)
    await lookAt(x, y)
    await wait(6)
    const at = await onScreen(x, y)
    await click(at.x, at.y)
  }
  const isSeen = (at: { x: number; y: number }): Promise<boolean> => game.ask(({ x, y }) => {
    const { CellShroudStatus, Coord3D, G } = Engine
    return G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex(), new Coord3D(x, y, 0)) === CellShroudStatus.CELLSHROUD_CLEAR
  }, at)

  // Far Sight
  const before = await isSeen(far)
  await cast(gold, far.x, far.y)
  for (let left = 20; left > 0 && !(await isSeen(far)); left--) await wait(20)
  check(!before && await isSeen(far), `Far Sight shows a place that nobody has seen. ${await isSeen(far) ? '' : await said()}`)
  await shot('spell-sight')
  // Mend
  const broken = (await look(put.tank))!
  await cast(white, broken.x, broken.y)
  await wait(150)
  await shot('spell-mend')
  check((await look(put.tank))!.health > broken.health, `Mend repairs a tank: ${broken.health.toFixed()} before and ${(await look(put.tank))!.health.toFixed()} after`)
  // Meteors. They cross the whole map first.
  const whole = (await look(put.house))!
  await cast(fire, far.x, far.y)
  await wait(20)
  await selectIt(fire.id)
  const again = (await lookAround()).buttons.find(it => it.command === 'SPECIAL_POWER' && it.power.startsWith('Pack_'))
  check(again?.isCharged === false, 'whoever has cast a spell has to wait until he can do it again')
  for (let left = 180; left > 0 && ((await look(put.house))?.health ?? 0) === whole.health; left--) await wait(20)
  await shot('spell-meteors')
  const hit = (await look(put.house))?.health ?? 0
  check(hit < whole.health, `Meteors fall on a building: ${whole.health.toFixed()} before and ${hit.toFixed()} after. ${hit < whole.health ? '' : `${await said()} ${await game.ask(({ x, y }) => {
    const near: string[] = []
    for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (Math.hypot(it.getPosition()!.x - x, it.getPosition()!.y - y) < 300) near.push(it.getTemplate()!.getName())
    return near.join()
  }, far)}`}`)
  await saved(hands, gold)
}
