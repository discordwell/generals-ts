//! A list in runs, and a state in shares.

use xfer::{Names, Runs, State};

fn bytes(of: &impl State) -> Vec<u8> {
    let mut to = Vec::new();
    of.put(&mut to);
    to
}
/// Runs of all lengths around 16, one after the other
fn list() -> Runs<u32> {
    Runs((0..60u32).flat_map(|run| std::iter::repeat_n(run % 3 * 1000, run as usize % 37 + 1)).collect())
}

#[test]
fn a_list_in_runs_comes_back_as_it_was() {
    for list in [Runs::default(), Runs(vec![7]), list()] {
        let written = bytes(&list);
        let mut back = Runs(vec![1, 2, 3]);
        let mut rest = &written[..];
        back.take(&mut rest).unwrap();
        assert_eq!(back, list);
        assert!(rest.is_empty());
        let mut shown = Vec::new();
        list.show(&mut shown, &mut Names::default());
        assert_eq!(shown, written)
    }
    assert!(bytes(&Runs(vec![0u32; 3_000_000])).len() < 16)
}

#[test]
fn bytes_that_say_a_longer_list_than_they_may_are_refused() {
    for words in [[4u32, 5, 0], [4, 0, 0], [u32::MAX, u32::MAX, 0]] {
        let bytes = words.map(u32::to_le_bytes).concat();
        assert!(Runs::<u32>::default().take(&mut &bytes[..]).is_err(), "{words:?}")
    }
}

/// Whatever differs between two machines differs in one of the shares.
#[test]
fn each_element_is_in_one_share() {
    fn look<T: State>(one: &T, other: &T) -> usize {
        let share = |of: &T, share| {
            let mut to = Vec::new();
            of.put_share(share, 7, &mut to);
            to
        };
        (0..7).filter(|at| share(one, *at) != share(other, *at)).count()
    }
    let list = list();
    for at in 0..list.len() {
        let mut other = list.clone();
        other[at] += 1;
        assert_eq!([look(&list, &other), look(&list.0, &other.0)], [1, 1], "{at}")
    }
    let (few, more) = (vec![1u8, 2], vec![1u8, 2, 0]);
    assert!(look(&few, &more) > 0);
    assert_eq!(look(&5u32, &6), 1)
}
