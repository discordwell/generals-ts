//! Who sits still and has nothing to decide dozes until something comes of it, and nobody can tell: the game is the same as with a turn for him in each step (World::isThorough), also when he is disabled or ordered about in between.

#![allow(clippy::unwrap_used)]

mod field;

use ai::{AIUpdateInterfaceMembers, AssaultTransportAIUpdate};
use damage::ActiveBodyMembers;
use enums::*;
use field::{FAST, Field, field};
use math::basetype::Coord3D;
use moving::PhysicsBehaviorMembers;
use object::*;
use world::{Class, Done, Order};

const GAME: &str = "
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Object Hacker
  KindOf = INFANTRY
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = HackInternetAIUpdate Tag_2
    UnpackTime = 700
    PackTime = 500
    PackUnpackVariationFactor = 0.5
    CashUpdateDelay = 1700
    RegularCashAmount = 5
    XpPerCashUpdate = 1
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 5.0
  End
  Locomotor = SET_NORMAL Legs
End
Locomotor Treads
  Surfaces = GROUND
  Speed = 60
  TurnRate = 180
  Acceleration = 300
  Braking = 300
  Appearance = TREADS
  StickToGround = Yes
End
Weapon Rifle
  PrimaryDamage = 10
  AttackRange = 150
  AcceptableAimDelta = 5
  DelayBetweenShots = 300
End
Object Soldier
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryMinorRadius = 7
  GeometryHeight = 8
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Rifle
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface Tag_2
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 5.0
  End
  Behavior = SquishCollide Tag_4
  End
  Behavior = SlowDeathBehavior Tag_5
    SinkDelay = 1000
    SinkDelayVariance = 500
    SinkRate = 2
    DestructionDelay = 3000
    DestructionDelayVariance = 1000
  End
  Locomotor = SET_NORMAL Legs
End
Object Crusher
  KindOf = VEHICLE
  CrusherLevel = 2
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 12
  GeometryHeight = 10
  Body = ActiveBody Tag_1
    MaxHealth = 9000
    InitialHealth = 9000
  End
  Behavior = AIUpdateInterface Tag_2
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 50
  End
  Locomotor = SET_NORMAL Treads
End
Object Carrier
  KindOf = VEHICLE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 12
  GeometryHeight = 10
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AssaultTransportAIUpdate Tag_2
    MembersGetHealedAtLifeRatio = 0.5
  End
  Behavior = TransportContain Tag_3
    Slots = 2
    AllowInsideKindOf = INFANTRY
  End
  Behavior = PhysicsBehavior Tag_4
    Mass = 50
  End
  Behavior = SlowDeathBehavior Tag_5
    DestructionDelay = 3000
  End
  Locomotor = SET_NORMAL Treads
End
Object Market
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AutoDepositUpdate Tag_2
    DepositTiming = 900
    DepositAmount = 7
  End
End
Object Leaflet
  Behavior = LeafletDropBehavior Tag_1
    Delay = 0
    DisabledDuration = 300
    AffectRadius = 60
  End
End
";

const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
fn hack(f: &mut Field, who: &[Obj]) {
    f.w.now_nobody(|w| AIGroup_groupHackInternet(w, who, PLAYER))
}
/// What anybody could tell of them
fn seen(f: &Field, all: &[Obj]) -> Vec<String> {
    let w = &f.w;
    let of = |it: &Obj| {
        let pos = w[*it].getPosition();
        format!("{} {:?} {:?} {} {}", w[w[*it].m_ai.unwrap()].getCurrentStateID(), w[*it].m_disabledMask, w[*it].m_modelCondition, pos.x, pos.y)
    };
    all.iter().map(of).chain([format!("${}", w[w.the::<PlayerList>().getNthPlayer(1)].m_money.countMoney())]).collect()
}

