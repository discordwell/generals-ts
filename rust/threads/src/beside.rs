//! Something that lives on a thread of its own and is told what to do, or on the caller's where there is no other.

use std::hint::spin_loop;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering::SeqCst};
use std::sync::mpsc::{RecvTimeoutError, Sender, channel};
use std::thread::{Builder, yield_now};

use crate::NAP;

type Order<T> = Box<dyn FnOnce(&mut T) + Send>;

enum Place<T> {
    Here(T),
    There { orders: Sender<Order<T>>, open: Arc<AtomicUsize> },
}

/// For as long as the program runs.
pub struct Beside<T>(Place<T>);

impl<T: 'static> Beside<T> {
    /// `make` runs where the thing will live. Without `is_alone` nobody asks for a thread.
    pub fn new(name: &str, is_alone: bool, make: impl Fn() -> T + Send + Sync + 'static) -> Beside<T> {
        let make = Arc::new(make);
        if is_alone {
            let (orders, told) = channel::<Order<T>>();
            let open = Arc::new(AtomicUsize::new(0));
            let (maker, still_open) = (make.clone(), open.clone());
            let thread = Builder::new().name(name.into()).spawn(move || {
                let mut thing = maker();
                loop {
                    match told.recv_timeout(NAP) {
                        Ok(order) => order(&mut thing),
                        Err(RecvTimeoutError::Timeout) => {
                            yield_now();
                            continue;
                        }
                        Err(RecvTimeoutError::Disconnected) => break,
                    }
                    still_open.fetch_sub(1, SeqCst);
                }
            });
            if thread.is_ok() {
                return Beside(Place::There { orders, open });
            }
        }
        Beside(Place::Here(make()))
    }

    /// Orders are carried out one after the other. On the caller's thread that is done when this returns.
    pub fn tell(&mut self, order: impl FnOnce(&mut T) + Send + 'static) {
        match &mut self.0 {
            Place::Here(thing) => order(thing),
            Place::There { orders, open } => {
                open.fetch_add(1, SeqCst);
                orders.send(Box::new(order)).expect("the thread beside has failed");
            }
        }
    }

    /// Until it has done all that it was told: for the end of a program.
    pub fn wait(&mut self) {
        let (done, heard) = channel();
        self.tell(move |_| done.send(()).expect("somebody waits"));
        heard.recv().expect("the thread beside has failed");
        // That order itself is still open for a moment.
        while !self.is_idle() {
            spin_loop();
        }
    }

    /// Has it done all that it was told?
    pub fn is_idle(&self) -> bool {
        match &self.0 {
            Place::Here(_) => true,
            Place::There { open, .. } => open.load(SeqCst) == 0,
        }
    }
}
