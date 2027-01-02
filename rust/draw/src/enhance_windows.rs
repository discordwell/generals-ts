//! "Upscaled", pictures from step 2 on: by night lit windows throw their light on the ground before them, and nothing else does: no lamp, no flame, no wall that is dark.
//!
//! The game draws a wall with lit windows twice: first a picture that is black but for the windows, and then the wall itself is added to it. A model of our own has such a picture of what shines. So what shines is asked of the picture:
//! of each such wall the card draws once how bright it is along its foot, near the ground, as a row of points, and each house in sight throws the rows of its walls on the ground.

use std::collections::{BTreeMap, BTreeSet};

use crate::enhance_light::Sheet;
use crate::format::Unit;
use crate::gl;
use crate::model::{Blend, Geometry, Model, Stage, Vertex};
use crate::pose::{Vector, add, dot, rotate};
use crate::store::Skin;

/// What is higher above the ground throws no light on it that one sees.
const HIGH: f32 = 24.0;
/// A wall is so long and so large at least, without what lies above that.
const LONG: f32 = 7.0;
const LARGE: f32 = 60.0;
/// So many of its walls a house has at most, the largest.
const MOST: usize = 12;
/// Faces that lie so near each other, and look nearly the same way, are one wall.
const NEAR: f32 = 3.0;
const APART: f32 = 12.0;
/// Points of a row, rows, and the heights at which a wall is looked at for each
const WIDE: i32 = 64;
const ROWS: usize = 1024;
const SLICES: u32 = 16;
/// So far from the wall one still sees its light.
const REACH: f32 = 26.0;

/// A triangle on which something shines, in a model at rest
#[derive(Clone, Copy, Debug)]
pub struct Face {
    pub places: [Vector; 3],
    /// Away from the wall
    pub normal: Vector,
    pub coordinates: [[f32; 2]; 3],
    /// The number of its picture
    pub skin: u32,
}

/// A point of a wall as the card takes it: how far along it is, from 0 to 1, how high, where in the picture, and its row
#[repr(C)]
#[derive(Clone, Copy, Debug)]
struct Point {
    along: f32,
    high: f32,
    coordinates: [f32; 2],
    row: f32,
}

/// Seen from above: where it begins, the way along it, with what is before it on the right, and how long it is
#[derive(Clone, Debug)]
pub struct Wall {
    pub from: [f32; 2],
    pub along: [f32; 2],
    pub long: f32,
    pub faces: Vec<Face>,
}

/// Its light on the ground: the middle of the wall's foot and the way along it, half its length, and its row
#[repr(C)]
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Beam {
    place: [f32; 4],
    size: [f32; 2],
}

/// Where windows are lit on a model of the game: the faces that are drawn once more, when the wall is added to them.
pub fn lit(model: &Model, geometry: &Geometry) -> Vec<Face> {
    let faces = |blend: Blend| {
        model.batches.iter().filter(move |batch| batch.look.blend == blend && batch.look.stage < Stage::Levels).flat_map(|batch| {
            geometry.indices[batch.first as usize..][..batch.count as usize]
                .as_chunks::<3>()
                .0
                .iter()
                .map(|corners| (batch.look.texture, corners.map(|k| &geometry.vertices[k as usize])))
        })
    };
    let key = |corners: &[&Vertex; 3]| corners.map(|vertex| (vertex.bone, vertex.place.map(f32::to_bits)));
    let walls: BTreeSet<_> = faces(Blend::Add).map(|(skin, corners)| (key(&corners), skin)).collect();
    let is_lit = |skin: u32, corners: &[&Vertex; 3]| {
        let key = key(corners);
        // Some lamps are added to themselves.
        walls.range((key, 0)..=(key, u32::MAX)).any(|&(_, wall)| wall != skin)
    };
    faces(Blend::None)
        .filter(|(skin, corners)| is_lit(*skin, corners))
        .map(|(skin, corners)| {
            let pose = |bone: u16| model.poses[model.seen[bone as usize] as usize];
            let turned = corners.map(|vertex| rotate(pose(vertex.bone).turn, vertex.normal.map(|k| k as f32 / 32767.0)));
            let places = corners.map(|vertex| add(pose(vertex.bone).place, rotate(pose(vertex.bone).turn, vertex.place)));
            Face { places, normal: add(add(turned[0], turned[1]), turned[2]), coordinates: corners.map(|vertex| vertex.coordinates), skin }
        })
        .collect()
}

