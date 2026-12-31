//! engine FRAMES [NAME=VALUE...]   the engine without a picture, as fast as it goes. The games lie in the folders that ZEROHOUR and GENERALS say

use engine::{Engine, Words};

fn main() {
    let mut words = std::env::args().skip(1);
    let frames = words.next().and_then(|word| word.parse().ok()).unwrap_or(100);
    let threads = std::env::var("THREADS").map(|count| format!("threads={count}")).ok();
    let mut engine = Engine::start(Words::new(&words.chain(threads).collect::<Vec<_>>().join("\n")), page::folders());
    for frame in 0..frames {
        engine.picture(frame as f64 * 1e6, 0.0);
        engine.wait();
    }
    for question in ["frame", "threads", "files"] {
        engine.hear("ask", question.as_bytes());
    }
    engine.wait();
}
