//! Every class of modules can be made, saves itself, and is the same again when it is loaded.

use enums::{AIStateType, AttackStateMachine_StateType, LaserStatus, ModuleInterfaceType, ModuleType, ObjectID};
use math::basetype::{Coord3D, Region3D};
use object::*;
use saves::{Linked, Names};
use std::sync::Arc;
use thing::ObjectMembers;
use threads::Threads;
use world::{Order, World};
use xfer::{Snapshot, XferLoad, XferSave};

/// An object with one module of this class, out of an INI file that says nothing else of it
fn with(module: &ModuleTemplate, inside: &str, order: Order) -> (World, Obj, Arc<Rules>) {
    let mut rules = Rules::default();
    let word = if module.interfaces() & ModuleInterfaceType::MODULEINTERFACE_BODY.0 != 0 { "Body" } else { "Behavior" };
    let text = format!("Weapon Gun\nEnd\nObject Thing\n  {word} = {} ModuleTag_01\n{inside}  End\nEnd\n", module.name);
    INI::new(text.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Thing").unwrap());
    let rules = Arc::new(rules);
    let mut w = logic::begin(order, 7, rules.clone(), 2, Arc::new(Threads::new(1)));
    let object = w.now(Obj::default(), |w| logic::construct(w, template, None, Default::default()));
    (w, object, rules)
}
/// The team in which whoever is nobody's is has a number too.
fn namesFor(w: &World, object: Obj, rules: &Arc<Rules>) -> Names {
    let mut names = Names::new(rules.clone());
    w[object].m_team.into_iter().for_each(|team| names.addTeam(team, 1));
    names
}
fn saved(w: &mut World, object: Obj, rules: &Arc<Rules>) -> Vec<u8> {
    let (mut to, mut names) = (XferSave::default(), namesFor(w, object, rules));
    w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut to, names: &mut names })).unwrap();
    to.data
}

#[test]
fn every_class_of_modules_is_the_same_after_loading() {
    for module in TheModuleFactory.iter().filter(|it| it.moduleType == ModuleType::MODULETYPE_BEHAVIOR) {
        for order in [Order::Exact, Order::Fast(1)] {
            let (mut w, object, rules) = with(module, "", order);
            // The first time a machine without a state gets its first one.
            saved(&mut w, object, &rules);
            let bytes = saved(&mut w, object, &rules);
            let (mut w, object, rules) = with(module, "", order);
            let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
            let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
            assert_eq!((result, from.position()), (Ok(()), bytes.len()), "{}", module.name);
            assert!(saved(&mut w, object, &rules) == bytes, "{}", module.name);
            // In a loaded game nobody has the turn when what was loaded is put right.
            let own = *w[object].m_behaviors.last().unwrap();
            w.now(Obj::default(), |w| {
                if let Some(loadPostProcess) = moduleClass(w, own).loadPostProcess {
                    loadPostProcess(w, own)
                }
            })
        }
    }
}

/// A repair once gave men a second module with the tag of another one, and a mod may do so. Both blocks were read into the first of them, and nobody could load a game with such a man in it.
#[test]
fn two_modules_with_one_tag_are_both_read() {
    let module = TheModuleFactory.iter().find(|it| it.name == "VeterancyGainCreate").unwrap();
    let twice = || with(module, "  End\n  Behavior = DestroyDie ModuleTag_01\n", Order::Exact);
    let (mut w, object, rules) = twice();
    let bytes = saved(&mut w, object, &rules);
    let (mut w, object, rules) = twice();
    let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
    let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
    assert_eq!((result, from.position()), (Ok(()), bytes.len()))
}

/// A hacker at his work, or a jet that lands: each state of the machine that an AI has of its own goes into a saved game and out of it again. That of the hackers was forgotten once, and no game with one of them at work could be read.
#[test]
fn every_state_of_an_ai_can_be_saved() {
    for module in TheModuleFactory.iter().filter(|it| it.moduleType == ModuleType::MODULETYPE_BEHAVIOR) {
        let (mut w, object, _) = with(module, "", Order::Exact);
        let states = w.ask(|w| w[object].m_ai.map_or(&[][..], |ai| AIInterface::getMachine(w, ai).states));
        for state in states.iter().filter(|state| state.id >= 1000) {
            let (mut w, object, rules) = with(module, "", Order::Exact);
            let ai = w[object].m_ai.unwrap();
            w[ai].m_stateMachine.m_currentState = state.id;
            let bytes = saved(&mut w, object, &rules);
            let (mut w, object, rules) = with(module, "", Order::Exact);
            let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
            let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
            let ai = w[object].m_ai.unwrap();
            assert_eq!((result, w[ai].getCurrentStateID()), (Ok(()), state.id), "{}", module.name)
        }
    }
}

