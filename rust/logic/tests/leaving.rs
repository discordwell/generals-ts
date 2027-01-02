//! Who comes out of a house together does not stay together on one spot, whoever comes out to fight loses no time, and whoever goes into a cave comes out of another one.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;

/// The soldiers are as large as those of the game: they settle to within 3 of their places.
const THINGS: &str = "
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
  GeometryMajorRadius = 7
  GeometryMinorRadius = 7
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
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 30
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 10
    AllowInsideKindOf = INFANTRY
  End
End
";
const HEALERS: &str = "
Object Ambulance
  KindOf = VEHICLE SELECTABLE TRANSPORT
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 15
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 300
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = TransportContain ModuleTag_04
    Slots = 3
    AllowInsideKindOf = INFANTRY
    HealthRegen%PerSec = 25
  End
  Locomotor = SET_NORMAL Feet
End
Object Hospital
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 30
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = HealContain ModuleTag_02
    ContainMax = 10
    AllowInsideKindOf = INFANTRY
    TimeForFullHeal = 2000
  End
End
";
const CAVES: &str = "
GameData
  MaxTunnelCapacity = 10
End
Object Cave
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = CaveContain ModuleTag_02
    AllowInsideKindOf = INFANTRY
    CaveIndex = 3
  End
End
";
fn inside(w: &W, house: Obj) -> u32 {
    ContainModuleInterface::getContainCount(w, w[house].m_contain.unwrap())
}

/// A house in which nobody is dozes, and nobody can tell: in each step all is as where everybody has each of his turns, when men come, leave and come again.
#[test]
fn nobody_can_tell_that_an_empty_house_dozes() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let mut both = [false, true].map(|isThorough| {
            let mut f = field((FAST, steps, threads), THINGS);
            f.w.isThorough = isThorough;
            paths::newMap(&mut f.w);
            let houses = [600.0, 900.0].map(|x| f.put(b"House", 1, x, 600.0));
            houses.iter().for_each(|house| f.w.now(*house, |w| Pathfinder_addObjectToPathfindMap(w, *house)));
            let men: Vec<Obj> = (0..4).map(|i| f.put(b"Man", 1, 560.0 + 25.0 * i as Real, 680.0)).collect();
            (f, houses, men, 0)
        });
        for step in 0..60 * steps {
            for (f, [house, _], men, most) in &mut both {
                if step == 15 * steps || step == 40 * steps {
                    f.w.now(*house, |w| AIGroup_groupEnter(w, men, *house, CommandSourceType::CMD_FROM_PLAYER))
                }
                if step == 30 * steps {
                    assert_eq!(f.w.ask(|w| inside(w, *house)), 4);
                    f.w.now(*house, |w| AIGroup_groupEvacuate(w, &[*house], CommandSourceType::CMD_FROM_PLAYER))
                }
                logic::update(&mut f.w);
                *most = f.w.ask(|w| inside(w, *house)).max(*most)
            }
            let [asleep, awake] = &mut both;
            assert!(logic::seen(&mut asleep.0.w) == logic::seen(&mut awake.0.w), "{steps} steps a second, step {step}")
        }
        assert!(both.iter_mut().all(|(f, [house, _], ..)| f.w.ask(|w| inside(w, *house)) == 4))
    }
}

/// Who has nothing to do leaves no deed, also when he is given each of his turns: one that does nothing is still counted, and whoever does something of the same rank behind it gets other random numbers than where the first one dozes.
#[test]
fn who_has_nothing_to_do_leaves_no_deed() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let mut f = field((FAST, steps, threads), &format!("{THINGS}{HEALERS}"));
        f.w.isThorough = true;
        paths::newMap(&mut f.w);
        for (i, name) in [&b"House"[..], b"Ambulance", b"Hospital"].into_iter().enumerate() {
            f.put(name, 1, 400.0 + 200.0 * i as Real, 600.0);
        }
        (0..2 * steps).for_each(|_| logic::update(&mut f.w));
        f.w.watch_it(true);
        (0..2 * steps).for_each(|_| logic::update(&mut f.w));
        let deeds = f.w.watch.take().unwrap().deeds;
        assert!(deeds.values().all(|(alone, told)| alone + told == 0), "{steps} steps a second, by batch and rank: {deeds:?}")
    }
}

