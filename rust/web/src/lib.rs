//! The engine for the page: what src/rust/page.ts calls, always on the same thread. It asks for `room`, writes there what it has to say, and calls one of the others. src/rust/logic.ts does the same with those that
//! begin with `play`: the logic alone, under the client of the engine in TypeScript.

use engine::{Engine, Play, Words};
use std::cell::RefCell;

#[derive(Default)]
struct Called {
    room: Vec<u8>,
    engine: Option<Engine>,
    play: Option<Play>,
}

thread_local! { static CALLED: RefCell<Called> = RefCell::default(); }

fn with<T>(act: impl FnOnce(&mut Engine, &str, &[u8]) -> T, kind_size: usize) -> T {
    CALLED.with_borrow_mut(|Called { room, engine, .. }| {
        let (kind, data) = room.split_at(kind_size);
        act(engine.as_mut().expect("the engine was started"), std::str::from_utf8(kind).expect("the page writes UTF-8"), data)
    })
}

#[unsafe(no_mangle)]
extern "C" fn room(size: usize) -> *mut u8 {
    CALLED.with_borrow_mut(|called| {
        called.room.resize(size, 0);
        called.room.as_mut_ptr()
    })
}

/// In the room: a NAME=VALUE for each line.
#[unsafe(no_mangle)]
extern "C" fn start() {
    CALLED.with_borrow_mut(|called| {
        let words = Words::new(&String::from_utf8_lossy(&called.room));
        called.engine = Some(Engine::start(words, page::folders()));
    });
}

/// In the room: the kind of a letter, and behind it what stands in it.
#[unsafe(no_mangle)]
extern "C" fn hear(kind_size: usize) {
    with(|engine, kind, data| engine.hear(kind, data), kind_size);
}

/// The next picture of the screen, by a clock in milliseconds, and how long one stands. Whether there is a new one.
#[unsafe(no_mangle)]
extern "C" fn picture(now: f64, step: f64) -> bool {
    with(|engine, _, _| engine.picture(now, step), 0)
}

/// What is wrong with the rules stands among the errors.
#[unsafe(no_mangle)]
extern "C" fn play_reads() -> bool {
    engine::reads(&page::folders()).map_err(|error| eprintln!("{error}")).is_ok()
}

/// In the room: what the page hands over of the map that it has started. Afterwards the names of the weapons are in the rows.
#[unsafe(no_mangle)]
extern "C" fn play_begin(threads: usize, areForMany: bool) {
    CALLED.with_borrow_mut(|called| {
        called.play = None;
        called.play = Some(Play::begin(&page::folders(), std::mem::take(&mut called.room), threads, areForMany))
    });
}

/// From the next frame on the map is seen with the eyes of this player.
#[unsafe(no_mangle)]
extern "C" fn play_sit(player: usize) {
    CALLED.with_borrow_mut(|called| called.play.as_mut().expect("the game was begun").sit(player as u8))
}

/// A frame, with the orders of the players in the room: see `Play::frame`.
#[unsafe(no_mangle)]
extern "C" fn play_frame(isTold: bool) {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").frame(room, isTold))
}
/// What the page was not told of the last frames.
#[unsafe(no_mangle)]
extern "C" fn play_catch_up() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").catch_up())
}

/// How a counter of the scripts stands, whose name is in the room: a mission shows some.
#[unsafe(no_mangle)]
extern "C" fn play_counter() -> i32 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0, |play| play.counter(&called.room)))
}

/// For a robot: whether the flag of the scripts is set whose name is in the room.
#[unsafe(no_mangle)]
extern "C" fn play_flag() -> i32 {
    CALLED.with_borrow(|called| called.play.as_ref().is_some_and(|play| play.flag(&called.room)) as i32)
}

/// The page has nobody for this number: which kind of thing it is, -1 if there is none. The next frame says all of it.
#[unsafe(no_mangle)]
extern "C" fn play_anew(id: u32) -> i32 {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().and_then(|play| play.anew(id)).map_or(-1, |it| it as i32))
}

/// In the room: where the page looks, before the next frame or between two.
#[unsafe(no_mangle)]
extern "C" fn play_eyes() {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").look_at(room))
}
/// Who has slept and is near there now, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_near() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").near())
}
/// Units of the others of which the page has no twin, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_far() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").far())
}

