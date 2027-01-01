//! What is to be seen or heard and is no thing, out of `object::Seen`: for whom it is, and what of it he may know. A rule writes it down as it happens; where the page of a single player asks whether it is his own, here it is said for whom.

use crate::capture::{Door, heightOf};
use crate::deeds::frames;
use enums::*;
use object::*;
use partition::PartitionManager;
use scripts::ScriptEngine;
use seen::{At, Event, For, KIND, wordsOf};
use std::collections::{BTreeMap, BTreeSet};
use world::{W, World};

/// What goes on with a thing until something ends it: its kind, and which of this kind
type Lasts = (u8, u32);

#[derive(Clone, Default)]
pub(crate) struct Heard {
    /// The numbers of the names in `World::names`
    names: BTreeMap<Vec<u8>, u32>,
    /// Things that nobody sees though they are there
    pub hidden: BTreeSet<u32>,
    /// Where those were that have gone since the last frame
    pub gone: BTreeMap<u32, At>,
    /// What has happened since somebody looked last
    waiting: Vec<Raw>,
    /// By the number of the thing, with the numbers of its things in the place of their rows
    lasting: BTreeMap<u32, Vec<(Lasts, Raw)>>,
}
/// An event whose things are not rows yet
#[derive(Clone)]
struct Raw {
    event: Event,
    things: Vec<ObjectID>,
}

const NONE: ObjectID = ObjectID::INVALID_ID;
/// A place on a thing, in 64ths
fn fine(at: f32) -> i32 {
    (at * 64.0).round() as i32
}
fn part(of: f32) -> i32 {
    (of * 1024.0).round() as i32
}

impl Door {
    pub(crate) fn nameOf(&mut self, name: &[u8]) -> u32 {
        if let Some(number) = self.heard.names.get(name) {
            return *number;
        }
        let number = self.world.names.len() as u32;
        self.world.names.push(name.to_vec());
        self.heard.names.insert(name.to_vec(), number);
        number
    }

    /// Takes what the engine has shown since the last time. `isBetween`: nobody looks now, so who has seen it is noted with it.
    pub(crate) fn hear(&mut self, w: &mut World, isBetween: bool) {
        let shown = std::mem::take(&mut w.the_mut::<Shown>().0);
        let before = self.heard.waiting.len();
        for (audience, seen) in shown {
            self.take(w, audience, seen)
        }
        // Whoever has gone into hiding and died there never comes out of it.
        self.heard.hidden.retain(|id| w.find::<Object>(*id).is_some());
        if isBetween {
            let mut waiting = std::mem::take(&mut self.heard.waiting);
            for raw in &mut waiting[before..] {
                let there = if raw.event.to == For::Thing { raw.things.first().and_then(|id| w.find::<Object>(id.0 as u32)) } else { None };
                let (partition, cell) = (w.the::<PartitionManager>(), self.cellOf(raw.event.at));
                let isUnseen = there.is_some_and(|it| self.isUnseen(w.rules::<Rules>(), w.number(it), w[it].m_template));
                raw.event.to = match (raw.event.to, there) {
                    (For::Thing, Some(it)) if isUnseen => w[it].m_team.map_or(For::Of(0), |team| For::Side(w[team].m_player)),
                    (For::Thing, Some(it)) => For::Of(partition.whoSees(w, it).0),
                    (For::Place | For::Thing, _) => For::Of(cell.map_or(0, |cell| self.world.clear[cell as usize])),
                    (to, _) => to,
                }
            }
            self.heard.waiting = waiting
        }
    }
    /// What has gathered stands in the World from now on, and what goes on with somebody.
    pub(crate) fn tell(&mut self) {
        let waiting = std::mem::take(&mut self.heard.waiting);
        self.world.events = waiting.into_iter().map(|raw| self.rows(raw)).collect();
        // Who has gone has nothing that goes on.
        let mut lasting = std::mem::take(&mut self.heard.lasting);
        lasting.retain(|id, _| self.rowOfID(ObjectID(*id as i32)).is_some());
        self.world.lasting.clear();
        for (id, all) in &lasting {
            if let Some(row) = self.rowOfID(ObjectID(*id as i32)) {
                let events = all.iter().map(|(_, raw)| self.rows(raw.clone())).collect();
                self.world.lasting.push((row, events))
            }
        }
        self.heard.lasting = lasting
    }
    fn cellOf(&self, at: At) -> Option<u32> {
        self.world.cellOf(at[0] as f64, at[1] as f64, self.world.cellSize())
    }
    fn rows(&self, raw: Raw) -> Event {
        let things: Vec<_> = raw.things.iter().map(|id| self.rowOfID(*id)).collect();
        // The parts that upgrades have given to a bomb in disguise are not those of what it looks like.
        let owner = things.first().copied().flatten().filter(|_| raw.event.kind == KIND::SUB_OBJECTS).and_then(|row| self.ownerInDisguise(row));
        Event { cell: self.cellOf(raw.event.at), things, to: owner.map_or(raw.event.to, For::Side), ..raw.event }
    }
    /// Where somebody is, or was when he went
    fn whereIs(&self, w: &mut World, id: ObjectID) -> Option<At> {
        match w.find::<Object>(id.0 as u32) {
            Some(it) => {
                let at = *w[it].getPosition();
                Some([at.x, at.y, heightOf(w.ask(|w| Object::getHeightAboveTerrain(w, it)), false)])
            }
            None => self.heard.gone.get(&(id.0 as u32)).copied().or_else(|| self.wasAt(id.0 as u32)),
        }
    }

