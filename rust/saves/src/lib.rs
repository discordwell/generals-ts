//! Saved games in the form of the original: a file of blocks, each with its name and its length. What an engine writes the other one reads.
//!
//! A block that no crate knows yet goes from the file that was loaded into the next one as it was, so a game can be loaded and saved before all of it is there.

mod dump;
mod gameclient;
mod gamelogic;
mod gamestate;
mod ghostobjects;
mod judge;
mod names;
mod playerlist;
mod scriptengine;
mod teamfactory;
pub use dump::*;
pub use gamestate::*;
pub use judge::*;
pub use names::*;
