//! Who gets into something that is made up here, and out of it again.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use scripts::{Begin, Condition, Parameter, Script, ScriptAction, ScriptEngine, ScriptList, THIS_TEAM};
use world::{Now, Order};

const THINGS: &str = "
GameData
  MaxTunnelCapacity = 4
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 40
  Acceleration = 100
  Braking = 100
  TurnRate = 500
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Object Man
  KindOf = INFANTRY SELECTABLE
  VisionRange = 100
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object Truck
  KindOf = VEHICLE TRANSPORT SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 2
    AllowInsideKindOf = INFANTRY
    ExitDelay = 200
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
Object Tunnel
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = TunnelContain ModuleTag_02
    TimeForFullHeal = 2000
  End
End
";
const GUARDS: &str = "
AIData
  GuardChaseUnitsDuration = 10000
  GuardEnemyScanRate = 500
  GuardEnemyReturnScanRate = 1000
End
Weapon Gun
  PrimaryDamage = 10
  AttackRange = 100
  AcceptableAimDelta = 10
  DelayBetweenShots = 200
End
Object Guard
  KindOf = INFANTRY SELECTABLE
  VisionRange = 150
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = DestroyDie ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";
const HOUSE: &str = "
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  ShroudClearingRange = 200
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 5
    AllowInsideKindOf = INFANTRY
  End
End
";
const THIEF: &str = "
AIData
  GuardInnerModifierHuman = 1.0
  GuardOuterModifierHuman = 2.0
End
Object Thief
  KindOf = INFANTRY SELECTABLE
  VisionRange = 200
  TransportSlotCount = 1
  EnterGuard = Yes
  HijackGuard = Yes
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = ConvertToHijackedVehicleCrateCollide ModuleTag_04
    RequiredKindOf = VEHICLE
  End
  Locomotor = SET_NORMAL Feet
End
";
const BIKE: &str = "
Object Bike
  KindOf = VEHICLE TRANSPORT SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 6
  GeometryMinorRadius = 3
  GeometryHeight = 6
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 20
  End
  Behavior = RiderChangeContain ModuleTag_03
    Slots = 1
    AllowInsideKindOf = INFANTRY
    InitialPayload = Man 1
    Rider1 = Man RIDER1 WEAPON_RIDER1 STATUS_RIDER1 None SET_NORMAL
    ScuttleDelay = 1000
    ScuttleStatus = TOPPLED
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";
const OUTPOST: &str = "
Weapon Sign
  PrimaryDamage = 0.1
  AttackRange = 100
  AcceptableAimDelta = 180
  DelayBetweenShots = 1000
End
Object Outpost
  KindOf = VEHICLE TRANSPORT SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Sign
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    PassengersAllowedToFire = Yes
    Slots = 2
    AllowInsideKindOf = INFANTRY
    InitialPayload = Guard 2
  End
  Behavior = AssaultTransportAIUpdate ModuleTag_04
    MembersGetHealedAtLifeRatio = 0.5
  End
  Locomotor = SET_NORMAL Feet
End
";
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;

fn inside(w: &W, house: Obj) -> u32 {
    ContainModuleInterface::getContainCount(w, w[house].m_contain.unwrap())
}
impl Field {
    fn inside(&mut self, house: Obj) -> u32 {
        self.w.ask(|w| inside(w, house))
    }
}
fn enter(f: &mut Field, who: &[Obj], house: Obj) {
    // A player gives no orders about what he does not see yet.
    logic::update(&mut f.w);
    f.w.now(house, |w| AIGroup_groupEnter(w, who, house, PLAYER))
}
fn evacuate(f: &mut Field, house: Obj) {
    f.w.now(house, |w| AIGroup_groupEvacuate(w, &[house], PLAYER))
}

