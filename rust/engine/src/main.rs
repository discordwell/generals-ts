//! engine FRAMES [NAME=VALUE...]   the engine without a picture, as fast as it goes. The games lie in the folders ZEROHOUR and GENERALS

use engine::{Engine, Words};
use files::Folder;

fn main() {
    let mut words = std::env::args().skip(1);
    let frames = words.next().and_then(|word| word.parse().ok()).unwrap_or(100);
    let folder = |name| Folder::new(std::env::var_os(name).unwrap_or_default());
    let mut engine = Engine::start(Words::new(&words.collect::<Vec<_>>().join("\n")), [folder("ZEROHOUR"), folder("GENERALS")]);
    for frame in 0..frames {
        engine.picture(frame as f64 * 1e6, 0.0);
        engine.wait();
    }
    engine.hear("ask", b"frame");
    engine.wait();
}