/// The walls among these faces: upright, of some size, and near the ground
pub fn walls(faces: &[Face]) -> Vec<Wall> {
    /// The way it looks, how far it lies that way, and from where to where it goes
    struct Side {
        out: [f32; 2],
        far: f32,
        reach: [f32; 2],
        area: f32,
        faces: Vec<Face>,
    }
    let over = |[x, y]: [f32; 2], place: Vector| x * place[0] + y * place[1];
    let mut found: Vec<_> = faces
        .iter()
        .filter_map(|face| {
            let [a, b, c] = face.places;
            let [u, v] = [b, c].map(|place| [place[0] - a[0], place[1] - a[1], place[2] - a[2]]);
            let cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            let (long, flat) = (dot(cross, cross).sqrt(), cross[0].hypot(cross[1]));
            let [low, high] = [f32::min, f32::max].map(|pick| pick(pick(a[2], b[2]), c[2]));
            // Of a face that reaches up further only its foot counts.
            let area = 0.5 * long * ((HIGH - low) / (high - low).max(0.01)).clamp(0.0, 1.0);
            let sign = if dot(cross, face.normal) < 0.0 { -1.0 } else { 1.0 };
            (flat > 0.9 * long && area > 0.0).then(|| (area, [cross[0], cross[1]].map(|k| sign * k / flat), face))
        })
        .collect();
    found.sort_by(|a, b| b.0.total_cmp(&a.0));
    let mut sides: Vec<Side> = Vec::new();
    for (area, out, face) in found {
        let far = over(out, face.places[0]);
        let at = |side: &Side| {
            face.places.map(|place| over([-side.out[1], side.out[0]], place)).iter().fold([f32::MAX, f32::MIN], |[from, to], &k| [from.min(k), to.max(k)])
        };
        let same = sides.iter_mut().find(|side| {
            let [from, to] = at(side);
            side.out[0] * out[0] + side.out[1] * out[1] > 0.94
                && (side.far - over(side.out, face.places[0])).abs() < NEAR
                && from < side.reach[1] + APART
                && to > side.reach[0] - APART
        });
        match same {
            Some(side) => {
                let [from, to] = at(side);
                side.reach = [side.reach[0].min(from), side.reach[1].max(to)];
                side.area += area;
                side.faces.push(*face);
            }
            None => {
                let mut side = Side { out, far, reach: [0.0; 2], area, faces: vec![*face] };
                side.reach = at(&side);
                sides.push(side);
            }
        }
    }
    sides.retain(|side| side.area > LARGE && side.reach[1] - side.reach[0] > LONG);
    sides.sort_by(|a, b| b.area.total_cmp(&a.area));
    sides.truncate(MOST);
    sides
        .into_iter()
        .map(|Side { out: [x, y], far, reach: [from, to], faces, .. }| Wall {
            from: [x * far - y * from, y * far + x * from],
            along: [-y, x],
            long: to - from,
            faces,
        })
        .collect()
}

impl Beam {
    /// `along`: what is before the wall is on its right.
    pub fn new(middle: [f32; 2], along: [f32; 2], half: f32, row: usize) -> Beam {
        Beam { place: [middle[0], middle[1], along[0], along[1]], size: [half, row as f32] }
    }
    /// The least and the greatest of where its light may fall
    pub fn bounds(&self) -> [[f32; 2]; 2] {
        let [x, y, a, b] = self.place;
        let long = self.size[0] + 0.5 * REACH;
        let corners = [(-long, 0.0), (long, 0.0), (-long, REACH), (long, REACH)].map(|(along, away)| [x + a * along + b * away, y + b * along - a * away]);
        [f32::min, f32::max].map(|pick| [0, 1].map(|k| corners.iter().map(|corner| corner[k]).reduce(pick).unwrap()))
    }
}