/// Two places and three men who come at the same moment from three sides: two are in, one stands before it, and none is counted twice.
#[test]
fn no_more_get_in_than_there_are_places() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let truck = f.put(b"Truck", 1, 300.0, 300.0);
        let men = [(340.0, 300.0), (260.0, 300.0), (300.0, 340.0)].map(|(x, y)| f.put(b"Man", 1, x, y));
        enter(&mut f, &men, truck);
        f.until(10, "two are in", |w| inside(w, truck) == 2);
        f.until(5, "the third has given up", |w| men.iter().all(|man| w[*man].m_containedBy.is_some() || w[w[*man].m_ai.unwrap()].getCurrentStateID() == 0));
        let isIn = men.map(|man| f.w[man].m_containedBy == Some(truck));
        assert_eq!((f.inside(truck), isIn.iter().filter(|isIn| **isIn).count()), (2, 2), "{game:?}");
        for man in men {
            assert_eq!(f.w[man].isDisabledByType(DisabledType::DISABLED_HELD), f.w[man].m_containedBy.is_some(), "{game:?}")
        }

        evacuate(&mut f, truck);
        f.until(5, "all out", |w| inside(w, truck) == 0);
        assert!(men.iter().all(|man| f.w[*man].m_containedBy.is_none() && !f.w[*man].isDisabledByType(DisabledType::DISABLED_HELD)), "{game:?}")
    }
}

/// What it is made with is there before its picture: such a tank does not look loaded, and a truck into which somebody has got does.
#[test]
fn a_gun_on_top_does_not_look_like_a_load() {
    const FORT: &str = "
Object Gun
  KindOf = PORTABLE_STRUCTURE
  TransportSlotCount = 1
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
End
Object Fort
  KindOf = VEHICLE SELECTABLE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = OverlordContain ModuleTag_02
    Slots = 1
    PayloadTemplateName = Gun
    AllowInsideKindOf = PORTABLE_STRUCTURE
  End
End
";
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{FORT}"));
        let (fort, truck, man) = (f.put(b"Fort", 1, 600.0, 300.0), f.put(b"Truck", 1, 300.0, 300.0), f.put(b"Man", 1, 340.0, 300.0));
        enter(&mut f, &[man], truck);
        f.until(10, "he is in", |w| inside(w, truck) == 1);
        assert_eq!(f.inside(fort), 1, "{game:?}");
        let looksLoaded = [fort, truck].map(|it| f.w[it].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_LOADED));
        assert_eq!(looksLoaded, [false, true], "{game:?}")
    }
}

/// All tunnels of a player are one: who goes in here gets well and comes out there, and when one of them falls nobody inside is harmed.
#[test]
fn tunnels_of_a_player_are_one() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (here, there, theirs) = (f.put(b"Tunnel", 1, 300.0, 300.0), f.put(b"Tunnel", 1, 900.0, 300.0), f.put(b"Tunnel", 0, 600.0, 600.0));
        let man = f.put(b"Man", 1, 340.0, 300.0);
        let body = f.w.ask(|w| Object::getActiveBody(w, man)).unwrap();
        f.w[body].m_currentHealth = 10.0;
        enter(&mut f, &[man], here);
        f.until(10, "he is in", |w| inside(w, here) == 1);
        assert_eq!((f.inside(there), f.inside(theirs)), (1, 0), "{game:?}");
        f.until(5, "he is well", |w| w[body].m_currentHealth == 100.0);

        f.w.now(here, |w| Object_kill(w, here));
        (0..10).for_each(|_| logic::update(&mut f.w));
        assert_eq!(f.inside(there), 1, "{game:?}");
        evacuate(&mut f, there);
        f.until(5, "he is out", |w| inside(w, there) == 0);
        let at = f.w[man].getPosition();
        assert!((at.x - 900.0).abs() < 60.0 && !f.w[man].isEffectivelyDead(), "{game:?}: {at:?}")
    }
}

/// The door by which he wants out has fallen in the same step, after he had chosen it: he still sits in the other tunnel and comes out there. If not he would stand outside and stay in the list of those who are inside.
#[test]
fn nobody_comes_out_of_a_tunnel_that_has_just_fallen() {
    type Leaves = fn(&mut Now, Obj, Obj);
    let ways: [Leaves; 2] = [Object_exitInAHurry, |w, tunnel, man| _ = Object_exitViaDoor(w, tunnel, man, false)];
    for (game, leaves) in GAMES[1..].iter().flat_map(|game| ways.map(|leaves| (game, leaves))) {
        let mut f = field(*game, THINGS);
        let (here, there, man) = (f.put(b"Tunnel", 1, 300.0, 300.0), f.put(b"Tunnel", 1, 900.0, 300.0), f.put(b"Man", 1, 340.0, 300.0));
        enter(&mut f, &[man], here);
        f.until(10, "he is in", |w| inside(w, here) == 1);
        f.w.now(there, |w| {
            Object_kill(w, there);
            leaves(w, there, man)
        });
        assert_eq!((f.inside(here), f.w[man].m_containedBy), (1, Some(here)), "{game:?}");
        (0..10).for_each(|_| logic::update(&mut f.w));
        assert_eq!((f.inside(here), f.w[man].m_containedBy), (1, Some(here)), "{game:?}");
        f.w.now(here, |w| leaves(w, here, man));
        assert_eq!((f.inside(here), f.w[man].m_containedBy), (0, None), "{game:?}");
        let at = f.w[man].getPosition();
        assert!((at.x - 300.0).abs() < 60.0, "{game:?}: {at:?}")
    }
}

