//! The rounder shapes of enhance_curves.rs on the graphics card, and which of them a unit gets: by how large it is in the picture. A model is made round when somebody on the map has it, those that are seen first, one after the other;
//! until then it is as the file has it. The plain models are not touched by any of this.

use crate::enhance_curves::{Bent, Curves, FINE, RELIEF, Round, Span};
use crate::enhance_relief::{Raised, Reliefs};
use crate::gl;
use crate::model::{Geometry, Model};
use crate::shadow::Rim;
use crate::store::Growing;

/// The model of the file, the rounder ones, and the one with reliefs (enhance_relief.rs), which is there from this step of the choice on
pub const LEVELS: usize = 2 + RELIEF;
const RAISED: u32 = 3;
/// A unit has its reliefs where a step of the world is at least so many points of the picture.
const NEAR: f32 = 2.0;
/// So many points of the picture may an edge lie beside its curve, by the steps of the choice. Then the next level has its turn.
pub const OFF: [f32; 2] = [0.8, 0.5];
/// Whoever is smaller in the picture, in points from its middle to its rim, is not made round for it.
const SMALL: f32 = 6.0;
/// So many triangles of the file are made round for one picture. One model at least.
const AT_ONCE: u32 = 600;
/// Bytes on the card, two thirds of them for shadows. So many are filled with models that somebody has whom nobody has looked at yet, and then only what comes into the picture. An evening with all armies knows some thousand models, and each takes half a megabyte. When they are full the rest stays as the file has it.
const MOST: usize = 256 << 20;
const AHEAD: usize = 96 << 20;

struct Known {
    errors: [f32; 1 + FINE.len()],
    spans: Vec<[Span; RELIEF + 1]>,
    walls: [Span; RELIEF + 1],
    is_soft: bool,
    has_relief: bool,
}

/// What is new goes to the card with the next picture, and is there alone then.
struct List<T> {
    buffer: Growing,
    new: Vec<T>,
    /// All that there ever were
    count: u32,
}

impl<T: Copy> List<T> {
    fn new(target: u32) -> List<T> {
        List { buffer: Growing::new(target), new: Vec::new(), count: 0 }
    }
    fn extend(&mut self, all: impl IntoIterator<Item = T>) {
        let before = self.new.len();
        self.new.extend(all);
        self.count += (self.new.len() - before) as u32;
    }
    fn bytes(&self) -> usize {
        self.count as usize * size_of::<T>()
    }
    fn give_back(&mut self) {
        self.buffer.give_back();
        self.new = Vec::new();
        self.count = 0;
    }
    fn send(&mut self) -> bool {
        let grows = self.buffer.append(&self.new);
        self.new = Vec::new();
        grows
    }
}

pub struct Shapes {
    /// By the number of the model. None inside if nothing about it is round.
    known: Vec<Option<Option<Known>>>,
    wanted: Vec<usize>,
    vertices: List<Bent>,
    indices: List<u32>,
    pub array: u32,
    rims: List<Rim>,
    rim_indices: List<u32>,
    pub rim_array: u32,
    reliefs: Reliefs,
}

impl Default for Shapes {
    fn default() -> Shapes {
        Shapes {
            known: Vec::new(),
            wanted: Vec::new(),
            vertices: List::new(gl::ARRAY_BUFFER),
            indices: List::new(gl::ELEMENT_ARRAY_BUFFER),
            array: gl::create_vertex_array(),
            rims: List::new(gl::ARRAY_BUFFER),
            rim_indices: List::new(gl::ELEMENT_ARRAY_BUFFER),
            rim_array: gl::create_vertex_array(),
            reliefs: Reliefs::new(),
        }
    }
}

impl Shapes {
    /// Which level a unit gets. `points` is how many points of the picture a step of the world is where it stands, `step` that of the choice.
    pub fn level(&mut self, model: usize, radius: f32, points: f32, step: u32) -> usize {
        if step == 0 {
            return 0;
        }
        match self.known.get(model) {
            Some(Some(Some(known))) if known.has_relief && step >= RAISED && points > NEAR => 1 + RELIEF,
            Some(Some(Some(known))) => {
                let step = (step as usize).min(OFF.len());
                (0..step).find(|&level| known.errors[level] * points <= OFF[step - 1]).unwrap_or(step)
            }
            Some(Some(None)) => 0,
            _ => {
                if radius * points > SMALL && !self.wanted.contains(&model) {
                    self.wanted.push(model);
                }
                0
            }
        }
    }

