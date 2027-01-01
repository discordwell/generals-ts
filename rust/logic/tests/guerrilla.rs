//! Who fights out of tunnels and out of hiding.

#![cfg(not(target_family = "wasm"))]

mod field;
use ai::{AIUpdateInterfaceMembers, AIUpdateInterfaceMood};
use damage::ObjectDamage;
use enums::*;
use field::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;

const THINGS: &str = "
AIData
  AttackUsesLineOfSight = Yes
End
GameData
  MaxTunnelCapacity = 10
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 20
  TurnRate = 500
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 1
  AttackRange = 175
  AcceptableAimDelta = 5
  DelayBetweenShots = 500
End
Object Man
  KindOf = INFANTRY SELECTABLE CAN_ATTACK ATTACK_NEEDS_LINE_OF_SIGHT
  VisionRange = 200
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryMinorRadius = 7
  GeometryHeight = 12
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Locomotor = SET_NORMAL Feet
End
Object Rebel
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryHeight = 12
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
    AutoAcquireEnemiesWhenIdle = Yes
    MoodAttackCheckRate = 250
  End
  Behavior = StealthUpdate ModuleTag_04
    StealthDelay = 2500
    StealthForbiddenConditions = ATTACKING
    InnateStealth = Yes
  End
  Locomotor = SET_NORMAL Feet
End
Object Target
  KindOf = VEHICLE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 5000
    InitialHealth = 5000
  End
End
Object Tunnel
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 25
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = TunnelContain ModuleTag_02
    TimeForFullHeal = 5000
  End
End
";

/// What has just been put there has no zones yet: whoever is sent into it gets in all the same, from every side, from near by and from far away, and does not stop a step before it.
#[test]
fn a_man_gets_into_what_has_just_been_put_there() {
    for (game, far) in GAMES.into_iter().flat_map(|game| [(game, 120.0), (game, 700.0)]) {
        let mut f = field(game, THINGS);
        paths::newMap(&mut f.w);
        logic::update(&mut f.w);
        let tunnel = f.put(b"Tunnel", 1, 1000.0, 1000.0);
        f.w.now(tunnel, |w| Pathfinder_addObjectToPathfindMap(w, tunnel));
        let men = [0, 1, 2, 3, 4, 5, 6, 7].map(|side| {
            let angle = 0.1 + side as Real * 0.785;
            f.put(b"Man", 1, 1000.0 + far * Cos(angle), 1000.0 + far * Sin(angle))
        });
        logic::update(&mut f.w);
        f.w.now(tunnel, |w| AIGroup_groupEnter(w, &men, tunnel, CommandSourceType::CMD_FROM_PLAYER));
        f.until(10 + far as i32 / 15, "all are in", |w| men.iter().all(|man| w[*man].m_containedBy == Some(tunnel)))
    }
}

/// Those who come out of a new tunnel have the same goal, and make room for each other beside it. None of them comes to a stand in its wall, from where he would see nobody, and no two on the same spot.
#[test]
fn who_settles_down_beside_a_tunnel_stands_in_the_open() {
    for game in [(FAST, 30, 3), (FAST, 60, 8)] {
        for side in 0..8 {
            let mut f = field(game, THINGS);
            paths::newMap(&mut f.w);
            let tunnel = f.put(b"Tunnel", 1, 600.0, 600.0);
            f.w.now(tunnel, |w| Pathfinder_addObjectToPathfindMap(w, tunnel));
            let (x, y) = (Cos(side as Real * 0.785), Sin(side as Real * 0.785));
            let men = [0.0, 1.0].map(|n| f.put(b"Man", 1, 600.0 + 100.0 * x + n, 600.0 + 100.0 * y));
            (0..f.steps).for_each(|_| logic::update(&mut f.w));
            let goal = Coord3D { x: 600.0 + 40.0 * x, y: 600.0 + 40.0 * y, z: 0.0 };
            for man in men {
                f.w.now(man, |w| {
                    let ai = w.mine(w[man].m_ai.unwrap());
                    AIUpdateInterface::aiMoveToPosition(w, ai, &goal, CommandSourceType::CMD_FROM_AI)
                })
            }
            (0..12 * f.steps).for_each(|_| logic::update(&mut f.w));
            let [one, other] = men.map(|man| *f.w[man].getPosition());
            assert!((one - other).length() > 7.0, "{game:?}, side {side}: {one:?} and {other:?}");
            for pos in [one, other] {
                let cell = f.w.ask(|w| Pathfinder_getCellType(w, PathfindLayerEnum::LAYER_GROUND, &pos));
                assert!(cell != Some(PathfindCell_CellType::CELL_OBSTACLE), "{game:?}, side {side}: {pos:?} is in the wall")
            }
        }
    }
}

