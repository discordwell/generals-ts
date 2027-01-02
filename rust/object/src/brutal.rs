//! Not in the original: what a computer player of the fourth level, Brutal, remembers. What he does with it stands in the crate `computer`.

use crate::*;
use fields::fields;
use math::basetype::Coord3D;

fields! {
    /// Something of an enemy, as one of its own has seen it last. Of what has gone on since then it knows nothing.
    #[derive(Clone)]
    pub struct Sighting, state {
        m_id: ObjectID, state;
        m_thing: ThingTemplateRef = ThingTemplateRef::NONE, state;
        m_player: u8, state;
        m_pos: Coord3D, state;
        m_frame: u32, state;
        /// A share of the whole
        m_health: Real, state;
        /// Its place is in sight and it is not seen: for so many seconds, and whether it may have fallen before somebody looked
        m_watched: u32, state;
        m_isDoubtful: bool, state;
    }
}
fields! {
    /// One of its own soldiers or guns, as it was a second ago
    #[derive(Clone)]
    pub struct Own, state {
        m_id: ObjectID, state;
        /// What is left of what it has cost, by its health
        m_left: Real, state;
        /// The kind of whoever has hit it last
        m_by: ThingTemplateRef = ThingTemplateRef::NONE, state;
    }
}
fields! {
    /// What one sort of damage has taken from one kind of its own, in money. It fades in some minutes.
    #[derive(Clone)]
    pub struct Hurt, state {
        m_thing: ThingTemplateRef = ThingTemplateRef::NONE, state;
        /// A DamageType
        m_sort: i32, state;
        m_taken: Real, state;
    }
}
fields! {
    /// What one kind of an enemy's soldiers has taken from it, in money. It fades in some minutes.
    #[derive(Clone)]
    pub struct Grief, state {
        m_thing: ThingTemplateRef = ThingTemplateRef::NONE, state;
        m_taken: Real, state;
    }
}
/// What soldiers are out for, and so which piece of the computer leads them. One who is in no troop is at home.
#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
pub enum Duty {
    /// Against an enemy's base (troops.rs)
    #[default]
    Strike,
    /// For what stands open
    Raid,
    /// Beside something of its own
    Guard,
    /// A vehicle and those who shoot out of it
    Crew,
    /// One who works unseen among the houses of an enemy
    Unseen,
}
impl xfer::State for Duty {
    fn put(&self, to: &mut Vec<u8>) {
        to.push(*self as u8)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut number = 0u8;
        number.take(from)?;
        *self = [Duty::Strike, Duty::Raid, Duty::Guard, Duty::Crew, Duty::Unseen].into_iter().find(|it| *it as u8 == number).unwrap_or_default();
        Ok(())
    }
}
fields! {
    /// Soldiers who do one thing together
    #[derive(Clone)]
    pub struct Troop, state {
        m_soldiers: Vec<ObjectID>, state;
        /// Where it goes, and who stands there. Without one it is a place to look at.
        m_goal: Coord3D, state;
        m_target: ObjectID, state;
        /// It has met a stronger one, or is called home.
        m_isComingHome: bool, state;
        /// The first ones wait for the last ones.
        m_isGathering: bool, state;
        /// It brings more to the one that is at the front.
        m_isOnItsWay: bool, state;
        /// Of a raid: the last ones have come up with the first. Of one who works unseen: he is at it.
        m_hasGathered: bool, state;
        /// By where it goes, so that it meets nobody
        m_way: Vec<Coord3D>, state;
        /// What they are out for, and so which piece of the computer leads them
        m_duty: Duty, state;
        m_since: u32, state;
    }
}
fields! {
    /// Where a raid has been, or one who works unseen: nobody goes there again before this frame.
    #[derive(Clone)]
    pub struct Visited, state {
        m_pos: Coord3D, state;
        m_until: u32, state;
    }
}
fields! {
    /// For a building of this kind it has found no room, or no dozer got there: it does not try again before this frame.
    #[derive(Clone)]
    pub struct Vain, state {
        m_kind: i32, state;
        m_until: u32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct Brutal, state {
        /// Which of those in the crate `computer` he is (ways.rs, Manner). 0 but in trials
        m_manner: u8, state;
        /// By their numbers
        m_known: Vec<Sighting>, state;
        m_troops: Vec<Troop>, state;
        /// Who of its raids shoots at what by its word
        m_raidAims: Vec<(ObjectID, ObjectID)>, state;
        m_visited: Vec<Visited>, state;
        m_own: Vec<Own>, state;
        m_griefs: Vec<Grief>, state;
        m_hurts: Vec<Hurt>, state;
        /// Who goes to be repaired, or is
        m_patients: Vec<ObjectID>, state;
        m_scout: ObjectID, state;
        m_lastScouted: u32, state;
        /// The places where somebody may begin on this map that none of its own has seen yet
        m_unseenPlaces: Vec<Coord3D>, state;
        /// While it knows no building of an enemy: the pieces of the map at which nobody has looked for him yet
        m_unsearched: Vec<Coord3D>, state;
        /// Somebody has looked at all of them once, and found nobody.
        m_isSearched: bool, state;
        m_hasBegun: bool, state;
        /// What it has spent on income, on its army and on its base
        m_spent: [Real; 3], state;
        /// There is something to capture, and nobody who can, or the upgrade by which its soldiers can is missing.
        m_needsCapturer: bool, state;
        m_learns: AsciiString, state;
        /// Something of its own was hit by somebody whom none of its own has seen.
        m_isHitByHidden: bool, state;
        m_vain: Vec<Vain>, state;
        m_lastAttack: u32, state;
        /// Who shoots at whom by its word
        m_aims: Vec<(ObjectID, ObjectID)>, state;
        /// Who builds or gathers and hides from somebody
        m_hidden: Vec<ObjectID>, state;
        /// Who captures something, or is on his way to it, what, and until when he tries
        m_captures: Vec<Captor>, state;
        /// Who is on his way into which vehicle
        m_boards: Vec<(ObjectID, ObjectID)>, state;
        /// Who keeps his distance in this second (crews.rs), and at whom he shoots
        m_hands: Vec<(ObjectID, ObjectID)>, state;
    }
}
