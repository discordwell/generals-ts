//! Orders as the bytes that go over the line to the others, the same as in src/engine/networkorders.ts. They may come from anybody: what the client of no player would have sent is none, for everybody alike.
//!
//! The kind, then the arguments in rows of the same sort: a letter, how many, and they themselves. Numbers that a machine has given by itself go by their names: things (T), sciences (S), upgrades (U) and special powers (P).

use crate::{Argument, Message};
use enums::{GameMessage_Type, ScienceType};
use math::basetype::RTS;
use object::*;

type Type = GameMessage_Type;

/// Nothing of a map is farther from its corner. Greater numbers and what is no number would be carried through the whole game.
const FARTHEST: Real = 100000.0;
/// The only numbers with a fraction are angles, and the greatest that the client says is INVALID_ANGLE. The logic takes a turn after the other away from an angle.
const WIDEST: Real = 100.0;

/// Every order that somebody at a screen can give, with the arguments that the client gives it.
fn isGiven(kind: Type, arguments: &[u8]) -> bool {
    let all = |letter: u8| arguments.iter().all(|it| *it == letter);
    match kind {
        Type::MSG_DOZER_CANCEL_CONSTRUCT
        | Type::MSG_SELL
        | Type::MSG_EXECUTE_RAILED_TRANSPORT
        | Type::MSG_DO_STOP
        | Type::MSG_DO_SCATTER
        | Type::MSG_INTERNET_HACK
        | Type::MSG_DO_CHEER
        | Type::MSG_TOGGLE_OVERCHARGE
        | Type::MSG_REMOVE_BEACON
        | Type::MSG_CREATE_FORMATION
        | Type::MSG_SET_MINE_CLEARING_DETAIL => arguments.is_empty(),
        // A mob that has a new member says a flag before each unit (SpawnBehavior). It counts as the number of no unit.
        Type::MSG_CREATE_SELECTED_GROUP | Type::MSG_CREATE_SELECTED_GROUP_NO_SOUND => {
            arguments.first() == Some(&b'b') && arguments.iter().all(|it| matches!(it, b'b' | b'o'))
        }
        Type::MSG_REMOVE_FROM_SELECTED_GROUP => all(b'o'),
        Type::MSG_DESTROY_SELECTED_GROUP | Type::MSG_SELF_DESTRUCT => arguments == b"b",
        Type::MSG_EXIT
        | Type::MSG_COMBATDROP_AT_OBJECT
        | Type::MSG_DO_ATTACK_OBJECT
        | Type::MSG_DO_FORCE_ATTACK_OBJECT
        | Type::MSG_GET_REPAIRED
        | Type::MSG_GET_HEALED
        | Type::MSG_DO_REPAIR
        | Type::MSG_RESUME_CONSTRUCTION
        | Type::MSG_DOCK => arguments == b"o",
        Type::MSG_ENTER => arguments == b"oo",
        Type::MSG_COMBATDROP_AT_LOCATION
        | Type::MSG_DO_FORCE_ATTACK_GROUND
        | Type::MSG_DO_MOVETO
        | Type::MSG_DO_ATTACKMOVETO
        | Type::MSG_DO_FORCEMOVETO
        | Type::MSG_ADD_WAYPOINT
        | Type::MSG_DO_SALVAGE
        | Type::MSG_PLACE_BEACON => arguments == b"l",
        Type::MSG_EVACUATE => matches!(arguments, b"" | b"l"),
        Type::MSG_CANCEL_UNIT_CREATE | Type::MSG_SWITCH_WEAPONS => arguments == b"i",
        Type::MSG_PURCHASE_SCIENCE => arguments == b"S",
        Type::MSG_CANCEL_UPGRADE => arguments == b"U",
        Type::MSG_DO_WEAPON => arguments == b"ii",
        Type::MSG_QUEUE_UNIT_CREATE => arguments == b"Ti",
        Type::MSG_ENABLE_RETALIATION_MODE => arguments == b"ib",
        Type::MSG_SET_RALLY_POINT => arguments == b"ol",
        Type::MSG_QUEUE_UPGRADE => arguments == b"oU",
        Type::MSG_DO_GUARD_OBJECT => arguments == b"oi",
        Type::MSG_DO_GUARD_POSITION => arguments == b"li",
        Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => arguments == b"lio",
        Type::MSG_DO_WEAPON_AT_LOCATION => matches!(arguments, b"ili" | b"ilio"),
        Type::MSG_DO_WEAPON_AT_OBJECT => arguments == b"ioi",
        Type::MSG_DO_SPECIAL_POWER => arguments == b"Pio",
        Type::MSG_DO_SPECIAL_POWER_AT_OBJECT => arguments == b"Poio",
        // The first game says no angle.
        Type::MSG_DO_SPECIAL_POWER_AT_LOCATION => arguments == if RTS::GENERALS() { &b"Ploio"[..] } else { b"Plroio" },
        Type::MSG_DOZER_CONSTRUCT => arguments == b"Tlr",
        Type::MSG_DOZER_CONSTRUCT_LINE => arguments == b"Tlrl",
        // As many as a text field of the game takes, and a 0.
        Type::MSG_SET_BEACON_TEXT => arguments.len() <= 257 && all(b'w'),
        // The ten groups of the keys
        kind if (Type::MSG_CREATE_TEAM0.0..=Type::MSG_CREATE_TEAM9.0).contains(&kind.0) => all(b'o'),
        kind => {
            arguments.is_empty()
                && ((Type::MSG_SELECT_TEAM0.0..=Type::MSG_SELECT_TEAM9.0).contains(&kind.0)
                    || (Type::MSG_ADD_TEAM0.0..=Type::MSG_ADD_TEAM9.0).contains(&kind.0))
        }
    }
}

