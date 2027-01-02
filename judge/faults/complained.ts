/** What people who play against each other complain about to this day, after the lists of TheSuperHackers and of Generals Online: docs/repairs.md, from "What people complain about" on. */
import {
  type ActiveBodyModuleData, type AIUpdateModuleData, type CommandSetUpgradeModuleData, type AutoHealBehaviorModuleData, CommandOption, Coord3D, DamageInfo, DamageType, DeathType, DeliverPayloadNugget, type DeployStyleAIUpdate, DisabledType as D, ExperienceTracker, G, GameMessage_Type as T, GUICommandType, HACK_INTERNET, type JetAIUpdate, type JetAIUpdateModuleData, JetAIStateType, KindOfType as K, LocomotorSetType, MaxHealthChangeType, type ModuleData, type Object as Thing,
  ObjectCreationList, ObjectID, ObjectStatusTypes as S, type PlayerTemplate, RailroadBehavior, Relationship, sciencesOfOwnUnits, SpecialPowerType as P, StickyBombUpdate, type ThingTemplate, type TransportContainModuleData, UpgradeStatusType, VeterancyLevel, WeaponAntiMaskType as Anti, WeaponBonusConditionType as Bonus, WeaponPrefireType, WeaponSetType, type WeaponTemplate,
} from '../../src/engine/all.ts'
import {
  barracks, begin, building, buildings, capturer, enemy, factory, finish, first, id, infantry, int, isIn, isThere, kindOf, me, near, newcomers, now, number, order, orderToBuild, partOf, powerOf, prepare, put, run, type Scenes, slope, spot, tank, templates, at, things, unfinished, unit, units, x, y, wound, useOn,
} from './lab.ts'

const { hypot, max, min, abs } = Math

const weaponsOf = (t: ThingTemplate): WeaponTemplate[] => t.m_weaponTemplateSets.flatMap(set => set.m_template).filter(weapon => weapon !== null)
const healthOf = (o: Thing): number => o.getBodyModule()!.getHealth()
/** So much that nobody kills it */
const strong = (o: Thing): Thing => {
  o.getBodyModule()!.setMaxHealth(1e6, MaxHealthChangeType.FULLY_HEAL)
  return o
}
const still = (o: Thing): Thing => {
  o.setDisabled(D.DISABLED_PARALYZED)
  return o
}
const attack = (who: Thing | Thing[], whom: Thing): void => order(T.MSG_DO_ATTACK_OBJECT, who, id(whom))
const rank = (o: Thing, level: VeterancyLevel): void => o.getExperienceTracker()!.setVeterancyLevel(level, false)
const bodyOf = (t: ThingTemplate): ActiveBodyModuleData | null => (t.getBehaviorModuleInfo().m_info.find(({ first: name }) => /Body$/.test(name))?.second as ActiveBodyModuleData | undefined) ?? null
const has = (t: ThingTemplate, name: string): boolean => partOf(t, name) !== null
const copter = (): ThingTemplate => unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_TRANSPORT) && kindOf(t, K.KINDOF_PRODUCED_AT_HELIPAD))
const isAgainst = (weapon: WeaponTemplate, mask: number): boolean => (weapon.m_antiMask & mask) !== 0
/** One weapon for the ground and the same once more for the air */
const twins = (t: ThingTemplate): [WeaponTemplate, WeaponTemplate] | null => {
  const all = weaponsOf(t)
  for (const a of all) for (const b of all) if (a.m_antiMask === Anti.WEAPON_ANTI_GROUND && isAgainst(b, Anti.WEAPON_ANTI_AIRBORNE_VEHICLE) && a.isSameArm(b) && max(a.m_minDelayBetweenShots, a.m_clipReloadTime) >= 30) return [a, b]
  return null
}

/** A unit for which a sister general needs a promotion, and the general of this side for his own version not */
const ofASister = (side: string): ThingTemplate | undefined => {
  const sciences = sciencesOfOwnUnits(side)
  return [...units.keys()].find(t => !kindOf(t, K.KINDOF_AIRCRAFT) && t.m_prereqInfo.some(({ m_prereqSciences }) => m_prereqSciences.some(science => sciences.includes(science))))
}