/// Who is told to stop holds his fire until he can hide again, and then he stays hidden.
#[test]
fn who_is_told_to_stop_hides_and_does_not_go_on_shooting() {
    const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
    for game in GAMES {
        let mut f = field(game, THINGS);
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let rebel = f.put(b"Rebel", 1, 600.0, 600.0);
        let target = f.put(b"Target", 2, 700.0, 600.0);
        logic::update(&mut f.w);
        f.w.now(rebel, |w| AIGroup_groupAttackObject(w, &[rebel], target, NO_MAX_SHOTS_LIMIT, PLAYER));
        f.until(5, "he attacks", |w| w[rebel].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING));
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        let is = |f: &Field, status| f.w[rebel].testStatus(status);
        assert!(!is(&f, ObjectStatusTypes::OBJECT_STATUS_STEALTHED), "{game:?}: he is seen");
        f.w.now(rebel, |w| AIGroup_groupIdle(w, &[rebel], PLAYER));
        for _ in 0..8 * f.steps {
            logic::update(&mut f.w);
            assert!(!is(&f, ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING), "{game:?}")
        }
        assert!(is(&f, ObjectStatusTypes::OBJECT_STATUS_STEALTHED), "{game:?}")
    }
}

/// How far and how long who guards pursues somebody. Its End is left to whoever says more.
const GUARDS: &str = "
AIData
  GuardChaseUnitsDuration = 10000
  GuardInnerModifierAI = 1
  GuardOuterModifierAI = 1
  GuardInnerModifierHuman = 1
  GuardOuterModifierHuman = 1
";

/// Who strikes back for a friend looks out for others on his way: the original does not count him as attacking.
#[test]
fn who_strikes_back_does_not_count_as_attacking() {
    for (game, command, counts) in
        GAMES.into_iter().flat_map(|game| [(game, AICommandType::AICMD_GUARD_RETALIATE, false), (game, AICommandType::AICMD_ATTACK_OBJECT, true)])
    {
        let mut f = field(game, &format!("{THINGS}{GUARDS}End\n"));
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let man = f.put(b"Man", 1, 600.0, 600.0);
        let target = f.put(b"Target", 2, 700.0, 600.0);
        logic::update(&mut f.w);
        let m_pos = *f.w[man].getPosition();
        let order =
            AICommandParms { m_obj: Some(target), m_pos, m_intValue: NO_MAX_SHOTS_LIMIT, ..AICommandParms::new(command, CommandSourceType::CMD_FROM_AI) };
        f.w.now(man, |w| {
            let ai = w.mine(w[man].m_ai.unwrap());
            AIInterface::aiDoCommand(w, ai, &order)
        });
        f.until(5, "he shoots", |w| w[Object::getActiveBody(w, target).unwrap()].m_currentHealth < 5000.0);
        let says = f.w.now(man, |w| AIUpdateInterface::isAttacking(w, w.mine(w[man].m_ai.unwrap())));
        assert_eq!(says, counts, "{game:?} {}", command.0)
    }
}

