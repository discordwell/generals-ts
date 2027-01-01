// What tools/thin.ts does with an army that fights out of hiding (--only guerrilla): into one tunnel and out of another, a building that comes back out of its hole, one that only looks like one, scrap, a mob, somebody who takes a car, somebody who
// looks like the enemy's, traps, bikes. All by clicks. Nobody is named: each is chosen by what he can do, on the side that has tunnels.
import type { Button, Eyes, Look } from './eyes.ts'
import type { Hands } from './thinpowers.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const rust: import('../src/rust/logic.ts').RustLogic
declare const eyes: Eyes

type Kind = 'tunnel' | 'soldier' | 'worker' | 'barracks' | 'salvager' | 'truck' | 'trap' | 'mob' | 'bike' | 'thief' | 'saboteur' | 'bomber' | 'car' | 'tank' | 'plant' | 'scrap'
type Names = Record<Kind, string>

/** Runs in the worker. */
function choose(): Names | string {
  const {
    ConvertToCarBombCrateCollideModuleData, ConvertToHijackedVehicleCrateCollideModuleData, DamageType, G, KindOfType: K, RebuildHoleExposeDieModuleData, RiderChangeContainModuleData, SabotagePowerPlantCrateCollideModuleData, SalvageCrateCollideModuleData, SpawnBehaviorModuleData, StealthUpdateModuleData,
    TunnelContainModuleData, WeaponSetFlags, WeaponSetType,
  } = Engine
  type Template = NonNullable<ReturnType<NonNullable<typeof G.TheThingFactory>['firstTemplate']>>
  const datas = (it: Template): unknown[] => it.getBehaviorModuleInfo().m_info.map(({ second }) => second)
  const has = (Data: new () => object) => (it: Template): boolean => datas(it).some(data => data instanceof Data)
  const is = (...kinds: number[]) => (it: Template): boolean => kinds.every(kind => it.isKindOf(kind as 0))
  const find = (...all: ((it: Template) => boolean)[]): Template | null => {
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (all.every(one => one(it))) return it
    return null
  }
  // The side itself, and none of its generals
  const sides = new Set(Array.from({ length: G.ThePlayerTemplateStore!.getPlayerTemplateCount() }, (_, i) => G.ThePlayerTemplateStore!.getNthPlayerTemplate(i)!).filter(it => it.getSide() === it.getBaseSide()).map(it => it.getSide()))
  const tunnel = find(has(TunnelContainModuleData), has(SpawnBehaviorModuleData), it => it.isBuildableItem() && sides.has(it.getDefaultOwningSide()))
  if (!tunnel) return 'a tunnel'
  const side = tunnel.getDefaultOwningSide(), ours = (it: Template): boolean => it.getDefaultOwningSide() === side && it.isBuildableItem(), others = (it: Template): boolean => it.getDefaultOwningSide() !== side && it.isBuildableItem()
  const disguises = (it: Template): boolean => datas(it).some(data => data instanceof StealthUpdateModuleData && data.m_teamDisguised)
  const explodes = new WeaponSetFlags()
  explodes.set(WeaponSetType.WEAPONSET_CARBOMB)
  const found: Record<Kind, Template | null> = {
    tunnel,
    soldier: find(ours, is(K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK, K.KINDOF_SELECTABLE), it => !is(K.KINDOF_MOB_NEXUS)(it) && !has(ConvertToCarBombCrateCollideModuleData)(it) && !has(ConvertToHijackedVehicleCrateCollideModuleData)(it) && !is(K.KINDOF_DOZER)(it)),
    worker: find(ours, is(K.KINDOF_DOZER, K.KINDOF_INFANTRY)),
    barracks: find(ours, is(K.KINDOF_FS_BARRACKS), has(RebuildHoleExposeDieModuleData), it => !is(K.KINDOF_FS_FAKE)(it)),
    salvager: find(ours, is(K.KINDOF_VEHICLE, K.KINDOF_WEAPON_SALVAGER, K.KINDOF_CAN_ATTACK), it => !is(K.KINDOF_TRANSPORT)(it)),
    truck: find(ours, is(K.KINDOF_VEHICLE), disguises),
    trap: find(ours, is(K.KINDOF_DEMOTRAP)),
    mob: find(ours, is(K.KINDOF_MOB_NEXUS)),
    bike: find(ours, is(K.KINDOF_VEHICLE), has(RiderChangeContainModuleData)),
    thief: find(ours, has(ConvertToHijackedVehicleCrateCollideModuleData)),
    saboteur: find(ours, has(SabotagePowerPlantCrateCollideModuleData)),
    bomber: find(ours, has(ConvertToCarBombCrateCollideModuleData)),
    car: find(is(K.KINDOF_VEHICLE), it => it.getDefaultOwningSide() === 'Civilian' && it.findWeaponTemplateSet(explodes)?.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB) === true),
    tank: find(others, is(K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK, K.KINDOF_SELECTABLE), it => it.findWeaponTemplateSet(new WeaponSetFlags())?.m_template[0]?.m_damageType === DamageType.DAMAGE_ARMOR_PIERCING && !is(K.KINDOF_TRANSPORT)(it) && !is(K.KINDOF_AIRCRAFT)(it) && !is(K.KINDOF_DRONE)(it) && !is(K.KINDOF_IMMUNE_TO_CAPTURE)(it)),
    plant: find(others, is(K.KINDOF_STRUCTURE, K.KINDOF_FS_POWER, K.KINDOF_SELECTABLE)),
    scrap: find(has(SalvageCrateCollideModuleData)),
  }
  const lacks = Object.entries(found).filter(([, it]) => !it).map(([kind]) => kind)
  return lacks.length ? lacks.join() : (Object.fromEntries(Object.entries(found).map(([kind, it]) => [kind, it!.getName()])) as Names)
}

