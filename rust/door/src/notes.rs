//! What stands in the notes of a letter (`seen::NOTE`): of his own things what the buttons ask, of everybody's what can be seen and has no place in a row, and of the players what each of them, or all, may know.

use crate::capture::{Door, WATCHER, halves, turretOf};
use crate::deeds::{boxes, deeds, frames, more, powers, production, weapons};
use bitflags::ObjectStatusMaskType;
use enums::*;
use object::*;
use players::VictoryConditions;
use seen::{About, For, M, NOTE, Note, Thing};
use world::{W, World};

/// What of a thing's status anybody can see, or finds out when he points at it. What it is at or can do is its owner's affair, and so is that it hides.
const OPEN: [ObjectStatusTypes; 17] = [
    ObjectStatusTypes::OBJECT_STATUS_DESTROYED,
    ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION,
    ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE,
    ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS,
    ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET,
    ObjectStatusTypes::OBJECT_STATUS_PARACHUTING,
    ObjectStatusTypes::OBJECT_STATUS_HIJACKED,
    ObjectStatusTypes::OBJECT_STATUS_AFLAME,
    ObjectStatusTypes::OBJECT_STATUS_BURNED,
    ObjectStatusTypes::OBJECT_STATUS_WET,
    ObjectStatusTypes::OBJECT_STATUS_SOLD,
    ObjectStatusTypes::OBJECT_STATUS_UNDERGOING_REPAIR,
    ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING,
    ObjectStatusTypes::OBJECT_STATUS_MASKED,
    ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET,
    ObjectStatusTypes::OBJECT_STATUS_FAERIE_FIRE,
    ObjectStatusTypes::OBJECT_STATUS_DEPLOYED,
];
/// The same of its bonus: what a soldier wears or waves
const SHOWN: [WeaponBonusConditionType; 8] = [
    WeaponBonusConditionType::WEAPONBONUSCONDITION_HORDE,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_NATIONALISM,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_ENTHUSIASTIC,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_SUBLIMINAL,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_FANATICISM,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_FRENZY_ONE,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_FRENZY_TWO,
    WeaponBonusConditionType::WEAPONBONUSCONDITION_FRENZY_THREE,
];
/// The riders of a bike are seen on it.
const RIDERS: std::ops::RangeInclusive<i32> = ObjectStatusTypes::OBJECT_STATUS_RIDER1.0..=ObjectStatusTypes::OBJECT_STATUS_RIDER8.0;

/// A power of this thing has a clock on everybody's screen.
pub(crate) fn hasClock(w: &World, it: Obj) -> bool {
    clocks(w, it).next().is_some()
}
fn clocks(w: &World, it: Obj) -> impl Iterator<Item = (&SpecialPowerModule, &SpecialPowerTemplate)> {
    let (rules, modules) = (w.rules::<Rules>(), w[it].m_behaviors.iter().filter(move |_| w[it].m_specialPowerBits.any()));
    modules.filter_map(move |module| {
        let module = &w[w.down::<BehaviorModule, SpecialPowerModule>(*module)?];
        let data: &SpecialPowerModuleData = rules.moduleDatas.get(module.m_moduleData);
        let power = data.m_specialPowerTemplate.is_some().then(|| rules.specialPower(data.m_specialPowerTemplate))?;
        power.m_publicTimer.then_some((module, power))
    })
}

/// So many things are looked at together.
const PIECE: usize = 128;
/// The notes of some things, and the names in them that have no number yet, each behind the place of its note
#[derive(Default)]
struct Piece {
    notes: Vec<Note>,
    names: Vec<(usize, Vec<u8>)>,
}