struct Reader<'a> {
    rest: &'a [u8],
    last: i32,
}
impl Reader<'_> {
    fn byte(&mut self) -> Option<u8> {
        let (byte, rest) = self.rest.split_first()?;
        self.rest = rest;
        Some(*byte)
    }
    /// A whole number with 7 bits in a byte
    fn int(&mut self) -> Option<i32> {
        let mut n = 0u32;
        for shift in (0..35).step_by(7) {
            let byte = self.byte()?;
            n |= ((byte & 0x7f) as u32).wrapping_shl(shift);
            if byte & 0x80 == 0 {
                return Some((n >> 1) as i32 ^ -((n & 1) as i32));
            }
        }
        None
    }
    /// It says how far it is from the one before: units that are chosen together were often made together.
    fn id(&mut self) -> Option<i32> {
        self.last = self.last.wrapping_add(self.int()?);
        Some(self.last)
    }
    fn real(&mut self) -> Option<Real> {
        let (bytes, rest) = self.rest.split_first_chunk()?;
        self.rest = rest;
        Some(Real::from_le_bytes(*bytes)).filter(|it| it.is_finite())
    }
    fn name(&mut self) -> Option<Vec<u8>> {
        // As in TypeScript: a name that is longer than what is left ends where that does.
        let length = (self.int()?.max(0) as usize).min(self.rest.len());
        let (name, rest) = self.rest.split_at(length);
        self.rest = rest;
        Some(name.into())
    }
}

fn numberOf(rules: &Rules, letter: u8, name: &[u8]) -> Option<i32> {
    let key = rules.TheNameKeyGenerator.findKey(name)?;
    match letter {
        b'T' => Some(rules.TheThingFactory.find(key)).filter(|it| it.is_some()).map(|it| rules.TheThingFactory[it].m_templateID as i32),
        b'S' => rules.TheScienceStore.findScienceInfo(ScienceType(key.0)).map(|_| key.0),
        b'U' => Some(rules.findUpgradeByKey(key)).filter(|it| it.is_some()).map(|_| key.0),
        b'P' => Some(rules.TheSpecialPowerStore.find(key)).filter(|it| it.is_some()).map(|it| rules.TheSpecialPowerStore[it].m_id as i32),
        _ => None,
    }
}

/// orderFromBytes
pub fn fromBytes(rules: &Rules, player: u8, bytes: &[u8]) -> Option<Message> {
    fromNames(rules, player, bytes, |number| number)
}
/// The same from somebody who calls things by other names than their numbers: `thing` gives the number, or 0 for nobody.
pub fn fromNames(rules: &Rules, player: u8, bytes: &[u8], thing: impl Fn(i32) -> i32) -> Option<Message> {
    let mut from = Reader { rest: bytes, last: 0 };
    let kind = GameMessage_Type(from.int()?);
    let (mut letters, mut arguments) = (Vec::new(), Vec::new());
    while let Some(letter) = from.byte() {
        let count = from.int().filter(|it| *it > 0)?;
        for _ in 0..count {
            letters.push(letter);
            let one = |it: u32| Argument([it, 0, 0, 0]);
            arguments.push(match letter {
                b'l' => {
                    let place = [from.real()?, from.real()?, from.real()?];
                    if place.iter().any(|it| it.abs() > FARTHEST) {
                        return None;
                    }
                    Argument([place[0].to_bits(), place[1].to_bits(), place[2].to_bits(), 0])
                }
                b'r' => one(from.real().filter(|it| it.abs() <= WIDEST)?.to_bits()),
                b'i' => one(from.int()? as u32),
                b'b' => one((from.int()? != 0) as u32),
                b'o' => one(thing(from.id()?) as u32),
                b'w' => one(from.int()? as u32 & 0xffff),
                b'A'..=b'Z' => {
                    let name = from.name()?;
                    one(numberOf(rules, letter, &name)? as u32)
                }
                _ => return None,
            })
        }
    }
    isGiven(kind, &letters).then_some(Message { kind, player, arguments })
}
