//! A game as it goes over the line to the others, lies in a recording, and is played by a program without a picture: how it began, and the orders of each frame. Whoever has both has the game.

mod along;
mod began;
mod copies;
mod decided;
mod game;
mod handed;
mod pack;
pub mod rate;
pub mod recording;
mod rows;
pub use along::*;
pub use began::*;
pub use decided::*;
pub use game::*;
pub use handed::*;
pub use pack::*;
pub use rate::MSG_STEPS;
pub use rows::*;