pub(crate) fn read(w: &mut World, door: &mut Door) {
    let mut notes = std::mem::take(&mut door.world.notes);
    notes.clear();
    let objects = w.the::<GameLogic>().objects.clone();
    let pieces: Vec<&[Obj]> = objects.chunks(PIECE).collect();
    let all = w.look_each(pieces.len(), |world, w, piece| {
        let mut some = Piece::default();
        pieces[piece].iter().for_each(|it| ofThing(world, w, door, *it, &mut some));
        some
    });
    for some in all {
        let first = notes.len();
        notes.extend(some.notes);
        for (at, name) in some.names {
            let name = door.nameOf(&name);
            notes[first + at].names.push(name)
        }
    }
    asTrueOnes(door, &objects, &mut notes);
    ofPlayers(w, door, &objects, &mut notes);
    door.world.notes = notes
}
fn ofThing(world: &World, w: &W, door: &Door, it: Obj, some: &mut Piece) {
    let open = ObjectStatusMaskType::of(OPEN).0 | RIDERS.fold(0, |bits, rider| bits | 1 << rider);
    let shown = SHOWN.iter().fold(0, |bits, it| bits | 1 << it.0);
    let (row, kind) = (door.twins[it.place()].row, &door.twins[it.place()].kind);
    if row == u32::MAX {
        return;
    }
    let (me, marks) = (&w[it], door.world.things[row as usize].marks);
    let about = About::Thing(row);
    let second = turretOf(world, it, door.twins[it.place()].was.disguise, 1);
    let steps = |angle: f32, steps: f32| ((angle / std::f32::consts::TAU * steps).round() as i32).rem_euclid(steps as i32);
    // That it is hidden and has been found out is in its marks.
    let seems = halves(me.m_status.0 & open).map(|word| word as i32);
    let bonus = me.m_weaponBonusCondition & shown;
    let isOff = marks & M::OFF != 0;
    if me.m_status.0 & open != 0 || bonus != 0 || isOff || second.is_some() {
        let mut words: Vec<i32> = seems.into();
        words.extend(halves(me.m_disabledMask.0).map(|word| word as i32));
        words.push(bonus as i32);
        words.extend(second.map_or([0; 2], |(angle, pitch)| [steps(angle, 256.0), steps(pitch, 64.0)]));
        some.notes.push(Note { kind: NOTE::SEEMS, about, to: For::Thing, words, ..Note::default() })
    }
    let boxes = boxes(world, kind);
    if let Some((count, true)) = boxes {
        some.notes.push(Note { kind: NOTE::BOXES, about, to: For::Thing, words: vec![count], ..Note::default() })
    }
    let Some(owner) = me.m_team.map(|team| w[team].m_player) else { return };
    let player = w.the::<PlayerList>().getNthPlayer(owner);
    // Nobody plays the neutral ones, and a shell has no buttons.
    if !w[player].m_isPlayableSide || marks & M::SHOT != 0 {
        return;
    }
    if let Some((template, whose)) = door.twins[it.place()].was.disguise {
        let look = w.rules::<Rules>().thing(template).m_templateID as i32;
        some.notes.push(Note { kind: NOTE::DISGUISE, about, to: For::Side(owner), words: vec![look, whose], ..Note::default() })
    }
    let mut words: Vec<i32> =
        [me.m_status.0, me.m_disabledMask.0, me.m_objectUpgradesCompleted.0].into_iter().flat_map(halves).map(|word| word as i32).collect();
    let most = me.m_body.and_then(|body| w.down::<BodyModule, ActiveBody>(body)).map_or(0, |body| w[body].m_maxHealth.round() as i32);
    let commands = me.m_more.map(|more| world[more].m_commandSetStringOverride.to_vec()).filter(|name| !name.is_empty());
    let (made, builder) = (door.rowOfID(me.m_producerID), door.rowOfID(me.m_builderID));
    let bonus = [me.m_weaponBonusCondition as i32, me.m_curWeaponSetFlags.0 as i32];
    let to = For::One(owner);
    if let Some((count, false)) = boxes {
        some.notes.push(Note { kind: NOTE::BOXES, about, to, words: vec![count], ..Note::default() })
    }
    if let Some(hole) = kind.hole.map(|hole| &w[hole]).filter(|hole| hole.m_rebuildTemplate.is_some()) {
        let look = w.rules::<Rules>().thing(hole.m_rebuildTemplate).m_templateID as i32;
        some.notes.push(Note { kind: NOTE::HOLE, about, to, words: vec![look], things: vec![door.rowOfID(hole.m_reconstructingID)], ..Note::default() })
    }
    if kind.hasWeapons {
        some.notes.push(Note { kind: NOTE::WEAPONS, about, to, words: weapons(world, it).map(|word| word as i32).into(), ..Note::default() })
    }
    if kind.hasPlaces {
        let places = air::placesOf(world, it);
        let words = places.iter().map(|place| (*place == u32::MAX) as i32).collect();
        let things = places.iter().map(|place| door.rowOfID(ObjectID(*place as i32))).collect();
        some.notes.push(Note { kind: NOTE::PARKING, about, to, words, things, ..Note::default() })
    }
    let (at, more) = (deeds(w, it, kind), more(w, world, it, kind));
    let (powers, queue) = (powers(w, it), kind.production.map(|it| production(w, it)).unwrap_or_default());
    if let Some((words, things)) = more {
        let things = things.into_iter().map(|it| door.rowOfID(it)).collect();
        some.notes.push(Note { kind: NOTE::MORE, about, to, words, things, ..Note::default() })
    }
    words.push(at as i32);
    words.extend(bonus);
    words.push(most);
    some.names.extend(commands.map(|name| (some.notes.len(), name)));
    some.notes.push(Note { kind: NOTE::STATE, about, to, words, things: vec![made, builder], ..Note::default() });
    for (kind, words) in [(NOTE::POWERS, powers), (NOTE::PRODUCTION, queue)] {
        if !words.is_empty() {
            some.notes.push(Note { kind, about, to, words, ..Note::default() })
        }
    }
}