/// Whether somebody attacks a place or an object no file says, only the state that he is in. An attack on a place ended once with loading, since there was nobody there.
#[test]
fn an_attack_on_a_place_goes_on_after_loading() {
    let module = findModuleTemplate(b"AIUpdateInterface", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    for (state, isAttackingObject) in [(AIStateType::AI_ATTACK_POSITION, false), (AIStateType::AI_ATTACK_OBJECT, true)] {
        let (mut w, object, rules) = with(module, "", Order::Exact);
        let ai = w[object].m_ai.unwrap();
        let attack = w[ai].m_attackState.unwrap();
        w[ai].m_stateMachine.m_currentState = state.0 as u32;
        w[attack].m_isActive = true;
        w[attack].m_attackMachine.m_currentState = enums::AttackStateMachine_StateType::AIM_AT_TARGET.0 as u32;
        let bytes = saved(&mut w, object, &rules);
        let (mut w, object, rules) = with(module, "", Order::Exact);
        let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names })).unwrap();
        let ai = w[object].m_ai.unwrap();
        w.now(object, |w| moduleClass(w, ai.up()).loadPostProcess.unwrap()(w, ai.up()));
        assert_eq!(w[w[ai].m_attackState.unwrap()].m_isAttackingObject, isAttackingObject, "{state:?}")
    }
}

/// On his way back to what he guards somebody saves as much as while he stands there. Where he goes was saved too once, and no game with such a one could be read.
#[test]
fn a_guard_on_his_way_back_saves_no_more_than_one_who_stands() {
    let module = findModuleTemplate(b"AIUpdateInterface", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    for guards in [AIStateType::AI_GUARD, AIStateType::AI_GUARD_RETALIATE] {
        let [stands, goesBack] = [enums::AI_GUARD_IDLE, enums::AI_GUARD_RETURN].map(|state| {
            let (mut w, object, rules) = with(module, "", Order::Exact);
            let ai = w[object].m_ai.unwrap();
            let states = w[ai].m_states.unwrap();
            w[ai].m_stateMachine.m_currentState = guards.0 as u32;
            w[states].m_hasMachine = true;
            w[states].m_machine.m_currentState = state as u32;
            saved(&mut w, object, &rules).len()
        });
        assert_eq!(stands, goesBack, "{guards:?}")
    }
}

/// Its turrets were gone once after two changes had been merged, and a saved game with a tank in it could not be read any more.
#[test]
fn a_unit_has_the_turrets_that_its_data_name() {
    let module = findModuleTemplate(b"AIUpdateInterface", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    for (inside, count) in [("", 0), ("Turret\nEnd\n", 1), ("Turret\nEnd\nAltTurret\nEnd\n", 2)] {
        let (w, object, _) = with(module, inside, Order::Exact);
        let ai = w[object].m_ai.unwrap();
        assert_eq!(w[ai].m_turretAI.iter().flatten().count(), count)
    }
}

/// A dozer begins with what clears mines, and has none while he is at work. By the original's rules he keeps it: a fault of its loading.
#[test]
fn a_weapon_that_the_file_does_not_have_is_gone() {
    let module = findModuleTemplate(b"ActiveBody", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    let (mut w, object, rules) = with(module, "", Order::Fast(1));
    let bytes = saved(&mut w, object, &rules);
    let gun = rules.TheWeaponStore.find(rules.TheNameKeyGenerator.findKey(b"Gun").unwrap());
    w.now(object, |w| {
        let weapon = w.add(Weapon { m_template: gun, ..Default::default() }, object);
        w[object].m_weaponSet.m_weapons[0] = Some(weapon)
    });
    assert!(saved(&mut w, object, &rules) != bytes);
    let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
    let result = w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names }));
    assert_eq!((result, from.position()), (Ok(()), bytes.len()));
    assert!(w[object].m_weaponSet.m_weapons.iter().all(|weapon| weapon.is_none()));
    assert!(saved(&mut w, object, &rules) == bytes)
}

/// How steeply a gun can aim the file says, and not that the thing has one for which that counts: a loaded platform aimed at soldiers far below it, whom it could not hit.
#[test]
fn a_gun_out_of_a_file_aims_no_steeper_than_before() {
    let module = findModuleTemplate(b"ActiveBody", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, object, rules) = with(module, "", order);
        let gun = rules.TheWeaponStore.find(rules.TheNameKeyGenerator.findKey(b"Gun").unwrap());
        w.now(object, |w| {
            let weapon = w.add(Weapon { m_template: gun, m_pitchLimited: true, ..Default::default() }, object);
            w[object].m_weaponSet.m_weapons[0] = Some(weapon)
        });
        let bytes = saved(&mut w, object, &rules);
        let (mut w, object, rules) = with(module, "", order);
        let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names })).unwrap();
        assert!(w[object].m_weaponSet.m_hasPitchLimit, "{order:?}")
    }
}

