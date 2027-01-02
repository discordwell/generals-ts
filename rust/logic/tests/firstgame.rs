//! Where the first game has other rules. Which game runs is the same for all threads of a program, so its tests are a program of their own.

mod field;
#[path = "field/toshoot.rs"]
mod toshoot;

use ai::AIUpdateInterfaceMood;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;
use powers::SpyVisionUpdate;
use scripts::{Begin, Condition, Parameter, Script, ScriptAction, ScriptEngine, ScriptList};
use std::sync::Arc;
use threads::Threads;
use weapons::{ObjectWeapons, isPossible};
use world::{Order, W};

/// A building that spies goes on with it when it has been disabled for a moment. Only Zero Hour has somebody who listens to that.
#[test]
fn who_is_disabled_spies_on_in_the_first_game() {
    RTS::setGenerals(true);
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        INI::new(b"Object Ear\n Behavior = SpyVisionUpdate ModuleTag_01\n End\nEnd\n", b"test", INILoadType::INI_LOAD_OVERWRITE, None)
            .load(&mut rules, theTypeTable)
            .unwrap();
        rules.resolveAllNames();
        let ear = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Ear").unwrap());
        let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(1)));
        w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let enemy = w.the::<PlayerList>().getNthPlayer(2);
        let ear = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let ear = TheThingFactory_newObject(w, ear, team);
            let spies = Object::findModule::<SpyVisionUpdate>(w, ear).unwrap();
            SpyVisionUpdate::activateSpyVision(w, spies, 90);
            ear
        });
        let isSpied = |w: &world::World| w[enemy].m_visionSpiedMask.has(1);
        assert!(isSpied(&w));
        (0..10).for_each(|_| logic::update(&mut w));
        let until = w.frame + 10;
        w.now(ear, |w| Object_setDisabledUntil(w, ear, DisabledType::DISABLED_EMP, until));
        (0..40).for_each(|_| {
            assert!(isSpied(&w), "{order:?}: frame {}", w.frame);
            logic::update(&mut w)
        });
        (0..60).for_each(|_| logic::update(&mut w));
        assert!(!isSpied(&w), "{order:?}: its three seconds are over")
    }
}

/// A plane of a mission that has the power itself flies with its own bomb to the place that a script says. In Zero Hour another plane comes from the edge of the map, and so it was here in the first game too.
#[test]
fn a_plane_with_a_power_carries_the_bomb_itself() {
    const THINGS: &[u8] = b"
SpecialPower Strike
  Enum = SPECIAL_DAISY_CUTTER
  ReloadTime = 1000
End
Locomotor Wings
  Surfaces = AIR
  Speed = 150
  Acceleration = 150
  TurnRate = 60
  Appearance = WINGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
End
ObjectCreationList Bombs
  DeliverPayload
    Transport = Plane
    Payload = Bomb 1
  End
End
Object Bomb
  KindOf = PROJECTILE
  TransportSlotCount = 1
End
Object Plane
  KindOf = VEHICLE AIRCRAFT TRANSPORT
  Behavior = PhysicsBehavior ModuleTag_01
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_02
    Slots = 10
    AllowInsideKindOf = PROJECTILE
  End
  Behavior = DeliverPayloadAIUpdate ModuleTag_03
  End
  Behavior = OCLSpecialPower ModuleTag_04
    SpecialPowerTemplate = Strike
    OCL = Bombs
    CreateLocation = USE_OWNER_OBJECT
  End
  Locomotor = SET_NORMAL Wings
End
";
    RTS::setGenerals(true);
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        let mut text = THINGS.to_vec();
        INI::ready(&mut text);
        INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let find = |name: &[u8]| rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let plane = find(b"Plane");
        let power = rules.TheSpecialPowerStore.iter().next().unwrap().0;
        let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(1)));
        let there = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let it = TheThingFactory_newObject(w, plane, team);
            Object_doSpecialPowerAtLocation(w, it, power, &Coord3D { x: 800.0, y: 0.0, z: 0.0 }, 0.0, 0, true);
            let (planes, bombs): (Vec<_>, Vec<_>) = allObjects(w).partition(|it| w[*it].m_template == plane);
            (planes == [it], bombs.iter().map(|bomb| w[*bomb].m_containedBy == Some(it)).collect::<Vec<_>>())
        });
        assert_eq!(there, (true, vec![true]), "{order:?}")
    }
}