/// Those whom a tunnel brings along come out of its door and have never sat inside: they stood at the corner of the map, and no new tunnel was defended.
#[test]
fn a_new_tunnel_has_its_defenders_at_its_door() {
    let spawn = "    TimeForFullHeal = 2000\n  End\n  Behavior = SpawnBehavior ModuleTag_03\n    SpawnNumber = 2\n    SpawnReplaceDelay = 9999\n    SpawnTemplateName = Man\n    OneShot = Yes\n  End\n";
    let things = THINGS.replace("    TimeForFullHeal = 2000\n  End\n", spawn);
    assert_ne!(things, THINGS);
    for game in GAMES {
        let mut f = field(game, &things);
        let tunnel = f.put(b"Tunnel", 1, 600.0, 600.0);
        (0..2 * f.steps).for_each(|_| logic::update(&mut f.w));
        let (id, men) = f.w.ask(|w| {
            let men = allObjects(w).filter(|it| Object::getTemplate(w, *it).m_nameString[..] == *b"Man");
            (w.getID(tunnel), men.map(|it| (w[it].m_producerID, *w[it].getPosition())).collect::<Vec<_>>())
        });
        assert!(men.len() == 2 && men.iter().all(|(by, at)| *by == id && (at.x - 600.0).abs() < 60.0 && (at.y - 600.0).abs() < 60.0), "{game:?}: {men:?}")
    }
}

const BUS: &str = "
Object Bus
  KindOf = VEHICLE TRANSPORT
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = TransportContain ModuleTag_02
    Slots = 2
    AllowInsideKindOf = INFANTRY
  End
  Behavior = DestroyDie ModuleTag_03
  End
End
";
/// He stands at the door of a bus when it is shot, or when it is taken away without dying: he stays outside, and nobody believes that he sits in what is gone.
#[test]
fn nobody_gets_into_what_goes_in_the_same_step() {
    type Falls = fn(&mut Now, Obj);
    for (game, falls) in
        GAMES[1..].iter().flat_map(|game| [None, Some(Object_kill as Falls), Some(TheGameLogic_destroyObject as Falls)].map(|falls| (game, falls)))
    {
        let mut f = field(*game, &format!("{THINGS}{BUS}"));
        let (bus, man) = (f.put(b"Bus", 1, 300.0, 300.0), f.put(b"Man", 1, 340.0, 300.0));
        logic::update(&mut f.w);
        let isIn = f.w.now(bus, |w| {
            if let Some(falls) = falls {
                falls(w, bus)
            }
            Object_addToContain(w, bus, man);
            w[man].m_containedBy == Some(bus)
        });
        assert_eq!(isIn, falls.is_none(), "{game:?}");
        (0..10).for_each(|_| logic::update(&mut f.w));
        assert_eq!((f.w.isThere(bus), f.w[man].m_containedBy.is_some()), (falls.is_none(), falls.is_none()), "{game:?}")
    }
}

/// A bus that comes with a crew and goes in the very step in which it would get it: nobody stands there without it.
#[test]
fn what_goes_gets_no_crew() {
    let things = format!("{THINGS}{BUS}").replace("Slots = 2", "Slots = 2\n    InitialPayload = Man 2");
    for game in GAMES {
        // By the original's rules the crew is made all the same, as in 2003: docs/repairs.md, number 8.
        for isTaken in [false, true].into_iter().filter(|isTaken| !isTaken || game.0 != Order::Exact) {
            let mut f = field(game, &things);
            let it = f.put(b"Bus", 1, 300.0, 300.0);
            if isTaken {
                // It is taken away, as who sits in the last tunnel when that falls, and has its turn in the same batch.
                f.w.now(it, |w| {
                    TheGameLogic_destroyObject(w, it);
                    let bus = w[it].m_behaviors.iter().copied().find(|module| module.class() == classes::TRANSPORT_CONTAIN).unwrap();
                    let (update, mut w) = (moduleClass(w, bus).update.unwrap(), w.be(it));
                    let bus = w.down::<_, UpdateModule>(bus).map(|bus| w.mine(bus)).unwrap();
                    update(&mut w, bus);
                })
            }
            (0..10).for_each(|_| logic::update(&mut f.w));
            let people = f.w.all::<Object>().filter(|who| *who != it).count();
            let hoped = if isTaken { (false, 0) } else { (true, 2) };
            assert_eq!((f.w.isThere(it), people), hoped, "{game:?}")
        }
    }
}

