/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! How long something takes and how fast it fades, in a game of 30 or of 60 steps a second, or of fewer in macro mode. What the original counts in frames is counted here in frames of its 30 a second and turned into steps in this one place, so everything
//! stays the same in seconds. At 30 each of these gives back what it gets.

use crate::{Real, Turn, rules};
use ini::framesToSteps;
use math::wwmath::WWMath;
use world::W;

const ORIGINAL: u32 = 30;

/// LOGICFRAMES_PER_SECOND of this game
pub fn stepsPerSecond(w: &W) -> u32 {
    w.steps()
}
/// So many frames of the original's 30 a second, in steps of this game: `now + frames(w, 10)`. Where a step is longer than a frame, the nearest, and one at least.
pub fn frames(w: &W, frames: i32) -> u32 {
    let steps = stepsPerSecond(w);
    if steps < ORIGINAL && frames > 0 { framesToSteps(frames as u32, steps) } else { (frames * steps as i32 / ORIGINAL as i32) as u32 }
}
/// SECONDS_PER_LOGICFRAME_REAL of this game
pub fn secondsPerStep(w: &W) -> Real {
    1.0 / ORIGINAL as Real * (ORIGINAL as Real / stepsPerSecond(w) as Real)
}
/// What the original multiplies by `factor` in each of its frames: by how much here in each step.
pub fn eachStep(w: &W, factor: Real) -> Real {
    let steps = stepsPerSecond(w);
    if steps == ORIGINAL { factor } else { WWMath::Powf(factor, ORIGINAL as Real / steps as Real) }
}
/// What stands as a speed in the original, so much in a frame: so much in a step here. Of an impulse too, since that is a speed that comes at once.
pub fn perStep(w: &W, speed: Real) -> Real {
    let steps = stepsPerSecond(w);
    if steps == ORIGINAL { speed } else { speed * ORIGINAL as Real / steps as Real }
}
/// How many steps one of the original's frames has: 1 or 2, and a part of one in macro mode.
pub fn stepsPerFrame(w: &W) -> Real {
    stepsPerSecond(w) as Real / ORIGINAL as Real
}
/// Whether one of the original's frames begins in this step, for something that has begun in the step `since`. What a state or a module does "in the next frame" waits for it: so a soldier who aims, shoots and aims again takes as many
/// thirtieths of a second for it with 60 steps as with 30.
pub fn beginsFrame(w: &W, since: u32) -> bool {
    stepsPerSecond(w) <= ORIGINAL || w.getFrame().wrapping_sub(since).is_multiple_of(stepsPerSecond(w) / ORIGINAL)
}
/// Whether a dock, or who gathers, goes on to its next state in this step: since number 12 of the repairs in the original's frames, also with 60 steps. Before, each of the dozen states of a dock cost a step and no frame.
pub fn goesOnInFrames(w: &W) -> bool {
    w.repairs() < 12 || beginsFrame(w, 0)
}
/// For a clock that goes down by one in each step and acts in the one after that in which it has come to 0: in the original that takes a frame more than it says, and here as long.
pub fn andOneFrame(w: &W, steps: u32) -> u32 {
    steps + frames(w, 1) - 1
}
/// Macro mode: computers and scripts have their turn once in so many steps, which is once a second, and their clocks go on by so many. 1 in every other game.
pub fn stepsOfATurn(w: &W) -> u32 {
    if w.isMacro() { stepsPerSecond(w) } else { 1 }
}
/// For players who do not all think in the same step: is it time for the one who is so many steps ahead of the others? Where players have a turn only once in some steps it comes with the next one.
pub fn isTimeFor(w: &W, ahead: u32, every: u32) -> bool {
    let each = stepsOfATurn(w);
    (w.getFrame() + ahead / each * each).is_multiple_of(every)
}
/// Macro mode: who goes somewhere on the ground goes on once in so many steps, which is some half a second.
pub fn stepsOfAMove(w: &W) -> u32 {
    frames(w, 16)
}
/// Gravity as the original has it, in a frame and a frame: for rules that make a height of it.
pub fn gravityPerFrame(w: &W) -> Real {
    rules(w).TheGlobalData.m_gravity * stepsPerFrame(w) * stepsPerFrame(w)
}