/// The gun of the first game keeps the last order of its player itself: it unfolds, and gives it to itself once more, and folds up for the next one. And since it may be about that at any time, no script ever finds it idle again.
#[test]
fn a_gun_that_unfolds_keeps_its_order() {
    const THINGS: &str = "
Locomotor Wheels
  Surfaces = GROUND
  Speed = 30
  TurnRate = 180
  Acceleration = 300
  Braking = 300
  Appearance = TREADS
  StickToGround = Yes
End
Weapon Cannon
  PrimaryDamage = 10
  AttackRange = 200
  AcceptableAimDelta = 180
  DelayBetweenShots = 500
End
Object Gun
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  VisionRange = 300
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Cannon
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = DeployStyleAIUpdate ModuleTag_03
    UnpackTime = 1000
    PackTime = 1000
  End
  Locomotor = SET_NORMAL Wheels
End
Object Target
  KindOf = VEHICLE SELECTABLE
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
";
    const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
    RTS::setGenerals(true);
    for game in field::GAMES {
        let mut f = field::field(game, THINGS);
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (gun, target) = (f.put(b"Gun", 1, 600.0, 600.0), f.put(b"Target", 2, 900.0, 600.0));
        logic::update(&mut f.w);
        let isSeen = |w: &W, how: ModelConditionFlagType| w[gun].m_modelCondition.test(how);
        f.w.now(gun, |w| AIGroup_groupAttackObject(w, &[gun], target, NO_MAX_SHOTS_LIMIT, PLAYER));
        f.until(10, "it unfolds", |w| isSeen(w, ModelConditionFlagType::MODELCONDITION_UNPACKING));
        let place = *f.w[gun].getPosition();
        f.until(5, "it shoots", |w| w[Object::getActiveBody(w, target).unwrap()].m_currentHealth < 1000.0);
        assert!(f.w.ask(|w| isSeen(w, ModelConditionFlagType::MODELCONDITION_DEPLOYED)) && (*f.w[gun].getPosition() - place).length() < 5.0, "{game:?}");
        f.w.now(gun, |w| AIGroup_groupMoveToPosition(w, &[gun], &Coord3D { x: 600.0, y: 600.0, z: 0.0 }, false, PLAYER));
        f.until(2, "it folds up", |w| isSeen(w, ModelConditionFlagType::MODELCONDITION_PACKING));
        f.until(10, "it is there", |w| w[gun].getPosition().x < 610.0 && w[w[gun].m_ai.unwrap()].isInState(AIStateType::AI_IDLE));
        assert!(!f.w.ask(|w| AIInterface::isIdle(w, w[gun].m_ai.unwrap())), "{game:?}")
    }
}

