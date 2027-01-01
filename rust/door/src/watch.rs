//! Computers play, and behind the door of each somebody reads his letters. What comes is held against what the engine itself says.

use crate::{Words, begin, files};
use door::{Door, Limit, Viewer, Who};
use enums::*;
use object::*;
use partition::PartitionManager;
use seen::{F, FIELDS, Guest, Listed, M, Row, View, has, rowOf};
use std::collections::{BTreeMap, VecDeque};
use std::time::Instant;
use world::{W, World};

struct Seat {
    player: u8,
    viewer: Viewer,
    guest: Guest,
    view: View,
    answers: VecDeque<(i32, (i32, u64))>,
    bytes: usize,
    most: usize,
    /// Of each building the last rows that were true while he saw it. What a lost letter said of it is told again, also when it lies in the fog by then.
    saw: BTreeMap<u32, Vec<Row>>,
    counts: Counts,
    /// The buildings on his screen when the host's machine died
    was: Option<Vec<[i32; 5]>>,
}
#[derive(Default, Debug)]
struct Counts {
    letters: u32,
    rows: u32,
    /// Rows of things that the engine would not show him
    forbidden: u32,
    /// Rows of buildings that he has seen just so and does not see now
    again: u32,
    /// Rows that say otherwise than the thing is
    unlike: u32,
    /// Things that the engine would show him, and the letters do not
    unseen: u32,
    things: u32,
    hidden: u32,
    events: u32,
}

