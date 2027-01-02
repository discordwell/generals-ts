//! The engine for the page: what src/rust/page.ts calls, always on the same thread. It asks for `room`, writes there what it has to say, and calls one of the others. src/rust/logic.ts does the same with those that
//! begin with `play`: the logic alone, under the client of the engine in TypeScript.

#[cfg(target_family = "wasm")]
mod host;

use engine::{Desk, Engine, Words};
use std::cell::{OnceCell, RefCell};
use std::sync::Arc;

#[derive(Default)]
struct Called {
    room: Vec<u8>,
    engine: Option<Engine>,
    play: Option<Desk>,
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
    page::rereading(|| engine::reads(&page::folders())).map_err(|error| eprintln!("{error}")).is_ok()
}

/// In the room: of a game that is going to begin what the page hands over before it loads the map. Where the rules have a thread of their own they begin it meanwhile, and `play_begin` has less to wait for.
#[unsafe(no_mangle)]
extern "C" fn play_expect(threads: usize, isApart: bool) {
    CALLED.with_borrow_mut(|called| {
        called.play = None;
        called.play.insert(Desk::new(isApart)).expect(std::mem::take(&mut called.room), threads)
    });
}

/// In the room: what the page hands over of the map that it has started. `isApart`: the rules get a thread of their own, if there is one, and the page goes on meanwhile. Nothing else may be called until `play_begun` has said yes, or `play_names` was called.
#[unsafe(no_mangle)]
extern "C" fn play_begin(threads: usize, areForMany: bool, isApart: bool) {
    CALLED.with_borrow_mut(|called| {
        called.play = called.play.take().filter(|desk| desk.isEarly);
        called.play.get_or_insert_with(|| Desk::new(isApart)).begin(std::mem::take(&mut called.room), threads, areForMany)
    });
}

#[unsafe(no_mangle)]
extern "C" fn play_begun() -> bool {
    play(|desk, _| desk.has_begun())
}
/// Into the rows: by which names and numbers the page calls templates, weapons and the rest. Waits until the game has begun.
#[unsafe(no_mangle)]
extern "C" fn play_names() {
    play(|desk, _| desk.names())
}

fn play<T>(act: impl FnOnce(&mut Desk, &[u8]) -> T) -> T {
    CALLED.with_borrow_mut(|Called { room, play, .. }| act(play.as_mut().expect("the game was begun"), room))
}
fn wordsOf(room: &[u8]) -> Vec<u32> {
    room.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect()
}

/// From the next frame on the map is seen with the eyes of this player.
#[unsafe(no_mangle)]
extern "C" fn play_sit(player: usize) {
    play(|desk, _| desk.sit(player as u8))
}

/// A frame, with the orders of the players in the room: see `Play::frame`.
#[unsafe(no_mangle)]
extern "C" fn play_frame(isTold: bool) {
    play(|desk, room| desk.frame(room, isTold))
}
/// What the page was not told of the last frames.
#[unsafe(no_mangle)]
extern "C" fn play_catch_up() {
    play(|desk, _| desk.catch_up())
}

/// The rules go by their own clock: see `Desk::go` and behind it.
#[unsafe(no_mangle)]
extern "C" fn play_go(period: f64, long: f64) -> bool {
    play(|desk, _| desk.go(period, long))
}
/// In the room: orders for the next frame
#[unsafe(no_mangle)]
extern "C" fn play_say() {
    play(|desk, room| desk.say(room))
}
/// The same in a room: a frame that has come, and is due in so many milliseconds. `asks`: see `Ahead` there.
#[unsafe(no_mangle)]
extern "C" fn play_ahead(wait: f64, frame: u32, asks: u32) {
    play(|desk, room| desk.ahead(room, wait, frame, asks))
}
#[unsafe(no_mangle)]
extern "C" fn play_given() -> usize {
    play(|desk, _| desk.given())
}
#[unsafe(no_mangle)]
extern "C" fn play_news() -> bool {
    play(|desk, _| desk.news())
}
#[unsafe(no_mangle)]
extern "C" fn play_rest() {
    play(|desk, _| desk.rest())
}

/// How a counter of the scripts stands, whose name is in the room: a mission shows some.
#[unsafe(no_mangle)]
extern "C" fn play_counter() -> i32 {
    play(|desk, room| desk.counter(room))
}

/// For a robot: whether the flag of the scripts is set whose name is in the room.
#[unsafe(no_mangle)]
extern "C" fn play_flag() -> bool {
    play(|desk, room| {
        let name = room.to_vec();
        desk.of(move |play| play.flag(&name))
    })
}

/// The page has nobody for this number: which kind of thing it is, -1 if there is none. The next frame says all of it.
#[unsafe(no_mangle)]
extern "C" fn play_anew(id: u32) -> i32 {
    play(|desk, _| desk.of(move |play| play.anew(id))).map_or(-1, |it| it as i32)
}

/// In the room: where the page looks, before the next frame or between two.
#[unsafe(no_mangle)]
extern "C" fn play_eyes() {
    play(|desk, room| desk.look_at(room))
}
/// Who has slept and is near there now, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_near() {
    play(|desk, _| desk.near())
}
/// Units of the others of which the page has no twin, in the place of the rows.
#[unsafe(no_mangle)]
extern "C" fn play_far() {
    play(|desk, _| desk.far())
}