export const complained: Scenes = {
  neverDisabled() {
    const kind = unit(t => {
      const body = bodyOf(t)
      return body !== null && kindOf(t, K.KINDOF_VEHICLE) && t.isTrainable() && body.m_subdualDamageCap > body.m_maxHealth && body.m_subdualDamageCap <= body.m_maxHealth * 1.5
    })
    const jammer = (): Thing => put(me, unit(t => weaponsOf(t).some(weapon => weapon.m_damageType === DamageType.DAMAGE_SUBDUAL_VEHICLE)), -100, 0)
    const disables = (level: VeterancyLevel): boolean => {
      const car = put(enemy, kind, 0, 0), tower = jammer()
      rank(car, level)
      run(5)
      order(T.MSG_DO_FORCE_ATTACK_OBJECT, tower, id(car))
      const isOff = run(600, () => car.isDisabledByType(D.DISABLED_SUBDUED))
      for (const o of [car, tower]) G.TheGameLogic!.destroyObject(o)
      run(5)
      return isOff
    }
    const plain = disables(VeterancyLevel.LEVEL_REGULAR), heroic = disables(VeterancyLevel.LEVEL_HEROIC)
    return { fault: !heroic, right: plain, says: heroic ? 'a heroic one is disabled too' : 'a heroic one is never disabled' }
  },
  twoShots() {
    const kind = unit(t => kindOf(t, K.KINDOF_INFANTRY) && twins(t) !== null), [weapon] = twins(kind)!, delay = max(weapon.m_minDelayBetweenShots, weapon.m_clipReloadTime)
    const man = strong(put(me, kind, 0, 0)), plane = strong(put(enemy, copter(), 90, 60)), car = strong(still(put(enemy, tank(), 100, -40)))
    run(60)
    const come = newcomers(), shots = new Set<number>()
    const shot = (nth: number): boolean => {
      for (const o of come()) if (kindOf(o, K.KINDOF_PROJECTILE) && o.getControllingPlayer() === me) shots.add(o.getID())
      return shots.size >= nth
    }
    attack(man, car)
    run(300, () => shot(1))
    const from = now()
    attack(man, plane)
    const again = run(3 * delay + 60, () => shot(2))
    return { fault: now() - from < delay - 2, right: again, says: `${now() - from} frames between two shots, ${delay} by the files` }
  },
  halfAClip() {
    const kind = unit(t => kindOf(t, K.KINDOF_VEHICLE) && t.getCrusherLevel() > 1 && weaponsOf(t).some(weapon => weapon.m_clipSize === 2 && weapon.m_clipReloadTime >= 30 && weapon.m_autoReloadWhenIdleFrames === 0))
    const gun = put(me, kind, 0, 0), house = strong(put(enemy, factory(), 150, 0)), weapon = gun.getWeaponInWeaponSlot(0)!, full = weapon.getClipSize()
    run(5)
    attack(gun, house)
    const shoots = run(300, () => weapon.getRemainingAmmo() === full - 1)
    order(T.MSG_DO_STOP, gun)
    run(300)
    return { fault: weapon.getRemainingAmmo() < full, right: shoots, says: `${weapon.getRemainingAmmo()} of ${full} loaded after ten seconds` }
  },
  /** In a game of a general whose own version needs no promotion */
  sisterFactory() {
    const kind = ofASister(me.getSide())!
    const house = put(enemy, units.get(kind)!, 0, 0)
    for (let i = 0; i < kind.getPrereqCount(); i++) for (const { unit: needed } of kind.getNthPrereq(i).m_prereqUnits) if (needed && needed !== house.getTemplate()) put(me, needed, -300, 200 * i)
    house.setTeam(me.getDefaultTeam()!)
    run(5)
    const come = newcomers(), is = (): boolean => come().some(o => o.getTemplate() === kind)
    order(T.MSG_QUEUE_UNIT_CREATE, house, number(kind), int(1))
    const can = run(2000, is)
    return { fault: !can, right: true, says: can ? 'the captured factory builds it' : 'the captured factory does not build it' }
  },
  lostAirfield() {
    const jet = unit(t => has(t, 'JetAIUpdate') && kindOf(t, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_PRODUCED_AT_HELIPAD) && t.getPrereqCount() <= 1 && weaponsOf(t).some(weapon => weapon.m_reloadType === 2 && isAgainst(weapon, Anti.WEAPON_ANTI_GROUND)))
    const field = put(me, units.get(jet)!, 0, 0), target = strong(put(enemy, factory(), 380, 330)), come = newcomers()
    run(5)
    order(T.MSG_QUEUE_UNIT_CREATE, field, number(jet), int(1))
    run(2500, () => come().some(o => o.getTemplate() === jet && !o.isAboveTerrain() && o.getAI()!.isIdle()))
    const plane = come().find(o => o.getTemplate() === jet)!
    run(60)
    attack(plane, target)
    const goes = run(900, () => healthOf(target) < target.getBodyModule()!.getMaxHealth())
    // On its way down to the field
    const height = plane.getHeightAboveTerrain()
    run(1500, () => plane.getAI()!.getStateMachine()!.getCurrentStateID() === JetAIStateType.RETURNING_FOR_LANDING && near(plane, 0, 0) < 220)
    field.kill()
    run(200)
    return { fault: !isThere(plane) || plane.isEffectivelyDead(), right: goes && height > 1, says: isThere(plane) ? 'it flies on' : 'it falls to the ground' }
  },
  ownCrate() {
    const crate = put(null, first(templates(), t => has(t, 'MoneyCrateCollide')), 90, 0), man = put(me, infantry(), 0, 0)
    // As CreateCrateDie tells a unit of the computer that has killed somebody
    man.getAI()!.notifyCrate(crate.getID())
    const fetches = run(600, () => !isThere(crate))
    if (!fetches) order(T.MSG_DO_MOVETO, man, at(spot(90, 0)))
    return { fault: !fetches, right: run(600, () => !isThere(crate)), says: fetches ? 'it fetches the crate' : 'it leaves the crate' }
  },
  farShots() {
    const kind = unit(t => {
      const ground = weaponsOf(t).filter(weapon => weapon.m_antiMask === Anti.WEAPON_ANTI_GROUND), air = weaponsOf(t).filter(weapon => isAgainst(weapon, Anti.WEAPON_ANTI_AIRBORNE_VEHICLE) && !isAgainst(weapon, Anti.WEAPON_ANTI_GROUND) && weapon.m_primaryDamage > 1)
      return kindOf(t, K.KINDOF_VEHICLE) && ground.length > 0 && air.length > 0 && max(...air.map(weapon => weapon.m_attackRange)) > 1.5 * max(...ground.map(weapon => weapon.m_attackRange))
    })
    const reach = max(...weaponsOf(kind).filter(weapon => weapon.m_antiMask === Anti.WEAPON_ANTI_GROUND).map(weapon => weapon.m_attackRange))
    const car = put(me, kind, -150, 0), plane = strong(put(enemy, copter(), 800, 0)), victim = strong(still(put(enemy, tank(), 120, 0)))
    run(40)
    attack(car, plane)
    let farthest = 0, last = healthOf(victim)
    run(600, () => {
      if (healthOf(victim) < last) farthest = max(farthest, hypot(car.getPosition()!.x - victim.getPosition()!.x, car.getPosition()!.y - victim.getPosition()!.y))
      last = healthOf(victim)
      return false
    })
    G.TheGameLogic!.destroyObject(plane)
    order(T.MSG_DO_STOP, car)
    attack(car, victim)
    const health = healthOf(victim)
    return { fault: farthest > reach + 40, right: run(1200, () => healthOf(victim) < health), says: `hit from ${farthest.toFixed(0)} away, ${reach} is the reach on the ground` }
  },
  hiddenPalace() {
    const palace = put(me, building(t => has(t, 'GarrisonContain') && has(t, 'StealthUpdate') && !partOf<ModuleData & { m_grantedBySpecialPower: boolean }>(t, 'StealthUpdate')!.m_grantedBySpecialPower), 0, 0), men = [0, 40, 80].map(b => put(me, infantry(), -90, b))
    for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) if (palace.affectedByUpgrade(upgrade)) me.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
    palace.updateUpgradeModules()
    run(5)
    order(T.MSG_ENTER, men, id(null), id(palace))
    run(600, () => men.every(man => isIn(man, palace)))
    const isHidden = (): boolean => palace.testStatus(S.OBJECT_STATUS_STEALTHED)
    const hides = run(400, isHidden), victim = strong(still(put(enemy, tank(), 110, 0))), health = healthOf(victim)
    let hidden = 0
    run(300, () => {
      if (healthOf(victim) < health && isHidden()) hidden++
      return false
    })
    return { fault: hidden > 30, right: hides && healthOf(victim) < health, says: `${hidden} of 300 frames hidden while its men shoot` }
  },
  saboteur() {
    const man = put(me, first(templates(), t => /Sabotage/.test(t.getBehaviorModuleInfo().m_info.map(({ first: name }) => name).join()) && bodyOf(t) !== null && t.isBuildableItem()), 0, 0), money = (): number => me.getMoney()!.countMoney(), before = money()
    let level = 0
    for (let i = 0; i < 6; i++) {
      put(null, first(templates(), t => has(t, 'SalvageCrateCollide')), 0, 0)
      run(10)
      level = max(level, man.getVeterancyLevel())
    }
    return { fault: level > 0, right: level > 0 || money() > before, says: level > 0 ? 'he is promoted' : 'he gets money for it' }
  },
  heat() {
    const weaponOf = (t: ThingTemplate): WeaponTemplate | null => partOf<ModuleData & { m_weaponTemplate: WeaponTemplate | null }>(t, 'FireWeaponUpdate')?.m_weaponTemplate ?? null, cooker = unit(t => weaponOf(t)?.m_damageType === DamageType.DAMAGE_MICROWAVE), reach = weaponOf(cooker)!.m_primaryDamageRadius
    const site = put(enemy, building(t => has(t, 'SpawnBehavior') && /Hive/.test(t.getBehaviorModuleInfo().m_info.map(({ first: name }) => name).join())), 0, 0)
    run(200)
    const men = [...things()].filter(o => o.getProducerID() === site.getID()).map(still), r = site.getGeometryInfo().getBoundingCircleRadius(), car = put(me, cooker, 0, -(r + reach - 6))
    const all = (): number => healthOf(site) + men.reduce((sum, man) => sum + (isThere(man) ? healthOf(man) : 0), 0), outside = men.filter(man => hypot(man.getPosition()!.x - car.getPosition()!.x, man.getPosition()!.y - car.getPosition()!.y) > reach + 12)
    const before = healthOf(site) + outside.reduce((sum, man) => sum + healthOf(man), 0), total = all()
    run(150)
    const lost = before - healthOf(site) - outside.reduce((sum, man) => sum + (isThere(man) ? healthOf(man) : 0), 0), soldier = still(put(enemy, infantry(), 300, 312)), health = healthOf(soldier)
    put(me, cooker, 300, 300)
    run(200)
    return { fault: lost > 0.01, right: !isThere(soldier) || healthOf(soldier) < health, says: `${lost.toFixed(2)} of ${total.toFixed(0)} lost through the walls` }
  },
  trapAtAHouse() {
    const trap = put(me, building(t => has(t, 'DemoTrapUpdate')), 0, 0)
    run(60)
    put(enemy, building(t => has(t, 'TunnelContain')), 38, 0)
    run(100)
    const early = !isThere(trap)
    put(enemy, infantry(), -20, 20)
    return { fault: early, right: early || run(100, () => !isThere(trap)), says: early ? 'a house beside it sets it off' : 'a soldier sets it off, and no house' }
  },
  crushedPilot() {
    const kinds = [...units.keys()].filter(t => kindOf(t, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_AIRCRAFT) && has(t, 'EjectPilotDie'))
    const getsOut = (type: DeathType): boolean => kinds.some(kind => {
      const car = put(enemy, kind, 0, 0), come = newcomers()
      rank(car, VeterancyLevel.LEVEL_VETERAN)
      run(5)
      const damage = new DamageInfo()
      damage.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damage.in.m_deathType = type
      damage.in.m_amount = 1e6
      damage.in.m_sourceID = ObjectID.INVALID_ID
      car.attemptDamage(damage)
      run(30)
      const man = come().find(o => kindOf(o, K.KINDOF_INFANTRY))
      if (man) G.TheGameLogic!.destroyObject(man)
      run(60)
      return man !== undefined
    })
    const crushed = getsOut(DeathType.DEATH_CRUSHED)
    return { fault: crushed, right: getsOut(DeathType.DEATH_EXPLODED), says: crushed ? 'the driver of a crushed tank gets out' : 'nobody gets out of a crushed tank' }
  },
  dive() {
    const kind = unit(t => kindOf(t, K.KINDOF_VEHICLE) && weaponsOf(t).some(weapon => {
      const shell = weapon.m_projectileName !== '' ? G.TheThingFactory!.findTemplate(weapon.m_projectileName) : null
      return shell !== null && (partOf<ModuleData & { m_diveDistance: number }>(shell, 'MissileAIUpdate')?.m_diveDistance ?? 0) > 0 && !isAgainst(weapon, Anti.WEAPON_ANTI_AIRBORNE_VEHICLE)
    }))
    const gun = put(me, kind, 0, -180), car = strong(put(enemy, unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.getCrusherLevel() <= 1), -330, 40)), house = strong(put(enemy, factory(), 300, -300))
    run(5)
    const come = newcomers(), fired = new Set<number>(), hitsIn = (frames: number, victim: Thing): number => {
      let hits = 0, last = healthOf(victim)
      run(2 * frames, () => {
        for (const o of come()) if (has(o.getTemplate()!, 'MissileAIUpdate')) fired.add(o.getID())
        if (healthOf(victim) < last - 5) hits++
        last = healthOf(victim)
        return false
      })
      return hits
    }
    attack(gun, car)
    let way = 1, hits = 0
    for (let i = 0; i < 12; i++, way = -way) {
      order(T.MSG_DO_MOVETO, car, at(spot(330 * way, 40)))
      hits += hitsIn(150, car)
    }
    const shots = fired.size
    order(T.MSG_DO_STOP, car)
    attack(gun, house)
    return { fault: hits < 0.75 * shots, right: hitsIn(900, house) > 0, says: `${hits} of ${shots} missiles hit somebody who drives past` }
  },
  disabledBuilder() {
    const [site, worker] = begin(factory())
    const builds = run(200, () => site.getConstructionPercent() > 1)
    worker.setDisabledUntil(D.DISABLED_EMP, now() + 60)
    run(70)
    const from = site.getConstructionPercent()
    run(400)
    const goesOn = site.getConstructionPercent() > from + 1
    return { fault: !goesOn, right: builds, says: goesOn ? 'he goes on with it' : 'he stands there' }
  },
  stoppedHackers() {
    const hacker = unit(t => has(t, 'HackInternetAIUpdate')), centre = put(me, building(t => has(t, 'InternetHackContain')), 0, 0), men = [put(me, hacker, -100, 0), put(me, hacker, -100, 40)], money = (): number => me.getMoney()!.countMoney()
    run(5)
    order(T.MSG_ENTER, men, id(null), id(centre))
    run(900, () => men.every(man => isIn(man, centre)))
    run(900)
    const first1 = money()
    run(300)
    const before = money() - first1
    order(T.MSG_DO_STOP, centre)
    run(300)
    const second = money()
    run(300)
    return { fault: money() === second, right: before > 0, says: `${before} in ten seconds before the button, ${money() - second} after it` }
  },
  clearedTrap() {
    const car = put(enemy, tank(), 0, 0), lay = (): Thing => {
      const trap = put(me, first(templates(), t => kindOf(t, K.KINDOF_BOOBY_TRAP)), 0, 0)
      for (const module of trap.getBehaviorModules()) if (module instanceof StickyBombUpdate) module.initStickyBomb(car, null)
      return trap
    }
    const trap = lay(), is = car.testStatus(S.OBJECT_STATUS_BOOBY_TRAPPED)
    run(5)
    G.TheGameLogic!.destroyObject(trap)
    run(5)
    const stays = car.testStatus(S.OBJECT_STATUS_BOOBY_TRAPPED)
    return { fault: stays, right: is, says: stays ? 'it counts as trapped for ever' : 'it can be trapped again' }
  },
  twoPlans() {
    const kind = building(t => has(t, 'BattlePlanUpdate')), mine = put(me, tank(), 200, 0), choose = (b: number, option: CommandOption): void => {
      const house = put(me, kind, 0, b)
      run(5)
      order(T.MSG_DO_SPECIAL_POWER, house, int(powerOf(house, P.SPECIAL_CHANGE_BATTLE_PLANS).getSpecialPowerTemplate()!.getID()), int(option), id(null))
      run(900)
    }
    const search = Bonus.WEAPONBONUSCONDITION_BATTLEPLAN_SEARCHANDDESTROY, bombard = Bonus.WEAPONBONUSCONDITION_BATTLEPLAN_BOMBARDMENT
    choose(0, CommandOption.OPTION_THREE)
    const one = mine.testWeaponBonusCondition(search)
    choose(260, CommandOption.OPTION_ONE)
    const both = mine.testWeaponBonusCondition(search) && mine.testWeaponBonusCondition(bombard)
    return { fault: !both, right: one && mine.testWeaponBonusCondition(bombard), says: both ? 'both plans count' : 'the second plan ends the first' }
  },
  repairInAnAura() {
    const burst = first(templates(), t => partOf<AutoHealBehaviorModuleData>(t, 'AutoHealBehavior')?.m_singleBurst === true), tower = building(t => has(t, 'PropagandaTowerBehavior')), healed = (isInAura: boolean): number => {
      const car = put(me, tank(), 0, 0), speaker = isInAura ? put(me, tower, 60, 0) : null
      wound(car, healthOf(car) * 0.8)
      run(40)
      const before = healthOf(car)
      const healer = put(me, burst, 0, 20)
      run(4)
      const gain = healthOf(car) - before
      for (const o of [car, speaker, healer]) if (o && isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(5)
      return gain
    }
    for (const a of [-200, -320]) put(me, building(t => t.getEnergyProduction() > 0), a, 250)
    const free = healed(false), within = healed(true)
    return { fault: within < free / 2, right: free > 20, says: `${free.toFixed(0)} healed, ${within.toFixed(0)} beside a speaker tower` }
  },
  barrage() {
    const barrages = [...G.TheObjectCreationListStore!.m_ocls.values()].filter(list => list.m_nuggets.some(nugget => nugget instanceof DeliverPayloadNugget && nugget.m_formationSize > 20 && nugget.m_data.m_visiblePayloadWeaponTemplate !== null)), come = newcomers(), list = barrages.at(-1)!
    const silo = put(me, factory(), -300, -300)
    strong(put(enemy, factory(), 0, 0))
    ObjectCreationList.create(list, silo, silo.getPosition()!, spot(0, 0), true)
    const healths = new Map<number, number>()
    run(900, () => {
      for (const o of come()) if (kindOf(o, K.KINDOF_PROJECTILE)) healths.set(o.getID(), healthOf(o) / o.getBodyModule()!.getMaxHealth())
      return false
    })
    const hurt = [...healths.values()].filter(part => part < 1).length
    return { fault: hurt > 0, right: healths.size > 20, says: `${hurt} of ${healths.size} shells hit by others` }
  },
  slowPilot() {
    const kind = first(templates(), t => {
      const ways = (t.friend_getAIModuleInfo() as AIUpdateModuleData | null)?.m_locomotorTemplates
      return kindOf(t, K.KINDOF_INFANTRY, K.KINDOF_SELECTABLE) && has(t, 'LocomotorSetUpgrade') && has(t, 'VeterancyCrateCollide') && ways !== undefined
    })
    const time = (level: VeterancyLevel): number => {
      const man = put(me, kind, -200, 0), from = now()
      rank(man, level)
      run(5)
      order(T.MSG_DO_MOVETO, man, at(spot(150, 0)))
      run(900, () => near(man, 150, 0) < 20)
      G.TheGameLogic!.destroyObject(man)
      run(2)
      return now() - from
    }
    const plain = time(VeterancyLevel.LEVEL_REGULAR), heroic = time(VeterancyLevel.LEVEL_HEROIC)
    return { fault: heroic > plain + 10, right: plain < 800, says: `${plain} frames for a way, ${heroic} when he is heroic` }
  },
  turnsToTheAir() {
    const kind = unit(t => kindOf(t, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_AIRCRAFT) && weaponsOf(t).some(weapon => !isAgainst(weapon, Anti.WEAPON_ANTI_GROUND) && weapon.m_primaryDamage < 0.01) && has(t, 'TransportContain') && !(t.friend_getAIModuleInfo()?.m_turretData[0]?.m_turretWeaponSlots ?? 0))
    const car = strong(put(me, kind, 0, 0, 0)), plane = strong(put(enemy, copter(), 0, 200))
    for (let i = 0; i < 3; i++) car.getContain()!.addToContain(put(me, unit(t => kindOf(t, K.KINDOF_INFANTRY) && weaponsOf(t).some(weapon => isAgainst(weapon, Anti.WEAPON_ANTI_AIRBORNE_VEHICLE))), -90, -90))
    run(60)
    // The aircraft has shot at it, and it has turned against that one by itself: it looks aside again when the order comes.
    const from = Math.fround(Math.atan2(plane.getPosition()!.y - car.getPosition()!.y, plane.getPosition()!.x - car.getPosition()!.x) - Math.PI / 2)
    car.setOrientation(from)
    attack(car, plane)
    let turned = 0
    run(200, () => {
      turned = max(turned, abs(car.getOrientation() - from))
      return false
    })
    order(T.MSG_DO_STOP, car)
    G.TheGameLogic!.destroyObject(plane)
    order(T.MSG_DO_MOVETO, car, at(spot(0, -200)))
    return { fault: turned > 0.3, right: run(600, () => near(car, 0, -200) < 60), says: `it turns by ${(turned * 180 / Math.PI).toFixed(0)} degrees` }
  },
  siteAndHouse() {
    const site = put(me, building(t => has(t, 'SpawnBehavior') && kindOf(t, K.KINDOF_FS_BASE_DEFENSE)), 0, 0), house = put(enemy, factory(), 170, 0)
    run(300)
    const shoots = healthOf(house) < house.getBodyModule()!.getMaxHealth(), car = strong(still(put(enemy, tank(), 0, 150)))
    return { fault: shoots, right: shoots || run(400, () => healthOf(car) < car.getBodyModule()!.getMaxHealth()), says: shoots ? 'they shoot at every building' : 'they shoot at who can shoot' }
  },
  underTheTracks() {
    const kind = unit(t => kindOf(t, K.KINDOF_INFANTRY) && t.getCrushableLevel() === 0 && t.getBuildCost() > 0 && weaponsOf(t).some(weapon => weapon.m_continuousFireCoastFrames > 0))
    const crushed = (offset: number): boolean => {
      const man = still(put(enemy, kind, 0, offset)), car = put(me, unit(t => kindOf(t, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.getCrusherLevel() > 1), -120, 0)
      run(5)
      order(T.MSG_DO_MOVETO, car, at(spot(150, 0)))
      run(500, () => near(car, 150, 0) < 40)
      const isGone = !isThere(man) || man.isEffectivelyDead()
      for (const o of [man, car]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(5)
      return isGone
    }
    const middle = crushed(3), missed = [8, 10, 12, 14].filter(offset => !crushed(offset)).length
    return { fault: missed > 2, right: middle, says: `${missed} of 4 who are touched live on` }
  },
  burning() {
    const gun = put(me, tank(), 0, 0), torch = put(enemy, first(templates(), t => kindOf(t, K.KINDOF_INFANTRY) && !kindOf(t, K.KINDOF_SELECTABLE) && has(t, 'LifetimeUpdate') && has(t, 'WanderAIUpdate')), 80, 0), aims = (o: Thing): boolean => run(90, () => gun.getAI()!.getCurrentVictim() === o || gun.testStatus(S.OBJECT_STATUS_IS_FIRING_WEAPON))
    const early = aims(torch)
    if (isThere(torch)) G.TheGameLogic!.destroyObject(torch)
    return { fault: early, right: early || aims(put(enemy, infantry(), 80, 0)), says: early ? 'it shoots at who burns to death' : 'it shoots at the living' }
  },
  noAmmunition() {
    const jet = unit(t => has(t, 'JetAIUpdate') && kindOf(t, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_PRODUCED_AT_HELIPAD) && t.getPrereqCount() <= 1 && weaponsOf(t).some(weapon => weapon.m_reloadType === 2 && isAgainst(weapon, Anti.WEAPON_ANTI_GROUND)))
    const field = put(me, units.get(jet)!, 0, 0), target = strong(put(enemy, factory(), 380, 330)), come = newcomers()
    run(5)
    order(T.MSG_QUEUE_UNIT_CREATE, field, number(jet), int(1))
    run(2500, () => come().some(o => o.getTemplate() === jet && !o.isAboveTerrain() && o.getAI()!.isIdle()))
    const plane = come().find(o => o.getTemplate() === jet)!
    run(60)
    attack(plane, target)
    run(1500, () => plane.getAI()!.getStateMachine()!.getCurrentStateID() === JetAIStateType.RELOAD_AMMO)
    const health = healthOf(target)
    attack(plane, target)
    const early = run(200, () => plane.isAboveTerrain())
    return { fault: early, right: early || run(1500, () => healthOf(target) < health), says: early ? 'it takes off with nothing to shoot' : 'it goes when it is loaded' }
  },
  deploysOnTheWay() {
    const gun = put(me, unit(t => has(t, 'DeployStyleAIUpdate') && kindOf(t, K.KINDOF_VEHICLE) && weaponsOf(t).some(weapon => weapon.m_attackRange > 300)), -300, 0), target = strong(put(enemy, factory(), 220, 0)), ai = gun.getAI() as DeployStyleAIUpdate
    run(5)
    attack(gun, target)
    let early = 0
    const shoots = run(1500, () => {
      if (ai.m_state !== 0 && ai.getPath() !== null) early++
      return healthOf(target) < target.getBodyModule()!.getMaxHealth()
    })
    return { fault: early > 30, right: shoots, says: `${early} frames in which it deploys, or has, and is still on its way` }
  },
  given() {
    // Only for a moment: a game in which all are allies is over.
    const beAllies = (are: Relationship): void => [[me, enemy], [enemy, me]].forEach(([a, b]) => a!.setPlayerRelationship(b!, are))
    const hacker = put(enemy, unit(t => has(t, 'HackInternetAIUpdate')), 0, 0), car = put(enemy, unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_TRANSPORT) && !kindOf(t, K.KINDOF_AIRCRAFT) && partOf<TransportContainModuleData>(t, 'TransportContain')?.m_initialPayload.count === 0), 200, 0), man = put(enemy, infantry(), 230, 0)
    car.getContain()!.addToContain(man)
    order(T.MSG_INTERNET_HACK, hacker)
    const hacks = run(900, () => hacker.getAI()!.getStateMachine()!.getCurrentStateID() === HACK_INTERNET)
    beAllies(Relationship.ALLIES)
    for (const o of [car, man, hacker]) o.setTeam(me.getDefaultTeam()!)
    beAllies(Relationship.ENEMIES)
    run(60)
    const goesOn = hacker.getAI()!.getStateMachine()!.getCurrentStateID() === HACK_INTERNET, sits = isIn(man, car)
    return { fault: !goesOn || !sits, right: hacks, says: `the hacker ${goesOn ? 'goes on' : 'stops'}, the soldier ${sits ? 'stays in the car' : 'gets out'}` }
  },
  secondLife() {
    const bus = put(me, unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_TRANSPORT) && has(t, 'UndeadBody')), 0, 0), target = strong(still(put(enemy, tank(), 90, 0))), men = [0, 1, 2].map(() => put(me, infantry(), 20, 20))
    for (const man of men) bus.getContain()!.addToContain(man)
    run(5)
    const hits = (): boolean => {
      const before = healthOf(target)
      attack(bus, target)
      const does = run(200, () => healthOf(target) < before - 20)
      order(T.MSG_DO_STOP, bus)
      run(30)
      return does
    }
    const first1 = hits()
    bus.getAI()!.setAttitude(-1)
    wound(bus, 0)
    const damage = new DamageInfo()
    damage.in.m_amount = 1e5
    damage.in.m_damageType = DamageType.DAMAGE_EXPLOSION
    damage.in.m_sourceID = ObjectID.INVALID_ID
    bus.attemptDamage(damage)
    run(150)
    const other = strong(still(put(enemy, factory(), 130, 90))), old = healthOf(other)
    attack(bus, other)
    const second = run(300, () => healthOf(other) < old), inside = men.filter(man => isIn(man, bus)).length
    order(T.MSG_EVACUATE, bus)
    const out = run(200, () => men.every(man => !man.getContainedBy()))
    return { fault: !second, right: first1 && inside > 0 && out, says: second ? 'its men shoot at whom they are told to' : 'its men do not hear the order' }
  },
  flyingOff() {
    const ship = put(me, unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_TRANSPORT) && has(t, 'ChinookAIUpdate')), 0, 0), man = put(me, infantry(), 380, 0)
    run(60)
    order(T.MSG_ENTER, man, id(null), id(ship))
    const landed = run(300, () => !ship.isAboveTerrain())
    run(5)
    order(T.MSG_ENTER, [ship, man], id(null), id(ship))
    const flies = run(60, () => ship.isAboveTerrain())
    return { fault: flies, right: landed && run(900, () => isIn(man, ship)), says: flies ? 'it takes off when it is told to get into itself' : 'it waits for him' }
  },
  fasterForEver() {
    const jet = first(templates(), t => kindOf(t, K.KINDOF_AIRCRAFT) && t.getBuildCost() > 0 && partOf<JetAIUpdateModuleData>(t, 'JetAIUpdate')?.m_attackingLoco === LocomotorSetType.LOCOMOTORSET_SUPERSONIC), persists = partOf<JetAIUpdateModuleData>(jet, 'JetAIUpdate')!.m_attackLocoPersistTime
    const plane = put(me, jet, -300, -300), target = strong(put(enemy, factory(), 300, 300)), ai = plane.getAI() as JetAIUpdate
    plane.setPosition(new Coord3D(plane.getPosition()!.x, plane.getPosition()!.y, plane.getPosition()!.z + 100))
    run(30)
    attack(plane, target)
    const is = (): boolean => ai.m_curLocomotorSet === LocomotorSetType.LOCOMOTORSET_SUPERSONIC, fast = run(200, is)
    order(T.MSG_DO_MOVETO, plane, at(spot(-300, 300)))
    run(persists + 60)
    return { fault: is(), right: fast, says: is() ? 'it flies on as fast as in the attack' : 'it flies as always' }
  },
  cannonAtRest() {
    const house = put(me, building(t => has(t, 'BattlePlanUpdate')), 0, 0)
    run(5)
    order(T.MSG_DO_SPECIAL_POWER, house, int(powerOf(house, P.SPECIAL_CHANGE_BATTLE_PLANS).getSpecialPowerTemplate()!.getID()), int(CommandOption.OPTION_ONE), id(null))
    run(900)
    const shoots = (o: Thing, frames: number): boolean => run(frames, () => healthOf(o) < o.getBodyModule()!.getMaxHealth())
    const one = strong(still(put(enemy, tank(), 250, 0))), by = shoots(one, 600)
    attack(house, one)
    run(200)
    G.TheGameLogic!.destroyObject(one)
    run(60)
    const two = strong(still(put(enemy, tank(), 250, 60))), again = shoots(two, 900)
    return { fault: !again, right: by, says: again ? 'it finds the next enemy' : 'after an order it finds nobody by itself' }
  },
  scrambled() {
    const house = put(enemy, factory(), 0, 0), [soldier, power] = capturer(-150, -20)
    soldier.getStealth()!.receiveGrant(true, 5000)
    const hides = run(300, () => soldier.testStatus(S.OBJECT_STATUS_STEALTHED))
    order(T.MSG_DO_SPECIAL_POWER_AT_OBJECT, soldier, int(power.getSpecialPowerTemplate()!.getID()), id(house), int(0), id(null))
    let hidden = 0
    const captures = run(1500, () => {
      if (soldier.testStatus(S.OBJECT_STATUS_IS_USING_ABILITY) && soldier.testStatus(S.OBJECT_STATUS_STEALTHED)) hidden++
      return house.getControllingPlayer() === me
    })
    return { fault: hidden > 30, right: hides && captures, says: `${hidden} frames hidden while he captures` }
  },
  deadAirfield() {
    const kind = copter(), field = put(me, building(t => kindOf(t, K.KINDOF_FS_AIRFIELD)), 0, 0), ship = put(me, kind, 300, 0)
    run(60)
    wound(ship, healthOf(ship) * 0.5)
    const from = healthOf(ship)
    order(T.MSG_GET_REPAIRED, ship, id(field))
    const heals = run(900, () => healthOf(ship) > from + 2)
    field.kill()
    run(900)
    const sits = isThere(ship) && !ship.isAboveTerrain()
    return { fault: sits, right: heals, says: sits ? 'it stays on the ground where the airfield was' : isThere(ship) ? 'it takes off' : 'it goes with the airfield' }
  },
  wrongTarget() {
    const gun = put(me, unit(t => has(t, 'DeployStyleAIUpdate') && kindOf(t, K.KINDOF_VEHICLE) && weaponsOf(t).some(weapon => weapon.m_attackRange > 300)), -300, 0), target = strong(put(enemy, factory(), 200, 0)), other = strong(still(put(enemy, tank(), -60, 120)))
    run(5)
    attack(gun, target)
    const hits = (o: Thing): boolean => healthOf(o) < o.getBodyModule()!.getMaxHealth()
    run(700, () => hits(other) || hits(target))
    const wrong = hits(other)
    return { fault: wrong, right: run(600, () => hits(target)), says: wrong ? 'the first shot goes to whoever is near' : 'the first shot goes where it is told to' }
  },
  shellsAtTheGround() {
    const kind = unit(t => kindOf(t, K.KINDOF_VEHICLE) && weaponsOf(t).some(weapon => {
      const shell = weapon.m_projectileName === '' ? null : G.TheThingFactory!.findTemplate(weapon.m_projectileName)
      return shell !== null && has(shell, 'DumbProjectileBehavior') && has(shell, 'HeightDieUpdate') && has(shell, 'FireWeaponWhenDeadBehavior')
    }))
    const gun = put(me, kind, 0, 0), come = newcomers(), shells = new Set<number>(), least = weaponsOf(kind)[0]!.m_primaryDamage / 2
    let hits = 0
    for (const [a, b] of [[150, 0], [120, -60], [160, 40]] as const) {
      const target = strong(still(put(enemy, tank(), a, b)))
      run(5)
      order(T.MSG_DO_FORCE_ATTACK_GROUND, gun, at(spot(a, b)))
      let last = healthOf(target)
      run(1800, () => {
        for (const o of come()) if (has(o.getTemplate()!, 'DumbProjectileBehavior') && has(o.getTemplate()!, 'HeightDieUpdate')) shells.add(o.getID())
        if (last - healthOf(target) > least) hits++
        last = healthOf(target)
        return false
      })
      G.TheGameLogic!.destroyObject(target)
    }
    return { fault: hits < 0.75 * shells.size, right: hits > 2, says: `${hits} of ${shells.size} shells do harm` }
  },
  leftBehind() {
    const mob = put(me, unit(t => kindOf(t, K.KINDOF_MOB_NEXUS)), -350, -100)
    run(300)
    const members = [...things()].filter(o => has(o.getTemplate()!, 'MobMemberSlavedUpdate') && o.getControllingPlayer() === me)
    for (const o of members.slice(0, 4)) wound(o, healthOf(o) * 0.8)
    order(T.MSG_DO_MOVETO, mob, at(spot(350, 100)))
    run(800)
    const from = (o: Thing): number => hypot(o.getPosition()!.x - mob.getPosition()!.x, o.getPosition()!.y - mob.getPosition()!.y), farthest = max(...members.filter(isThere).map(from))
    return { fault: farthest > 120, right: near(mob, 350, 100) < 400, says: `the last one is ${farthest.toFixed(0)} behind` }
  },
  copterOnGuard() {
    const ship = put(me, unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_TRANSPORT, K.KINDOF_CAN_ATTACK) && has(t, 'ChinookAIUpdate')), 0, 0), man = put(me, infantry(), 120, 0)
    run(60)
    order(T.MSG_DO_GUARD_POSITION, ship, at(spot(0, 0)), int(0))
    run(60)
    order(T.MSG_ENTER, man, id(null), id(ship))
    const goesIn = run(900, () => isIn(man, ship))
    run(400)
    const flies = ship.isAboveTerrain(), guards = ship.getAI()!.getStateMachine()!.isInGuardIdleState()
    if (!goesIn) {
      order(T.MSG_DO_STOP, ship)
      order(T.MSG_ENTER, man, id(null), id(ship))
    }
    return { fault: !goesIn, right: flies && (goesIn ? guards : run(900, () => isIn(man, ship))), says: goesIn ? 'it lands for him and guards again' : 'nobody gets in' }
  },
  crushedForEver() {
    const stays: ThingTemplate[] = []
    for (const kind of units.keys()) {
      if (!kindOf(kind, K.KINDOF_VEHICLE) || kindOf(kind, K.KINDOF_AIRCRAFT) || kind.getCrushableLevel() > 2) continue
      const car = put(enemy, kind, 0, 0), damage = new DamageInfo()
      run(2)
      damage.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damage.in.m_deathType = DeathType.DEATH_CRUSHED
      damage.in.m_amount = 1e6
      car.attemptDamage(damage)
      if (!run(600, () => !isThere(car))) stays.push(kind)
      for (const o of things()) if (near(o, 0, 0) < 200 && !kindOf(o, K.KINDOF_STRUCTURE)) G.TheGameLogic!.destroyObject(o)
      run(2)
    }
    return { fault: stays.length > 0, right: true, says: `${stays.length} kinds of vehicles lie there for ever when they are crushed` }
  },
  drawnKnife() {
    const kind = unit(t => kindOf(t, K.KINDOF_INFANTRY) && t.m_weaponTemplateSets.some(set => (set.getNth(1)?.m_preAttackDelay ?? 0) > 10 && set.getNth(1)!.m_prefireType === WeaponPrefireType.PREFIRE_PER_ATTACK && set.getNth(1)!.m_attackRange < 10 && set.getNth(0) !== null))
    const man = put(me, kind, 0, 0), victim = strong(still(put(enemy, infantry(), 7, 0))), delay = kind.m_weaponTemplateSets[0]!.getNth(1)!.m_preAttackDelay
    run(5)
    const stabs = (): number => {
      const from = now(), before = man.getWeaponInWeaponSlot(1)!.getLastShotFrame()
      order(T.MSG_DO_WEAPON_AT_OBJECT, man, int(1), id(victim), int(1))
      run(300, () => man.getWeaponInWeaponSlot(1)!.getLastShotFrame() !== before)
      return now() - from
    }
    attack(man, victim)
    run(60)
    const after = stabs()
    return { fault: after < delay / 2, right: after < 300, says: `${after} frames after a shot, ${delay} by the files` }
  },
  buttons() {
    const lost: string[] = [], powers = (name: string): (string | null)[] => G.TheControlBar!.findCommandSet(name)?.m_command.map(button => (button && button.getSpecialPowerTemplate() && button.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER ? button.getName() : null)) ?? []
    for (const house of buildings.keys()) for (const { first: name, second } of house.getBehaviorModuleInfo().m_info) {
      if (name !== 'CommandSetUpgrade') continue
      const before = powers(house.friend_getCommandSetString()).filter(power => power !== null), { m_newCommandSet: to } = second as unknown as CommandSetUpgradeModuleData
      if (to !== '' && before.some(power => !powers(to).includes(power))) lost.push(to)
    }
    return { fault: lost.length > 0, right: true, says: `${lost.length} sets of buttons lose a power by an upgrade` }
  },
  wreckOnMines() {
    const house = strong(put(enemy, building(t => has(t, 'GenerateMinefieldBehavior') && t.getEnergyProduction() > 0), 0, 0))
    for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) if (house.affectedByUpgrade(upgrade)) enemy.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
    house.updateUpgradeModules()
    run(30)
    const mine = [...things()].find(o => kindOf(o, K.KINDOF_MINE) && near(o, 0, 0) < 200)!, car = put(me, tank(), 300, 0), health = healthOf(house), damage = new DamageInfo()
    const { x: a, y: b, z } = mine.getPosition()!
    car.setPosition(new Coord3D(a, b, Math.fround(z + 1)))
    run(1)
    damage.in.m_damageType = DamageType.DAMAGE_EXPLOSION
    damage.in.m_deathType = DeathType.DEATH_EXPLODED
    damage.in.m_amount = 1e5
    car.attemptDamage(damage)
    const goes = run(600, () => !isThere(car)), lost = health - healthOf(house)
    return { fault: lost > 100, right: goes, says: `the building loses ${lost.toFixed(0)} by a wreck beside it` }
  },
  healedStays() {
    const house = put(me, barracks(), 0, 0), flag = spot(0, 260)
    order(T.MSG_SET_RALLY_POINT, house, id(house), at(flag))
    const man = put(me, infantry(), 110, 0), full = healthOf(man)
    wound(man, full / 2)
    run(5)
    order(T.MSG_GET_HEALED, man, id(house))
    const goesIn = run(900, () => isIn(man, house)), isHealed = run(1500, () => !isIn(man, house) && healthOf(man) >= full)
    run(600, () => near(man, 0, 260) < 30)
    return { fault: near(man, 0, 260) > 60, right: goesIn && isHealed, says: `healed he stands ${near(man, 0, 260).toFixed(0)} from the rally point` }
  },
  trainStops() {
    const train = put(null, first(templates(), t => has(t, 'RailroadBehavior')), 500, 500), rail = train.getBehaviorModules().find(m => m instanceof RailroadBehavior)!
    rail.m_waitingInWings = false
    const survivors = [...buildings.keys()].filter(t => t.getBuildCost() > 0).filter(t => {
      const house = put(enemy, t, 0, 0)
      rail.onCollide(house, house.getPosition(), new Coord3D(1, 0, 0))
      const lives = !house.isEffectivelyDead()
      for (const o of things()) if (near(o, 0, 0) < 200) G.TheGameLogic!.destroyObject(o)
      run(2)
      return lives
    })
    return { fault: survivors.some(t => kindOf(t, K.KINDOF_FS_SUPPLY_CENTER)), right: survivors.length < buildings.size / 2, says: `${survivors.length} of ${buildings.size} kinds of buildings hold a train` }
  },
  emptyCarCharge() {
    const types = [P.SPECIAL_REMOTE_CHARGES, P.SPECIAL_TIMED_CHARGES, P.SPECIAL_TANKHUNTER_TNT_ATTACK], ofCharge = (o: Thing): P | undefined => types.find(type => o.findSpecialAbilityUpdate(type))
    let lost = 0, laid = 0, entered = 0, kinds = 0
    for (const t of units.keys()) {
      if (!kindOf(t, K.KINDOF_INFANTRY)) continue
      const man = put(me, t, -60, 0), type = ofCharge(man)
      if (type !== undefined) {
        kinds++
        const car = put(enemy, tank(), 0, 0)
        car.setDisabled(D.DISABLED_UNMANNED)
        run(5)
        useOn(man, powerOf(man, type), car)
        run(400, () => !isThere(man) || car.testStatus(S.OBJECT_STATUS_BOOBY_TRAPPED) || healthOf(car) === 0 || [...things()].some(o => kindOf(o, K.KINDOF_MINE) && near(o, 0, 0) < 30))
        if (!isThere(man)) lost++
        else laid++
        if (isThere(car)) G.TheGameLogic!.destroyObject(car)
        const other = put(enemy, tank(), 0, 60), driver = put(me, t, -60, 60)
        other.setDisabled(D.DISABLED_UNMANNED)
        run(5)
        order(T.MSG_ENTER, driver, id(null), id(other))
        if (run(400, () => !other.isDisabledByType(D.DISABLED_UNMANNED))) entered++
        for (const o of [other, driver]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      }
      if (isThere(man)) G.TheGameLogic!.destroyObject(man)
      run(3)
    }
    return { fault: lost > 0, right: kinds > 0 && laid + lost === kinds && entered > 0, says: `${lost} of ${kinds} kinds of soldiers got into the empty car on which they had laid a charge, ${entered} do so when told` }
  },
  formation() {
    /** How far somebody is from where he should stand after the move, at the most */
    const spread = (kinds: ThingTemplate[], go: (all: Thing[]) => void): number => {
      const all = kinds.map((kind, i) => put(me, kind, -100 + 60 * (i % 2), 60 * i - 60)), offset = (o: Thing): [number, number] => [o.getPosition()!.x - all[0]!.getPosition()!.x, o.getPosition()!.y - all[0]!.getPosition()!.y]
      run(5)
      order(T.MSG_CREATE_FORMATION, all)
      run(2)
      const before = all.map(offset)
      go(all)
      run(1500, () => now() % 30 === 0 && all.every(o => o.getAI()!.isIdle()))
      const worst = max(...all.map((o, i) => hypot(offset(o)[0] - before[i]![0], offset(o)[1] - before[i]![1])))
      for (const o of all) G.TheGameLogic!.destroyObject(o)
      run(5)
      return worst
    }
    const move = (all: Thing[]): void => order(T.MSG_DO_MOVETO, all, at(spot(200, 50)))
    const along = (all: Thing[]): void => { for (const place of [spot(100, 0), spot(200, 100)]) order(T.MSG_ADD_WAYPOINT, all, at(place)) }
    const plain = spread([tank(), tank(), tank()], move), ways = spread([tank(), tank(), tank()], along), flying = spread([tank(), tank(), copter()], move)
    return { fault: max(ways, flying) > 20, right: plain < 20, says: `out of place by ${ways.toFixed(0)} after waypoints and by ${flying.toFixed(0)} with a helicopter` }
  },
  spiedLater() {
    const spy = put(me, building(t => has(t, 'SpyVisionUpdate')), -200, 0).getBehaviorModules().find(m => m.getSpyVisionUpdate())!.getSpyVisionUpdate()!, house = building(t => kindOf(t, K.KINDOF_COMMANDCENTER))
    const isSeen = (o: Thing): boolean => (o.m_visionSpiedMask & 1 << me.getPlayerIndex()) !== 0
    const old = put(enemy, house, 200, -150)
    spy.activateSpyVision(0)
    run(3)
    const late = put(enemy, house, 200, 150)
    run(3)
    const isLateSeen = isSeen(late), isOldSeen = isSeen(old)
    spy.doActivationWork(me, false)
    return { fault: !isLateSeen, right: isOldSeen && !isSeen(old) && !isSeen(late), says: isLateSeen ? 'a command center that is built later is seen too' : 'a command center that is built later is not seen' }
  },
  suicides() {
    /** The place of a weapon with which a car blows itself up, when it has others too */
    const slotOf = (t: ThingTemplate): number => max(...t.m_weaponTemplateSets.map(set => [1, 2].find(slot => set.getNth(slot as 1 | 2)?.getDamageDealtAtSelfPosition() && set.getNth(0) !== null) ?? -1))
    const silent: number[] = [], waits: number[] = []
    let loud = 0
    for (const kind of units.keys()) {
      if (!kindOf(kind, K.KINDOF_VEHICLE) || kindOf(kind, K.KINDOF_AIRCRAFT)) continue
      const car = put(me, kind, 0, 0), slot = slotOf(car.getTemplate()!) // Some kinds stand for several others, and one of those is made.
      if (slot < 0) {
        G.TheGameLogic!.destroyObject(car)
        continue
      }
      for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) if (car.affectedByUpgrade(upgrade)) me.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
      car.updateUpgradeModules()
      const victim = strong(still(put(enemy, tank(), 25, 0))), health = healthOf(victim)
      run(20)
      order(T.MSG_DO_FORCE_ATTACK_GROUND, car, at(spot(-90, 0)))
      run(70)
      if (!isThere(car)) continue
      const from = now()
      order(T.MSG_DO_WEAPON, car, int(slot), int(1))
      run(200, () => !isThere(car) || car.isEffectivelyDead())
      if (healthOf(victim) < health) loud++
      else silent.push(1)
      waits.push(now() - from)
      for (const o of things()) if (near(o, 0, 0) < 200) G.TheGameLogic!.destroyObject(o)
      run(3)
    }
    return { fault: silent.length > 0 || max(...waits) > 10, right: loud > 0, says: `${silent.length} of ${silent.length + loud} kinds of vehicles go without a bang, and it takes ${max(...waits)} frames at the most` }
  },
  flamesOnSlopes() {
    const kind = unit(t => kindOf(t, K.KINDOF_VEHICLE) && weaponsOf(t).some(weapon => weapon.m_damageType === DamageType.DAMAGE_FLAME && weapon.m_projectileName !== '')), reach = 65
    /** Two free places so far from each other, the other one so much lower */
    const pairs = [-30, -38, -44].map(height => slope(reach, height, 3)), house = first(templates(), t => has(t, 'GarrisonContain') && kindOf(t, K.KINDOF_STRUCTURE) && !kindOf(t, K.KINDOF_GARRISONABLE_UNTIL_DESTROYED) && t.getTemplateGeometryInfo().getMaxHeightAbovePosition() < 13 && t.getTemplateGeometryInfo().getMajorRadius() > 8 && t.getTemplateGeometryInfo().getMajorRadius() < 20)
    const clears = ([low, high]: [Coord3D, Coord3D]): boolean => {
      const shelter = strong(put(enemy, house, high.x - x, high.y - y)), men = [0, 1].map(i => put(enemy, infantry(), high.x - x + 30, high.y - y + 8 * i))
      run(3)
      for (const man of men) shelter.getContain()!.addToContain(man)
      run(3)
      const gun = strong(put(me, kind, low.x - x, low.y - y, Math.atan2(high.y - low.y, high.x - low.x)))
      attack(gun, shelter)
      const isEmpty = run(300, () => shelter.getContain()!.getContainCount() === 0)
      for (const o of [shelter, gun, ...men]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(5)
      return isEmpty
    }
    const flat = clears([spot(0, 0), spot(reach, 0)]), cleared = pairs.filter(clears).length
    return { fault: cleared < pairs.length, right: flat, says: `cleared of its men is a house on the flat, and ${cleared} of ${pairs.length} on slopes` }
  },
  dropsOnHills() {
    const zone = building(t => has(t, 'OCLUpdate') && kindOf(t, K.KINDOF_FS_SUPPLY_DROPZONE)), full = ((): number => {
      const before = me.getMoney()!.countMoney(), house = put(me, zone, 0, 0)
      drop(house, spot(0, 0))
      G.TheGameLogic!.destroyObject(house)
      return me.getMoney()!.countMoney() - before
    })()
    let money = 0
    const heights = [30, 38, 46, 54]
    for (const height of heights) {
      const before = me.getMoney()!.countMoney(), [, top] = slope(130, height, 4), house = put(me, zone, top.x - x, top.y - y)
      drop(house, top)
      G.TheGameLogic!.destroyObject(house)
      run(5)
      money += me.getMoney()!.countMoney() - before
    }
    return { fault: money < 0.9 * full * heights.length, right: full > 0, says: `${money} of ${full * heights.length} comes down on hills` }
  },
  planesAtTheGround() {
    const jet = unit(t => has(t, 'JetAIUpdate') && weaponsOf(t).some(weapon => weapon.m_reloadType === 2 && weapon.m_clipSize >= 4 && weapon.m_minimumAttackRange > 0 && isAgainst(weapon, Anti.WEAPON_ANTI_GROUND)) && !kindOf(t, K.KINDOF_PRODUCED_AT_HELIPAD) && t.getPrereqCount() <= 1)
    const field = units.get(jet)!, largest = [...buildings.keys()].reduce((a, b) => (b.getTemplateGeometryInfo().getBoundingSphereRadius() > a.getTemplateGeometryInfo().getBoundingSphereRadius() ? b : a))
    /** Frames from its first missile to its last one */
    const volley = (isGround: boolean): number => {
      const home = put(me, field, -300, -300), victim = strong(put(enemy, largest, 300, 100))
      const plane = G.TheThingFactory!.newObject(jet, me.getDefaultTeam())!, doors = home.getObjectExitInterface()!
      doors.exitObjectViaDoor(plane, doors.reserveDoorForExit(jet, plane))
      plane.setProducer(home)
      run(200, () => !plane.isAboveTerrain() && plane.getAI()!.isIdle())
      const weapon = plane.getWeaponInWeaponSlot(0)!, all = weapon.getRemainingAmmo()
      if (isGround) order(T.MSG_DO_FORCE_ATTACK_GROUND, plane, at(spot(300, 100)))
      else attack(plane, victim)
      run(1500, () => weapon.getRemainingAmmo() < all)
      const from = now()
      const isDone = run(1500, () => weapon.getRemainingAmmo() === 0)
      for (const o of [home, victim, plane]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(10)
      return isDone ? now() - from : Infinity
    }
    const ground = volley(true), building = volley(false)
    return { fault: building > 60, right: ground < 1500 && building < 1500, says: `from the first missile to the last one ${ground} frames at the ground, ${building} at a large building` }
  },
  carBomb() {
    const kind = first(templates(), t => kindOf(t, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_BOAT) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.m_weaponTemplateSets.some(set => set.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB))), distances = [0, 150, 200, 300, 450]
    const bomber = unit(t => has(t, 'ConvertToCarBombCrateCollide')), others = [...Array(G.ThePlayerList!.getPlayerCount()).keys()].map(i => G.ThePlayerList!.getNthPlayer(i)!).find(player => player !== me && player !== enemy && player !== G.ThePlayerList!.getNeutralPlayer())!
    const left = distances.filter(distance => {
      const car = put(others, kind, 0, 0), man = put(me, bomber, -30, 0), victim = strong(put(me, tank(), 60, 0))
      run(5)
      order(T.MSG_ENTER, man, id(null), id(car))
      run(200, () => car.getControllingPlayer() === me)
      order(T.MSG_DO_FORCE_ATTACK_OBJECT, car, id(victim))
      order(T.MSG_DO_MOVETO, victim, at(spot(60 + distance, 0)))
      const goesOff = run(1500, () => !isThere(car) || car.isEffectivelyDead())
      for (const o of [car, man, victim]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(3)
      return !goesOff
    })
    return { fault: left.length > 0, right: !left.includes(0), says: `${left.length} of ${distances.length} car bombs stand there and never go off` }
  },
  repairedTogether() {
    const ship = unit(t => has(t, 'ChinookAIUpdate')), field = put(me, units.get(unit(t => has(t, 'JetAIUpdate')))!, 0, 0), all = Array.from({ length: 8 }, (_, i) => put(me, ship, 300 + 30 * i, 0))
    run(60)
    for (const o of all) wound(o, healthOf(o) / 2)
    run(2)
    order(T.MSG_GET_REPAIRED, all, id(field))
    run(2500, () => now() % 30 === 0 && all.every(o => healthOf(o) >= o.getBodyModule()!.getMaxHealth()))
    const hurt = all.filter(o => healthOf(o) < o.getBodyModule()!.getMaxHealth()).length
    return { fault: hurt > 0, right: hurt < all.length / 2, says: `${hurt} of ${all.length} helicopters fly off unrepaired` }
  },
  /** Men in a car in a helicopter that is shot, and men in a bunker on a tank that is shot */
  insideAnother() {
    const isBunker = (t: ThingTemplate): boolean => kindOf(t, K.KINDOF_PORTABLE_STRUCTURE) && has(t, 'TransportContain')
    const copter = unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_TRANSPORT) && has(t, 'TransportContain')), car = unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_TRANSPORT) && !kindOf(t, K.KINDOF_AIRCRAFT) && has(t, 'TransportContain') && partOf<TransportContainModuleData>(t, 'TransportContain')!.m_slotCapacity >= 5)
    const live = (carried: ThingTemplate, by: Thing): number => {
      const inner = put(me, carried, -60, 0), men = [0, 1].map(i => put(me, infantry(), -60, 40 + 10 * i))
      run(3)
      for (const man of men) inner.getContain()!.addToContain(man)
      by.getContain()!.addToContain(inner)
      run(60)
      by.kill()
      run(300)
      const count = men.filter(man => isThere(man) && !man.isEffectivelyDead()).length
      for (const o of [by, inner, ...men]) if (isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(5)
      return count
    }
    const inTheAir = live(car, put(me, copter, 0, 0)), onATank = live(first(templates(), isBunker), put(me, unit(t => has(t, 'OverlordContain')), 0, 0))
    return { fault: inTheAir > 0, right: onATank === 2, says: `${inTheAir} of 2 live on who sat in a car in a helicopter, ${onATank} of 2 from the bunker on a tank` }
  },
  sisterPower() {
    const [own, other, type] = ofASisterCenter(me.getSide())!, science = scienceOf(own, type)
    me.addScience(science)
    const home = put(me, own, -200, 0), captured = put(enemy, other, 200, 0)
    captured.setTeam(me.getDefaultTeam()!)
    run(10)
    const atRest = me.findMostReadyShortcutSpecialPowerOfType(type)
    powerOf(home, type).startPowerRecharge()
    run(10)
    const source = me.findMostReadyShortcutSpecialPowerOfType(type)
    return { fault: source === captured, right: atRest !== captured && source !== null, says: source === captured ? 'while his own power is loaded the button asks the captured building, which may not use its own' : 'the button asks the building that may use its power' }
  },
}