/// A row of them for half a minute: some are told to walk, to stop on their way, where something pushes them, or to hack again, and leaflets disable a part of them, as a deed in the middle of a step, or something does between two steps.
fn aField(game: (Order, u32, usize), isThorough: bool) -> (Vec<Vec<String>>, u64) {
    let mut f = field(game, GAME);
    f.w.isThorough = isThorough;
    f.w.watch_it(true);
    for (i, j) in [(0, 1), (1, 0)] {
        f.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
    }
    let all: Vec<Obj> = (0..40).map(|i| f.put(b"Hacker", 1, 100.0 + 30.0 * i as Real, 500.0)).collect();
    hack(&mut f, &all);
    let market = f.put(b"Market", 1, 1500.0, 1500.0);
    let (mut frames, mut leaflet) = (Vec::new(), None);
    let steps = f.steps;
    let time = |tenths: i32| tenths * steps / 10;
    for step in 0..30 * steps {
        if step == time(103) || step == time(171) {
            leaflet = Some(f.put(b"Leaflet", 0, 300.0 + step as Real, 500.0))
        }
        if step == time(131) || step == time(203) {
            f.w.now(leaflet.unwrap(), |w| TheGameLogic_destroyObject(w, leaflet.unwrap()))
        }
        if step % 97 == 50 {
            let (it, until) = (all[step as usize % 40], f.w.frame + 20);
            f.w.now(it, |w| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, until))
        }
        if step % 61 == 30 {
            let it = [all[step as usize % 40]];
            f.w.now_nobody(|w| AIGroup_groupIdle(w, &it, PLAYER))
        }
        if step % 211 == 150 {
            let until = f.w.frame + 45;
            f.w.now(market, |w| Object_setDisabledUntil(w, market, DisabledType::DISABLED_EMP, until))
        }
        // He is stopped on his way, and pushed while he still brakes.
        let it = [all[step as usize / 43 * 7 % 40]];
        if step % 43 == 5 {
            let there = *f.w[it[0]].getPosition() + Coord3D { x: 90.0, y: 200.0, z: 0.0 };
            f.w.now_nobody(|w| AIGroup_groupMoveToPosition(w, &it, &there, false, PLAYER))
        }
        if step % 43 == 30 {
            f.w.now_nobody(|w| AIGroup_groupIdle(w, &it, PLAYER))
        }
        if step % 43 == 34 {
            f.w.now(it[0], |w| {
                let physics = w.mine(w[it[0]].m_physics.unwrap());
                PhysicsBehavior::applyForce(w, physics, &Coord3D { x: 30.0, y: 20.0, z: 0.0 })
            })
        }
        if step % 113 == 100 {
            hack(&mut f, &all[10..30])
        }
        logic::update(&mut f.w);
        frames.push(seen(&f, &all))
    }
    let turns = f.w.watch.as_ref().unwrap().turns["HackInternetAIUpdate"].count;
    (frames, turns)
}

#[test]
fn who_sits_and_earns_sleeps_and_nobody_can_tell() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let (each, turns) = aField((FAST, steps, threads), true);
        let (asleep, fewer) = aField((FAST, steps, threads), false);
        for (step, (each, asleep)) in each.iter().zip(&asleep).enumerate() {
            for (i, (a, b)) in each.iter().zip(asleep).enumerate() {
                assert_eq!(a, b, "{steps} steps a second, step {step}, number {i}")
            }
        }
        // Who is idle has all of them, and some are all the while.
        assert!(turns >= 40 * 29 * steps as u64 && fewer * 5 < turns * 2, "{fewer} turns in place of {turns}")
    }
}

/// Somebody goes on from the state of another, as whoever loads his page again or comes late does. Who dozes there wakes here too, whether there was nobody in his place until then or somebody who was awake.
#[test]
fn who_takes_a_state_wakes_whoever_dozes_in_it() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        for before in [0, 12] {
            let make = |count: i32| {
                let mut f = field((FAST, steps, threads), GAME);
                let all: Vec<Obj> = (0..count).map(|i| f.put(b"Hacker", 1, 100.0 + 30.0 * i as Real, 500.0)).collect();
                (f, all)
            };
            let ((mut there, all), (mut here, _), mut state) = (make(12), make(before), Vec::new());
            hack(&mut there, &all);
            (0..4 * steps).for_each(|_| logic::update(&mut there.w));
            there.w.put_state(&mut state);
            here.w.take_state(&mut &state[..]).unwrap();
            for step in 0..8 * steps {
                for f in [&mut there, &mut here] {
                    if step % 31 == 9 {
                        let (it, until) = (all[step as usize % 12], f.w.frame + 20);
                        f.w.now(it, |w| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, until))
                    }
                    if step % 47 == 20 {
                        let it = [all[step as usize % 12]];
                        f.w.now_nobody(|w| AIGroup_groupIdle(w, &it, PLAYER))
                    }
                    if step % 60 == 59 {
                        hack(f, &all)
                    }
                    logic::update(&mut f.w)
                }
                assert_eq!(there.w.sums(), here.w.sums(), "{steps} steps a second, {before} before, step {step}")
            }
        }
    }
}