/// For src/rust/lent.ts, all in the place of the rows and none of them with a wait for the rules. In the room: whom this engine draws from now on. Whether it does
#[unsafe(no_mangle)]
extern "C" fn play_lend() -> bool {
    play(|desk, room| desk.lend(&wordsOf(room)))
}
/// In the room: what is another about them
#[unsafe(no_mangle)]
extern "C" fn play_patch() {
    play(|desk, room| desk.patch(&wordsOf(room)))
}
/// The page draws this one again: how it stands
#[unsafe(no_mangle)]
extern "C" fn play_back(number: u32) {
    play(|desk, _| desk.back(number))
}
/// Their rows for a picture at this moment of the page's clock
#[unsafe(no_mangle)]
extern "C" fn play_draw(now: u32) {
    play(|desk, _| desk.draw(now))
}
/// Where those of them stand who go, as the last frame that was told has it
#[unsafe(no_mangle)]
extern "C" fn play_lent() {
    play(|desk, _| desk.lent())
}

/// For a test, in the place of the rows: of all that is there the number, the template, whether its twin is awake, the matrix and the health.
#[unsafe(no_mangle)]
extern "C" fn play_look() {
    play(|desk, _| desk.of(|play| play.look()))
}

/// For a test, in the place of the rows: the random numbers as they stand.
#[unsafe(no_mangle)]
extern "C" fn play_random() {
    play(|desk, _| desk.of(|play| play.random()))
}

/// The sum of the whole state as it is now
#[unsafe(no_mangle)]
extern "C" fn play_sum() -> u32 {
    play(|desk, _| desk.of(|play| play.sum()))
}
/// The line asks for the sum behind this step.
#[unsafe(no_mangle)]
extern "C" fn play_asks(step: u32) {
    play(|desk, _| desk.of(move |play| play.asks(step)))
}
/// For a test, in the place of the rows: of each part of the state its name and its sum
#[unsafe(no_mangle)]
extern "C" fn play_sums() {
    play(|desk, _| desk.of(|play| play.sums()))
}
/// The words of everybody behind this step are not the same: they are in the room.
#[unsafe(no_mangle)]
extern "C" fn play_differs(step: u32) {
    play(|desk, room| desk.differs(step, room))
}
/// In the room: the state of another machine. Whether it could be read
#[unsafe(no_mangle)]
extern "C" fn play_take() -> bool {
    play(|desk, room| desk.take(room))
}

/// For a test of a mission, between two frames: this thing dies.
#[unsafe(no_mangle)]
extern "C" fn play_kill(id: u32) -> bool {
    play(|desk, _| desk.of(move |play| play.kill(id)))
}
/// The same: what the action of a script does that is in the room.
#[unsafe(no_mangle)]
extern "C" fn play_act() -> bool {
    play(|desk, room| {
        let action = room.to_vec();
        desk.of(move |play| play.act(&action))
    })
}

// Into bytes, and how many they are:

/// For a test: a bit of the state is another one from now on. What it was, as text
#[unsafe(no_mangle)]
extern "C" fn play_spoil(number: u32) -> usize {
    play(|desk, _| desk.of(move |play| play.spoil(number)))
}
/// What differed when this machine was last healed, a line each
#[unsafe(no_mangle)]
extern "C" fn play_parted() -> usize {
    play(|desk, _| desk.of(|play| play.parted()))
}
/// In the place of the rows: of each player his groups on the number keys
#[unsafe(no_mangle)]
extern "C" fn play_squads() {
    play(|desk, _| desk.of(|play| play.squads()))
}
/// In the place of the rows: of each player how many units and buildings he has
#[unsafe(no_mangle)]
extern "C" fn play_strengths() {
    play(|desk, _| desk.strengths())
}
/// A saved game
#[unsafe(no_mangle)]
extern "C" fn play_save() -> usize {
    play(|desk, _| desk.of(|play| play.save()))
}
/// All that is needed to play the game again
#[unsafe(no_mangle)]
extern "C" fn play_history() -> usize {
    play(|desk, _| desk.of(|play| play.history()))
}
/// The whole state as it is now
#[unsafe(no_mangle)]
extern "C" fn play_state() -> usize {
    play(|desk, _| desk.of(|play| play.state()))
}
/// The height of each point of the ground
#[unsafe(no_mangle)]
extern "C" fn play_ground() -> usize {
    play(|desk, _| desk.of(|play| play.ground()))
}
#[unsafe(no_mangle)]
extern "C" fn play_bytes() -> *const u8 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(std::ptr::null(), |desk| desk.bytes().as_ptr()))
}

/// What the page reads behind a call: how many words, and where
#[unsafe(no_mangle)]
extern "C" fn play_rows() -> *const u32 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(std::ptr::null(), |desk| desk.rows().as_ptr()))
}
#[unsafe(no_mangle)]
extern "C" fn play_words() -> usize {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0, |desk| desk.rows().len()))
}
/// For whoever measures: see `Desk::toldIn`.
#[unsafe(no_mangle)]
extern "C" fn play_told() -> f64 {
    CALLED.with_borrow(|called| called.play.as_ref().map_or(0.0, |desk| desk.toldIn))
}
#[unsafe(no_mangle)]
extern "C" fn play_end() {
    CALLED.with_borrow_mut(|called| called.play = None)
}

thread_local! { static FILES: OnceCell<Arc<files::FileSystem>> = const { OnceCell::new() }; }
/// A fight of two rows from its beginning to its end, without a picture (`line::fight`). In the room: its settings, and afterwards, in so many bytes, its frames and who is left, or why it cannot be.
#[unsafe(no_mangle)]
extern "C" fn rows_fight(seconds: u32) -> usize {
    CALLED.with_borrow_mut(|Called { room, .. }| {
        let answer = FILES.with(|files| line::fight(files.get_or_init(|| line::openFiles(&page::folders())), &String::from_utf8_lossy(room), seconds));
        *room = answer.map_or_else(|error| error, |line::Fight { frames, left: [one, other] }| format!("{frames} {one} {other}")).into_bytes();
        room.len()
    })
}
