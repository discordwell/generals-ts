//! What a match has made of each thing, for its picture alone (docs/own-models.md, "Only while something is so"): how much it has shot, whether it was badly hurt once, where it has been. It stands beside the rules: none of them reads it, and no
//! sum knows it, so nobody parts from the others by it. But it is the same on every machine, whoever comes late gets it with the state, and a saved game has it (`CHUNK_Stories`). src/engine/stories.ts notes the same in the other engine.

use crate::*;
use enums::KindOfType;
use world::One;
use xfer::State;

/// What is told of a thing, a bit for each, and in the two lowest how many of `STEPS` it has reached: an enemy may know that there are some, and not how many.
pub mod told {
    pub const SHOT: u8 = 3;
    /// It was really damaged once.
    pub const HURT: u8 = 1 << 2;
    /// It has finished a building.
    pub const BUILT: u8 = 1 << 3;
    /// He has been in a house that belongs to nobody, and has left it.
    pub const HOUSED: u8 = 1 << 4;
    /// It has driven over a parked car.
    pub const CRUSHED: u8 = 1 << 5;
    /// All who see it may know these.
    pub const OPEN: u8 = SHOT | HURT | BUILT | HOUSED | CRUSHED;
    /// He has come out of a tunnel a short while ago. For his own side and for whoever watches: an enemy would learn that there is a tunnel.
    pub const TUNNEL: u8 = 1 << 6;
}
/// So many vehicles, aircraft and houses that shoot, for each of the three marks
pub const STEPS: [u8; 3] = [1, 3, 6];
/// So many seconds somebody has earth on him from a tunnel.
const TUNNEL_SECONDS: u32 = 120;

#[derive(Clone, Copy, Default, PartialEq, Debug)]
struct Story {
    /// The number of the thing: its place may be that of somebody else by now.
    id: u32,
    shot: u8,
    told: u8,
    /// Until this frame he has just come out of a tunnel.
    tunnel: u32,
}
/// By the places of the things among the rows
#[derive(Default)]
pub struct Stories(Vec<Story>);
impl One for Stories {
    const NUMBER: usize = ones::STORIES;
}
impl State for Stories {
    fn put(&self, to: &mut Vec<u8>) {
        let all = || self.0.iter().enumerate().filter(|(_, story)| story.id != 0);
        (all().count() as u32).put(to);
        for (place, Story { id, shot, told, tunnel }) in all() {
            (place as u32).put(to);
            id.put(to);
            shot.put(to);
            told.put(to);
            tunnel.put(to)
        }
    }
    /// No sum knows it.
    fn put_share(&self, _: usize, _: usize, _: &mut Vec<u8>) {}
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut count = 0u32;
        count.take(from)?;
        self.0.clear();
        for _ in 0..count {
            let (mut place, mut story) = (0u32, Story::default());
            place.take(from)?;
            story.id.take(from)?;
            story.shot.take(from)?;
            story.told.take(from)?;
            story.tunnel.take(from)?;
            // No world has more rows of a class.
            if place >= MOST_PLACES {
                return Err(xfer::Error("STATE_STORIES"));
            }
            *self.at(place as usize) = story
        }
        Ok(())
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.0.iter_mut().for_each(|story| story.tunnel.retime(xfer::Unit::At, to))
    }
}
const MOST_PLACES: u32 = 1 << 20;

impl Stories {
    fn at(&mut self, place: usize) -> &mut Story {
        if self.0.len() <= place {
            self.0.resize(place + 1, Story::default())
        }
        &mut self.0[place]
    }
    fn get(&self, place: usize, id: u32) -> Story {
        self.0.get(place).copied().filter(|story| story.id == id).unwrap_or_default()
    }
    /// What is told of the thing with this number, which lies there: `told`
    pub fn of(&self, it: Obj, number: u32, frame: u32) -> u8 {
        let story = self.get(it.place(), number);
        if story.tunnel > frame { story.told | told::TUNNEL } else { story.told }
    }
    fn note(w: &mut Now, it: Obj, does: impl FnOnce(&mut Story)) {
        let id = w.number(it);
        let story = w.the_mut::<Stories>().at(it.place());
        if story.id != id {
            *story = Story { id, ..Story::default() }
        }
        does(story)
    }
    /// `told::HURT`, `BUILT`, `HOUSED` or `CRUSHED`: for the rest of its life
    pub fn mark(w: &mut Now, it: Obj, mark: u8) {
        if w.the::<Stories>().get(it.place(), w.number(it)).told & mark == 0 {
            Stories::note(w, it, |story| story.told |= mark)
        }
    }
    /// It has shot this one. Soldiers do not count, or some would have all their marks within a minute.
    pub fn shot(w: &mut Now, it: Obj, victim: Obj) {
        let is = |kind| Object::isKindOf(w, victim, kind);
        let isGun = || is(KindOfType::KINDOF_STRUCTURE) && (is(KindOfType::KINDOF_CAN_ATTACK) || is(KindOfType::KINDOF_FS_BASE_DEFENSE));
        if is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_AIRCRAFT) || isGun() {
            Stories::note(w, it, |story| {
                story.shot = STEPS[2].min(story.shot + 1);
                story.told = story.told & !told::SHOT | STEPS.iter().filter(|step| **step <= story.shot).count() as u8
            })
        }
    }
    pub fn leftTunnel(w: &mut Now, it: Obj) {
        let until = w.getFrame() + TUNNEL_SECONDS * stepsPerSecond(w);
        Stories::note(w, it, |story| story.tunnel = until)
    }

    /// For a saved game: number, shots, `told`, and for so many seconds he still has just come out of a tunnel. By their numbers
    pub fn all(w: &W) -> Vec<(ObjectID, u8, u8, u32)> {
        let (frame, steps) = (w.getFrame(), stepsPerSecond(w));
        let is = |story: &&Story| w.findObjectByID(ObjectID(story.id as i32)).is_some() && (story.told != 0 || story.shot != 0 || story.tunnel > frame);
        let mut all: Vec<_> =
            w.the::<Stories>().0.iter().filter(is).map(|it| (ObjectID(it.id as i32), it.shot, it.told, it.tunnel.saturating_sub(frame) / steps)).collect();
        all.sort_by_key(|(id, ..)| id.0);
        all
    }
    pub fn restore(w: &mut Now, (id, shot, told, seconds): (ObjectID, u8, u8, u32)) {
        let until = if seconds == 0 { 0 } else { w.getFrame() + seconds.min(TUNNEL_SECONDS) * stepsPerSecond(w) };
        if let Some(it) = w.findObjectByID(id) {
            Stories::note(w, it, |story| (story.shot, story.told, story.tunnel) = (shot.min(STEPS[2]), told & told::OPEN, until))
        }
    }
}
/// A car of the map, which nobody drives
pub fn isParkedCar(w: &W, it: Obj) -> bool {
    Object::isKindOf(w, it, KindOfType::KINDOF_VEHICLE) && Object::getControllingPlayer(w, it).is_none_or(|player| !w[player].m_isPlayableSide)
}