/// A script that looks only each second finds out how many there are in its first look, and again when somebody comes or goes in the very frame in which it looks or the one before: a fault of the first game, which Zero Hour has mended, and Optimized with it.
#[test]
fn a_script_that_looks_seldom_misses_who_comes() {
    use Parameter_ParameterType as P;
    RTS::setGenerals(true);
    for (order, steps) in [(Order::Exact, 30), (Order::Fast(1), 30), (Order::Fast(1), 60)] {
        let mut rules = Rules::default();
        let thing = rules.TheThingFactory.put(
            rules.TheNameKeyGenerator.nameToKey(b"Thing"),
            ThingTemplate { m_nameString: "Thing".into(), ..Default::default() },
            false,
        );
        let mut w = logic::begin(order, 1, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
        let word = |kind, int: i32, string: &str| Parameter { m_string: string.into(), m_int: int, ..Parameter::new(kind, int) };
        let has = Condition {
            m_conditionType: Condition_ConditionType::PLAYER_HAS_OBJECT_COMPARISON,
            m_parms: vec![
                word(P::SIDE, 0, "one"),
                word(P::COMPARISON, 3, ""), // at least
                word(P::INT, 1, ""),
                word(P::OBJECT_TYPE, 0, "Thing"),
            ],
            ..Default::default()
        };
        let found = ScriptAction { m_actionType: ScriptAction_ScriptActionType::SET_FLAG, m_parms: vec![word(P::FLAG, 0, "found"), word(P::BOOLEAN, 1, "")] };
        let looks =
            Script { m_scriptName: "looks".into(), m_condition: vec![vec![has]], m_action: vec![found], m_delayEvaluationSeconds: 1, ..Default::default() };
        let list = ScriptList { m_firstScript: vec![looks], ..Default::default() };
        w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
        let isFound = |w: &world::World| w.the::<ScriptEngine>().m_flags.iter().any(|it| it.name == *"found" && it.value);
        let come = |w: &mut world::World| {
            w.now_nobody(|w| {
                let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
                TheThingFactory_newObject(w, thing, team);
            })
        };
        // Into the middle of a second, after the first look
        (0..5 * steps / 2).for_each(|_| logic::update(&mut w));
        come(&mut w);
        (0..3 * steps).for_each(|_| logic::update(&mut w));
        assert_eq!(isFound(&w), order != Order::Exact, "{order:?} at {steps}");
        (0..3 * steps).for_each(|_| {
            come(&mut w);
            logic::update(&mut w)
        });
        assert!(isFound(&w), "{order:?} at {steps}: who comes when it looks is")
    }
}

/// A bomb truck that seems to be the player's own is no target, unless he says so with the key for it. The first game has no status that says who is disguised, and there it could be told by that: whatever could be attacked was one.
#[test]
fn nobody_is_sent_against_a_truck_that_seems_to_be_his_own() {
    const THINGS: &str = "
Weapon Gun
  PrimaryDamage = 10
  AttackRange = 200
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
End
Object Truck
  KindOf = VEHICLE SELECTABLE DISGUISER
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = StealthUpdate ModuleTag_02
    DisguisesAsTeam = Yes
    InnateStealth = Yes
    DisguiseTransitionTime = 100
    DisguiseRevealTransitionTime = 100
  End
End
";
    RTS::setGenerals(true);
    for game in field::GAMES {
        let mut f = field::field(game, THINGS);
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (tank, own, truck) = (f.put(b"Tank", 1, 600.0, 600.0), f.put(b"Tank", 1, 600.0, 700.0), f.put(b"Truck", 2, 700.0, 600.0));
        logic::update(&mut f.w);
        let can = |f: &mut field::Field, how| {
            f.w.ask(|w| isPossible(Object::getAbleToAttackSpecificObject(w, tank, how, Some(truck), CommandSourceType::CMD_FROM_PLAYER)))
        };
        assert!(can(&mut f, AbleToAttackType::ATTACK_NEW_TARGET), "{game:?}: as it is");
        f.w.now(truck, |w| StealthUpdate_disguiseAsObject(w, truck, own));
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        assert!(f.w[truck].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED), "{game:?}");
        assert!(!can(&mut f, AbleToAttackType::ATTACK_NEW_TARGET) && can(&mut f, AbleToAttackType::ATTACK_NEW_TARGET_FORCED), "{game:?}: as one of his own")
    }
}