/// Who guards the tunnels sits in them, comes out of the one that is attacked, and goes in again when that is over.
#[test]
fn guards_of_the_tunnels_come_out_where_they_are_needed() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{GUARDS}"));
        let players = f.w.the_mut::<PlayerList>();
        players.setPlayerRelationship(0, 1, Relationship::ENEMIES);
        players.setPlayerRelationship(1, 0, Relationship::ENEMIES);
        let (here, there) = (f.put(b"Tunnel", 1, 300.0, 300.0), f.put(b"Tunnel", 1, 1500.0, 300.0));
        let guards = [0.0, 20.0].map(|y| f.put(b"Guard", 1, 350.0, 300.0 + y));
        logic::update(&mut f.w);
        let order = AICommandParms { m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..AICommandParms::new(AICommandType::AICMD_GUARD_TUNNEL_NETWORK, PLAYER) };
        f.w.now(here, |w| ai::groupDo(w, &guards, &order));
        f.until(15, "they are in", |w| inside(w, here) == 2);

        let enemy = f.put(b"Guard", 0, 1560.0, 300.0);
        let id = f.w.number(enemy);
        f.w.now(enemy, |w| AIGroup_groupAttackObject(w, &[enemy], there, NO_MAX_SHOTS_LIMIT, PLAYER));
        f.until(10, "they come out there", |w| inside(w, there) == 0);
        assert!(guards.iter().all(|it| f.w[*it].getPosition().x > 1400.0), "{game:?}");
        f.until(20, "he is dead", |w| w.find::<Object>(id).is_none_or(|it| w[it].isEffectivelyDead()));
        f.until(30, "they are in again", |w| inside(w, there) == 2);
        assert!(!f.w[there].isEffectivelyDead(), "{game:?}")
    }
}

/// A player clicks on his house with men in it and then on an enemy: they shoot at that one and not at who is nearest. So with the ground.
#[test]
fn men_in_a_house_shoot_where_the_house_is_told_to() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{GUARDS}{HOUSE}"));
        let players = f.w.the_mut::<PlayerList>();
        players.setPlayerRelationship(0, 1, Relationship::ENEMIES);
        players.setPlayerRelationship(1, 0, Relationship::ENEMIES);
        let (house, guard) = (f.put(b"House", 1, 40.0, 40.0), f.put(b"Guard", 1, 40.0, 75.0));
        enter(&mut f, &[guard], house);
        f.until(10, "he is in", |w| inside(w, house) == 1);
        let [near, far] = [(75.0, 30.0), (30.0, 92.0)].map(|(x, y)| f.put(b"Man", 0, x, y));
        let health = |w: &W, it: Obj| w[Object::getActiveBody(w, it).unwrap()].m_currentHealth;
        for man in [near, far] {
            let body = f.w.ask(|w| Object::getActiveBody(w, man)).unwrap();
            f.w[body].m_currentHealth = 100.0
        }
        logic::update(&mut f.w);
        f.w.now(house, |w| AIGroup_groupAttackObject(w, &[house], far, NO_MAX_SHOTS_LIMIT, PLAYER));
        f.until(10, "he shoots at the one who was meant", |w| health(w, far) < 50.0);
        assert_eq!(f.w.ask(|w| health(w, near)), 100.0, "{game:?}");

        f.w.now(house, |w| AIGroup_groupAttackPosition(w, &[house], Some(Coord3D { x: 75.0, y: 75.0, z: 0.0 }), NO_MAX_SHOTS_LIMIT, PLAYER));
        logic::update(&mut f.w);
        assert_eq!(f.w[f.w[guard].m_ai.unwrap()].getCurrentStateID(), AIStateType::AI_ATTACK_POSITION.0 as u32, "{game:?}")
    }
}

