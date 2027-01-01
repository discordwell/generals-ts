//! What a program needs to play behind the door, and some that do. docs/players.md says how somebody writes one.
//!
//! This crate knows the form of what goes through the door (`seen`) and nothing of the engine: what a player here does not get through [`Player::look`] he cannot have.

mod book;
mod example;
mod net;
mod orders;
mod outside;
mod plan;
#[cfg(test)]
mod tests;
mod trial;
pub use book::*;
pub use example::Example;
use example::Own;
pub use net::Net;
pub use orders::*;
pub use outside::*;
pub use plan::{Plan, Planned};
pub use seen::{F, FACT, Glance, KIND, M, NOBODY, NOTE, Row};
pub use trial::{Fighter, Trial};

/// Somebody who plays. He is asked again and again, at the same distance in time, and everything that he knows he has from here.
pub trait Player: Send {
    /// Before the first look: who he is, the ground of the map, and what the rules say of each thing
    fn begin(&mut self, begin: &Begin);
    /// What he sees now, and his orders
    fn look(&mut self, seen: &Glance, orders: &mut Orders);
}

/// What everybody knows who sits down at this map
#[derive(Clone, Default)]
pub struct Begin {
    /// His number in the list of players: `F::OWNER` of what is his
    pub player: u8,
    /// The numbers of those who play against him
    pub enemies: Vec<u8>,
    /// How often he is asked: 30ths of a second from one look to the next
    pub every: u32,
    pub book: std::sync::Arc<Book>,
    pub ground: std::sync::Arc<Ground>,
}

/// He does nothing.
pub struct Idle;
impl Player for Idle {
    fn begin(&mut self, _: &Begin) {}
    fn look(&mut self, _: &Glance, _: &mut Orders) {}
}