impl Wall {
    /// Of a house that stands here, with this row
    fn beam(&self, unit: &Unit, row: usize) -> Beam {
        let turn = unit.turn.map(|k| k as f32 / 32767.0);
        let half = 0.5 * self.long * unit.scale;
        let from = add(unit.place, rotate(turn, [self.from[0] * unit.scale, self.from[1] * unit.scale, 0.0]));
        let along = rotate(turn, [self.along[0], self.along[1], 0.0]);
        Beam::new([from[0] + half * along[0], from[1] + half * along[1]], [along[0], along[1]], half, row)
    }
    fn points(&self, row: usize) -> impl Iterator<Item = (u32, [Point; 3])> + '_ {
        self.faces.iter().map(move |face| {
            let point = |k: usize| {
                let [x, y, high] = face.places[k];
                let along = ((x - self.from[0]) * self.along[0] + (y - self.from[1]) * self.along[1]) / self.long;
                Point { along, high, coordinates: face.coordinates[k], row: row as f32 }
            };
            (face.skin, [0, 1, 2].map(point))
        })
    }
}

/// The walls of a model and their rows, and which model that is: its number, and whether it is our own in its place
type Known = BTreeMap<(usize, bool), Vec<(Wall, usize)>>;

#[derive(Default)]
pub struct Windows {
    /// Of all models that somebody has seen by night
    known: Known,
    used: usize,
    rows: Option<Sheet>,
    /// An array and its buffer: for the points of walls, and for the beams
    points: [u32; 2],
    beams: [u32; 2],
    /// For pictures with layers, and for flat ones
    looks: [u32; 2],
    throws: Option<(u32, i32)>,
}

impl Windows {
    /// What the windows of these units throw, which all have this model. `walls` is asked once for each model.
    pub fn of<'a>(
        &mut self,
        model: (usize, bool),
        units: impl Iterator<Item = &'a Unit>,
        walls: impl FnOnce() -> Vec<Wall>,
        skins: &BTreeMap<u32, Skin>,
        to: &mut Vec<Beam>,
    ) {
        if !self.known.contains_key(&model) {
            let walls = walls();
            if self.used + walls.len() > ROWS {
                // Those that are in sight come again with the next picture.
                self.known.clear();
                self.used = 0;
                self.rows.take().into_iter().for_each(Sheet::free);
            }
            let walls: Vec<(Wall, usize)> = walls.into_iter().zip(self.used..).collect();
            self.used += walls.len();
            self.look(&walls, skins);
            self.known.insert(model, walls);
        }
        let walls = &self.known[&model];
        to.extend(units.flat_map(|unit| walls.iter().map(|(wall, row)| wall.beam(unit, *row))));
    }

    /// The card looks at the walls, each in its row.
    fn look(&mut self, walls: &[(Wall, usize)], skins: &BTreeMap<u32, Skin>) {
        let mut by_skin: BTreeMap<u32, Vec<[Point; 3]>> = BTreeMap::new();
        for (skin, points) in walls.iter().flat_map(|(wall, row)| wall.points(*row)) {
            by_skin.entry(skin).or_default().push(points);
        }
        if by_skin.is_empty() {
            return;
        }
        gl::active_texture(gl::TEXTURE0);
        let sheet = self.rows.get_or_insert_with(|| Sheet::new(gl::RGBA8, gl::COLOR_ATTACHMENT0, [WIDE, ROWS as i32]));
        if self.points[0] == 0 {
            self.points = array(&[(4, 0), (1, 16)], size_of::<Point>(), 0);
        }
        gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
        gl::viewport(0, 0, WIDE, ROWS as i32);
        gl::disable(gl::DEPTH_TEST);
        gl::disable(gl::CULL_FACE);
        gl::color_mask(gl::COLOUR);
        gl::enable(gl::BLEND);
        gl::blend_func(gl::ONE, gl::ONE);
        gl::bind_vertex_array(self.points[0]);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.points[1]);
        for (number, points) in by_skin {
            let Some(skin) = skins.get(&number) else { continue };
            let program = &mut self.looks[skin.is_flat as usize];
            if *program == 0 {
                *program = built(WALL, WALL_PIXEL, skin.is_flat);
            }
            gl::use_program(*program);
            gl::bind_texture(skin.target(), skin.texture);
            gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&points[..]) as u32, gl::STREAM_DRAW);
            gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &points);
            gl::draw_arrays_instanced(gl::TRIANGLES, 0, 3 * points.len() as u32, SLICES);
        }
        gl::bind_vertex_array(0);
        gl::disable(gl::BLEND);
    }

    /// Adds them to the third colour of the picture that is bound. `way` leads from a place of the map into it: `enhance_tracks::flattened`.
    pub fn throw(&mut self, beams: &[Beam], way: [[f32; 4]; 3]) {
        let Some(rows) = self.rows.as_ref().filter(|_| !beams.is_empty()) else { return };
        let (program, place) = *self.throws.get_or_insert_with(|| {
            let program = built(BEAM, BEAM_PIXEL, true);
            (program, gl::uniform(program, "way"))
        });
        if self.beams[0] == 0 {
            self.beams = array(&[(4, 0), (2, 16)], size_of::<Beam>(), 1);
        }
        gl::use_program(program);
        gl::uniform4fv(place, &way);
        gl::active_texture(gl::TEXTURE0);
        gl::bind_texture(gl::TEXTURE_2D, rows.texture);
        gl::bind_vertex_array(self.beams[0]);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.beams[1]);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(beams) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, beams);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, beams.len() as u32);
        gl::bind_vertex_array(0);
    }
}

