//! Fights: how long they last, and who was there when they began.
//!
//! **A fight** begins where somebody falls by another player's shot and none goes on within `APART` of there, and it is over when nobody has fallen in it for `QUIET` seconds. Of each player who has soldiers or guns in it: what stood **there** within
//! `REACH` when the first one fell, what **came** into it afterwards, and what he lost and took. Whoever wins small fights and loses large ones lets his good ones grow: that is what these numbers show.

use crate::{By, Kind, REACH, Stand, isNear};
use std::collections::{BTreeMap, BTreeSet};

const APART: f32 = 600.0;
const QUIET: f32 = 15.0;

/// One player in one fight, all in money
#[derive(Clone, Default, Debug)]
pub struct Side {
    pub there: f32,
    pub came: f32,
    pub lost: f32,
    pub took: f32,
    /// The fight is in his base.
    pub isHome: bool,
    who: BTreeSet<u32>,
}
#[derive(Clone, Debug)]
pub struct Fight {
    pub began: f32,
    pub last: f32,
    x: f32,
    y: f32,
    pub sides: BTreeMap<u8, Side>,
}
impl Fight {
    /// What has fallen in it, of all together
    pub fn size(&self) -> f32 {
        self.sides.values().map(|side| side.lost).sum()
    }
    /// Who stands near and is not known yet
    fn look<'a>(&mut self, stands: impl Iterator<Item = &'a Stand>, isBegin: bool) {
        for it in stands.filter(|it| matches!(it.kind, Kind::Soldier | Kind::Gun)) {
            let reach = if 1.5 * it.range > REACH { 1.5 * it.range } else { REACH };
            if !isNear(it.x, it.y, self.x, self.y, reach) {
                continue;
            }
            let side = self.sides.entry(it.owner).or_default();
            side.isHome |= it.isHome;
            if side.who.insert(it.id) {
                *if isBegin { &mut side.there } else { &mut side.came } += it.cost
            }
        }
    }
}
#[derive(Default)]
pub struct Fights {
    running: Vec<Fight>,
    pub over: Vec<Fight>,
}
impl Fights {
    /// `before`: how all stood a second ago, and who has fallen since then
    pub(crate) fn second(&mut self, time: f32, before: &BTreeMap<u32, Stand>, falls: &[(u32, By)], now: &BTreeMap<u32, Stand>) {
        for (id, by) in falls {
            let (Some(it), By::Player(by)) = (before.get(id), *by) else { continue };
            if by == it.owner {
                continue;
            }
            let near = self.running.iter().position(|fight| isNear(it.x, it.y, fight.x, fight.y, APART));
            let at = near.unwrap_or_else(|| {
                let mut fight = Fight { began: time, last: time, x: it.x, y: it.y, sides: BTreeMap::new() };
                fight.look(before.values(), true);
                self.running.push(fight);
                self.running.len() - 1
            });
            let fight = &mut self.running[at];
            fight.last = time;
            fight.sides.entry(it.owner).or_default().lost += it.cost;
            fight.sides.entry(by).or_default().took += it.cost
        }
        for fight in &mut self.running {
            fight.look(now.values(), false)
        }
        self.over.extend(self.running.extract_if(.., |fight| fight.last + QUIET < time))
    }
    /// Also those that go on
    pub fn all(&self) -> impl Iterator<Item = &Fight> {
        self.over.iter().chain(&self.running)
    }
}
