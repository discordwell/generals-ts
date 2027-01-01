//! How a file falls into lines and tokens. judge/ini.ts holds the same against the C++ with many thousand files.
use ini::{INI, INILoadType, Seps};
use text::shown;

/// All lines of a file as the reader has them, with their tokens.
fn lines(text: &str) -> Vec<Vec<String>> {
    let mut bytes = text.as_bytes().to_vec();
    INI::ready(&mut bytes);
    let mut count = 0;
    let mut sum = |_: &[u8]| count += 1;
    let mut ini = INI::new(&bytes, b"test", INILoadType::INI_LOAD_OVERWRITE, Some(&mut sum));
    let mut found: Vec<Vec<String>> = vec![];
    fn block(_: &[u8]) -> Option<ini::INIBlockParse<Vec<Vec<String>>>> {
        Some(|ini, found| {
            let mut tokens = vec![shown(ini.getLine())];
            while let Some(token) = ini.getNextTokenOrNull() {
                tokens.push(shown(token))
            }
            found.push(tokens);
            Ok(())
        })
    }
    ini.load(&mut found, block).unwrap();
    assert_eq!(ini.getLineNum() as usize, count);
    found
}

#[test]
fn comments_controls_and_zeros() {
    assert_eq!(lines("A = 1 ; one\r\n;B\n\n\tC\x01x=y\0 more\nD"), [vec!["A = 1 ", "1"], vec![" C x=y", "x", "y"], vec!["D"]]);
}

#[test]
fn a_line_ends_after_1028_characters() {
    let long = format!("{}Real = 3\nNext", " ".repeat(1026));
    assert_eq!(lines(&long).iter().map(|line| line[0].trim().to_string()).collect::<Vec<_>>(), ["Re", "al = 3", "Next"]);
    // The comment counts too, and what comes behind its 1028 characters is text again.
    let comment = format!(";{}Real = 3\n", "-".repeat(1027));
    assert_eq!(lines(&comment)[0][0], "Real = 3");
}

#[test]
fn separators_quotes_and_tags() {
    let mut text = *b"X:4 Y : 5 50% \"two words\" last";
    INI::ready(&mut text);
    let mut sum = |_: &[u8]| ();
    let mut ini = INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, Some(&mut sum));
    fn block(first: &[u8]) -> Option<ini::INIBlockParse<()>> {
        assert_eq!(first, b"X:4");
        Some(|ini, _| {
            assert_eq!(ini.getNextSubToken("y")?, b"5");
            assert_eq!(ini.getNextTokenBy(Seps::PERCENT)?, b"50");
            assert_eq!(ini.getNextTokenOrNullBy(Seps::PERCENT).unwrap(), b"\"two");
            assert_eq!(ini.getNextAsciiString(), "words\"");
            Ok(())
        })
    }
    ini.load(&mut (), block).unwrap();
}

#[test]
fn numbers_are_read_as_far_as_they_go() {
    let real = |s: &str| INI::scanReal(s.as_bytes()).map(f32::to_bits).ok();
    assert_eq!(real("-1.5f"), Some((-1.5f32).to_bits()));
    assert_eq!(real("1.e+"), Some(1f32.to_bits()));
    assert_eq!(real("-0"), Some((-0f32).to_bits()));
    assert_eq!(real("+.25e1x"), Some(2.5f32.to_bits()));
    assert_eq!([real("."), real("e5"), real("inf"), real("")], [None; 4]);
    // Rounded once: through a double it would be the next float.
    assert_eq!(real("1.00000017881393432617187499"), Some(0x3f800001));
    assert_eq!(real("1.00000017881393432617187500"), Some(0x3f800002));
    let int = |s: &str| INI::scanInt(s.as_bytes()).ok();
    assert_eq!([int("12.75"), int("-7up"), int("4294967297"), int("-2147483649"), int("x")], [Some(12), Some(-7), Some(1), Some(2147483647), None]);
}

/// What a map can say, and no rule may count up to.
#[test]
fn a_number_has_an_end_and_so_has_a_count() {
    let big = [b"1e99".to_vec(), vec![b'9'; 60]];
    assert!(big.iter().all(|token| INI::scanReal(token).unwrap().is_finite()));
    assert_eq!(["7", "2000000000", "-1"].map(|token| INI::scanCount(token.as_bytes()).unwrap()), [7, 1000, -1]);
}
