//! The formats of the game's files. Each function takes the bytes of a file and gives what the original has of it in memory, as plain structs; nothing here opens a file or draws.

pub mod canon;
pub mod chunkio;
pub mod cursor;
pub mod datachunk;
pub mod dds;
pub mod gametext;
pub mod hanim;
pub mod pose;
pub mod sound;
pub mod structs;
pub mod tga;
pub mod w3d;
#[rustfmt::skip]
pub mod w3d_file;