/// A gun that has to be unfolded strikes back at who has hit it, and goes home folded up when that one is gone. There it took itself for a guard, and unfolded once more.
#[test]
fn a_gun_that_has_struck_back_stays_folded() {
    let man = &THINGS[THINGS.find("Object Man").unwrap()..THINGS.find("Object Rebel").unwrap()];
    let gun = man
        .replace("Object Man", "Object BigGun")
        .replace("= AIUpdateInterface", "= DeployStyleAIUpdate")
        .replace("ModuleTag_03\n", "ModuleTag_03\n    UnpackTime = 1000\n    PackTime = 1000\n");
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{gun}{GUARDS}  GuardEnemyScanRate = 500\n  GuardEnemyReturnScanRate = 1000\nEnd\n"));
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (gun, target) = (f.put(b"BigGun", 1, 600.0, 600.0), f.put(b"Target", 2, 700.0, 600.0));
        logic::update(&mut f.w);
        let back = AICommandParms::new(AICommandType::AICMD_GUARD_RETALIATE, CommandSourceType::CMD_FROM_AI);
        let m_pos = Coord3D { x: 560.0, ..*f.w[gun].getPosition() };
        let order = AICommandParms { m_obj: Some(target), m_pos, m_intValue: NO_MAX_SHOTS_LIMIT, ..back };
        f.w.now(gun, |w| {
            let ai = w.mine(w[gun].m_ai.unwrap());
            AIInterface::aiDoCommand(w, ai, &order)
        });
        f.until(5, "it shoots", |w| w[Object::getActiveBody(w, target).unwrap()].m_currentHealth < 5000.0);
        f.w.now(target, |w| TheGameLogic_destroyObject(w, target));
        f.until(15, "it is idle", |w| w[w[gun].m_ai.unwrap()].isInState(AIStateType::AI_IDLE));
        let isUnfolded = [ModelConditionFlagType::MODELCONDITION_UNPACKING, ModelConditionFlagType::MODELCONDITION_DEPLOYED]
            .map(|seen| f.w[gun].m_modelCondition.test(seen));
        assert_eq!(isUnfolded, [false; 2], "{game:?}")
    }
}

/// Who has been shot does not count among his player's units, though he still lies there: scripts that ask how many there are look again at once, and not when he has sunk into the ground.
#[test]
fn scripts_count_anew_when_somebody_falls() {
    let mortal = "
Object Mortal
  KindOf = INFANTRY SELECTABLE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = SlowDeathBehavior ModuleTag_04
    ProbabilityModifier = 10
    DestructionDelay = 9000
  End
  Locomotor = SET_NORMAL Feet
End
";
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{mortal}"));
        let man = f.put(b"Mortal", 1, 600.0, 600.0);
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        let changed = |w: &W| w.the::<scripts::ScriptEngine>().m_frameObjectCountChanged;
        let (before, number) = (f.w.ask(|w| changed(w)), f.w.number(man));
        f.w.now(man, |w| Object_kill(w, man));
        f.until(1, "the scripts know it", |w| changed(w) > before);
        assert!(f.w.find::<Object>(number).is_some(), "{game:?}: he still lies there")
    }
}

/// Who attacks a tunnel and hides from those who guard it has shaken them off: when he is seen again he is nobody whom they are after.
#[test]
fn whoever_hides_from_the_guards_of_a_tunnel_has_shaken_them_off() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        f.put(b"Tunnel", 1, 1000.0, 1000.0);
        let (man, target) = (f.put(b"Man", 1, 1060.0, 1000.0), f.put(b"Target", 2, 2000.0, 2000.0));
        logic::update(&mut f.w);
        let player = f.w.ask(|w| Object::getControllingPlayer(w, man).unwrap());
        let isSought = |f: &mut Field| f.w.now(man, |w| TunnelTracker_getCurNemesis(w, player)) == Some(target);
        let hides = |f: &mut Field, hides| f.w.now(target, |w| w[target].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, hides));
        f.w.now(man, |w| TunnelTracker_updateNemesis(w, player, target));
        hides(&mut f, true);
        assert!(!isSought(&mut f), "{game:?}");
        hides(&mut f, false);
        assert!(isSought(&mut f), "{game:?}: nobody has looked for him in the meantime");
        hides(&mut f, true);
        let order = AICommandParms {
            m_intValue: GuardMode::GUARDMODE_NORMAL.0,
            ..AICommandParms::new(AICommandType::AICMD_GUARD_TUNNEL_NETWORK, CommandSourceType::CMD_FROM_PLAYER)
        };
        f.w.now(man, |w| {
            let mut w = w.be(man);
            let ai = w.mine(w[man].m_ai.unwrap());
            AIInterface::aiDoCommand(&mut w, ai, &order)
        });
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        hides(&mut f, false);
        assert!(!isSought(&mut f), "{game:?}")
    }
}