/// All of a house come out in the same frame and at the same place, and arrive together. In the fast order they think at the same time, and went on as one once: now each settles in a place of his own, however many they are, whatever numbers
/// they have, and also where other houses leave them little room. judge/rustinside.ts --out holds the order of the original.
#[test]
fn who_leaves_a_house_goes_to_a_place_of_his_own() {
    for game in &GAMES[1..] {
        for (count, before, yard) in [5, 24, 43].into_iter().flat_map(|yard| (0..32).map(move |i| (3 + i % 4, i / 4, yard))) {
            let game = *game;
            let mut f = field(game, THINGS);
            paths::newMap(&mut f.w);
            let house = f.put(b"House", 1, 600.0, 600.0);
            f.w.now(house, |w| Pathfinder_addObjectToPathfindMap(w, house));
            // Three more stand around it, in each yard others.
            for k in 0..3 {
                let way = ((yard * 7 + k * 5) % 16) as Real * 0.3927;
                let far = 62.0 + 9.0 * ((yard + k) % 3) as Real;
                let other = f.put(b"House", 1, 600.0 + far * Cos(way), 600.0 + far * Sin(way));
                f.w.now(other, |w| Pathfinder_addObjectToPathfindMap(w, other));
            }
            (0..before).for_each(|i| {
                f.put(b"Man", 1, 1000.0 + 30.0 * i as Real, 1000.0);
            });
            // So long nobody knows what can be reached from a new building.
            (0..11 * f.steps).for_each(|_| logic::update(&mut f.w));
            let men: Vec<Obj> = (0..count).map(|i| f.put(b"Man", 1, 500.0 + 25.0 * i as Real, 660.0)).collect();
            logic::update(&mut f.w);
            f.w.now(house, |w| AIGroup_groupEnter(w, &men, house, CommandSourceType::CMD_FROM_PLAYER));
            f.until(20, "all are in", |w| inside(w, house) == count as u32);
            f.w.now(house, |w| AIGroup_groupEvacuate(w, &[house], CommandSourceType::CMD_FROM_PLAYER));
            f.until(5, "all are out", |w| inside(w, house) == 0);
            (0..10 * f.steps).for_each(|_| logic::update(&mut f.w));
            let places: Vec<_> = men.iter().map(|man| *f.w[*man].getPosition()).collect();
            for (i, one) in places.iter().enumerate() {
                assert!(
                    places[i + 1..].iter().all(|other| (*other - *one).length() > 7.0),
                    "{game:?}, {count} men behind {before} others, yard {yard}: {places:?}"
                )
            }
        }
    }
}

const CRAWLER: &str = "
Weapon Rifle
  PrimaryDamage = 10
  AttackRange = 100
  AcceptableAimDelta = 180
  DelayBetweenShots = 60000
End
Weapon Sign
  PrimaryDamage = 0.0001
  DamageType = DEPLOY
  AttackRange = 175
  AcceptableAimDelta = 180
  DelayBetweenShots = 1000
End
Object Soldier
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  VisionRange = 150
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryHeight = 8
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Rifle
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object Crawler
  KindOf = VEHICLE TRANSPORT SELECTABLE CAN_ATTACK
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 22
  GeometryMinorRadius = 9
  GeometryHeight = 13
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
    Slots = 4
    InitialPayload = Soldier 4
    AllowInsideKindOf = INFANTRY
    ExitDelay = 250
  End
  Behavior = AssaultTransportAIUpdate ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";