/// Who unpacks and has to let somebody pass does not go on unpacking on his way: what he had left is left when he sits again. Who dozes knew only when he would be done.
#[test]
fn who_makes_room_while_he_unpacks_is_done_as_much_later() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let [asleep, awake] = [false, true].map(|isThorough| {
            let mut f = field((FAST, steps, threads), GAME);
            f.w.isThorough = isThorough;
            paths::newMap(&mut f.w);
            let all: Vec<Obj> = (0..5).map(|i| f.put(b"Hacker", 1, 600.0 + 80.0 * i as Real, 500.0)).collect();
            let passes = f.put(b"Crusher", 1, 400.0, 500.0);
            (0..steps).for_each(|_| logic::update(&mut f.w));
            f.w.now_nobody(|w| AIGroup_groupMoveToPosition(w, &[passes], &Coord3D { x: 1400.0, y: 500.0, z: 0.0 }, false, PLAYER));
            (0..steps / 2).for_each(|_| logic::update(&mut f.w));
            hack(&mut f, &all);
            let (mut frames, mut haveMadeRoom) = (Vec::new(), 0);
            for step in 0..8 * steps {
                if step == steps / 6 {
                    for it in &all {
                        f.w.now(*it, |w| {
                            let ai = w.mine(w[*it].m_ai.unwrap());
                            AIUpdateInterface::aiMoveAwayFromUnit(w, ai, passes, CommandSourceType::CMD_FROM_AI)
                        })
                    }
                }
                logic::update(&mut f.w);
                let isOnWay = |it: &&Obj| f.w[f.w[f.w[**it].m_ai.unwrap()].m_states.unwrap()].m_temporaryState == AIStateType::AI_MOVE_OUT_OF_THE_WAY.0 as u32;
                haveMadeRoom = all.iter().filter(isOnWay).count().max(haveMadeRoom);
                frames.push(seen(&f, &all))
            }
            assert!(haveMadeRoom > 1, "{haveMadeRoom} have made room");
            frames
        });
        for (step, (asleep, awake)) in asleep.iter().zip(&awake).enumerate() {
            assert_eq!(asleep, awake, "{steps} steps a second, step {step}")
        }
    }
}

/// Two rows of soldiers shoot each other, and tanks drive through them, over those who have fallen, and back: who lies there is pushed, comes to rest again and sinks.
#[test]
fn the_dead_lie_still_and_nobody_can_tell() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let fight = |isThorough: bool| {
            let mut f = field((FAST, steps, threads), GAME);
            paths::newMap(&mut f.w);
            f.w.isThorough = isThorough;
            f.w.watch_it(true);
            for (i, j) in [(0, 1), (1, 0)] {
                f.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
            }
            let rows = [0, 1].map(|side| {
                (0..30).map(|i| f.put(b"Soldier", side, 300.0 + 120.0 * side as Real + 15.0 * (i % 3) as Real, 300.0 + 12.0 * i as Real)).collect::<Vec<Obj>>()
            });
            let tanks: Vec<Obj> = (0..3).map(|i| f.put(b"Crusher", 0, 350.0 + 40.0 * i as Real, 200.0)).collect();
            let mut frames = Vec::new();
            for step in 0..20 * f.steps {
                if step % (4 * f.steps) == 1 {
                    let to = |y: Real| Coord3D { x: 390.0, y, z: 0.0 };
                    let alive = |all: &[Obj]| all.iter().copied().filter(|it| f.w.isThere(*it) && !f.w[*it].isEffectivelyDead()).collect::<Vec<Obj>>();
                    let (rows, tanks) = ([alive(&rows[0]), alive(&rows[1])], alive(&tanks));
                    let there = to(if step / (4 * f.steps) % 2 == 0 { 800.0 } else { 200.0 });
                    f.w.now_nobody(|w| {
                        for (row, others) in [(&rows[0], &rows[1]), (&rows[1], &rows[0])] {
                            for (i, it) in row.iter().enumerate().filter(|_| !others.is_empty()) {
                                AIGroup_groupAttackObject(w, &[*it], others[i % others.len()], i32::MAX, PLAYER)
                            }
                        }
                        AIGroup_groupMoveToPosition(w, &tanks, &there, false, PLAYER)
                    })
                }
                logic::update(&mut f.w);
                frames.push((logic::seen(&mut f.w), f.w.the::<GameLogic>().objects.len()))
            }
            let turns = f.w.watch.as_ref().unwrap().turns["AIUpdateInterface"].count;
            (frames, turns)
        };
        let ((each, turns), (asleep, fewer)) = (fight(true), fight(false));
        for (step, (a, b)) in each.iter().zip(&asleep).enumerate() {
            assert_eq!(a, b, "{steps} steps a second, step {step}")
        }
        let left = each.last().unwrap().1;
        assert!(left < 50, "{left} are left");
        assert!(fewer * 5 < turns * 4, "{fewer} turns in place of {turns}")
    }
}