/// Whoever fights on his way is not attacking by the word of the first game, so he looks out for others though the files say that he does not while he attacks. In Zero Hour he is.
#[test]
fn who_fights_on_his_way_does_not_count_as_attacking() {
    const THINGS: &str = "
AIData
  GuardInnerModifierAI = 1
  GuardOuterModifierAI = 1
  AttackPriorityDistanceModifier = 100
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 20
  TurnRate = 500
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 1
  AttackRange = 200
End
Object Man
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  VisionRange = 300
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Locomotor = SET_NORMAL Feet
End
";
    RTS::setGenerals(true);
    for (game, command, counts) in
        field::GAMES.into_iter().flat_map(|game| [(game, AICommandType::AICMD_ATTACKMOVE_TO_POSITION, false), (game, AICommandType::AICMD_ATTACK_OBJECT, true)])
    {
        let mut f = field::field(game, THINGS);
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (man, target) = (f.put(b"Man", 1, 600.0, 600.0), f.put(b"Man", 2, 850.0, 600.0));
        let player = f.w.the::<PlayerList>().getNthPlayer(1);
        f.w[player].m_playerType = PlayerType::PLAYER_COMPUTER;
        logic::update(&mut f.w);
        let order = AICommandParms::new(command, CommandSourceType::CMD_FROM_AI);
        let m_pos = Coord3D { x: 900.0, y: 600.0, z: 0.0 };
        f.w.now(man, |w| {
            let ai = w.mine(w[man].m_ai.unwrap());
            AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(target), m_pos, m_intValue: NO_MAX_SHOTS_LIMIT, ..order })
        });
        f.until(10, "he shoots", |w| w[Object::getActiveBody(w, target).unwrap()].m_currentHealth < 1000.0);
        let says = f.w.now(man, |w| AIUpdateInterface::isAttacking(w, w.mine(w[man].m_ai.unwrap())));
        assert_eq!(says, counts, "{game:?} {}", command.0)
    }
}

/// A script lets a whole team press the button of an upgrade. Who only needs it for another weapon does not make it himself: the smithy does.
#[test]
fn who_only_needs_an_upgrade_does_not_make_it() {
    const THINGS: &str = "
Upgrade Sharper
  Type = PLAYER
  BuildTime = 3.0
  BuildCost = 100
End
CommandButton MakeSharper
  Command = PLAYER_UPGRADE
  Upgrade = Sharper
End
CommandButton TakeTheSharpOne
  Command = SWITCH_WEAPON
  Options = NEED_UPGRADE
  Upgrade = Sharper
  WeaponSlot = SECONDARY
End
CommandSet OfTheSmithy
  1 = MakeSharper
End
CommandSet OfTheSoldier
  1 = TakeTheSharpOne
End
Object Smithy
  KindOf = STRUCTURE
  CommandSet = OfTheSmithy
  Body = ActiveBody Body
    MaxHealth = 100.0
  End
End
Object Soldier
  KindOf = INFANTRY
  CommandSet = OfTheSoldier
  Body = ActiveBody Body
    MaxHealth = 100.0
  End
End
";
    RTS::setGenerals(true);
    let mut f = field::field((Order::Exact, 30, 1), THINGS);
    let (smithy, soldier) = (f.put(b"Smithy", 1, 0.0, 0.0), f.put(b"Soldier", 1, 100.0, 0.0));
    let rules = f.w.rules::<Rules>();
    let button = rules.TheControlBar.m_commandButtons.find(rules.TheNameKeyGenerator.findKey(b"MakeSharper").unwrap());
    let sharper = rules.commandButton(button).m_upgradeTemplate;
    let makes = f.w.now_nobody(|w| [smithy, soldier].map(|it| economy::canProduceUpgrade(w, it, sharper)));
    assert_eq!(makes, [true, false])
}