/// One that lets its soldiers out for an assault is told to attack, with a weapon that lets nobody out: those inside shoot. With 60 steps a second it called its attack off before the first shot.
#[test]
fn soldiers_in_a_vehicle_shoot_at_whom_it_attacks() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{GUARDS}{OUTPOST}"));
        let players = f.w.the_mut::<PlayerList>();
        players.setPlayerRelationship(0, 1, Relationship::ENEMIES);
        players.setPlayerRelationship(1, 0, Relationship::ENEMIES);
        // A house, which nobody attacks by himself
        let (outpost, house) = (f.put(b"Outpost", 1, 200.0, 200.0), f.put(b"Tunnel", 0, 260.0, 200.0));
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        assert_eq!(f.inside(outpost), 2, "{game:?}");
        f.w.now(outpost, |w| AIGroup_groupAttackObject(w, &[outpost], house, NO_MAX_SHOTS_LIMIT, PLAYER));
        // The vehicle's own weapon does a tenth, and each of them 10.
        f.until(1, "they shoot at the house", |w| w[Object::getActiveBody(w, house).unwrap()].m_currentHealth < 495.0)
    }
}

/// Who steals vehicles and guards a place takes the enemy's that comes near it, and lets his own side's alone.
#[test]
fn a_thief_lies_in_wait() {
    for game in GAMES {
        let things = format!("{THINGS}{THIEF}").replace("    MaxHealth = 100\n  End", "    MaxHealth = 100\n    InitialHealth = 100\n  End");
        let mut f = field(game, &things);
        let players = f.w.the_mut::<PlayerList>();
        players.setPlayerRelationship(2, 1, Relationship::ENEMIES);
        players.setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (thief, own) = (f.put(b"Thief", 1, 300.0, 300.0), f.put(b"Truck", 1, 330.0, 300.0));
        let order = AICommandParms { m_pos: Coord3D { x: 300.0, y: 300.0, z: 0.0 }, ..AICommandParms::new(AICommandType::AICMD_GUARD_POSITION, PLAYER) };
        f.w.now(thief, |w| ai::groupDo(w, &[thief], &order));
        (0..3 * f.steps).for_each(|_| logic::update(&mut f.w));
        assert!(f.w[own].m_containedBy.is_none() && !f.w[thief].isEffectivelyDead(), "{game:?}");

        let theirs = f.put(b"Truck", 2, 400.0, 300.0);
        f.until(20, "it is his", |w| Object::getPlayerIndex(w, theirs) == Some(1));
    }
}

fn shootDriver(f: &mut Field, vehicle: Obj) {
    f.w.now(vehicle, |w| {
        let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_KILLPILOT, m_amount: 1.0, ..Default::default() };
        Object_attemptDamage(w, vehicle, &mut DamageInfo { in_, ..Default::default() })
    })
}
/// Whose driver is shot belongs to nobody and stands there whole. Of a bike it is the rider who dies, and the bike does not last without him.
#[test]
fn a_vehicle_without_a_driver_is_nobodys() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{BIKE}"));
        let (truck, bike) = (f.put(b"Truck", 1, 300.0, 300.0), f.put(b"Bike", 1, 600.0, 300.0));
        f.until(3, "somebody rides", |w| inside(w, bike) == 1);
        let rider = f.w.ask(|w| ContainModuleInterface::getContainedItemsList(w, w[bike].m_contain.unwrap())[0]);
        shootDriver(&mut f, truck);
        shootDriver(&mut f, bike);
        let nobodys = f.w[f.w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        let it = &f.w[truck];
        assert!(it.m_team == nobodys && it.isDisabledByType(DisabledType::DISABLED_UNMANNED) && !it.isEffectivelyDead(), "{game:?}");
        assert!(f.w[rider].isEffectivelyDead() && f.w[rider].m_containedBy.is_none(), "{game:?}");
        f.until(5, "the bike is gone", |w| w[bike].isEffectivelyDead() || w[bike].isDestroyed());
    }
}

const ROUND_HOUSE: &str = "
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 5
    AllowInsideKindOf = INFANTRY
    AllowAlliesInside = Yes
  End