interface Put { name: string; whose: 0 | 1 | 2; x: number; y: number; isDead?: boolean }
/** Runs in the worker. `whose`: 0 nobody's, 1 the player's here, 2 the enemy's, who does nothing. All at once: each time that Rust is handed the game anew the computer begins once more as if he had nothing, and sells his base at last. */
function put(things: readonly Put[]): number[] {
  const { Coord3D, DisabledType, G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  const all = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, index) => G.ThePlayerList!.getNthPlayer(index)!), foe = all.find(player => player !== me && player.isPlayableSide())!
  // Cars in a town belong to the civilians of its map. Who is neutral beside them gets nothing and nobody can take it.
  const neutral = G.ThePlayerList!.getNeutralPlayer()!, town = all.find(player => player !== neutral && !player.isPlayableSide()) ?? neutral
  const ids = things.map(({ name, whose, x, y, isDead }) => {
    const template = G.TheThingFactory!.findTemplate(name)!, whoseIt = whose === 1 ? me : whose === 2 ? foe : template.isKindOf(KindOfType.KINDOF_VEHICLE) ? town : null
    const it = G.TheThingFactory!.newObject(template, whoseIt?.getDefaultTeam() ?? null)!
    it.setPosition(new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y)))
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(it)
    for (const module of it.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    if (whose === 2) it.setDisabled(DisabledType.DISABLED_HELD)
    if (isDead) it.kill()
    return it.getID()
  })
  rust.again()
  return ids
}

/** Where each of them stands. */
const PLACES: readonly (readonly [Kind, 0 | 1 | 2, number, number])[] = [
  ['tunnel', 1, 0, 0], ['tunnel', 1, 420, 0], ['soldier', 1, 90, -60], ['barracks', 1, 0, 260], ['worker', 1, 260, 200], ['salvager', 1, -260, 0], ['scrap', 0, -180, 0], ['mob', 1, -260, 200], ['thief', 1, -500, 0], ['tank', 2, -420, 0],
  ['saboteur', 1, -500, 200], ['plant', 2, -400, 200], ['bomber', 1, -500, 380], ['car', 0, -400, 380], ['truck', 1, 0, 480], ['tank', 2, 110, 480], ['trap', 1, 260, 480], ['bike', 1, 480, 300], ['soldier', 1, 480, 380],
]