/// Whoever had loaded a game had the power of his plants without their upgrade, and his base stood still.
#[test]
fn a_power_plant_out_of_a_file_gives_what_its_upgrade_adds() {
    for name in ["PowerPlantUpgrade", "OverchargeBehavior"] {
        let module = findModuleTemplate(name.as_bytes(), ModuleType::MODULETYPE_BEHAVIOR).unwrap();
        let (mut w, object, _) = with(module, "  End\n  EnergyBonus = 5\n  Body = InactiveBody ModuleTag_02\n", Order::Exact);
        let player = w.ask(|w| Object::getControllingPlayer(w, object)).unwrap();
        for (isOn, power) in [(false, 0), (true, 5)] {
            for own in w[object].m_behaviors.clone().iter().filter(|own| own.class() == module.class) {
                match own.down::<small::PowerPlantUpgrade>() {
                    Some(own) => w[own].m_upgradeMux.m_upgradeExecuted = isOn,
                    None => w[own.down::<powers::OverchargeBehavior>().unwrap()].m_overchargeActive = isOn,
                }
                w.now(Obj::default(), |w| moduleClass(w, *own).loadPostProcess.unwrap()(w, *own))
            }
            assert_eq!(w[player].m_energy.getProduction(0), power, "{name}")
        }
    }
}

/// Behind a loaded game all teams that a computer was making had the same number. When the script of the second one was done he went on behind the first one, for ever, and the game stood still.
#[test]
fn each_team_that_a_computer_makes_has_a_number_of_its_own_after_loading() {
    let mut before = AIPlayer { m_teamBuildQueue: vec![Default::default(); 2], m_teamReadyQueue: vec![Default::default()], ..Default::default() };
    let mut names = Names::new(Arc::new(Rules::default()));
    let mut file = XferSave::default();
    before.xfer(&mut Linked { xfer: &mut file, names: &mut names }).unwrap();
    let mut after = AIPlayer::default();
    after.xfer(&mut Linked { xfer: &mut XferLoad::new(&file.data), names: &mut names }).unwrap();
    let numbers: Vec<u32> = after.m_teamBuildQueue.iter().chain(&after.m_teamReadyQueue).map(|it| it.m_number).collect();
    assert_eq!((numbers, after.m_teamsQueued), (vec![0, 1, 2], 3))
}

/// Whoever shot at a place did not know in a loaded game that it was one. He looked for a thing there, found none, and stopped.
#[test]
fn an_attack_out_of_a_file_is_of_the_same_kind() {
    let module = findModuleTemplate(b"AIUpdateInterface", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    for (state, follows, isThing, isForced) in [
        (AIStateType::AI_ATTACK_POSITION, false, false, false),
        (AIStateType::AI_ATTACK_OBJECT, false, true, false),
        (AIStateType::AI_FORCE_ATTACK_OBJECT, false, true, true),
        (AIStateType::AI_ATTACK_AND_FOLLOW_OBJECT, true, true, false),
    ] {
        let (mut w, object, rules) = with(module, "", Order::Exact);
        let ai = w[object].m_ai.unwrap();
        let attack = w[ai].m_attackState.unwrap();
        w[ai].m_stateMachine.m_currentState = state.0 as u32;
        w[attack].m_isActive = true;
        w[attack].m_attackMachine.m_currentState = AttackStateMachine_StateType::AIM_AT_TARGET.0 as u32;
        let bytes = saved(&mut w, object, &rules);
        let (mut w, object, rules) = with(module, "", Order::Exact);
        let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names })).unwrap();
        let ai = w[object].m_ai.unwrap();
        w.now(Obj::default(), |w| moduleClass(w, ai.up()).loadPostProcess.unwrap()(w, ai.up()));
        let attack = &w[w[ai].m_attackState.unwrap()];
        assert_eq!((attack.m_follow, attack.m_isAttackingObject, attack.m_isForceAttacking), (follows, isThing, isForced), "{state:?}")
    }
}

/// One of several saves the game, or looks at it, and the others do not: it goes on with the same things and the same random numbers.
#[test]
fn whoever_saves_a_game_plays_the_same_one_as_the_others() {
    let ai = TheModuleFactory.iter().find(|it| it.name == "AIUpdateInterface").unwrap();
    let after = [false, true].map(|saves| {
        let (mut w, object, rules) = with(ai, "", Order::Fast(1));
        let kept = saves::Kept::ofNewGame(&w);
        w.put(kept);
        let more = w[object].m_more.unwrap();
        *w[more].m_visionSpiedBy.of(1) = 2;
        if saves {
            saves::save(&mut w, rules.clone()).unwrap();
            saved(&mut w, object, &rules);
        }
        let mut drawn = Vec::new();
        logic::updateWith(&mut w, |w| (0..3).for_each(|_| drawn.push(w.now_nobody(|w| w.int(0, 1 << 30)))));
        (drawn, w.sums())
    });
    assert_eq!(after[0].0, after[1].0);
    after[0].1.iter().zip(&after[1].1).for_each(|(one, other)| assert_eq!(one, other))
}