pub fn watch(words: &Words) -> std::result::Result<(), String> {
    let settings = words.0.get(1).ok_or("watch: which game?")?;
    let (mut w, _) = begin(words, &files(words), settings)?;
    let last = words.number("last", 9000) as i32;
    let (beat, rtt, lost) = (words.number("every", 1) as i32, words.number("rtt", 4) as i32, words.number("lost", 0));
    let (from, isProved) = (words.number("from", 0) as i32, words.get("prove").is_some());
    let steps = w.steps() / 30;
    Door::keepMemories(&mut w);
    let mut door = Door::new(&mut w);
    door.look(&mut w);
    let wanted: Option<Vec<u8>> = words.get("seats").map(|text| text.split(',').filter_map(|player| player.parse().ok()).collect());
    let list = w.the::<PlayerList>().m_players.clone();
    let players = (0..list.len() as u8).filter(|i| w[list[*i as usize]].m_isPlayableSide && !w[list[*i as usize]].isPlayerObserver());
    let players = players.filter(|player| wanted.as_ref().is_none_or(|wanted| wanted.contains(player)));
    const SECRET: u32 = 12345;
    let mut seats: Vec<Seat> = players
        .map(|player| Seat {
            player,
            viewer: Viewer::new(Who::Player(player), SECRET, Limit::default()),
            guest: Guest::new(door.world.across, door.world.clear.len(), player),
            view: View { x: 0.0, y: 0.0, across: 300.0, up: 200.0 },
            answers: VecDeque::new(),
            bytes: 0,
            most: 0,
            saw: BTreeMap::new(),
            counts: Counts::default(),
            was: None,
        })
        .collect();
    let mut dice = 1u32;
    let mut chance = |of: u32| {
        dice = dice.wrapping_mul(1664525).wrapping_add(1013904223);
        (dice >> 8) % of
    };
    let (mut out, mut names) = (Vec::new(), 0);
    let [mut logic, mut reading, mut writing] = [0.0; 3];
    let (mut frames, mut all) = (0, 0xcbf2_9ce4_8422_2325_u64);
    while door.world.frame < last {
        let frame = door.world.frame;
        for seat in &mut seats {
            if frame % 150 == 0 {
                seat.look(&door, chance(1 << 20))
            }
        }
        // The host's machine has died: another one goes on with the same game and knows nothing of what was told.
        if frame as u32 == words.number("again", u32::MAX) {
            for seat in &mut seats {
                seat.viewer = Viewer::new(Who::Player(seat.player), SECRET + 1, Limit::default());
                seat.viewer.remember(&door.memories(&w, seat.player));
                seat.was = Some(seat.buildings());
                seat.guest = Guest::new(door.world.across, door.world.clear.len(), seat.player);
                seat.answers.clear()
            }
        }
        let isKept = words.get("words").is_some() && frame >= from;
        if isKept {
            if names == 0 {
                // Who begins to read here has to know all cells, and nothing of what was told before.
                door.world.turned = (0..door.world.clear.len() as u32).collect();
                for seat in &mut seats {
                    seat.viewer = Viewer::new(Who::Player(seat.player), SECRET, Limit::default());
                    seat.guest = Guest::new(door.world.across, door.world.clear.len(), seat.player);
                    seat.answers.clear()
                }
            }
            door.world.put(&mut out, names);
            names = door.world.names.len()
        }
        let shown = if isProved { shownTo(&mut w, &door, &seats) } else { Vec::new() };
        for (i, seat) in seats.iter_mut().enumerate() {
            if isProved {
                seat.note(&door, &shown[i])
            }
            let mut said = None;
            while let Some((at, confirmation)) = seat.answers.front().copied().filter(|(at, _)| *at <= frame) {
                let _ = at;
                seat.viewer.confirm(confirmation.0, confirmation.1);
                said = Some(confirmation);
                seat.answers.pop_front();
            }
            let begins = Instant::now();
            seat.viewer.look(&door);
            if frame % beat != 0 {
                writing += begins.elapsed().as_secs_f64();
                continue;
            }
            let letter = seat.viewer.letter(&door, &seat.view, 1200);
            writing += begins.elapsed().as_secs_f64();
            if isKept {
                let (newest, before) = said.unwrap_or((-1, 0));
                out.extend([seat.view.x, seat.view.y].map(|at| (at as f32).to_bits() as i32));
                out.extend([newest, before as i32, (before >> 32) as i32, letter.len() as i32]);
                out.extend(letter.chunks(4).map(|four| four.iter().rev().fold(0, |word, byte| word << 8 | *byte as i32)))
            }
            for byte in &letter {
                all = (all ^ u64::from(*byte)).wrapping_mul(0x100_0000_01b3)
            }
            (seat.bytes, seat.most) = (seat.bytes + letter.len(), seat.most.max(letter.len()));
            seat.counts.letters += 1;
            if chance(100) < lost {
                continue;
            }
            let arrived = seat.guest.read(&letter).map_err(|_| format!("player {}, frame {frame}: a letter that cannot be read", seat.player))?;
            seat.answers.push_back((frame + rtt, seat.guest.confirmation()));
            if let Some(arrived) = arrived {
                seat.counts.events += arrived.events.len() as u32;
                if isProved {
                    seat.arrived(&door, &shown[i], &arrived.listed, frame)
                }
            }
        }
        let begins = Instant::now();
        (0..steps).for_each(|_| logic::update(&mut w));
        logic += begins.elapsed().as_secs_f64();
        let begins = Instant::now();
        door.look(&mut w);
        reading += begins.elapsed().as_secs_f64();
        frames += 1
    }
    let per = |time: f64| time * 1000.0 / frames as f64;
    println!(
        "{frames} frames of 1/30 s, {} things, {} notes at the end; ms for each: logic {:.3}, reading {:.3}, letters for all {:.3}",
        door.world.things.len(),
        door.world.notes.len(),
        per(logic),
        per(reading),
        per(writing)
    );
    println!("all letters: {all:016x}");
    for seat in &seats {
        let seconds = frames as f64 / 30.0;
        println!(
            "player {}: {:.1} kbit/s, longest {} bytes, {} on his screen, {} texts, {:?}",
            seat.player,
            seat.bytes as f64 * 8.0 / 1000.0 / seconds,
            seat.most,
            seat.guest.shown.len(),
            seat.guest.notes.len(),
            seat.counts
        )
    }
    for seat in &seats {
        let (Some(was), now) = (&seat.was, seat.buildings()) else { continue };
        println!(
            "player {}: of {} buildings that he had on his screen when the host's machine died {} are there at the end, among {}",
            seat.player,
            was.len(),
            was.iter().filter(|it| now.contains(it)).count(),
            now.len()
        )
    }
    println!("Not there yet: {}", world::missing().join(", "));
    if let Some(file) = words.get("words") {
        let bytes: Vec<u8> = out.iter().flat_map(|word| word.to_le_bytes()).collect();
        std::fs::write(file, bytes).map_err(|error| format!("{file}: {error}"))?
    }
    let isBad = seats.iter().any(|seat| seat.counts.forbidden + seat.counts.unseen > 0);
    if isBad { Err("something is shown that he may not see, or not shown that he sees".into()) } else { Ok(()) }
}