/// Of each thing of his own a player is told what its buttons ask. One without that, which looks like his, would be a front. So whose it seems to be is told of it what he is told of a true one that he has, at rest. Has he none, he knows it anyway.
fn asTrueOnes(door: &Door, objects: &[Obj], notes: &mut Vec<Note>) {
    /// Where NOTE::STATE has what it is at: that its AI has nothing to do, and that it is moving
    const DEEDS: usize = 12;
    const IDLE: i32 = 1;
    const MOVING: i32 = 1 << 2;
    for it in objects {
        let row = door.twins[it.place()].row;
        if row == u32::MAX || door.twins[it.place()].was.disguise.is_none() {
            continue;
        }
        let me = &door.world.things[row as usize];
        // Its own side may be whom it seems to belong to, and knows what it is.
        if me.owner == me.seemsOwner {
            continue;
        }
        let isLike = |other: &Thing| other.look == me.seemsLook && other.owner == me.seemsOwner && other.marks & M::DEAD == 0;
        let Some(like) = door.world.things.iter().position(isLike) else { continue };
        let (about, to) = (About::Thing(like as u32), For::One(me.seemsOwner));
        let mut copies: Vec<Note> = notes.iter().filter(|note| note.about == about && note.to == to).cloned().collect();
        for note in &mut copies {
            note.about = About::Thing(row);
            if note.kind == NOTE::STATE {
                note.words[DEEDS] = note.words[DEEDS] & !(IDLE | MOVING) | if me.speed == 0.0 { IDLE } else { MOVING }
            }
        }
        notes.append(&mut copies)
    }
}

fn ofPlayers(w: &World, door: &mut Door, objects: &[Obj], notes: &mut Vec<Note>) {
    let (list, rules, steps) = (w.the::<PlayerList>(), w.rules::<Rules>(), w.steps());
    let victory = w.the::<VictoryConditions>();
    let mut clocksOf = vec![(Vec::new(), Vec::new()); list.getPlayerCount()];
    for it in objects {
        // A building that is not finished has no clock.
        let isReady = !w[*it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !w[*it].isEffectivelyDead();
        let Some(owner) = w[*it].m_team.map(|team| w[team].m_player).filter(|_| isReady) else { continue };
        for (module, power) in clocks(w, *it) {
            let (words, names) = &mut clocksOf[owner as usize];
            words.extend([frames(steps, module.m_availableOnFrame) as i32, (module.m_pausedCount > 0) as i32]);
            names.push(door.nameOf(&power.m_name))
        }
    }
    for (i, player) in list.m_players.iter().enumerate() {
        let (it, about) = (&w[*player], About::Player(i as u8));
        if !it.m_isPlayableSide {
            continue;
        }
        let isOut = victory.m_isDefeated.has(i as u8) || it.m_isPlayerDead;
        // What chance has made of him nobody is told before the end: he sees it when he sees him.
        let words = vec![!isOut as i32, it.isPlayerObserver() as i32];
        let stands = door.stands.iter().find(|(whose, _)| usize::from(*whose) == i);
        if let Some((_, more)) = stands {
            let words = [&words[..], more].concat();
            notes.push(Note { kind: NOTE::WHO, about, to: For::One(WATCHER), words, ..Note::default() })
        }
        let to = if stands.is_some() { For::Of(!(1 << WATCHER)) } else { For::All };
        notes.push(Note { kind: NOTE::WHO, about, to, words, ..Note::default() });
        let (words, names) = std::mem::take(&mut clocksOf[i]);
        if !names.is_empty() {
            notes.push(Note { kind: NOTE::CLOCKS, about, to: For::All, words, names, ..Note::default() })
        }
        let to = For::One(i as u8);
        let mut words = vec![it.m_rankLevel, it.m_skillPoints, it.m_sciencePurchasePoints, it.m_levelUp, it.m_levelDown];
        words.extend([it.m_radarCount, it.m_disableProofRadarCount, it.m_radarDisabled as i32, frames(steps, it.m_energy.m_powerSabotagedTillFrame) as i32]);
        words.extend([it.m_upgradesCompleted.0, it.m_upgradesInProgress.0].into_iter().flat_map(halves).map(|word| word as i32));
        for change in &it.m_kindOfPercentProductionChangeList {
            words.extend(halves(change.m_kindOf.0).map(|word| word as i32));
            words.extend([change.m_percent.to_bits() as i32, change.m_ref as i32])
        }
        notes.push(Note { kind: NOTE::PLAYER, about, to, words, ..Note::default() });
        let lists = [&it.m_sciences, &it.m_sciencesDisabled, &it.m_sciencesHidden];
        let words = lists.iter().map(|all| all.len() as i32).collect();
        let names = lists.into_iter().flatten().map(|science| door.nameOf(rules.TheNameKeyGenerator.keyToName(NameKeyType(science.0)))).collect();
        notes.push(Note { kind: NOTE::SCIENCES, about, to, words, names, ..Note::default() });
        if victory.m_singleAllianceRemaining {
            let score = &it.m_scoreKeeper;
            let destroyed = [&score.m_totalUnitsDestroyed, &score.m_totalBuildingsDestroyed].map(|all| all.values().sum::<i32>());
            let words = vec![
                score.m_totalUnitsBuilt,
                score.m_totalUnitsLost,
                destroyed[0],
                score.m_totalBuildingsBuilt,
                score.m_totalBuildingsLost,
                destroyed[1],
                score.m_totalMoneyEarned,
                score.m_totalMoneySpent,
                score.m_currentScore,
            ];
            notes.push(Note { kind: NOTE::SCORE, about, to: For::All, words, names: vec![door.nameOf(&it.m_side)], ..Note::default() })
        }
    }
}
