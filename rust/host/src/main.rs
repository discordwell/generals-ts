//! The program: src/lib.rs says what it does by which words.

/// It counts for `host hours memory=yes` and for nobody else.
#[global_allocator]
static MEMORY: start::memory::Watched = start::memory::Watched;

fn main() {
    host::run()
}