    fn take(&mut self, w: &mut World, audience: Audience, seen: Seen) {
        let steps = w.steps();
        let ownerOf = |w: &World, id: ObjectID| w.find::<Object>(id.0 as u32).and_then(|it| w[it].m_team).map(|team| w[team].m_player);
        let to = match audience {
            Audience::Place => For::Place,
            Audience::Thing => For::Thing,
            Audience::Player(player) => For::One(player),
            Audience::All => For::All,
        };
        let above = |w: &mut World, pos: &math::basetype::Coord3D| {
            w.ask(|w: &W| [pos.x, pos.y, pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND)])
        };
        let rules = w.rules::<Rules>();
        let key = |key: NameKeyType| rules.TheNameKeyGenerator.keyToName(key).to_vec();
        let weapon = |weapon: WeaponTemplateRef| rules.TheWeaponStore[weapon].m_name.to_vec();
        // Its kind, its number or its name, the things that it is about, its own place if it has one, and its other words.
        let event = |kind: u8, number: i32, things: &[ObjectID], more: &[i32]| Raw {
            event: Event { kind, number: number as u16, more: more.to_vec(), to, ..Event::default() },
            things: things.to_vec(),
        };
        let sure = |raw: Raw| Raw { event: Event { isSure: true, ..raw.event }, ..raw };
        let toWhom = |raw: Raw, to: For| Raw { event: Event { to, ..raw.event }, ..raw };
        let (mut name, mut pos, mut end) = (None, None, None);
        // What begins or ends something that goes on: for whom it does, which, and whether it is over
        let mut lasts: Option<(ObjectID, Lasts, bool)> = None;
        let raw = match seen {
            Seen::Shot { who, weapon: which, slot, victim, pos, barrel } => {
                (name, end) = (Some(weapon(which)), Some(pos));
                event(KIND::SHOT, 0, &[who, victim], &[slot.0, barrel])
            }
            Seen::Burst { who, weapon: which, pos: at } => {
                (name, pos) = (Some(weapon(which)), Some(at));
                event(KIND::BURST, 0, &[NONE, who], &[])
            }
            Seen::Hit { victim, source, damageType, .. } => event(KIND::HIT, damageType.0, &[victim, source], &[]),
            Seen::Died { who, killer, damageType, deathType } => event(KIND::DIED, deathType.0, &[who, killer], &[damageType.0]),
            Seen::Effect { fx, who, pos: at } => {
                (name, pos) = (Some(key(fx)), Some(at));
                event(KIND::EFFECT, 0, &[who], &[])
            }
            Seen::Sound { name: sound, who, pos: at, .. } => {
                (name, pos) = (Some(sound.to_vec()), Some(at));
                event(KIND::SOUND, 0, &[who], &[])
            }
            Seen::Once { name: sound, who } => {
                name = Some(sound.to_vec());
                event(KIND::ONCE, 0, &[who], &[])
            }
            Seen::MiscSound { what, who, pos: at } => {
                (name, pos) = (Some(what.as_bytes().to_vec()), Some(at));
                event(KIND::MISC_SOUND, 0, &[who], &[])
            }
            Seen::Loop { name: sound, who, isOn, again } => {
                let number = self.nameOf(&sound);
                lasts = Some((who, (KIND::LOOP, number), !isOn));
                sure(event(KIND::LOOP, number as i32, &[who], &[isOn as i32 * (1 + again as i32)]))
            }
            Seen::Message { label } => {
                name = Some(label.to_vec());
                sure(event(KIND::MESSAGE, 0, &[], &[]))
            }
            Seen::Eva { message } => sure(event(KIND::EVA, message, &[], &[])),
            Seen::Floating { label, amount, pos: at, color } => {
                (name, pos) = (Some(label.to_vec()), Some(at));
                event(KIND::FLOATING, 0, &[], &[amount, color as i32])
            }
            Seen::Laser { laser, from, to, start, end: until, bone } => {
                (name, pos, end) = (Some(bone.to_vec()), Some(start), Some(until));
                lasts = Some((laser, (KIND::LASER, 0), false));
                toWhom(event(KIND::LASER, 0, &[NONE, laser, from, to], &[]), For::Place)
            }
            Seen::Stream { stream, source, projectile, victim, pos } => {
                end = Some(pos);
                event(KIND::STREAM, 0, &[stream, source, projectile, victim], &[])
            }
            Seen::Particles { system, who, offset, frames: long } => {
                name = Some(key(system));
                event(KIND::PARTICLES, 0, &[who], &[frames(steps, long) as i32, fine(offset.x), fine(offset.y), fine(offset.z)])
            }
            Seen::ParticlesAt { system, at } => {
                let place = at.Get_Translation();
                (name, pos) = (Some(key(system)), Some(math::basetype::Coord3D { x: place.X, y: place.Y, z: place.Z }));
                let turned: Vec<i32> = (0..3).flat_map(|row| (0..3).map(move |column| (row, column))).map(|(row, column)| part(at[row][column])).collect();
                event(KIND::PARTICLES_AT, 0, &[], &turned)
            }
            Seen::Animation { who, frames: long, isLoop } => event(KIND::ANIMATION, 0, &[who], &[frames(steps, long) as i32, isLoop as i32]),
            Seen::AnimationAt { who, frame } => {
                lasts = Some((who, (KIND::ANIMATION_AT, 0), false));
                sure(event(KIND::ANIMATION_AT, 0, &[who], &[frame as i32]))
            }
            Seen::Debris { who, look } => {
                lasts = Some((who, (KIND::DEBRIS, 0), false));
                let effect = key(look.fxFinal);
                let [first, flying, last] = &look.animations;
                let names = [&look.model[..], &first[..], &flying[..], &last[..], &effect[..]];
                let words = [look.isColored as i32, look.shadowType as i32].into_iter().chain(names.into_iter().flat_map(wordsOf));
                sure(event(KIND::DEBRIS, 0, &[who], &words.collect::<Vec<_>>()))
            }
            Seen::Fade { who, frames: long, isIn } => event(KIND::FADE, 0, &[who], &[frames(steps, long) as i32, isIn as i32]),
            Seen::Flash { who, by } => event(KIND::FLASH, 0, &[who, by], &[]),
            Seen::Uplink { who, status, laser, at, scorch } => {
                end = Some(at);
                lasts = Some((who, (KIND::UPLINK, 0), false));
                sure(event(KIND::UPLINK, status.0, &[who], &[laser.0, scorch as i32]))
            }
            Seen::Smoke { system, who, pos: on, slot, isEndless } => {
                let number = self.nameOf(&key(system));
                // A house that exploded long ago does not do so again for whoever comes by.
                lasts = Some((who, (KIND::SMOKE, slot), !isEndless));
                sure(event(KIND::SMOKE, number as i32, &[who], &[slot as i32, fine(on.x), fine(on.y), fine(on.z)]))
            }
            Seen::SmokeEnds { who, slots } => {
                if let Some(all) = self.heard.lasting.get_mut(&(who.0 as u32)) {
                    all.retain(|((kind, slot), _)| *kind != KIND::SMOKE || !slots.contains(slot))
                }
                sure(event(KIND::SMOKE_ENDS, 0, &[who], &[slots.start as i32, slots.end as i32]))
            }
            Seen::Decal { decal } => {
                let it = &decal.template;
                let words = [
                    decal.place as i32,
                    decal.player as i32,
                    decal.radius.round() as i32,
                    part(it.m_minOpacity),
                    part(it.m_maxOpacity),
                    it.m_shadowType as i32,
                    frames(steps, it.m_opacityThrobTime) as i32,
                    it.m_color,
                    it.m_onlyVisibleToOwningPlayer as i32,
                ];
                (name, pos) = (Some(it.m_name.to_vec()), Some(decal.pos));
                lasts = Some((decal.who, (KIND::DECAL, decal.place as u32), false));
                let raw = sure(event(KIND::DECAL, 0, &[NONE, decal.who], &words));
                if it.m_onlyVisibleToOwningPlayer { toWhom(raw, For::One(decal.player)) } else { raw }
            }
            Seen::DecalMoves { who, place, pos: at } => {
                pos = Some(at);
                let goesOn = self.heard.lasting.get_mut(&(who.0 as u32)).and_then(|all| all.iter_mut().find(|it| it.0 == (KIND::DECAL, place as u32)));
                let to = goesOn.map(|it| {
                    it.1.event.at = [at.x, at.y, 0.0];
                    it.1.event.to
                });
                toWhom(sure(event(KIND::DECAL_MOVES, 0, &[NONE, who], &[place as i32])), to.unwrap_or(For::Place))
            }
            Seen::DecalEnds { who, place } => {
                let was = self
                    .heard
                    .lasting
                    .get(&(who.0 as u32))
                    .and_then(|all| all.iter().find(|it| it.0 == (KIND::DECAL, place as u32)))
                    .map(|it| it.1.event.clone());
                lasts = Some((who, (KIND::DECAL, place as u32), true));
                let raw = sure(event(KIND::DECAL_ENDS, 0, &[NONE, who], &[place as i32]));
                match was {
                    Some(was) => Raw { event: Event { at: was.at, to: was.to, ..raw.event }, ..raw },
                    None => raw,
                }
            }
            Seen::Strafed { system, pos: at } => {
                (name, pos) = (Some(key(system)), Some(at));
                event(KIND::STRAFED, 0, &[], &[])
            }
            Seen::Scorch { pos: at, size } => {
                pos = Some(at);
                event(KIND::SCORCH, 0, &[], &[size.round() as i32])
            }
            Seen::Tint { who, tint, isOn } => {
                lasts = Some((who, (KIND::TINT, tint.0 as u32), !isOn));
                sure(event(KIND::TINT, tint.0, &[who], &[isOn as i32]))
            }
            Seen::Selected { who } => sure(event(KIND::SELECTED, 0, &[who], &[])),
            Seen::Deselected { who } => {
                // Nobody else can have had it selected.
                let Some(owner) = ownerOf(w, who) else { return };
                toWhom(sure(event(KIND::DESELECTED, 0, &[who], &[])), For::One(owner))
            }
            Seen::Offset { who, offset } => {
                lasts = Some((who, (KIND::OFFSET, 0), false));
                event(KIND::OFFSET, 0, &[who], &[fine(offset.x), fine(offset.y), fine(offset.z)])
            }
            Seen::Hidden { who, isHidden } => {
                // Nothing is said of it: who is hidden is seen by his own side alone, and for all others he goes and comes.
                if isHidden {
                    self.heard.hidden.insert(who.0 as u32)
                } else {
                    self.heard.hidden.remove(&(who.0 as u32))
                };
                lasts = Some((who, (KIND::HIDDEN, 0), !isHidden));
                toWhom(sure(event(KIND::HIDDEN, 0, &[who], &[isHidden as i32])), For::Thing)
            }
            Seen::Grid { who, isOn, range, whole, frames: long } => {
                lasts = Some((who, (KIND::GRID, 0), !isOn));
                sure(event(KIND::GRID, 0, &[who], &[isOn as i32, range.round() as i32, whole.round() as i32, long as i32]))
            }
            Seen::Radar { event: kind, who, pos: at } => {
                pos = Some(at);
                // The original marks a change of the battle plan on the radar of everybody, with its place.
                let to = match to {
                    For::All => ownerOf(w, who).map_or(For::Thing, For::Side),
                    to => to,
                };
                toWhom(sure(event(KIND::RADAR, kind, &[NONE, who], &[])), to)
            }
            Seen::Done { what, who, by, number } => {
                let owner = ownerOf(w, who);
                let own = owner.map_or(For::Thing, For::One);
                let (to, number) = match what {
                    Done::WorkBegins | Done::WorkEnds | Done::Veteran | Done::Suited | Done::Dropped => (For::Thing, number),
                    Done::Paid | Done::Bounty => (own, number),
                    Done::Built | Done::Repaired | Done::Made | Done::Researched | Done::NoMoreSupplies | Done::Stands => (own, number),
                    Done::Promoted | Done::BeaconFailed | Done::TooManyBeacons => (For::One(number as u8), number),
                    Done::BeaconPlaced => (For::Side(number as u8), number),
                };
                // A superweapon everybody hears of: whose, and which kind, and not where.
                if what == Done::Stands
                    && let (Some(owner), Some(it)) = (owner, w.find::<Object>(who.0 as u32))
                    && crate::notes::hasClock(w, it)
                {
                    let look = w.rules::<Rules>().thing(w[it].m_template).m_templateID as i32;
                    let raw = toWhom(sure(event(KIND::DONE, what as i32, &[], &[owner as i32, look])), For::All);
                    self.say(w, raw, None, None, None);
                }
                toWhom(sure(event(KIND::DONE, what as i32, &[who, by], &[number])), to)
            }
            Seen::Healed { who } => event(KIND::HEALED, 0, &[who], &[]),
            Seen::Detected { who, isMine } => sure(event(KIND::DETECTED, isMine as i32, &[who], &[])),
            Seen::Ping { who, found } => event(KIND::PING, 0, &[&[who], &found[..]].concat(), &[]),
            Seen::Icon { name: icon, pos: at, seconds, risePerSecond } => {
                (name, pos) = (Some(icon.to_vec()), Some(at));
                event(KIND::ICON, 0, &[], &[fine(seconds), fine(risePerSecond)])
            }
            Seen::SubObjects { who, show, hide } => {
                let mut words = vec![show.len() as i32];
                show.iter().chain(&hide).for_each(|name| words.extend(wordsOf(name)));
                let which = self.nameOf(&[&show[..], &hide[..]].concat().iter().flat_map(|name| [&name[..], b" "].concat()).collect::<Vec<u8>>());
                lasts = Some((who, (KIND::SUB_OBJECTS, which), false));
                sure(event(KIND::SUB_OBJECTS, 0, &[who], &words))
            }
            Seen::Sway { who, pitch, roll } => event(KIND::SWAY, 0, &[who], &[part(pitch), part(roll)]),
            Seen::Guns { who, guns } => {
                lasts = Some((who, (KIND::GUNS, 0), guns.is_empty()));
                let house = w.ask(|w| w.findObjectByID(who).map_or(math::basetype::Coord3D::default(), |it| *w[it].getPosition()));
                let one = |gun: &GunSeen| {
                    let from = gun.pos - house;
                    [gun.place as i32, gun.isFiring as i32, part(gun.angle), fine(from.x), fine(from.y), fine(from.z)]
                };
                sure(event(KIND::GUNS, 0, &[who], &guns.iter().flat_map(one).collect::<Vec<i32>>()))
            }
            Seen::Script { script, isFalse, place, whom, numbers } => {
                // The page has the scripts of the map, and not those of computers: what these do is nobody's business either.
                let Some((side, number)) = w.the::<ScriptEngine>().sideOf(script) else { return };
                let isComputers = w
                    .the::<PlayerList>()
                    .m_players
                    .get(side)
                    .is_some_and(|player| w[*player].m_playerType == PlayerType::PLAYER_COMPUTER && w[*player].m_isPlayableSide);
                if isComputers {
                    return;
                }
                let words = [&[isFalse as i32, place as i32, whom.player, side as i32][..], &numbers].concat();
                sure(event(KIND::SCRIPT, number as i32, &[], &words))
            }
            Seen::Wave { who, isOver } => {
                lasts = Some((who, (KIND::WAVE, 0), isOver));
                sure(event(KIND::WAVE, 0, &[who], &[isOver as i32]))
            }
            Seen::Rope { who, number, pos: at, length, most } => {
                pos = Some(at);
                lasts = Some((who, (KIND::ROPE, number as u32), false));
                sure(event(KIND::ROPE, number as i32, &[who], &[fine(length), fine(most)]))
            }
            Seen::RopesFall { who, frames: long } => {
                if let Some(all) = self.heard.lasting.get_mut(&(who.0 as u32)) {
                    all.retain(|it| it.0.0 != KIND::ROPE)
                }
                sure(event(KIND::ROPES_FALL, 0, &[who], &[frames(steps, long) as i32]))
            }
            // By what name scripts call it nobody has to know.
            Seen::Named { .. } | Seen::Launch { .. } | Seen::SilentShot { .. } => return,
        };
        let pos = pos.map(|pos| above(w, &pos));
        let end = end.map(|end| above(w, &end));
        let name = name.map(|name| self.nameOf(&name));
        let raw = self.say(w, raw, name, pos, end);
        if let Some((who, which, isOver)) = lasts {
            let all = self.heard.lasting.entry(who.0 as u32).or_default();
            all.retain(|it| it.0 != which);
            if !isOver {
                all.push((which, raw))
            }
        }
    }
    fn say(&mut self, w: &mut World, mut raw: Raw, name: Option<u32>, pos: Option<At>, end: Option<At>) -> Raw {
        if let Some(name) = name {
            raw.event.number = name as u16
        }
        let at = pos.or_else(|| self.whereIs(w, *raw.things.first()?));
        raw.event.at = at.unwrap_or_default();
        raw.event.end = end;
        // Of somebody who has come and gone while nobody looked nobody knows where he was.
        if at.is_some() || !matches!(raw.event.to, For::Place | For::Thing) {
            self.heard.waiting.push(raw.clone())
        }
        raw
    }
}
