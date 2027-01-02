//! "Upscaled", pictures from step 2 on: who goes over snow near enough for one to see it leaves his footprints, left and right by turns. They are pressed into the picture of the tracks (enhance_tracks.rs), behind those of vehicles, so the
//! pixel of the ground does no more for them than it does for a tank. Nobody asks the logic for them: where each man stands says the frame, and only those near the camera are looked at, who are so few that it costs nothing.

use std::collections::{BTreeMap, VecDeque};

use crate::gl;

/// So far from the camera somebody may be.
pub const NEAR: f32 = 330.0;
/// So many there are at once. The oldest go first, the last ones of them softly.
const MOST: usize = 4096;
const SOFTLY: f32 = 600.0;
/// From one foot to the next along his way, and how far each stands beside it
const STEP: f32 = 4.6;
const BESIDE: f32 = 0.75;
/// Who is so far from where he was has been set down there.
const LEAP: f32 = 30.0;
/// Milliseconds: until when it is as it was, and until the snow has filled it. Who has not gone on for so long begins anew.
const LASTS: [f32; 2] = [40_000.0, 110_000.0];
const STOOD: f32 = 4000.0;

/// For the card: where it is, which way it points, and how deep it is by now
type Print = [f32; 4];

#[derive(Clone, Copy)]
struct Walker {
    place: [f32; 2],
    time: f32,
    is_left: bool,
}

#[derive(Default)]
pub struct Feet {
    /// The newest last, each with its time
    prints: VecDeque<([f32; 3], f32)>,
    /// By their numbers in the game
    walkers: BTreeMap<u32, Walker>,
    /// The frame of the logic that was last
    frame: u32,
    program: Option<(u32, i32)>,
    array: u32,
    list: u32,
    seen: Vec<Print>,
    /// Somebody has made a step since the last picture of them.
    pub has_new: bool,
}

impl Feet {
    /// Before those of a frame of the logic. Another game has begun when that is an earlier one.
    pub fn begin(&mut self, frame: u32, now: f32) {
        if frame < self.frame {
            (self.prints, self.walkers) = Default::default();
        }
        self.frame = frame;
        self.walkers.retain(|_, walker| (now - walker.time).abs() < STOOD);
    }

    /// Somebody stands here on snow.
    pub fn stand(&mut self, id: u32, place: [f32; 2], now: f32) {
        let walker = self.walkers.entry(id).or_insert(Walker { place, time: now, is_left: id % 2 == 0 });
        walker.time = now;
        let way = [place[0] - walker.place[0], place[1] - walker.place[1]];
        let far = way[0].hypot(way[1]);
        if far < STEP {
            return;
        }
        if far > LEAP {
            walker.place = place;
            return;
        }
        let ahead = way.map(|k| k / far);
        // More than one where few pictures are shown
        for _ in 0..(far / STEP) as u32 {
            let side = if walker.is_left { BESIDE } else { -BESIDE };
            walker.is_left = !walker.is_left;
            walker.place = [0, 1].map(|k| walker.place[k] + STEP * ahead[k]);
            if self.prints.len() == MOST {
                self.prints.pop_front();
            }
            let [x, y] = walker.place;
            self.prints.push_back(([x - ahead[1] * side, y + ahead[0] * side, ahead[1].atan2(ahead[0])], now));
        }
        self.has_new = true;
    }

    /// Those near the camera. False: there are none.
    pub fn look(&mut self, [x, y, _]: [f32; 3], now: f32) -> bool {
        while self.prints.front().is_some_and(|&(_, time)| now - time > LASTS[1]) {
            self.prints.pop_front();
        }
        let many = self.prints.len() as f32 - MOST as f32 + SOFTLY;
        self.seen.clear();
        self.seen.extend(self.prints.iter().enumerate().filter(|(_, (at, _))| (at[0] - x).hypot(at[1] - y) < NEAR).map(|(rank, &([x, y, angle], time))| {
            let room = if many > 0.0 { (rank as f32 / many).min(1.0) } else { 1.0 };
            [x, y, angle, ((LASTS[1] - (now - time)) / (LASTS[1] - LASTS[0])).clamp(0.0, 1.0) * room]
        }));
        !self.seen.is_empty()
    }