/// An array with such attributes, so many numbers from so many bytes on, and its buffer
fn array(attributes: &[(u32, u32)], size: usize, divisor: u32) -> [u32; 2] {
    let [array, buffer] = [gl::create_vertex_array(), gl::create_buffer()];
    gl::bind_vertex_array(array);
    gl::bind_buffer(gl::ARRAY_BUFFER, buffer);
    for (place, &(count, from)) in (0..).zip(attributes) {
        gl::enable_vertex_attrib_array(place);
        gl::vertex_attrib_pointer(place, count, gl::FLOAT, 0, size as u32, from);
        gl::vertex_attrib_divisor(place, divisor);
    }
    [array, buffer]
}

fn built(vertex: &str, pixel: &str, is_flat: bool) -> u32 {
    let head = format!(
        "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;\nconst float HIGH = {HIGH:.1}, ROWS = {ROWS}., SLICES = {SLICES}., REACH = {REACH:.1};\n{}",
        if is_flat { "#define FLAT\n" } else { "" }
    );
    let program = gl::program(&format!("{head}{vertex}"), &format!("{head}{pixel}"));
    gl::use_program(program);
    gl::uniform1i(gl::uniform(program, "skin"), 0);
    program
}

/// What the light does to a ground of the colour `paint`, which is `c` without it. However bright that is, snow too, it stays darker than a lit window is by night, which has some .8, .8, .6.
pub const LIGHT_UP: &str = "
vec3 lightUp(vec3 c, vec3 paint, float much) {
  vec3 room = max(vec3(.70, .60, .42) - c, .001);
  return c + room * (1. - exp(-paint * vec3(1.45, 1.1, .52) * much / room));
}
";