/// A transport that lets its soldiers out to fight tells them so in each step as long as they are inside. Who had just got out was told once more, forgot his way out, and waited for two seconds for one to his victim.
#[test]
fn who_has_got_out_to_fight_is_not_told_once_more() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{CRAWLER}"));
        f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let (crawler, house) = (f.put(b"Crawler", 1, 600.0, 600.0), f.put(b"House", 2, 740.0, 600.0));
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        let men = f.w.ask(|w| ContainModuleInterface::getContainedItemsList(w, w[crawler].m_contain.unwrap()).to_vec());
        f.w.now(crawler, |w| AIGroup_groupAttackObject(w, &[crawler], house, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER));
        for left in (0..4).rev() {
            f.until(3, "one more is out", |w| inside(w, crawler) == left);
            let leaves = |it: &&Obj| f.w[**it].m_containedBy.is_none() && f.w[f.w[**it].m_ai.unwrap()].isInState(AIStateType::AI_EXIT);
            assert_eq!(men.iter().filter(leaves).count(), 0, "{game:?}: {left} are left")
        }
    }
}

/// The way out of something has its end twice. Who finds one of his own there goes to a free place beside him, and does not stand behind him for five seconds.
#[test]
fn who_comes_out_behind_another_does_not_wait_for_his_place() {
    for game in &GAMES[1..] {
        // So large that he comes to a stand before he is near enough to be there
        let things = THINGS
            .replace("MajorRadius = 7", "MajorRadius = 9\n  GeometryMinorRadius = 9")
            .replace("    MaxHealth = 100\n", "    MaxHealth = 100\n    InitialHealth = 100\n");
        let mut f = field(*game, &things);
        paths::newMap(&mut f.w);
        let man = f.put(b"Man", 1, 545.0, 605.0);
        (0..11 * f.steps).for_each(|_| logic::update(&mut f.w));
        let end = Coord3D { x: 605.0, y: 605.0, z: 0.0 };
        f.w.now(man, |w| {
            let ai = w.mine(w[man].m_ai.unwrap());
            let order = AICommandParms::new(AICommandType::AICMD_FOLLOW_PATH, CommandSourceType::CMD_FROM_AI);
            AIInterface::aiDoCommand(w, ai, &AICommandParms { m_coords: vec![end; 2], ..order })
        });
        (0..f.steps / 2).for_each(|_| logic::update(&mut f.w));
        // Another one is there first, has something to do, and moves aside for nobody.
        let first = f.put(b"Man", 1, end.x, end.y);
        f.w.now(first, |w| Object_setDisabledUntil(w, first, DisabledType::DISABLED_PARALYZED, object::FOREVER));
        f.until(4, "the other one stands", |w| w[w[man].m_ai.unwrap()].isInState(AIStateType::AI_IDLE));
        let far = (*f.w[man].getPosition() - end).length();
        assert!(far > 7.0 && far < 30.0, "{game:?}: {far} away")
    }
}

/// All caves with one number are one: who goes in here comes out there. They are nobody's until somebody is in them, and all of them are his then. Nothing in the game's files has them, maps of players do.
#[test]
fn caves_of_one_number_are_one() {
    for game in GAMES {
        let mut f = field(game, &format!("{THINGS}{CAVES}"));
        let (here, there) = (f.put(b"Cave", 0, 300.0, 300.0), f.put(b"Cave", 0, 900.0, 300.0));
        let man = f.put(b"Man", 1, 345.0, 300.0);
        logic::update(&mut f.w);
        f.w.now(here, |w| AIGroup_groupEnter(w, &[man], here, CommandSourceType::CMD_FROM_PLAYER));
        f.until(10, "he is in", |w| inside(w, here) == 1);
        let team = f.w[man].m_team;
        assert_eq!((f.w.ask(|w| inside(w, there)), f.w[here].m_team, f.w[there].m_team), (1, team, team), "{game:?}");

        f.w.now(there, |w| AIGroup_groupEvacuate(w, &[there], CommandSourceType::CMD_FROM_PLAYER));
        f.until(5, "he is out", |w| inside(w, there) == 0);
        let at = *f.w[man].getPosition();
        assert!((at.x - 900.0).abs() < 60.0 && f.w[man].m_containedBy.is_none(), "{game:?}: {at:?}");
        assert!(f.w[here].m_team != team && f.w[there].m_team != team, "{game:?}: an empty cave is nobody's")
    }
}
