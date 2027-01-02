//! A field of units whose models are made here, drawn by a card that only counts: there is none in WebAssembly.
#![cfg(not(target_family = "wasm"))]

use draw::enhance::Enhance;
use draw::format::{self, Control, GLOWS_ONLY, HIDES, SHINES_THROUGH, TURN, Unit};
use draw::gl;
use draw::model::{Model, ModelParts, Words};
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
        floats(&mut to, &[0.0; 8]);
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

/// Who is chosen gets brighter from all suns of the map, also from one that is black: `LightEnvironmentClass::Add_Light` looks at it with the tint.
#[test]
fn a_black_sun_shines_on_who_is_chosen() {
    let mut scene = Scene::new();
    scene.add_model(&parts(&tank([1, 1, 2], false)).unwrap());
    scene.weather.suns[..6].copy_from_slice(&[[0.0, 0.0, 1.0, 0.0], [1.0, 0.0, 0.0, 0.0], [0.0; 4], [0.9, 0.9, 0.8, 1.0], [0.0; 4], [0.0; 4]]);
    let (mut units, controls) = units(3, 1, 0.0);
    (units[1].tint, units[2].tint) = ([4096; 3], [-8192; 3]);
    scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
    assert_eq!([0, 1, 2].map(|at| scene.frames.unit(at).shine[0]), [1, 1 << 8 | 2, 0]);
}

/// Of an enemy who hides and was found only the heat is seen. Behind a building he was not seen at all.
#[test]
fn who_hides_and_was_found_shines_through_a_building() {
    let mut scene = Scene::new();
    for textures in [[1, 1, 2], [3, 3, 4]] {
        scene.add_model(&parts(&tank(textures, false)).unwrap());
    }
    let (mut units, controls) = units(2, 2, 0.0);
    (units[0].marks, units[1].marks) = (SHINES_THROUGH | GLOWS_ONLY, HIDES);
    units[1].place = units[0].place;
    for (enhance, far, draws) in [(0, 0.0, 5), (0, 500.0, 3), (0x200, 0.0, 5), (0x200, 500.0, 3)] {
        scene.enhance = Enhance::of(enhance, 1.0);
        units[1].place[0] = units[0].place[0] + far;
        scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
        gl::counts();
        scene.draw(&view(4000.0, 1.0));
        // The building's two textures and the heat, and if he stands behind it, where he is and his silhouette
        assert_eq!(gl::counts().draws, draws, "{enhance:x} {far}");
    }
}

/// The lamp of a motorcycle that hides has its turn twice where a building is in the picture, with the original's graphics alone.
#[test]
fn glass_of_who_hides_is_drawn_twice_beside_a_building() {
    let mut scene = Scene::new();
    let mut lamp = parts(&tank([1, 1, 2], true)).unwrap();
    lamp.meshes[1].flags |= draw::model::SORT;
    scene.add_model(&lamp);
    scene.add_model(&parts(&tank([3, 3, 4], false)).unwrap());
    let (mut units, controls) = units(2, 2, 0.0);
    (units[0].marks, units[0].opacity) = (SHINES_THROUGH, 30000);
    units[1].place[0] += 500.0;
    let mut instances = |enhance: u32, marks: u8| {
        scene.enhance = Enhance::of(enhance, 1.0);
        units[1].marks = marks;
        scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
        gl::counts();
        scene.draw(&view(4000.0, 1.0));
        gl::counts().instances
    };
    let once = instances(0, 0);
    assert_eq!([instances(0, HIDES), instances(0x200, HIDES)], [once + 1, once]);
}