fn key(row: &Row) -> [i32; 5] {
    [row[F::X], row[F::Y], row[F::LOOK], row[F::OWNER], row[F::ANGLE]]
}
impl Seat {
    fn buildings(&self) -> Vec<[i32; 5]> {
        self.guest.shown.values().filter(|it| it.row[F::MARKS] & M::BUILDING as i32 != 0).map(|it| key(&it.row)).collect()
    }
    /// He looks at one of his.
    fn look(&mut self, door: &Door, chance: u32) {
        let own: Vec<_> = door.world.things.iter().filter(|it| it.owner == self.player && it.marks & (M::INSIDE | M::SHOT) == 0).collect();
        if let Some(it) = own.get(chance as usize % own.len().max(1)) {
            (self.view.x, self.view.y) = (it.x as f64, it.y as f64)
        }
    }
    fn note(&mut self, door: &Door, shown: &[bool]) {
        for (i, it) in door.world.things.iter().enumerate() {
            self.counts.things += 1;
            self.counts.hidden += !shown[i] as u32;
            if shown[i] && !has(door.world.seenBy[i], self.player) {
                self.counts.unseen += 1;
                if self.counts.unseen < 4 {
                    println!(
                        "frame {}, player {}: the engine shows look {} with the marks {}, and the door does not",
                        door.world.frame, self.player, it.look, it.marks
                    )
                }
            }
            if shown[i] && it.marks & M::BUILDING != 0 {
                let row = rowOf(&door.world, i, self.player, 0);
                let rows = self.saw.entry(it.id).or_default();
                if rows.last() != Some(&row) {
                    rows.push(row);
                    if rows.len() > 40 {
                        rows.remove(0);
                    }
                }
            }
        }
    }
    /// Each row that comes is a thing that the engine shows him now, and says of it what is true.
    fn arrived(&mut self, door: &Door, shown: &[bool], listed: &[(u16, Listed)], frame: i32) {
        let mut rows: BTreeMap<[i32; 5], Vec<usize>> = BTreeMap::new();
        for i in (0..shown.len()).filter(|i| shown[*i]) {
            rows.entry(key(&rowOf(&door.world, i, self.player, 0))).or_default().push(i)
        }
        for (_, listed) in listed {
            let Some(row) = listed.row() else { continue };
            self.counts.rows += 1;
            let Some(twins) = rows.get(&key(row)) else {
                let isOld = self.saw.values().flatten().any(|old| old == row);
                if isOld {
                    self.counts.again += 1
                } else {
                    self.counts.forbidden += 1;
                    if self.counts.forbidden < 6 {
                        println!("frame {frame}, player {}: a row that the engine would not show: {row:?}", self.player)
                    }
                }
                continue;
            };
            let isSame = |i: &usize| rowOf(&door.world, *i, self.player, row[F::HOLDER])[..FIELDS] == row[..];
            self.counts.unlike += !twins.iter().any(isSame) as u32
        }
    }
}

/// What the original's client asks before it draws a thing (W3DView, W3DScene and StealthUpdate), for each of these players in the place of the one at the machine: for each row whether he sees it. It knows nothing of `World::see`.
fn shownTo(w: &mut World, door: &Door, seats: &[Seat]) -> Vec<Vec<bool>> {
    let isFirst = door.world.frame <= 0;
    w.ask(|w| {
        let objects: Vec<Obj> = door.world.things.iter().filter_map(|it| w.find::<Object>(it.id)).collect();
        seats
            .iter()
            .map(|seat| objects.iter().enumerate().map(|(i, it)| isShown(w, *it, seat.player, isFirst, door.isHidden(door.world.things[i].id))).collect())
            .collect()
    })
}
fn isShown(w: &W, it: Obj, player: u8, isFirst: bool, isHidden: bool) -> bool {
    let (me, list) = (&w[it], w.the::<PlayerList>());
    let owner = Object::getPlayerIndex(w, it);
    let isAlly = owner.is_some_and(|owner| owner == player || list.getRelationship(player, owner) == Relationship::ALLIES);
    if isAlly {
        return true;
    }
    if isHidden {
        return false;
    }
    let holder = me.m_containedBy;
    if holder.and_then(|holder| w[holder].m_contain).is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, it)) {
        return false;
    }
    let isDisguised = me.m_stealth.is_some_and(|stealth| w[stealth].m_disguised);
    let isInvisible = !me.isEffectivelyDead()
        && me.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
        && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
        && !isDisguised;
    if isInvisible {
        return false;
    }
    if let Some(holder) = holder {
        return isShown(w, holder, player, isFirst, false);
    }
    // It begins with the whole map beneath the fog, so all see its houses once.
    let isHouse = isFirst
        && Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE)
        && owner.is_none_or(|owner| list.getRelationship(player, owner) == Relationship::NEUTRAL);
    if isHouse {
        return true;
    }
    let status = w.the::<PartitionManager>().getShroudedStatus(w, it, player);
    matches!(status, ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR)
}