/// Somebody dies of a shot that arrives at the end of a frame, and then the game is saved: in the loaded one he goes in the next frame, as he would have here.
#[test]
fn who_has_just_died_goes_from_a_loaded_game_too() {
    let body = TheModuleFactory.iter().find(|it| it.name == "ActiveBody").unwrap();
    let (mut w, _, rules) = with(body, "", Order::Fast(1));
    let onField = |w: &mut World| {
        let hi = Coord3D { x: 500.0, y: 500.0, z: 1.0 };
        logic::newMap(w, ground::TerrainLogic::field(Region3D { lo: Coord3D::default(), hi }))
    };
    onField(&mut w);
    let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Thing").unwrap());
    let it = w.now_nobody(|w| TheThingFactory_newObject(w, template, None));
    let number = w.number(it);
    w.now(it, |w| TheGameLogic_destroyObject(w, it));
    let game = saves::SavedGame { blocks: vec![("CHUNK_GameLogic".into(), vec![0])] };
    let kept = saves::Kept { game, ..saves::Kept::ofNewGame(&w) };
    w.put(kept);
    let bytes = saves::save(&mut w, rules.clone()).unwrap();
    let mut again = saves::loadOn(&bytes, rules, Order::Fast(1), 7, Arc::new(Threads::new(1)), onField).unwrap();
    for w in [&mut w, &mut again] {
        assert!(w.find::<Object>(number).is_some());
        logic::update(w);
        assert!(w.find::<Object>(number).is_none())
    }
}

/// In a mission most players of its map have no side. The file said that they had no centers and no tunnels at all, where the original has lists for them, and so no mission that was saved could be loaded.
#[test]
fn who_has_no_side_has_supply_centers_all_the_same() {
    let ai = TheModuleFactory.iter().find(|it| it.name == "AIUpdateInterface").unwrap();
    let (mut w, _, rules) = with(ai, "", Order::Exact);
    let kept = saves::Kept::ofNewGame(&w);
    w.put(kept);
    let player = w.the::<PlayerList>().m_players[1];
    assert!(w[player].m_playerTemplate.is_none());
    w[player].m_supplyCenters.push(ObjectID(0x1234_5678));
    let file = saves::save(&mut w, rules).unwrap();
    assert!(file.windows(4).any(|it| *it == 0x1234_5678_u32.to_le_bytes()))
}

/// A beam that had just come down was as wide as it gets at once behind loading, and one that faded did not.
#[test]
fn a_beam_out_of_a_file_is_as_wide_as_it_was() {
    let module = findModuleTemplate(b"ParticleUplinkCannonUpdate", ModuleType::MODULETYPE_BEHAVIOR).unwrap();
    let inside = "    BeamTravelTime = 1000\n    WidthGrowTime = 1000\n";
    for (status, now, width) in
        [(LaserStatus::LASERSTATUS_BORN, 140, 1.0 / 3.0), (LaserStatus::LASERSTATUS_BORN, 200, 1.0), (LaserStatus::LASERSTATUS_DECAYING, 440, 2.0 / 3.0)]
    {
        let cannon = |w: &World, object: Obj| w.down::<_, powers::ParticleUplinkCannonUpdate>(*w[object].m_behaviors.last().unwrap()).unwrap();
        let (mut w, object, rules) = with(module, inside, Order::Exact);
        let this = cannon(&w, object);
        (w[this].m_startAttackFrame, w[this].m_startDecayFrame, w[this].m_laserStatus) = (100, 400, status);
        let bytes = saved(&mut w, object, &rules);
        let (mut w, object, rules) = with(module, inside, Order::Exact);
        w.frame = now;
        let (mut from, mut names) = (XferLoad::new(&bytes), namesFor(&w, object, &rules));
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names: &mut names })).unwrap();
        let this = cannon(&w, object);
        w.now(Obj::default(), |w| moduleClass(w, this.up()).loadPostProcess.unwrap()(w, this.up()));
        assert!(
            (w[this].m_orbitToTargetLaserRadius.m_currentWidthScalar - width).abs() < 1e-6,
            "{status:?} in {now}: {}",
            w[this].m_orbitToTargetLaserRadius.m_currentWidthScalar
        )
    }
}
