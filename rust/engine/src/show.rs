//! What is seen as long as the logic has nothing to show of its own: models out of the player's files, each on its place, that turn round. It goes the way that a game will go: the thread of the logic reads the
//! models and writes the frames (`draw::format`), and the one that draws takes what is there.

#![allow(clippy::disallowed_methods)] // It is only seen.

use assets::{Assets, Picture, Wanted};
use draw::format::{self, SET_MAP, Unit};
use draw::gl;
use draw::model::ModelParts;
use draw::pose::{add, rotate};
use draw::scene::{Scene, View, Weather};
use files::{Disk, FileSystem};
use std::f64::consts::TAU;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender};

const ACROSS: usize = 8;
const MODELS: usize = 40;
const APART: f32 = 90.0;
const PALETTE: [u32; 5] = [0, 0x00d0_3020, 0x0030_60e0, 0x0030_b040, 0x00e0_c020];

/// What the thread that draws gets to know
pub enum Seen {
    Model(Box<ModelParts>),
    Skins(Vec<(u32, Picture)>),
    Frame(Vec<u32>),
}

/// On the side of the logic
pub struct Parade {
    to: Sender<Seen>,
    assets: Assets,
    names: Vec<Vec<u8>>,
    next: usize,
    /// Of each model: what the file hides, and how much smaller it is shown
    models: Vec<(u32, f32)>,
    frame: u32,
}

impl Parade {
    pub fn new(folders: &[Arc<dyn Disk>; 2], to: Sender<Seen>) -> Parade {
        let mut files = FileSystem::default();
        files.mount(b"", folders[0].clone());
        files.mount(b"C:\\Generals\\", folders[1].clone());
        files.init(b"C:\\Generals\\");
        let name = |path: &[u8]| path.rsplit(|&c| c == b'\\' || c == b'/').next().unwrap().to_vec();
        let names = files.getFileListInDirectory(b"Art\\W3D\\", b"*.w3d", false).iter().map(|path| name(path)).collect();
        Parade { to, assets: Assets::new(Arc::new(files), "english"), names, next: 0, models: Vec::new(), frame: 0 }
    }

    /// One more model, from all over the list. Not each file has one that stands by itself.
    fn add_model(&mut self) {
        let step = self.names.len() / (3 * MODELS) + 1;
        let Some(name) = self.names.get(self.next) else { return };
        self.next += step;
        let Some(loaded) = self.assets.model(&name[..name.len() - 4], Wanted::default()) else { return };
        let of_mesh = |mesh: &draw::model::MeshParts| {
            let bone = loaded.parts.rest[mesh.bone as usize];
            mesh.places
                .iter()
                .map(|&place| add(bone.place, rotate(bone.turn, place)))
                .fold(0.0, |most: f32, [x, y, z]| most.max((x * x + y * y + z * z).sqrt())) as f64
        };
        let radius = loaded.parts.meshes.iter().map(of_mesh).fold(0.0, f64::max) as f32;
        let corners: usize = loaded.parts.meshes.iter().map(|mesh| mesh.corners.len()).sum();
        if corners < 600 || radius < 1.0 {
            return;
        }
        self.models.push((loaded.hidden, 0.4 * APART / radius));
        let _ = self.to.send(Seen::Skins(self.assets.take_skins(true)));
        let _ = self.to.send(Seen::Model(Box::new(loaded.parts)));
    }

    pub fn frame(&mut self) {
        self.frame += 1;
        if self.models.len() < MODELS {
            self.add_model();
        }
        let turn = |at: usize| (self.frame as f64 / 240.0 + at as f64 * 0.13) * TAU / 2.0;
        let units: Vec<Unit> = (0..self.models.len())
            .map(|at| {
                let (hidden, scale) = self.models[at];
                let place = [at % ACROSS, at / ACROSS].map(|k| k as f32 * APART);
                Unit {
                    place: [place[0], place[1], 0.0],
                    turn: [0.0, 0.0, turn(at).sin(), turn(at).cos()].map(|k| (k * 32767.0) as i16),
                    look: at as u16,
                    hidden,
                    opacity: u16::MAX,
                    house: 1 + (at % (PALETTE.len() - 1)) as u8,
                    lights: SET_MAP,
                    id: at as u32 + 1,
                    slot: at as u32,
                    scale,
                    ..Unit::default()
                }
            })
            .collect();
        let _ = self.to.send(Seen::Frame(format::write(self.frame, &units, &[], &[])));
    }
}

/// On the side of the picture
pub struct Stage {
    scene: Scene,
    from: Receiver<Seen>,
    size: [i32; 2],
    /// When the last frame of the logic came
    came: f64,
}

impl Stage {
    pub fn new(size: [i32; 2], from: Receiver<Seen>) -> Stage {
        let mut scene = Scene::new();
        let mut weather = Weather::default();
        // One light from the left above, and some from everywhere
        weather.suns[0] = [-0.48, -0.36, 0.8, 0.0];
        weather.suns[3] = [0.9, 0.85, 0.75, 1.0];
        weather.suns[6] = [0.4, 0.4, 0.45, 0.0];
        for (house, colour) in weather.houses.iter_mut().zip(PALETTE) {
            let [r, g, b] = [16, 8, 0].map(|shift| (colour >> shift & 255) as f32 / 255.0);
            *house = [r, g, b, 1.0];
        }
        scene.weather = weather;
        Stage { scene, from, size, came: 0.0 }
    }

    pub fn draw(&mut self, now: f64, frame: f64) {
        for seen in self.from.try_iter() {
            match seen {
                Seen::Model(parts) => _ = self.scene.add_model(&parts),
                Seen::Skins(skins) => skins.iter().for_each(|(number, picture)| self.scene.add_skin(*number, &picture.head, &picture.bytes)),
                Seen::Frame(block) => {
                    self.scene.take_frame(&block);
                    self.came = now;
                }
            }
        }
        let middle = [(ACROSS - 1) as f32 * APART / 2.0, (MODELS / ACROSS - 1) as f32 * APART / 2.0, 0.0];
        let phase = (now - self.came) / frame;
        let view = View::look(add(middle, [0.0, -520.0, 420.0]), middle, self.size, if phase < 1.0 { phase as f32 } else { 1.0 }, now as f32);
        gl::clear_color(0.16, 0.18, 0.2, 1.0);
        gl::clear(gl::COLOR_BUFFER_BIT | gl::DEPTH_BUFFER_BIT | gl::STENCIL_BUFFER_BIT);
        self.scene.draw(&view);
    }
}
