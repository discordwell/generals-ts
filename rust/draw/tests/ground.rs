//! What a change of the ground costs, by a card that only counts: there is none in WebAssembly.
#![cfg(not(target_family = "wasm"))]

use draw::gl;
use draw::ground::Ground;

const SIZE: u32 = 257;
const NEW: u32 = 0;
const CELLS: u32 = 2;
const STRETCHED: u32 = 3;
/// Bytes of one in its table: four places in the texture, as the vertex shader reads them
const ONE: u64 = 32;

fn cells(to: &mut Vec<u32>, [left, below, width, height]: [u32; 4]) {
    to.extend([CELLS, left, below, width, height]);
    to.extend(std::iter::repeat_n(0, ((width + 1) * (height + 1)).div_ceil(4) as usize));
    to.extend(std::iter::repeat_n(0, (4 * width * height) as usize));
}

fn stretched(to: &mut Vec<u32>, first: u32, count: u32) {
    to.extend([STRETCHED, first, count]);
    to.extend(std::iter::repeat_n(0.5f32.to_bits(), 8 * count as usize));
}

fn ground(count: u32) -> Option<Ground> {
    let mut words = vec![NEW, SIZE, SIZE, 0];
    words.extend([10.0f32, 0.625, 1.0 / 2048.0, 1.0 / 2048.0].map(f32::to_bits));
    cells(&mut words, [0, 0, SIZE - 1, SIZE - 1]);
    stretched(&mut words, 0, count);
    let mut ground = None;
    Ground::tell(&mut ground, &words).expect("a ground");
    ground
}

/// Sixty-four armies build at once in all corners of a map with many cliffs. Each of these blocks once sent the table from its own row to the end: 37 GB in one picture, which the browser of a Mac kept until the card was through.
#[test]
fn many_small_changes_cost_what_they_are() {
    let count = 20_000;
    let mut ground = ground(count);
    gl::counts();
    let mut words = Vec::new();
    for number in 0..count {
        stretched(&mut words, number, 1);
    }
    Ground::tell(&mut ground, &words).expect("the same ones once more");
    let sent = gl::counts().bytes;
    assert!(sent < 2 * count as u64 * ONE, "{sent} bytes for a table of {}", count as u64 * ONE);
}

#[test]
fn one_change_costs_one_row() {
    let mut ground = ground(20_000);
    gl::counts();
    let mut words = Vec::new();
    stretched(&mut words, 3, 1);
    Ground::tell(&mut ground, &words).expect("one of them");
    assert_eq!(gl::counts().bytes, 512 * ONE);
}

/// A house stands on a cliff: what was there has other places now, and what is new comes at the end of the table. Between them lies all of the map.
#[test]
fn what_lies_between_two_changes_stays_where_it_is() {
    let mut ground = ground(20_000);
    gl::counts();
    let mut words = Vec::new();
    stretched(&mut words, 3, 1);
    stretched(&mut words, 20_000, 1);
    Ground::tell(&mut ground, &words).expect("one of them, and a new one");
    assert_eq!(gl::counts().bytes, 2 * 512 * ONE);
}