/// Who dies while he turns to face something stops turning in the first turn of his death, and only then can a tank push him aside: nobody dozes before he has had it.
#[test]
fn who_dies_while_he_turns_is_pushed_aside() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let [asleep, awake] = [false, true].map(|isThorough| {
            let mut f = field((FAST, steps, threads), GAME);
            f.w.isThorough = isThorough;
            paths::newMap(&mut f.w);
            for (i, j) in [(0, 1), (1, 0)] {
                f.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
            }
            let all: Vec<Obj> = (0..4).map(|i| f.put(b"Soldier", 1, 500.0 + 30.0 * i as Real, 500.0)).collect();
            let tank = f.put(b"Crusher", 0, 440.0, 503.0);
            f.w.now_nobody(|w| AIGroup_groupMoveToPosition(w, &[tank], &Coord3D { x: 900.0, y: 503.0, z: 0.0 }, false, PLAYER));
            for it in &all {
                f.w.now(*it, |w| {
                    let ai = w.mine(w[*it].m_ai.unwrap());
                    AIUpdateInterface::aiFacePosition(w, ai, &Coord3D { x: 300.0, y: 500.0, z: 0.0 }, CommandSourceType::CMD_FROM_AI)
                })
            }
            (0..steps / 6).for_each(|_| logic::update(&mut f.w));
            let turns = |it: &&Obj| f.w[f.w[**it].m_ai.unwrap()].m_locomotorGoalType == AIUpdateInterface_LocoGoalType::ANGLE;
            assert!(
                all.iter().filter(turns).count() > 1,
                "nobody turns: {:?}",
                all.iter().map(|it| f.w[f.w[*it].m_ai.unwrap()].m_locomotorGoalType).collect::<Vec<_>>()
            );
            for it in &all {
                f.w.now(*it, |w| Object_kill(w, *it))
            }
            let before: Vec<Coord3D> = all.iter().map(|it| *f.w[*it].getPosition()).collect();
            let mut frames = Vec::new();
            let mut pushed = 0;
            for _ in 0..3 * steps {
                logic::update(&mut f.w);
                let far = |(it, before): (&Obj, &Coord3D)| f.w.isThere(*it) && (f.w[*it].getPosition().x - before.x).abs() > 1.0;
                pushed = all.iter().zip(&before).filter(|it| far(*it)).count().max(pushed);
                frames.push(logic::seen(&mut f.w))
            }
            assert!(pushed > 1, "{pushed} were pushed");
            frames
        });
        assert!(asleep == awake, "{steps} steps a second: another game from step {:?} on", asleep.iter().zip(&awake).position(|(a, b)| a != b))
    }
}