export async function guerrilla(hands: Hands & { insideOf(holder: number): Promise<number[]> }, home: { x: number; y: number }): Promise<void> {
  const { game, look, lookAt, lookAround, onScreen, selectIt, click, wait, check, shot, said, insideOf } = hands
  const names = await game.ask(choose, null)
  if (typeof names === 'string') return check(false, `there is ${names}`)
  const ids = await game.ask(put, PLACES.map(([kind, whose, x, y]) => ({ name: names[kind], whose, x: home.x + x, y: home.y + y, isDead: kind === 'barracks' })))
  const [one, other, guest, , worker, tank, crate, mob, thief, prey, saboteur, plant, bomber, car, truck, model, trap, bike, rider] = ids as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]
  await wait(20)
  const button = async (isIt: (it: Button) => boolean): Promise<Button | undefined> => (await lookAround()).buttons.find(it => it.row === 'bar' && isIt(it))
  const use = async (what: string, isIt: (it: Button) => boolean): Promise<boolean> => {
    const it = await button(isIt), all = it?.isEnabled ? '' : `, of these: ${(await lookAround()).buttons.filter(({ row }) => row === 'bar').map(({ command, isEnabled }) => command + (isEnabled ? '' : ' (grey)')).join(' ')}`
    check(it?.isEnabled ?? false, `there is a button: ${what}${all}`)
    if (!it?.isEnabled) return false
    await click(it.x, it.y)
    return true
  }
  const clickOn = async (id: number): Promise<void> => {
    const { x, y } = (await look(id))!
    await lookAt(x, y)
    await wait(4)
    const { screenX, screenY } = (await look(id))!
    await click(screenX, screenY)
  }
  const until = async (seconds: number, is: () => Promise<boolean>): Promise<boolean> => {
    for (let left = seconds * 4; left > 0; left--) {
      if (await is()) return true
      await wait(8)
    }
    return is()
  }
  const ofMe = (id: number): Promise<boolean> => game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)?.getControllingPlayer() === Engine.G.ThePlayerList!.getLocalPlayer(), id)
  const mineOf = (seen: Look, name: string): Look['mine'] => seen.mine.filter(it => it.name === name)
  const step = async (name: string, does: () => Promise<void>): Promise<void> => {
    const { mine, enemies } = await lookAround()
    console.log(`   ${name} (${mine.length} of his, ${enemies.length} of the enemy's)`)
    await does().catch((error: unknown) => check(false, `${name}: ${String(error).slice(0, 300)}`))
    await shot(`guerrilla-${name}`)
    await game.ask(() => Engine.G.TheInGameUI!.setGUICommand(null), null) // What nobody has accepted
  }

  // Scrap lies there for half a minute only.
  await step('scrap', async () => {
    await selectIt(tank)
    const before = await game.ask(id => JSON.stringify(Engine.G.TheGameLogic!.findObjectByID(id as 0)!.m_curWeaponSetFlags), tank)
    await clickOn(crate)
    check(await until(10, async () => (await look(crate)) === null), `it takes the scrap: ${await said()}`)
    await wait(20)
    check((await game.ask(id => JSON.stringify(Engine.G.TheGameLogic!.findObjectByID(id as 0)!.m_curWeaponSetFlags), tank)) !== before, 'and has a better gun')
  })

  await step('hole', async () => {
    const isThere = async (is: (it: Look['mine'][number]) => boolean): Promise<boolean> => mineOf(await lookAround(), names.barracks).some(is)
    await lookAt(home.x, home.y + 260)
    await wait(10)
    await shot('guerrilla-hole-empty')
    check(await until(40, () => isThere(it => !it.isReady)), 'somebody comes out of the hole and begins it once more')
    await shot('guerrilla-hole-begun')
    check(await until(60, () => isThere(it => it.isReady)), 'it stands again')
  })

  await step('tunnels', async () => {
    await selectIt(guest)
    await clickOn(one)
    check(await until(15, async () => (await insideOf(one)).includes(guest)), `he goes into one tunnel: ${await said()}`)
    await selectIt(other)
    await shot('guerrilla-tunnel-full')
    const seat = await button(it => it.command === 'EXIT_CONTAINER' && it.isEnabled)
    check(seat !== undefined, 'the other tunnel shows who is inside')
    if (seat) await click(seat.x, seat.y)
    const { x, y } = (await look(other))!
    check(await until(10, async () => { const at = await look(guest); return at !== null && (await insideOf(one)).length === 0 && Math.hypot(at.x - x, at.y - y) < 150 }), `a click on him, and he comes out of the other one: ${await said()}`)
    await selectIt(guest)
    await clickOn(other)
    check(await until(15, async () => (await insideOf(one)).concat(await insideOf(other)).includes(guest)), 'he goes back in')
    await selectIt(one)
    if (await use('all out', it => it.command === 'EVACUATE')) check(await until(10, async () => (await insideOf(one)).concat(await insideOf(other)).length === 0), `all come out: ${await said()}`)
  })

  await step('fakes', async () => {
    await selectIt(worker)
    if (!(await use('what only looks like something', it => it.command === 'OBJECT_UPGRADE'))) return
    const isFake = (it: Button): boolean => it.command === 'DOZER_CONSTRUCT' && it.role === 'fake' && it.isEnabled
    await until(5, async () => (await button(isFake)) !== undefined)
    const name = (await button(isFake))?.thing ?? ''
    if (!(await use('a fake', isFake))) return
    const site = await game.ask(({ id, thing, x, y }) => eyes.site(id, thing, x, y), { id: worker, thing: name, x: home.x + 260, y: home.y + 300 })
    await lookAt(site!.x, site!.y)
    await wait(6)
    const at = await onScreen(site!.x, site!.y)
    await click(at.x, at.y)
    check(await until(60, async () => mineOf(await lookAround(), name).some(it => it.isReady)), `he builds it: ${await said()}`)
    const fake = mineOf(await lookAround(), name)[0]
    if (!fake) return
    await shot('guerrilla-fake')
    await selectIt(fake.id)
    const isReal = async (): Promise<boolean> => (await lookAround()).mine.some(it => it.isBuilding && it.role !== 'fake' && Math.hypot(it.x - fake.x, it.y - fake.y) < 5)
    if (await use('make it a real one', it => it.command === 'OBJECT_UPGRADE')) check(await until(60, isReal), `it is a real one: ${await said()}`)
  })

  await step('mob', async () => {
    const members = (): Promise<number[]> => game.ask(id => {
      const found: number[] = []
      for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getProducerID() === id && !it.isEffectivelyDead()) found.push(it.getID())
      return found
    }, mob)
    const some = await members()
    check(some.length > 3, `there are some of them: ${some.length}`)
    await clickOn(some[0]!)
    const selected = await game.ask(ids => ids.filter(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)?.getDrawable()?.isSelected()).length, [mob, ...some])
    check(selected > some.length / 2, `a click on one of them takes them all: ${selected}`)
    const from = (await look(some[0]!))!, at = await onScreen(from.x + 150, from.y)
    await click(at.x, at.y)
    await wait(200)
    const gone = (await look((await members())[0]!))!
    check(gone.x - from.x > 60, `they go where he clicks: ${(gone.x - from.x).toFixed()}`)
  })

  await step('thief', async () => {
    await selectIt(thief)
    if (!(await use('take it', it => it.command === 'HIJACK_VEHICLE'))) return
    await clickOn(prey)
    check(await until(15, () => ofMe(prey)), `the tank is his: ${await said()}`)
    await selectIt(prey)
    await wait(30)
  })

  await step('saboteur', async () => {
    await selectIt(saboteur)
    if (!(await use('sabotage', it => it.command === 'SABOTAGE_BUILDING'))) return
    await clickOn(plant)
    check(await until(20, async () => (await look(saboteur)) === null), `he goes into the enemy's power plant: ${await said()}`)
  })

  await step('car', async () => {
    await selectIt(bomber)
    if (!(await use('a bomb of a car', it => it.command === 'CONVERT_TO_CARBOMB'))) return
    await clickOn(car)
    check(await until(15, () => ofMe(car)), `the car is his: ${await said()}`)
  })

  await step('disguise', async () => {
    await selectIt(truck)
    if (!(await use('look like one of them', it => it.command === 'SPECIAL_POWER'))) return
    await clickOn(model)
    check(await until(8, () => game.ask(id => Engine.G.TheGameLogic!.findObjectByID(id as 0)!.testStatus(Engine.ObjectStatusTypes.OBJECT_STATUS_DISGUISED), truck)), `it looks like the other one: ${await said()}`)
    await wait(40)
  })

  await step('trap', async () => {
    await selectIt(trap)
    await shot('guerrilla-trap-ready')
    const ways = (await lookAround()).buttons.filter(it => it.row === 'bar' && it.command === 'SWITCH_WEAPON')
    check(ways.length === 3, `a trap has three buttons: ${ways.length}`)
    if (ways[1]) await click(ways[1].x, ways[1].y)
    await wait(20)
    if (ways[2]) await click(ways[2].x, ways[2].y)
    check(await until(5, async () => (await look(trap)) === null), `it goes off when he says so: ${await said()}`)
  })

  await step('bike', async () => {
    const before = await insideOf(bike)
    await selectIt(rider)
    await clickOn(bike)
    check(await until(15, async () => (await insideOf(bike)).includes(rider)) && before.length === 1, `another one takes it from him who rode it: ${await said()}`)
    await selectIt(bike)
    if (await use('get off', it => it.command === 'EVACUATE')) check(await until(5, async () => (await look(bike)) === null || (await insideOf(bike)).length === 0), `he leaves it behind: ${await said()}`)
  })
}