End
";
/// Who aims asks the house for a window, and gets it when all turns are done. Whoever has been shot until then gets none: he stood there as a dead man, and a few steps later the engine stopped over somebody who was no more.
#[test]
fn a_dead_man_gets_no_window() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{GUARDS}{ROUND_HOUSE}"));
        let (house, enemy) = (f.put(b"House", 1, 300.0, 300.0), f.put(b"Guard", 2, 350.0, 300.0));
        let guard = f.put(b"Guard", 1, 300.0, 270.0);
        enter(&mut f, &[guard], house);
        f.until(10, "he is in", |w| inside(w, house) == 1);
        let contain = f.w[house].m_contain.unwrap();
        f.w.now(house, |w| {
            Object_kill(w, guard);
            ContainModuleInterface::attemptBestFirePointPosition(w, contain, guard, Target::Object(enemy))
        });
        let windows = f.w[contain.cast::<contain::GarrisonContain>()].m_garrisonPointsInUse;
        assert_eq!(windows, 0, "{game:?}: he is dead and stands at one");
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        assert!(!f.w.isThere(guard) && f.inside(house) == 0, "{game:?}");
        // The next one gets in and has his window.
        let other = f.put(b"Guard", 1, 300.0, 270.0);
        enter(&mut f, &[other], house);
        f.until(10, "the next one is in", |w| inside(w, house) == 1);
        (0..3 * f.steps).for_each(|_| logic::update(&mut f.w))
    }
}

/// A closed fault: scripts hear once of whoever goes into a house, whichever step it is. With 60 steps a second they look in every second one, and heard of it every second time.
#[test]
fn scripts_hear_of_who_goes_into_a_house() {
    use Parameter_ParameterType as P;
    let parameter = |kind, int, string: &str| Parameter { m_int: int, m_string: string.into(), ..Parameter::new(kind, int) };
    for game in GAMES {
        for late in 0..4 {
            let mut f = fieldWith(2000.0, game, &format!("{THINGS}{GUARDS}{ROUND_HOUSE}"), if game.0 == FAST { rules::REPAIRS } else { 0 });
            let isEntered = Condition {
                m_conditionType: Condition_ConditionType::BUILDING_ENTERED_BY_PLAYER,
                m_parms: vec![parameter(P::SIDE, 0, "one"), parameter(P::UNIT, 0, "house")],
                ..Default::default()
            };
            let count = ScriptAction {
                m_actionType: ScriptAction_ScriptActionType::INCREMENT_COUNTER,
                m_parms: vec![parameter(P::INT, 1, ""), parameter(P::COUNTER, 0, "count")],
            };
            let script =
                Script { m_scriptName: "hears".into(), m_isOneShot: false, m_condition: vec![vec![isEntered]], m_action: vec![count], ..Default::default() };
            let list = ScriptList { m_firstScript: vec![script], ..Default::default() };
            f.w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
            let house = f.put(b"House", 1, 300.0, 300.0);
            let more = f.w[house].m_more.unwrap();
            f.w[more].m_name = "house".into();
            let man = f.put(b"Man", 1, 300.0, 270.0);
            (0..5 + late).for_each(|_| logic::update(&mut f.w));
            enter(&mut f, &[man], house);
            f.until(10, "he is in", |w| inside(w, house) == 1);
            (0..f.steps).for_each(|_| logic::update(&mut f.w));
            let heard = f.w.the::<ScriptEngine>().getCounter(b"count").map_or(0, |it| it.value);
            assert_eq!(heard, 1, "{game:?}, {late} steps later")
        }
    }
}
/// A script does this with the team of player 1, now.
fn letTeam(f: &mut Field, does: ScriptAction_ScriptActionType, more: &[(Parameter_ParameterType, &str)]) {
    let named = |(kind, name): (Parameter_ParameterType, &str)| Parameter { m_paramType: kind, m_string: name.into(), ..Default::default() };
    let team = (Parameter_ParameterType::TEAM, THIS_TEAM);
    let action = ScriptAction { m_actionType: does, m_parms: std::iter::once(team).chain(more.iter().copied()).map(named).collect() };
    let script = Script { m_scriptName: "now".into(), m_isSubroutine: true, m_action: vec![action], ..Default::default() };
    let list = ScriptList { m_firstScript: vec![script], ..Default::default() };
    f.w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
    let team = f.w[f.w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    f.w.now_nobody(|w| ScriptEngine::executeActionsOf(w, &"now".into(), team))
}

/// The original's search for the nearest ends with the ring of cells in which it has found somebody, though somebody nearer stands in the next one. A script that lets a power strike has to strike whom it strikes there; by the rules
/// Optimized it is the nearest.
#[test]
fn a_script_lets_a_power_strike_whom_the_original_takes_for_the_nearest() {
    const STRIKE: &str = "
SpecialPower Strike
  Enum = SPECIAL_LAUNCH_BAIKONUR_ROCKET
  InitiateAtLocationSound = Ping
End
CommandButton LetStrike
  Command = SPECIAL_POWER
  SpecialPower = Strike
  Options = NEED_TARGET_POS
End
CommandSet StationSet
  1 = LetStrike
End
Object Station
  KindOf = STRUCTURE IMMOBILE
  CommandSet = StationSet
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = OCLSpecialPower ModuleTag_02
    SpecialPowerTemplate = Strike
  End
End
";
    use Parameter_ParameterType as P;
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{STRIKE}").replace("    MaxHealth = 100\n  End", "    MaxHealth = 100\n    InitialHealth = 100\n  End"));
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        f.put(b"Station", 1, 359.0, 300.0);
        // 75 away and in the next cell, and 45 away and in the one behind the next
        f.put(b"Man", 2, 284.0, 300.0);
        f.put(b"Man", 2, 404.0, 300.0);
        logic::update(&mut f.w);
        let does = ScriptAction_ScriptActionType::TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE;
        letTeam(&mut f, does, &[(P::COMMANDBUTTON_ALL_ABILITIES, "LetStrike"), (P::OBJECT_TYPE, "Man")]);
        let pings = |(_, it): &(Audience, Seen)| {
            if let Seen::Sound { name, pos, .. } = it
                && name[..] == *b"Ping"
            {
                Some(pos.x)
            } else {
                None
            }
        };
        let at: Vec<Real> = f.w.the::<Shown>().0.iter().filter_map(pings).collect();
        assert_eq!(at, [if matches!(game.0, world::Order::Exact) { 284.0 } else { 404.0 }], "{game:?}")
    }
}