    pub fn span(&self, model: usize, batch: usize, level: usize) -> Span {
        self.of(model).map_or((0, 0), |known| known.spans.get(batch).map_or((0, 0), |spans| spans[level - 1]))
    }
    pub fn walls(&self, model: usize, level: usize) -> Span {
        self.of(model).map_or((0, 0), |known| known.walls[level - 1])
    }
    pub fn is_soft(&self, model: usize) -> bool {
        self.of(model).is_some_and(|known| known.is_soft)
    }
    fn of(&self, model: usize) -> Option<&Known> {
        self.known.get(model)?.as_ref()?.as_ref()
    }

    /// Makes some of those round that the last pictures wanted, or if they wanted none, some of `there`: those that somebody on the map has, whether he is in the picture or not, until AHEAD is full. What the page has only read, whatever may be built in this game and each state of it, mostly nobody ever sees.
    pub fn work(&mut self, models: &[Model], geometry: &Geometry, mut there: impl Iterator<Item = usize>, lay: impl FnOnce(&Shapes)) {
        self.known.resize_with(models.len(), || None);
        let mut done = 0;
        while done < AT_ONCE {
            let next = if self.wanted.is_empty() {
                if self.bytes() > AHEAD {
                    break;
                }
                there.find(|model| self.known.get(*model).is_some_and(|known| known.is_none()))
            } else {
                Some(self.wanted.remove(0))
            };
            let Some(model) = next else { break };
            if self.bytes() > MOST {
                self.known[model] = Some(None);
                continue;
            }
            done += models[model].batches.iter().map(|batch| batch.count / 3).sum::<u32>();
            let (batches, curves) = (&models[model].batches, Curves::of(&models[model], geometry));
            let raised =
                if batches.iter().any(|batch| self.reliefs.contains_key(&batch.look.texture)) { curves.with_reliefs(batches, &self.reliefs) } else { None };
            let has_relief = raised.is_some();
            self.known[model] = Some(raised.or_else(|| curves.round()).map(|round| self.take(round, has_relief)));
        }
        if done == 0 {
            return;
        }
        gl::bind_vertex_array(self.array);
        self.indices.send();
        let mut is_other = self.vertices.send();
        gl::bind_vertex_array(self.rim_array);
        self.rim_indices.send();
        is_other |= self.rims.send();
        if is_other {
            lay(self);
        }
        gl::bind_vertex_array(0);
    }

    /// What stands out of the picture with this number. The models that have it are made anew.
    pub fn set_relief(&mut self, skin: u32, relief: Vec<Raised>, models: &[Model]) {
        self.reliefs.insert(skin, relief);
        for (known, _) in self.known.iter_mut().zip(models).filter(|(_, model)| model.batches.iter().any(|batch| batch.look.texture == skin)) {
            *known = None;
        }
    }

    /// Every unit has the shape of its file again, and whoever wants them round has them made anew.
    pub fn give_back(&mut self) {
        self.known.clear();
        self.wanted.clear();
        self.vertices.give_back();
        self.indices.give_back();
        self.rims.give_back();
        self.rim_indices.give_back();
    }

    fn bytes(&self) -> usize {
        self.vertices.bytes() + self.indices.bytes() + self.rims.bytes() + self.rim_indices.bytes()
    }

    fn take(&mut self, Round { vertices, indices, mut spans, rims, mut walls, errors, is_soft }: Round, has_relief: bool) -> Known {
        let (first, start) = (self.vertices.count, self.indices.count);
        self.vertices.extend(vertices);
        self.indices.extend(indices.iter().map(|index| index + first));
        spans.iter_mut().flatten().for_each(|span| span.0 += start);
        let (first, start) = (self.rims.count, self.rim_indices.count);
        self.rims.extend(rims.rims);
        self.rim_indices.extend(rims.corners.iter().map(|index| index + first));
        walls.iter_mut().for_each(|span| span.0 += start);
        Known { errors, spans, walls, is_soft, has_relief }
    }

    /// Binds the array of the units and its buffer, or that of the walls, for whoever says what lies where in it.
    pub fn bind(&self, is_wall: bool) {
        gl::bind_vertex_array(if is_wall { self.rim_array } else { self.array });
        gl::bind_buffer(gl::ARRAY_BUFFER, if is_wall { self.rims.buffer.buffer } else { self.vertices.buffer.buffer });
    }
}