/// Whoever strikes a guard of the tunnels is the enemy of all guards for four seconds, and no longer while that one shoots back.
#[test]
fn guards_are_after_an_aggressor_for_four_seconds() {
    for game in GAMES {
        let mut f = field(game, &THINGS.replace("AIData", "AIData\n  GuardChaseUnitsDuration = 20000"));
        let players = f.w.the_mut::<PlayerList>();
        players.setPlayerRelationship(1, 2, Relationship::ENEMIES);
        players.setPlayerRelationship(2, 1, Relationship::ENEMIES);
        f.put(b"Tunnel", 1, 1000.0, 1000.0);
        let (man, target) = (f.put(b"Man", 1, 1400.0, 1000.0), f.put(b"Target", 2, 1500.0, 1000.0));
        logic::update(&mut f.w);
        let player = f.w.ask(|w| Object::getControllingPlayer(w, man).unwrap());
        let order = AICommandParms {
            m_intValue: GuardMode::GUARDMODE_NORMAL.0,
            ..AICommandParms::new(AICommandType::AICMD_GUARD_TUNNEL_NETWORK, CommandSourceType::CMD_FROM_PLAYER)
        };
        f.w.now(man, |w| ai::groupDo(w, &[man], &order));
        logic::update(&mut f.w);
        let in_ = DamageInfoInput { m_sourceID: f.w.ask(|w| w.getID(target)), m_amount: 1.0, ..Default::default() };
        f.w.now(man, |w| Object::attemptDamage(w, man, &mut DamageInfo { in_, ..Default::default() }));
        let isSought = |w: &W| TunnelTracker_getCurNemesis(w, player) == Some(target);
        f.until(1, "they are after him", isSought);
        let health = |f: &mut Field| f.w.ask(|w| w[Object::getActiveBody(w, target).unwrap()].m_currentHealth);
        f.until(5, "they have let him go", |w| !isSought(w));
        let before = health(&mut f);
        (0..2 * f.steps).for_each(|_| logic::update(&mut f.w));
        assert!(health(&mut f) < before, "{game:?}: he still shoots back")
    }
}

/// The original looks for what touches in cells, and something round that is smaller than a cell lies in one only: a bike with a bomb that is two cells from the middle of a hole drives on, although it is in it, and goes off a step later. By the rules Optimized it is there when it is there.
#[test]
fn a_bike_with_a_bomb_touches_a_hole_by_cells_in_the_original() {
    const SHAPES: &str = "
Object Bike
  Geometry = BOX
  GeometryMajorRadius = 11
  GeometryMinorRadius = 2.5
  GeometryHeight = 7.5
  GeometryIsSmall = Yes
End
Object Hole
  Geometry = CYLINDER
  GeometryMajorRadius = 36
  GeometryHeight = 10
End
";
    for game in GAMES {
        let mut f = field(game, SHAPES);
        let mut touches = |y: i32| {
            let (bike, hole) = (f.put(b"Bike", 1, 989.6, y as Real + 45.0), f.put(b"Hole", 2, 1000.0, y as Real));
            // A circle is taken for a square where it meets a box, and this one stands on its corner.
            f.w.now(hole, |w| setOrientation(w, -std::f32::consts::FRAC_PI_4));
            logic::update(&mut f.w);
            let is = f.w.ask(|w| PartitionManager_doesCollide(w, bike, hole));
            [bike, hole].into_iter().for_each(|it| f.w.now(it, |w| TheGameLogic_destroyObject(w, it)));
            is
        };
        let count = (1000..1040).filter(|y| touches(*y)).count();
        assert!(if game.0 == world::Order::Exact { 0 < count && count < 40 } else { count == 40 }, "{game:?}: {count} of 40")
    }
}