/// A script sends a team into the nearest houses: its own, and those of nobody that are empty. It went to the enemy's as well, as long as nobody was in there.
#[test]
fn a_team_goes_into_its_own_houses_and_those_of_nobody() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{HOUSE}"));
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        f.put(b"House", 2, 300.0, 340.0);
        let (nobodys, own) = (f.put(b"House", 0, 300.0, 400.0), f.put(b"House", 1, 300.0, 500.0));
        let men: Vec<Obj> = (0..7).map(|i| f.put(b"Man", 1, 270.0 + 10.0 * i as Real, 290.0)).collect();
        logic::update(&mut f.w); // From now on one finds them.
        letTeam(&mut f, ScriptAction_ScriptActionType::TEAM_GARRISON_NEAREST_BUILDING, &[]);
        let goes = |to: Obj| men.iter().filter(|man| f.w[f.w[**man].m_ai.unwrap()].m_stateMachine.m_goalObjectID.0 as u32 == f.w.number(to)).count();
        assert_eq!([goes(nobodys), goes(own)], [5, 2], "{game:?}")
    }
}

/// With a button that a script has given them they begin to hunt at once. They only stood still, and the hunt came a second later or not at all.
#[test]
fn a_hunt_with_a_button_begins_at_once() {
    const HUNTER: &str = "
CommandButton Shoot
  Command = FIRE_WEAPON
  WeaponSlot = PRIMARY
End
CommandSet Hunters
  1 = Shoot
End
Weapon Gun
  PrimaryDamage = 10
  AttackRange = 100
  DelayBetweenShots = 200
End
Object Hunter
  KindOf = INFANTRY SELECTABLE
  VisionRange = 150
  CommandSet = Hunters
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = CommandButtonHuntUpdate ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{HUNTER}"));
        let hunter = f.put(b"Hunter", 1, 300.0, 300.0);
        letTeam(&mut f, ScriptAction_ScriptActionType::TEAM_HUNT_WITH_COMMAND_BUTTON, &[(Parameter_ParameterType::COMMANDBUTTON_ABILITY, "Shoot")]);
        assert_eq!(f.w[f.w[hunter].m_ai.unwrap()].getCurrentStateID(), AIStateType::AI_HUNT.0 as u32, "{game:?}")
    }
}