/** What a power of this type needs in this building */
const scienceOf = (house: ThingTemplate, type: P): number => {
  for (const { second } of house.getBehaviorModuleInfo().m_info) {
    const power = (second as { m_specialPowerTemplate?: { getSpecialPowerType(): P; getRequiredScience(): number } }).m_specialPowerTemplate
    if (power?.getSpecialPowerType() === type) return power.getRequiredScience()
  }
  return -1
}
/** The command center of this side and one of another side whose power is of the same type and needs another promotion */
function ofASisterCenter(side: string): [own: ThingTemplate, other: ThingTemplate, type: P] | null {
  const centers = [...buildings.keys()].filter(t => kindOf(t, K.KINDOF_COMMANDCENTER))
  for (const own of centers) for (const other of centers) if (own.getDefaultOwningSide() === side && other !== own) for (const type of Object.values(P)) {
    const [a, b] = [scienceOf(own, type), scienceOf(other, type)]
    if (a > 0 && b > 0 && a !== b) return [own, other, type]
  }
  return null
}
/** What the drop zone gets, from the west */
function drop(house: Thing, target: Coord3D): void {
  const ocl = partOf<ModuleData & { m_ocl: ObjectCreationList }>(house.getTemplate()!, 'OCLUpdate')!.m_ocl
  ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl, house, new Coord3D(20, target.y, 0), target, 0)
  run(2000)
}

/** The side that somebody has in a scene, where it is not the first */
export const sides: Record<string, (side: PlayerTemplate) => boolean> = {
  saboteur: side => side.getIntrinsicSciences().includes(partOf<ModuleData & { m_pickupScience: number }>(first(templates(), t => has(t, 'SalvageCrateCollide')), 'SalvageCrateCollide')!.m_pickupScience),
  sisterFactory: side => ofASister(side.getSide()) !== undefined,
  sisterPower: side => ofASisterCenter(side.getSide()) !== null,
}
