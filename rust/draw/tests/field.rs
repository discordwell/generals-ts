//! A field of units whose models are made here, drawn by a card that only counts: there is none in WebAssembly.
#![cfg(not(target_family = "wasm"))]

use draw::format::{self, Control, TURN, Unit};
use draw::gl;
use draw::model::{ModelParts, Words};
use draw::scene::{Scene, View};

fn floats(to: &mut Vec<u32>, from: &[f32]) {
    to.extend(from.iter().map(|number| number.to_bits()));
}

const OPAQUE: u32 = 3 | 1 << 3 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19;
const GLASS: u32 = 3 | 5 << 5 | 1 << 10 | 2 << 14 | 1 << 16 | 1 << 19;

/// A box on each bone: a hull, a turret on it, a barrel on that. The hull and the turret have one texture, the barrel another.
fn tank(textures: [u32; 3], glass: bool) -> Vec<u32> {
    let bones = [([0.0, 0.0, 0.0], u32::MAX), ([0.0, 0.0, 8.0], 0), ([6.0, 0.0, 10.0], 1)];
    let mut to = vec![3];
    to.extend(bones.iter().map(|bone| bone.1));
    to.push(1);
    to.extend([0; 5]);
    for (place, _) in bones {
        floats(&mut to, &[0.0, 0.0, 0.0, 1.0, place[0], place[1], place[2], 1.0]);
    }
    to.push(3);
    for (bone, texture) in textures.iter().enumerate() {
        let corners = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 4, 6];
        to.extend([bone as u32, 4, 0, 8, corners.len() as u32 / 3, 1]);
        for corner in 0..8 {
            floats(&mut to, &[0, 1, 2].map(|k| if corner >> k & 1 == 1 { 5.0 } else { -5.0 }));
        }
        for _ in 0..8 {
            floats(&mut to, &[0.0, 0.0, 1.0]);
        }
        to.extend(corners);
        floats(&mut to, &[0.0; 32]);
        to.push(1);
        floats(&mut to, &[1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0]);
        to.extend([1, 0, 0, 0, 0, 0]);
        floats(&mut to, &[0.0; 4]);
        to.extend([0; 8]);
        to.extend([u32::MAX; 8]);
        to.extend([1, if glass && bone == 1 { GLASS } else { OPAQUE }, *texture, 0]);
        to.extend([0; 4]);
    }
    to
}

fn parts(words: &[u32]) -> Option<ModelParts> {
    ModelParts::read(&mut Words(words))
}

/// Straight down on a square of this size
fn view(size: f32, phase: f32) -> View {
    let k = 2.0 / size;
    View {
        camera: [[k, 0.0, 0.0, 0.0], [0.0, k, 0.0, 0.0], [0.0, 0.0, -0.0005, 0.5], [0.0, 0.0, 0.0, 1.0]],
        place: [0.0, 0.0, 0.0, 1.0],
        phase,
        ..View::default()
    }
}

fn units(count: u32, looks: u16, step: f32) -> (Vec<Unit>, Vec<Control>) {
    let across = (count as f32).sqrt().ceil() as u32;
    let unit = |i: u32| Unit {
        place: [(i % across) as f32 * 20.0 - across as f32 * 10.0 + step, (i / across) as f32 * 20.0 - across as f32 * 10.0, 0.0],
        turn: [0, 0, 0, 32767],
        look: (i % looks as u32) as u16,
        opacity: u16::MAX,
        id: 1000 + i,
        slot: i,
        controls: i << 8 | 1,
        scale: 1.0,
        ..Unit::default()
    };
    ((0..count).map(unit).collect(), (0..count).map(|i| Control { bone: 1, kind: TURN + 2, amount: i as f32 * 0.01 + step }).collect())
}

#[test]
fn a_call_for_each_texture_of_a_kind() {
    let mut scene = Scene::new();
    for kind in 0..10 {
        assert_eq!(scene.add_model(&parts(&tank([2 * kind + 1, 2 * kind + 1, 2 * kind + 2], false)).unwrap()), kind);
    }
    for step in 0..2 {
        let (units, controls) = units(4000, 10, step as f32);
        scene.take_frame(&format::write(step, &units, &controls, &[])).unwrap();
        gl::counts();
        scene.draw(&view(4000.0, 0.5));
        let counts = gl::counts();
        assert_eq!((scene.visible, counts.draws, counts.instances), (4000, 20, 8000));
        // Four numbers for each unit, and what is new on the card.
        assert!(step == 0 || counts.bytes < 4000 * 16 + 8000, "{counts:?}");
        assert!(step == 0 || counts.calls < 20 * 5 + 70, "{counts:?}");
    }
    // A corner of the field: the others stay away.
    scene.draw(&view(200.0, 1.0));
    assert!((100..200).contains(&scene.visible), "{}", scene.visible);
}

#[test]
fn a_new_model_goes_to_the_card_alone() {
    let mut scene = Scene::new();
    let mut sent = Vec::new();
    for kind in 0..200 {
        let number = scene.add_model(&parts(&tank([2 * kind + 1, 2 * kind + 1, 2 * kind + 2], false)).unwrap());
        gl::counts();
        scene.draw(&view(4000.0, 1.0));
        sent.push(gl::counts().bytes);
        assert_eq!(number, kind);
    }
    // But for the few times that there is no room left behind the others.
    sent.sort();
    assert!(sent[190] < 3 * sent[0], "{sent:?}");
}

#[test]
fn who_was_where() {
    let mut scene = Scene::new();
    scene.add_model(&parts(&tank([1, 1, 2], false)).unwrap());
    let (mut now, controls) = units(3, 1, 0.0);
    scene.take_frame(&format::write(1, &now, &controls, &[])).unwrap();
    // The first one is gone and somebody else has its place, the second one has gone on, the third has jumped.
    now[0].id = 2000;
    now[1].place[0] += 5.0;
    now[2].place[0] += 500.0;
    scene.take_frame(&format::write(2, &now, &controls, &[])).unwrap();
    let list = &scene.frames.instances;
    assert_eq!(list[0].before, list[0].now);
    assert_ne!(list[1].before, list[1].now);
    assert_eq!(list[2].before, list[2].now);
    assert_ne!(list[1].bones, list[1].more);
    assert_eq!(scene.frames.spheres[1][1][0] - scene.frames.spheres[1][0][0], 5.0);
}

#[test]
fn glass_comes_last_and_from_the_back() {
    let mut scene = Scene::new();
    scene.add_model(&parts(&tank([1, 1, 2], true)).unwrap());
    scene.add_model(&parts(&tank([3, 3, 4], false)).unwrap());
    let (units, controls) = units(100, 2, 0.0);
    scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
    gl::counts();
    scene.draw(&view(4000.0, 1.0));
    // Two textures of each, and one call for the glass of all of the first, since nothing else has any.
    assert_eq!(gl::counts().draws, 5);
}

#[test]
fn what_is_broken_is_refused() {
    let mut scene = Scene::new();
    let model = tank([1, 1, 2], false);
    assert!(parts(&model).is_some() && parts(&model[..model.len() - 1]).is_none());
    let (units, controls) = units(3, 1, 0.0);
    let block = format::write(1, &units, &controls, &[]);
    assert_eq!(scene.take_frame(&block[..block.len() - 1]), None);
    // A look that nobody has loaded is not drawn.
    scene.take_frame(&block).unwrap();
    scene.draw(&view(4000.0, 1.0));
    assert_eq!(scene.visible, 0);
}