    pub fn prepare(&mut self) -> (u32, i32) {
        *self.program.get_or_insert_with(|| {
            let program = gl::program(VERTEX, PIXEL);
            (program, gl::uniform(program, "way"))
        })
    }

    /// Into the picture of the tracks, which is open
    pub fn draw(&mut self, way: &[[f32; 4]; 3]) {
        self.has_new = false;
        if self.seen.is_empty() {
            return;
        }
        let (program, place) = self.prepare();
        if self.array == 0 {
            (self.array, self.list) = (gl::create_vertex_array(), gl::create_buffer());
            gl::bind_vertex_array(self.array);
            gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
            gl::enable_vertex_attrib_array(0);
            gl::vertex_attrib_pointer(0, 4, gl::FLOAT, 0, size_of::<Print>() as u32, 0);
            gl::vertex_attrib_divisor(0, 1);
        }
        gl::use_program(program);
        gl::uniform4fv(place, way);
        gl::bind_vertex_array(self.array);
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.seen[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.seen);
        gl::draw_arrays_instanced(gl::TRIANGLES, 0, 6, self.seen.len() as u32);
        gl::bind_vertex_array(0);
    }
}

const VERTEX: &str = "#version 300 es
precision highp float;
layout(location=0) in vec4 foot; // Print
uniform vec4 way[3];
out vec2 at; // along the foot and across it, in units of the map
flat out vec2 ahead;
flat out float much;
void main() {
  int corner = int[6](0, 1, 2, 2, 1, 3)[gl_VertexID];
  at = (vec2(corner & 1, corner >> 1) * 2. - 1.) * vec2(1.7, .95);
  ahead = vec2(cos(foot.z), sin(foot.z));
  much = foot.w;
  vec3 o = vec3(foot.xy + ahead * at.x + vec2(-ahead.y, ahead.x) * at.y, 1.);
  gl_Position = vec4(dot(o, way[0].xyz), dot(o, way[1].xyz), 0., dot(o, way[2].xyz));
}
";

/// As `What::Press` of enhance_tracks.rs says it
const PIXEL: &str = "#version 300 es
precision highp float;
in vec2 at;
flat in vec2 ahead;
flat in float much;
out vec4 pixel;
/// How far outside of the sole or the heel, 1 at their edge
float edge(vec2 p) { return min(length((p - vec2(.38, 0.)) / vec2(.82, .44)), length((p + vec2(.68, 0.)) / vec2(.42, .36))); }
float heightAt(vec2 p) {
  float far = edge(p);
  return -1. + smoothstep(.6, 1.15, far) + .14 * smoothstep(1., 1.2, far) * (1. - smoothstep(1.25, 1.7, far));
}
void main() {
  const float E = .12;
  float there = much * (1. - smoothstep(1.3, 1.7, edge(at)));
  vec2 slope = vec2(heightAt(at + vec2(E, 0.)) - heightAt(at - vec2(E, 0.)), heightAt(at + vec2(0., E)) - heightAt(at - vec2(0., E))) / (4. * E);
  slope = ahead * slope.x + vec2(-ahead.y, ahead.x) * slope.y;
  pixel = vec4(vec3(clamp(-slope * .5, -1., 1.), heightAt(at)) * .5 + .5, 1.) * there;
}
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn who_walks_leaves_a_print_for_each_step_and_who_is_set_down_none() {
        let mut feet = Feet::default();
        (0..100).for_each(|step| feet.stand(7, [step as f32, 0.0], 33.0 * step as f32));
        let count = feet.prints.len();
        assert!((18..=22).contains(&count));
        // By turns left and right of his way
        assert!(feet.prints.iter().zip(feet.prints.iter().skip(1)).all(|(one, next)| one.0[1] * next.0[1] < 0.0));
        feet.stand(7, [900.0, 0.0], 3400.0);
        assert_eq!(feet.prints.len(), count);
        assert!(feet.look([50.0, 0.0, 100.0], 4000.0) && !feet.look([1000.0, 0.0, 100.0], 4000.0));
        assert!(!feet.look([50.0, 0.0, 100.0], LASTS[1] + 4000.0) && feet.prints.is_empty());
    }
}