/// In the room: whom this engine draws from now on. Whether it does
#[unsafe(no_mangle)]
extern "C" fn play_lend() -> bool {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").lend(room))
}
/// In the room: what is another about those whom this engine draws
#[unsafe(no_mangle)]
extern "C" fn play_patch() {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").patch(room))
}
/// The page draws this one again.
#[unsafe(no_mangle)]
extern "C" fn play_back(number: u32) {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").back(number))
}
/// The rows of all whom this engine draws, for a picture at this moment of the page's clock, in the place of the others
#[unsafe(no_mangle)]
extern "C" fn play_draw(now: u32) {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").draw(now))
}

/// For a test: all things there are, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_look() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").look())
}

/// For a test: the random numbers as they stand in the original's order, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_random() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").random())
}

/// The whole state in one number: two machines in one room have the same.
#[unsafe(no_mangle)]
extern "C" fn play_sum() -> u32 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0, Play::sum))
}
/// The line wants that number behind this step.
#[unsafe(no_mangle)]
extern "C" fn play_asks(step: u32) {
    CALLED.with_borrow_mut(|called| called.play.as_mut().into_iter().for_each(|play| play.asks(step)))
}
/// For a test: a sum for each part of the state, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_sums() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").sums())
}

/// The words of all behind this step are in the room, and not the same. The rows are as behind a frame.
#[unsafe(no_mangle)]
extern "C" fn play_differs(step: u32) {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").differs(step, room))
}
/// The state of another machine is in the room. Whether the game goes on from it: then the rows are as behind a frame.
#[unsafe(no_mangle)]
extern "C" fn play_take() -> bool {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().expect("the game was begun").take(&std::mem::take(room)))
}

/// For a test of a mission, between two frames: this thing dies.
#[unsafe(no_mangle)]
extern "C" fn play_kill(id: u32) -> bool {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().is_some_and(|play| play.kill(id)))
}
/// The same: what the action of a script does that is in the room.
#[unsafe(no_mangle)]
extern "C" fn play_act() -> bool {
    CALLED.with_borrow_mut(|Called { room, play, .. }| play.as_mut().is_some_and(|play| play.act(room)))
}

// How many bytes it is, and where they are until the next one:

/// For a test: some bit of the state is another one. What it was, as text
#[unsafe(no_mangle)]
extern "C" fn play_spoil(number: u32) -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").spoil(number))
}
/// What differed when this machine was last healed, as text
#[unsafe(no_mangle)]
extern "C" fn play_parted() -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").parted())
}
/// In the place of the rows: the groups on the number keys
#[unsafe(no_mangle)]
extern "C" fn play_squads() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").squads())
}

/// The same: how many units and buildings each player has
#[unsafe(no_mangle)]
extern "C" fn play_strengths() {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").strengths())
}

/// A saved game of this moment
#[unsafe(no_mangle)]
extern "C" fn play_save() -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").save())
}
/// All that is needed to play the game again
#[unsafe(no_mangle)]
extern "C" fn play_history() -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").history())
}
/// Its whole state
#[unsafe(no_mangle)]
extern "C" fn play_state() -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").state())
}
/// How high each point of the ground is
#[unsafe(no_mangle)]
extern "C" fn play_ground() -> usize {
    CALLED.with_borrow_mut(|Called { play, .. }| play.as_mut().expect("the game was begun").ground())
}
#[unsafe(no_mangle)]
extern "C" fn play_bytes() -> *const u8 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(std::ptr::null(), |play| play.bytes().as_ptr()))
}

/// Where the rows are that this frame has left, and how many words.
#[unsafe(no_mangle)]
extern "C" fn play_rows() -> *const u32 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(std::ptr::null(), |play| play.rows().as_ptr()))
}
#[unsafe(no_mangle)]
extern "C" fn play_words() -> usize {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0, |play| play.rows().len()))
}
/// For whoever measures: see `Play::toldIn`.
#[unsafe(no_mangle)]
extern "C" fn play_told() -> f64 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0.0, |play| play.toldIn))
}
#[unsafe(no_mangle)]
extern "C" fn play_end() {
    CALLED.with_borrow_mut(|called| called.play = None)
}