/// Each instance is the wall at another height, and only the points at that height lie in its row.
const WALL: &str = "
layout(location=0) in vec4 point; // Point
layout(location=1) in float row;
out vec2 at;
flat out vec2 rowAndMuch;
void main() {
  float high = (float(gl_InstanceID) + .5) * HIGH / SLICES;
  at = point.zw;
  rowAndMuch = vec2(row, (1. - smoothstep(10., HIGH, high)) / 8.);
  gl_Position = vec4(2. * point.x - 1., 2. * (row + .5 + (point.y - high) * SLICES / HIGH) / ROWS - 1., 0., 1.);
}
";
const WALL_PIXEL: &str = "
#ifdef FLAT
uniform sampler2D skin;
#define PLACE at
#else
uniform sampler2DArray skin;
#define PLACE vec3(at, 0.)
#endif
in vec2 at;
flat in vec2 rowAndMuch;
out vec4 pixel;
void main() {
  vec3 c = texture(skin, PLACE).rgb;
  if (floor(gl_FragCoord.y) != rowAndMuch.x) discard;
  pixel = vec4(rowAndMuch.y * smoothstep(.2, .6, max(c.r, max(c.g, c.b))));
}
";

const BEAM: &str = "
layout(location=0) in vec4 wall; // Beam
layout(location=1) in vec2 size;
uniform vec4 way[3];
out vec2 at;
flat out vec2 halfAndRow;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = vec2((float(corner & 1) * 2. - 1.) * (size.x + .5 * REACH), float(corner >> 1) * REACH);
  halfAndRow = size;
  vec3 P = vec3(wall.xy + wall.zw * at.x + vec2(wall.w, -wall.z) * at.y, 1.);
  gl_Position = vec4(dot(P, way[0].xyz), dot(P, way[1].xyz), 0., dot(P, way[2].xyz));
}
";
/// Each window throws a patch that gets wider and weaker away from the wall.
const BEAM_PIXEL: &str = "
uniform sampler2D skin;
in vec2 at;
flat in vec2 halfAndRow;
out vec4 pixel;
void main() {
  float light = 0., wide = .4 + .17 * at.y;
  for (int i = -3; i < 4; i++) {
    float along = at.x + float(i) * wide;
    light += exp(-.25 * float(i * i)) * step(abs(along), halfAndRow.x) * texture(skin, vec2(.5 + .5 * along / halfAndRow.x, (halfAndRow.y + .5) / ROWS)).r;
  }
  pixel = vec4(0., 0., .9 * min(1.1 * light, 1.) * exp(-.115 * at.y) * smoothstep(REACH, .55 * REACH, at.y), 0.);
}
";

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Material, MeshParts, ModelParts, Part, PassParts, Shader};
    use crate::pose::{NO_BONE, Pose};

    /// One or two passes with these pictures: what comes second is added to what is there.
    fn mesh(places: Vec<Vector>, normal: Vector, skins: &[u32], first: Shader) -> MeshParts {
        let count = places.len();
        let material = Material {
            diffuse: [1.0; 4],
            ambient: [1.0; 3],
            emissive: [0.0; 3],
            is_lit: true,
            sources: [0; 3],
            mappers: [0; 2],
            motions: [[0.0; 2]; 2],
            starts: [[0.0; 2]; 2],
        };
        let pass = |(number, &texture): (usize, &u32)| PassParts {
            coordinates: vec![[0.5; 2]; count],
            detail: vec![[0.0; 2]; count],
            materials: vec![material.clone()],
            material_of: vec![0; count],
            colours: vec![u32::MAX; count],
            parts: vec![Part { shader: if number == 0 { first } else { ADDS }, texture, detail: 0 }],
            part_of: vec![0; count / 3],
        };
        MeshParts {
            normals: vec![normal; count],
            corners: (0..count as u32).collect(),
            passes: skins.iter().enumerate().map(pass).collect(),
            places,
            ..MeshParts::default()
        }
    }
    const DRAWS: Shader = Shader(1 << 14 | 1 << 10 | 1 << 16 | 1 << 3);
    const ADDS: Shader = Shader(1 << 14 | 1 << 10 | 1 << 16 | 1 << 5);
    /// From one end to the other, and so high
    fn pane([a, b]: [[f32; 2]; 2], [low, high]: [f32; 2]) -> Vec<Vector> {
        let at = |[x, y]: [f32; 2], z: f32| [x, y, z];
        vec![at(a, low), at(b, low), at(b, high), at(a, low), at(b, high), at(a, high)]
    }
    /// What looks towards the sides with a picture of its own, and what is in the dark
    fn of(meshes: Vec<MeshParts>) -> Vec<Wall> {
        let rest = Pose { turn: [0.0, 0.0, 0.0, 1.0], place: [0.0; 3], seen: 1.0 };
        let parts = ModelParts { parents: vec![NO_BONE], rest: vec![rest], meshes, ..ModelParts::default() };
        let mut geometry = Geometry::default();
        let mut model = Model::build(&parts, &mut geometry);
        model.poses = parts.rest.clone();
        walls(&lit(&model, &geometry))
    }
    const SOUTH: [[f32; 2]; 2] = [[-20.0, -15.0], [20.0, -15.0]];
    const NORTH: [[f32; 2]; 2] = [[-20.0, 15.0], [20.0, 15.0]];

    #[test]
    fn light_falls_only_before_the_wall_with_the_lit_windows() {
        let house = of(vec![mesh(pane(SOUTH, [0.0, 30.0]), [0.0, -1.0, 0.0], &[1, 2], DRAWS), mesh(pane(NORTH, [0.0, 30.0]), [0.0, 1.0, 0.0], &[2], DRAWS)]);
        let [wall] = &house[..] else { panic!("{house:?}") };
        assert_eq!((wall.long, wall.faces.len(), wall.faces[0].skin), (40.0, 2, 1));
        // Turned by a quarter and twice as large it lights the ground in the east.
        let half = 0.5f32.sqrt() * 32767.0;
        let unit = Unit { place: [100.0, 50.0, 7.0], turn: [0, 0, half as i16, half as i16], scale: 2.0, ..Unit::default() };
        let Beam { place: [x, y, a, b], size } = wall.beam(&unit, 3);
        let out = [b, -a];
        assert!([x - 130.0, y - 50.0, out[0] - 1.0, out[1]].iter().all(|off| off.abs() < 0.01), "{x} {y} {out:?}");
        assert!((size[0] - 40.0).abs() < 0.01 && size[1] == 3.0);
        let [[left, low], [right, high]] = wall.beam(&unit, 3).bounds();
        assert!([left - x, right - x - REACH, low - y + 40.0 + 0.5 * REACH, high - y - 40.0 - 0.5 * REACH].iter().all(|off| off.abs() < 0.01));
    }

    /// Lamps, beams and flames shone as the windows of a house do, around each derrick and along each wall.
    #[test]
    fn a_lamp_lights_no_wall() {
        let post = || mesh(pane([[-2.0, 0.0], [2.0, 0.0]], [0.0, 45.0]), [0.0, -1.0, 0.0], &[2], DRAWS);
        let lamp = mesh(pane([[-2.0, 0.0], [2.0, 0.0]], [44.0, 47.0]), [0.0, -1.0, 0.0], &[3], ADDS);
        let beam = mesh(pane(SOUTH, [0.0, 20.0]), [0.0, -1.0, 0.0], &[3], ADDS);
        let case = mesh(pane([[-2.0, -3.0], [2.0, -3.0]], [7.0, 14.0]), [0.0, -1.0, 0.0], &[1, 2], DRAWS);
        let twice = mesh(pane(NORTH, [0.0, 20.0]), [0.0, 1.0, 0.0], &[3, 3], DRAWS);
        let yard = mesh(vec![[-30.0, -30.0, 0.0], [30.0, -30.0, 0.0], [30.0, 30.0, 0.0]], [0.0, 0.0, 1.0], &[1, 2], DRAWS);
        let tower = mesh(pane(SOUTH, [30.0, 50.0]), [0.0, -1.0, 0.0], &[1, 2], DRAWS);
        assert!(of(vec![post(), lamp, beam, case, twice, yard, tower]).is_empty());
        let rock = of(vec![mesh(pane(SOUTH, [0.0, 20.0]), [0.0, -1.0, 0.0], &[2], DRAWS)]);
        assert!(rock.is_empty());
    }
}
