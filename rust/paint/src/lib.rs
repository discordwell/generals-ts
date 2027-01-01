//! Pictures that we draw ourselves, for "Graphics: Upscaled". Nothing here comes from a picture of the game: each is worked out from what a thing is, grain by grain and blade by blade, and always comes out the same.
//! They are drawn on the player's machine, once. To see them: rust/x run paint FOLDER [KIND...]
#![allow(clippy::disallowed_methods)] // A picture may have other last bits on another machine.

pub mod dry;
pub mod field;
pub mod ground;
pub mod puff;
pub mod stamp;