/// By night the lamp in the entrance of a tunnel threw no light as long as the tunnel was under nets, and so seen through by its own side: our walls were drawn over it.
#[test]
fn of_who_is_seen_through_the_games_lamp_is_drawn_over_our_walls() {
    let mut scene = Scene::new();
    let mut tunnel = parts(&tank([1, 1, 2], false)).unwrap();
    tunnel.is_whole = true;
    scene.add_model(&tunnel);
    // One triangle of ours in the place of the first box
    let mut ours = vec![3, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
    floats(&mut ours, &[1.0, 1.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0]);
    floats(&mut ours, &[0.0, 0.0, 0.0, 5.0, 0.0, 0.0, 0.0, 5.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0]);
    ours.extend([0; 6 + 3]);
    ours.extend([255; 3]);
    ours.extend([0, 0, 0, 0, 0, 0, 0, 1, 2]);
    scene.enhance = Enhance::of(0x010, 1.0);
    scene.set_own(0, &ours, false).unwrap();
    let (mut units, controls) = units(1, 1, 0.0);
    let mut last = |opacity: u16| {
        units[0].opacity = opacity;
        scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
        gl::counts();
        scene.draw(&View { viewport: [0, 0, 1000, 1000], ..view(100.0, 1.0) });
        let counts = gl::counts();
        (counts.draws, counts.last)
    };
    assert_eq!([last(u16::MAX).0, last(30000).0], [3, 3], "ours and two textures of the game's");
    assert_eq!(last(30000).1, 12);
}

/// A light that covers much of the picture lies among the smoke triangle by triangle with the original's graphics, and a small lamp never does.
#[test]
fn a_large_light_is_sorted_by_its_triangles() {
    let mut scene = Scene::new();
    let mut lamp = parts(&tank([1, 1, 2], true)).unwrap();
    lamp.meshes[1].flags |= draw::model::SORT;
    scene.add_model(&lamp);
    let (units, controls) = units(1, 1, 0.0);
    scene.take_frame(&format::write(1, &units, &controls, &[])).unwrap();
    let mut draws = |enhance: u32, size: f32| {
        scene.enhance = Enhance::of(enhance, 1.0);
        gl::counts();
        scene.draw(&view(size, 1.0));
        gl::counts().draws
    };
    let whole = draws(0, 4000.0);
    assert_eq!([draws(0, 20.0), draws(0x200, 20.0)], [whole + 3, whole]);
}

/// The light of a helicopter swings while it flies. It was sorted as if it hung still, and half of a picture by night had other colours. Only the card has the movements of all else.
#[test]
fn a_large_light_is_where_its_animation_has_it() {
    let lamp = |size: f32| {
        let mut lamp = parts(&wheel(1)).unwrap();
        lamp.is_controlled = false;
        for mesh in &mut lamp.meshes {
            mesh.flags |= draw::model::SORT;
            mesh.places.iter_mut().for_each(|place| *place = place.map(|k| k * size));
        }
        let mut scene = Scene::new();
        let model = scene.add_model(&lamp);
        let bones = scene.models[model as usize].skeleton.parents.len();
        let frames: Vec<_> = (0..3).flat_map(|frame| vec![draw::pose::Pose { place: [frame as f32, 0.0, 0.0], ..Default::default() }; bones]).collect();
        let swings = scene.add_animation(model, &frames, true).unwrap();
        [0.0, 1.0, 2.0].map(|frame| scene.models[model as usize].light(0, swings as u16, frame).place[0])
    };
    let rest = lamp(0.001)[0];
    assert_eq!([lamp(1000.0), lamp(0.001)], [[0.0, 1.0, 2.0], [rest; 3]]);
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

/// A wheel of six sides, whose normals say that it was meant to be round
fn wheel(texture: u32) -> Vec<u32> {
    let mut to = vec![1, u32::MAX, 0];
    to.extend([0; 5]);
    floats(&mut to, &[0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]);
    const HIGH: f32 = 0.866_025_4;
    let around = |i: u32| [(0.0, 1.0), (HIGH, 0.5), (HIGH, -0.5), (0.0, -1.0), (-HIGH, -0.5), (-HIGH, 0.5)][i as usize];
    to.extend([1, 0, 4, 0, 12, 12, 1]);
    for (i, side) in [-4.0, 4.0].into_iter().flat_map(|side| (0..6).map(move |i| (i, side))) {
        let (sin, cos) = around(i);
        floats(&mut to, &[cos * 8.0, sin * 8.0, side])
    }
    for i in 0..12 {
        let (sin, cos) = around(i % 6);
        floats(&mut to, &[cos, sin, 0.0])
    }
    to.extend((0..6).flat_map(|i| [i, (i + 1) % 6, 6 + (i + 1) % 6, i, 6 + (i + 1) % 6, 6 + i]));
    floats(&mut to, &[0.0; 48]);
    to.push(1);
    floats(&mut to, &[1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0]);
    to.extend([1, 0, 0, 0, 0, 0]);
    floats(&mut to, &[0.0; 8]);
    to.extend([0; 12]);
    to.extend([u32::MAX; 12]);
    to.extend([1, OPAQUE, texture, 0]);
    to.extend([0; 12]);
    to
}

/// Bytes that the card gets for the rounder shapes of 200 models, when units of so many kinds are there
fn sent_for(kinds: u16) -> u64 {
    let mut scene = Scene::new();
    for kind in 0..200 {
        assert_eq!(scene.add_model(&parts(&wheel(kind + 1)).expect("a wheel")), kind)
    }
    let (units, controls) = units(200, kinds, 0.0);
    scene.take_frame(&format::write(0, &units, &controls, &[])).unwrap();
    let mut picture = |shapes: u32| {
        scene.enhance = draw::enhance::Enhance::of(shapes << 4, 1.0);
        gl::counts();
        scene.draw(&view(400.0, 1.0));
        gl::counts().bytes
    };
    picture(0);
    let usual = picture(0);
    (0..100).map(|_| picture(2).saturating_sub(usual)).sum()
}

#[test]
fn only_what_is_there_becomes_round() {
    let (few, all) = (sent_for(4), sent_for(200));
    assert!(few > 0 && few * 45 <= all && all <= few * 55, "{few} bytes for 4 kinds and {all} for 200")
}

#[test]
fn movements_take_no_more_room_than_they_need() {
    // What plays as its file says has its movements on the card. A turret is turned by its unit, and is worked out anew each time.
    for (words, is_controlled) in [(wheel(1), false), (tank([1, 1, 2], false), true)] {
        let mut scene = Scene::new();
        let model = scene.add_model(&parts(&words).unwrap());
        let bones = scene.models[model as usize].skeleton.parents.len();
        for _ in 0..20 {
            scene.add_animation(model, &vec![draw::pose::Pose::default(); 300 * bones], false).unwrap();
        }
        let Model { poses, animations, .. } = &scene.models[model as usize];
        let needed = if is_controlled { (20 * 300 + 1) * bones } else { bones };
        assert!(animations.len() >= 20 && poses.len() >= needed);
        assert!(poses.capacity() <= needed + 4 * bones, "room for {} poses where {needed} are needed", poses.capacity())
    }
}