/// An upgrade gives all tanks of a player more health, and wrecks too: one that lies still is dead again in the next step, as in the original, and nobody goes on shooting at it.
#[test]
fn who_is_dead_stays_dead_when_he_is_given_health() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let [asleep, awake] = [false, true].map(|isThorough| {
            let mut f = field((FAST, steps, threads), GAME);
            f.w.isThorough = isThorough;
            let it = f.put(b"Soldier", 1, 500.0, 500.0);
            (0..steps).for_each(|_| logic::update(&mut f.w));
            f.w.now(it, |w| Object_kill(w, it));
            let mut frames = Vec::new();
            for step in 0..steps {
                if step == steps / 2 {
                    f.w.now(it, |w| {
                        let body = Object::getActiveBody(w, it).unwrap();
                        ActiveBody::setMaxHealth(w, it, body, 200.0, MaxHealthChangeType::FULLY_HEAL)
                    })
                }
                logic::update(&mut f.w);
                frames.push((logic::seen(&mut f.w), f.w[it].isEffectivelyDead()))
            }
            frames
        });
        assert_eq!(asleep, awake, "{steps} steps a second");
        assert!(asleep.iter().filter(|(_, isDead)| !isDead).count() <= 1 && asleep.last().unwrap().1, "{steps} steps a second: {asleep:?}")
    }
}

thread_local!(static TURNS: std::cell::Cell<u32> = const { std::cell::Cell::new(0) });
/// Who carries an assault sleeps for good in the original once he is dead, also while his wreck still slides along: a push gives him no turn. One more would change the order of all turns behind it, and with it the whole battle.
#[test]
fn by_original_a_wreck_that_slides_sleeps_on() {
    let turns = |isPushed: bool| {
        let mut f = field((Order::Exact, 30, 1), GAME);
        f.w.done = Some(|_, done| {
            if let Done::Turn(module, _) = done
                && module.class() == AssaultTransportAIUpdate::NUMBER
            {
                TURNS.set(TURNS.get() + 1)
            }
        });
        let it = f.put(b"Carrier", 1, 500.0, 500.0);
        (0..30).for_each(|_| logic::update(&mut f.w));
        f.w.now(it, |w| Object_kill(w, it));
        (0..10).for_each(|_| logic::update(&mut f.w));
        TURNS.set(0);
        if isPushed {
            f.w.now(it, |w| {
                let mut w = w.be(it);
                let physics = w[it].m_physics.map(|it| w.mine(it)).unwrap();
                PhysicsBehavior::applyForce(&mut w, physics, &Coord3D { x: 400.0, y: 0.0, z: 0.0 })
            })
        }
        (0..20).for_each(|_| logic::update(&mut f.w));
        (TURNS.get(), f.w[it].getPosition().x)
    };
    let ((lies, here), (pushed, there)) = (turns(false), turns(true));
    assert!(there > here, "the push has moved it: {here} {there}");
    assert_eq!((lies, pushed), (0, 0), "turns of the AI behind its death")
}

/// Two thousand who sit and earn cost next to nothing: between two payments nobody has a turn, and nothing goes over all of them that is not a few instructions for each. Counted and not timed, where the system lets a program count.
#[test]
fn two_thousand_who_sit_cost_next_to_nothing() {
    let mut f = field((FAST, 60, 1), GAME);
    f.w.isThorough = false;
    let all: Vec<Obj> = (0..2000).map(|i| f.put(b"Hacker", 1, 20.0 + 40.0 * (i % 48) as Real, 20.0 + 40.0 * (i / 48) as Real)).collect();
    hack(&mut f, &all);
    // Until all have unpacked and have earned once
    (0..4 * f.steps).for_each(|_| logic::update(&mut f.w));
    f.w.watch_it(true);
    (0..10 * f.steps).for_each(|_| logic::update(&mut f.w));
    let turns = f.w.watch.take().unwrap().turns["HackInternetAIUpdate"].count as f32 / (10 * f.steps) as f32;
    // Each is paid every 1.7 seconds.
    assert!(turns < 2000.0 / (1.7 * 60.0) * 2.2, "{turns} turns in a step");
    if !threads::count_instructions() {
        return;
    }
    let [asleep, awake] = [false, true].map(|isThorough| {
        f.w.isThorough = isThorough;
        let begun = threads::clock(true);
        (0..4 * f.steps).for_each(|_| logic::update(&mut f.w));
        (threads::clock(true) - begun).as_nanos() as f32 * 5.0 / (4 * f.steps) as f32
    });
    println!("{asleep} instructions a step, and {awake} when nobody dozes");
    // In this build with all its assertions it was 2 and 15 millions when this was written.
    assert!(asleep < 3e6 && asleep * 6.0 < awake, "{asleep} instructions in a step, and {awake} when nobody dozes")
}