/// A worker who walks out of his door has nothing in his hands yet with which he clears mines, so he cannot be sent to fire at the ground. A dozer can.
#[test]
fn a_new_worker_cannot_fire_at_the_ground() {
    let who = |name: &str, kind: &str, module: &str| {
        format!(
            "Object {name}\n KindOf = {kind} DOZER SELECTABLE\n Geometry = CYLINDER\n GeometryMajorRadius = 5\n GeometryHeight = 10\n WeaponSet\n Conditions = None\n End\n \
             WeaponSet\n Conditions = MINE_CLEARING_DETAIL\n Weapon = PRIMARY Rake\n End\n Body = ActiveBody Tag_1\n MaxHealth = 100\n InitialHealth = 100\n End\n \
             Behavior = PhysicsBehavior Tag_2\n Mass = 50\n End\n Behavior = {module} Tag_3\n End\n Locomotor = SET_NORMAL Legs\nEnd\n"
        )
    };
    let things = [
        "Locomotor Legs\n Surfaces = GROUND\n Speed = 30\n TurnRate = 360\n Acceleration = 300\n Braking = 300\n Appearance = TREADS\n StickToGround = Yes\nEnd\n".to_string(),
        "Weapon Rake\n PrimaryDamage = 1\n AttackRange = 10\n AcceptableAimDelta = 180\n DelayBetweenShots = 500\nEnd\n".to_string(),
        who("Worker", "INFANTRY", "WorkerAIUpdate"),
        who("Dozer", "VEHICLE", "DozerAIUpdate"),
    ];
    RTS::setGenerals(true);
    for game in field::GAMES {
        for (name, goes) in [(&b"Worker"[..], false), (b"Dozer", true)] {
            let mut f = field::field(game, &things.concat());
            let it = f.put(name, 1, 600.0, 600.0);
            f.w.now(it, |w| AIGroup_groupMoveToPosition(w, &[it], &Coord3D { x: 900.0, y: 600.0, z: 0.0 }, false, CommandSourceType::CMD_FROM_AI));
            f.until(5, "it is on its way", |w| w[it].getPosition().x > 620.0);
            let begins = *f.w[it].getPosition();
            f.w.now(it, |w| {
                AIGroup_groupAttackPosition(w, &[it], Some(Coord3D { x: 600.0, y: 900.0, z: 0.0 }), NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
            });
            (0..90).for_each(|_| logic::update(&mut f.w));
            assert_eq!((*f.w[it].getPosition() - begins).length() > 20.0, goes, "{game:?}: {}", String::from_utf8_lossy(name))
        }
    }
}

/// The beam of a laser stands between its ends, and who lies dead there is pushed aside by it. In Zero Hour it stands where it begins.
#[test]
fn a_beam_stands_between_its_ends() {
    const THINGS: &str = "
Weapon Ray
  PrimaryDamage = 10
  AttackRange = 300
  AcceptableAimDelta = 180
  DelayBetweenShots = 5000
  LaserName = Beam
End
Object Beam
  KindOf = IMMOBILE
End
Object Gun
  KindOf = STRUCTURE IMMOBILE CAN_ATTACK SELECTABLE
  VisionRange = 400
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Ray
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
  End
End
Object Target
  KindOf = VEHICLE SELECTABLE
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
";
    RTS::setGenerals(true);
    for game in field::GAMES {
        let mut f = field::field(game, THINGS);
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (gun, target) = (f.put(b"Gun", 1, 600.0, 600.0), f.put(b"Target", 2, 800.0, 600.0));
        logic::update(&mut f.w);
        f.w.now(gun, |w| AIGroup_groupAttackObject(w, &[gun], target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER));
        let beams = |w: &world::World| -> Vec<Coord3D> { w.all::<Object>().filter(|&it| it != gun && it != target).map(|it| *w[it].getPosition()).collect() };
        for _ in 0..60 {
            if beams(&f.w).is_empty() {
                logic::update(&mut f.w)
            }
        }
        assert_eq!(beams(&f.w), [Coord3D { x: 700.0, y: 600.0, z: 5.0 }], "{game:?}")
    }
}

/// A frame looks at 5,000 cells for all who want a way, and the first game does not count the last one of a way to shoot from. With one more for each way somebody waited a frame longer than in the original, once in some thousand frames.
#[test]
fn the_last_cell_of_a_way_to_shoot_from_is_not_counted() {
    RTS::setGenerals(true);
    assert_eq!(toshoot::cellsOfAWayToShoot(), 93)
}
