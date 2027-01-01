//! Small files made up here. judge/rustfiles.ts holds the same functions against the TypeScript engine over all files of a player.
use formats::chunkio::{ChunkSave, Chunks};
use formats::cursor::{CursorStep, readCursor};
use formats::datachunk::*;
use formats::dds::*;
use formats::gametext::*;
use formats::hanim::*;
use formats::pose::{PoseCache, W3dAnim};
use formats::sound::*;
use formats::tga::*;
use formats::w3d::*;
use formats::w3d_file::*;
use text::{NameKeyGenerator, UnicodeString};

fn name(text: &str, length: usize) -> Vec<u8> {
    let mut bytes = text.as_bytes().to_vec();
    bytes.resize(length, 0);
    bytes
}
fn put<const N: usize>(save: &mut ChunkSave, numbers: [f32; N]) {
    numbers.iter().for_each(|n| save.data.extend(n.to_le_bytes()));
}
fn ints<const N: usize>(save: &mut ChunkSave, numbers: [u32; N]) {
    numbers.iter().for_each(|n| save.data.extend(n.to_le_bytes()));
}
fn shorts<const N: usize>(save: &mut ChunkSave, numbers: [u16; N]) {
    numbers.iter().for_each(|n| save.data.extend(n.to_le_bytes()));
}

#[test]
fn a_mesh_of_one_triangle() {
    let mut save = ChunkSave::default();
    save.chunk(W3D_CHUNK_MESH, true, |save| {
        save.chunk(W3D_CHUNK_MESH_HEADER3, false, |save| {
            let start = save.data.len();
            ints(save, [0x40002, W3D_MESH_FLAG_TWO_SIDED]);
            save.data.extend(name("PLATE", 16));
            save.data.extend(name("BOX", 16));
            ints(save, [1, 3]);
            save.data.resize(start + 116, 0);
        });
        save.chunk(W3D_CHUNK_VERTICES, false, |save| put(save, [0., 0., 0., 1., 0., 0., 0., 1., 0.]));
        save.chunk(0x7777, false, |save| put(save, [9.0]));
        save.chunk(W3D_CHUNK_TRIANGLES, false, |save| {
            ints(save, [0, 1, 2, 300]);
            put(save, [0., 0., 1., 5.]);
        });
        save.chunk(W3D_CHUNK_MATERIAL_PASS, true, |save| {
            save.chunk(W3D_CHUNK_DCG, false, |save| ints(save, [0x80604020; 2]));
            save.chunk(W3D_CHUNK_TEXTURE_STAGE, true, |save| {
                save.chunk(W3D_CHUNK_TEXTURE_IDS, false, |save| ints(save, [7]));
                save.chunk(W3D_CHUNK_STAGE_TEXCOORDS, false, |save| put(save, [0., 0.25, 1., 1., 0.5, 0.]));
            });
        });
    });
    let chunk = Chunks(&save.data).next().unwrap();
    let Some(W3dPrototype::Mesh(mesh)) = W3dPrototype::Load_W3D(&chunk) else { panic!() };
    assert_eq!((mesh.Name.to_string(), mesh.Flags, mesh.Vertex[1]), ("BOX.PLATE".into(), FlagsType::TWO_SIDED, [1.0, 0.0, 0.0]));
    assert_eq!((mesh.Poly[0], mesh.PolySurfaceType[0], mesh.PlaneEq[0]), ([0, 1, 2], 44, [0.0, 0.0, 1.0, -5.0]));
    let pass = &mesh.DefMatDesc.Passes[0];
    // The last colour that is there counts for all behind it, and red comes first in the file.
    assert_eq!((mesh.DefMatDesc.ColorArray.as_ref().unwrap(), pass.DCGSource), (&vec![0x80204060; 3], true));
    assert_eq!((pass.Stages[0].TextureIds.as_ref().unwrap(), pass.Stages[0].UV.as_ref().unwrap()[0]), (&vec![7], [0.0, 0.75]));
}

#[test]
fn bones_and_what_moves_them() {
    let mut save = ChunkSave::default();
    save.chunk(W3D_CHUNK_HIERARCHY, true, |save| {
        save.chunk(W3D_CHUNK_HIERARCHY_HEADER, false, |save| {
            ints(save, [0x20000]);
            save.data.extend(name("ARM", 16));
            ints(save, [1, 0, 0, 0]);
        });
        save.chunk(W3D_CHUNK_PIVOTS, false, |save| {
            save.data.extend(name("HAND", 16));
            ints(save, [u32::MAX]);
            put(save, [1., 2., 3., 0., 0., 0., 0., 0., 0., 1.]);
        });
    });
    save.chunk(W3D_CHUNK_ANIMATION, true, |save| {
        save.chunk(W3D_CHUNK_ANIMATION_HEADER, false, |save| {
            ints(save, [0x20000]);
            save.data.extend(name("WAVE", 16));
            save.data.extend(name("ARM", 16));
            ints(save, [3, 30]);
        });
        save.chunk(W3D_CHUNK_ANIMATION_CHANNEL, false, |save| {
            shorts(save, [0, 2, 1, ANIM_CHANNEL_X as u16, 0, 0]);
            put(save, [4., 5., 6., 99.]);
        });
        save.chunk(W3D_CHUNK_BIT_CHANNEL, false, |save| {
            shorts(save, [1, 10, BIT_CHANNEL_VIS as u16, 0]);
            save.data.extend([1, 0b10, 0]);
        });
    });
    let chunks: Vec<_> = Chunks(&save.data).collect();
    let tree = W3dHTree::Load_W3D(&chunks[0]).unwrap();
    // An old file gets the root that it lacks.
    assert_eq!(
        tree.Pivot.iter().map(|pivot| (pivot.Name.to_string(), pivot.Parent)).collect::<Vec<_>>(),
        [("RootTransform".into(), None), ("HAND".into(), Some(0))]
    );
    assert_eq!(tree.Pivot[1].BaseTransform().Row, [[1., 0., 0., 1.], [0., 1., 0., 2.], [0., 0., 1., 3.]]);

    let anim = W3dRawAnim::Load_W3D(&chunks[1], &|name| (*name == "ARM").then_some(2)).unwrap();
    assert_eq!((anim.Name.to_string(), anim.NumFrames, anim.FrameRate), ("ARM.WAVE".into(), 3, 30.0));
    assert_eq!(anim.NodeMotion[1].X.as_ref().unwrap().Data, [4., 5., 6.]);
    let vis = anim.NodeMotion[1].Vis.as_ref().unwrap();
    assert_eq!([vis.Get_Bit(0), vis.Get_Bit(1), vis.Get_Bit(2), vis.Get_Bit(11)], [1, 0, 1, 1]);
    assert!(W3dRawAnim::Load_W3D(&chunks[1], &|_| None).is_none());
}

#[test]
fn where_an_animation_has_its_bones() {
    // Two bones of a packed animation. The first moves along X: at 0 to 1, at 4 to 5, and at 6 it jumps to 9.
    let packed = |flavor: u16, channel: &dyn Fn(&mut ChunkSave)| {
        let mut save = ChunkSave::default();
        save.chunk(W3D_CHUNK_COMPRESSED_ANIMATION, true, |save| {
            save.chunk(W3D_CHUNK_COMPRESSED_ANIMATION_HEADER, false, |save| {
                ints(save, [1]);
                save.data.extend(name("GO", 16));
                save.data.extend(name("ARM", 16));
                ints(save, [40]);
                shorts(save, [30, flavor]);
            });
            save.chunk(W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL, false, channel);
        });
        W3dAnim::Load_W3D(&Chunks(&save.data).next().unwrap(), &|_| Some(2)).unwrap()
    };
    let coded = packed(ANIM_FLAVOR_TIMECODED as u16, &|save| {
        ints(save, [3]);
        shorts(save, [0, 1 | (ANIM_CHANNEL_X as u16) << 8]);
        ints(save, [0, 1f32.to_bits(), 4, 5f32.to_bits(), 6 | W3D_TIMECODED_BINARY_MOVEMENT_FLAG, 9f32.to_bits()]);
    });
    let x = |anim: &W3dAnim, frame: f32, cache: &mut PoseCache| anim.Get_Translation(0, frame, cache).X;
    let mut cache = PoseCache::default();
    assert_eq!([0.0, 2.5, 4.0, 5.9, 6.0, 30.0].map(|frame| x(&coded, frame, &mut cache)), [1.0, 3.5, 5.0, 5.0, 9.0, 9.0]);
    assert_eq!((coded.Get_Total_Time(), coded.Is_Node_Motion_Present(0), coded.Is_Node_Motion_Present(1)), (40.0 / 30.0, true, false));
    assert_eq!(coded.Get_Transform(1, 3.0, &mut cache), math::matrix3d::Matrix3D::Identity);

    // A damaged one: it says three and has one, or wants four numbers of each. It stops nobody.
    for kind in [ANIM_CHANNEL_X, ANIM_CHANNEL_Q] {
        let broken = packed(ANIM_FLAVOR_TIMECODED as u16, &|save| {
            ints(save, [3]);
            shorts(save, [0, 1 | (kind as u16) << 8]);
            ints(save, [7, 1f32.to_bits()]);
        });
        [0.0, 8.0].into_iter().for_each(|frame| _ = broken.Get_Transform(0, frame, &mut cache));
    }

    // One step of 1 for each frame, from 10 on.
    let stepped = packed(ANIM_FLAVOR_ADAPTIVE_DELTA as u16, &|save| {
        ints(save, [40]);
        shorts(save, [0, 1 | (ANIM_CHANNEL_X as u16) << 8]);
        put(save, [1.0, 10.0]);
        for _ in 0..3 {
            save.data.push(8); // The filter for steps of 1.
            save.data.extend([0x11; 8]);
        }
        save.data.push(0);
    });
    assert_eq!([0.0, 1.0, 2.5, 20.0].map(|frame| x(&stepped, frame, &mut PoseCache::default())), [10.0, 11.0, 12.5, 30.0]);
    // As in the original: after frame 0 a leap to 20 has one step twice.
    let mut cache = PoseCache::default();
    assert_eq!([0.0, 20.0, 19.0].map(|frame| x(&stepped, frame, &mut cache)), [10.0, 31.0, 29.0]);
}

#[test]
fn a_chunk_that_is_longer_than_the_one_around_it() {
    let mut save = ChunkSave::default();
    save.chunk(1, true, |save| save.chunk(2, false, |save| ints(save, [7, 8])));
    save.chunk(3, false, |_| ());
    save.data[4] -= 4;
    let outer: Vec<_> = Chunks(&save.data).collect();
    assert_eq!(outer.iter().map(|chunk| chunk.id).collect::<Vec<_>>(), [1]);
    // The original looks only whether the size is reached, and so takes what comes behind for a part of it.
    assert_eq!(outer[0].chunks().map(|chunk| (chunk.id, chunk.data.len())).collect::<Vec<_>>(), [(2, 8), (3, 0)]);
}

/// Two by two pixels of 24 bits: a run of two and two single ones.
fn tga() -> Vec<u8> {
    let mut file = vec![0, 0, TGA_TRUECOLOR_ENCODED as u8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 24, 0];
    file.extend([0x81, 1, 2, 3, 0x01, 4, 5, 6, 7, 8, 9]);
    file.resize(60, 0);
    file
}

#[test]
fn a_targa_picture() {
    let targa = Targa::Load(&tga(), TargaOptions::default()).unwrap();
    assert_eq!(targa.Image, [1, 2, 3, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let turned = Targa::Load(&tga(), TargaOptions { invert_image: true, flip: true, palette: None }).unwrap();
    assert_eq!(turned.Image, [6, 5, 4, 9, 8, 7, 3, 2, 1, 3, 2, 1]);
    let mut long = tga();
    long[18] = 0x84;
    assert_eq!(Targa::Load(&long, TargaOptions::default()).err(), Some(TGAERR_READ));
    assert_eq!(Targa::Load(&[0; 25], TargaOptions::default()).err(), Some(TGAERR_READ));
}

#[test]
fn a_compressed_picture() {
    let mut file = vec![0; 128];
    let mut number = |at: usize, value: u32| file[at..at + 4].copy_from_slice(&value.to_le_bytes());
    number(4, 124);
    number(12, 4);
    number(16, 4);
    number(28, 1);
    file[84..88].copy_from_slice(b"DXT1");
    // Red and blue, in the first row all four colours.
    file.extend([0x00, 0xf8, 0x1f, 0x00, 0b11100100, 0, 0, 0]);
    let dds = DDSFile::new(&file, 0).unwrap();
    assert_eq!((dds.Format, dds.MipLevels, dds.Get_Level_Size(0)), (WW3DFormat::WW3D_FORMAT_DXT1, 1, 8));
    let pixels = decodeDXT(dds.Get_Memory_Pointer(0, 0), 4, 4, dds.Format);
    assert_eq!(pixels[..16], [255, 0, 0, 255, 0, 0, 255, 255, 170, 0, 85, 255, 85, 0, 170, 255]);
    // As the game makes them, blue first and darker.
    assert_eq!(dds.Copy_Level_To_Surface(0).unwrap()[..8], [0, 0, 248, 255, 248, 0, 0, 255]);
    assert!(DDSFile::new(&file[..100], 0).is_none());
}

#[test]
fn a_pointer_that_moves() {
    // Two pixels of 32 bits, one above the other; the lower one is clear.
    let mut cur = vec![0, 0, 2, 0, 1, 0, 1, 2, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 22, 0, 0, 0];
    cur.extend([40, 0, 0, 0, 1, 0, 0, 0, 4, 0, 0, 0, 1, 0, 32, 0]);
    cur.resize(22 + 40, 0);
    cur.extend([0, 0, 0, 0, 10, 20, 30, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
    let still = readCursor(&cur).unwrap();
    assert_eq!((&still.images[0].rgba[..], still.images[0].hotSpotX), (&[30, 20, 10, 255, 0, 0, 0, 0][..], 1));

    let chunk = |name: &str, data: &[u8]| [name.as_bytes(), &(data.len() as u32).to_le_bytes(), data].concat();
    let mut header = [0u32; 9];
    (header[2], header[7]) = (3, 5);
    let icon = chunk("icon", &cur);
    let body = [
        b"ACON".to_vec(),
        chunk("anih", &header.map(u32::to_le_bytes).concat()),
        chunk("rate", &[8, 0, 0, 0]),
        chunk("LIST", &[b"fram".to_vec(), icon.clone(), icon].concat()),
    ];
    let moving = readCursor(&chunk("RIFF", &body.concat())).unwrap();
    assert_eq!(moving.steps, [CursorStep { image: 0, jiffies: 8 }, CursorStep { image: 1, jiffies: 5 }, CursorStep { image: 0, jiffies: 5 }]);
    assert!(readCursor(&cur[..69]).is_none());
}

#[test]
fn the_head_of_a_sound() {
    let mut file = b"RIFF\0\0\0\0WAVEfmt ".to_vec();
    file.extend([16, 0, 0, 0, 1, 0, 2, 0, 0x22, 0x56, 0, 0, 0, 0, 0, 0, 4, 0, 16, 0]);
    file.extend(b"data\x08\0\0\0abcdefgh");
    let read = |offset: u64, buffer: &mut [u8]| {
        let rest = &file[(offset as usize).min(file.len())..];
        let count = rest.len().min(buffer.len());
        buffer[..count].copy_from_slice(&rest[..count]);
        count
    };
    let wav = parseWav(read, file.len() as u64).unwrap();
    assert_eq!((wav.channels, wav.rate, wav.offset, wav.length, wav.samples), (2, 22050, 44, 8, 2));
}

#[test]
fn texts_from_both_kinds_of_files() {
    let file = b"// note\n One:Label \n\"A \\\"quoted\\\"  text\\n of\n two lines\" voice1\nEND\nOther\n\"b\"\nEnd\n";
    let (list, whole) = parseStringFile(file, |text| text);
    assert!(whole && list.len() == 2);
    assert_eq!(
        (list[0].label.to_string(), list[0].text.to_string(), list[0].speech.to_string()),
        ("One:Label".into(), "A \"quoted\" text\nof two lines".into(), "voice1e".into())
    );
    assert!(!parseStringFile(&file[..60], |text| text).1);

    let mut csf = b" FSC\x03\0\0\0\x01\0\0\0\x01\0\0\0\0\0\0\0\0\0\0\0 LBL\x01\0\0\0\x03\0\0\0Abc RTS\x04\0\0\0".to_vec();
    " x  ".encode_utf16().for_each(|c| csf.extend((!c).to_le_bytes()));
    assert_eq!(parseCSF(&csf).unwrap()[0].text.to_string(), "x");

    let mut texts = GameText::new(None, Some(&csf), Some(b"New\n\"patched\"\nEND\n"));
    texts.initMapStringFile(b"abc\n\"of the map\"\nEND\nMine\n\"of the map\"\nEND\n", |text| text);
    let fetch = |texts: &GameText, label: &str| texts.fetch(label.as_bytes()).to_string();
    assert_eq!([fetch(&texts, "ABC"), fetch(&texts, "new"), fetch(&texts, "mine"), fetch(&texts, "no")], ["x", "patched", "of the map", "MISSING: 'no'"]);
    texts.reset();
    assert_eq!(texts.find(b"mine"), None);
}

fn map() -> Vec<u8> {
    let mut file = b"CkMp".to_vec();
    let names = ["Outer", "Inner", "size", "title"];
    file.extend((names.len() as u32).to_le_bytes());
    for (i, name) in names.iter().enumerate() {
        file.push(name.len() as u8);
        file.extend(name.bytes());
        file.extend((i as u32 + 1).to_le_bytes());
    }
    let chunk = |id: u32, version: u16, data: &[u8]| [&id.to_le_bytes()[..], &version.to_le_bytes(), &(data.len() as u32).to_le_bytes(), data].concat();
    let mut dict = vec![2, 0];
    dict.extend((4u32 << 8 | 4).to_le_bytes());
    dict.extend([2, 0, b'h', 0, b'i', 0]);
    dict.extend((3u32 << 8 | 1).to_le_bytes());
    dict.extend((-7i32).to_le_bytes());
    let inner = chunk(2, 5, &[dict, vec![1, 2, 3]].concat());
    file.extend(chunk(1, 1, &[&1.5f32.to_le_bytes()[..], &inner].concat()));
    file.extend(chunk(9, 1, &[0; 4]));
    file
}

#[test]
fn the_chunks_of_a_map() {
    #[derive(Default)]
    struct Read {
        names: NameKeyGenerator,
        size: f32,
        dict: Dict,
    }
    const PARSERS: &[DataChunkParser<Read>] = &[
        DataChunkParser {
            label: "Outer",
            parentLabel: "",
            parse: |file, _, read| {
                read.size = file.readReal();
                file.parse(PARSERS, read)
            },
        },
        DataChunkParser {
            label: "Inner",
            parentLabel: "Outer",
            parse: |file, info, read| {
                read.dict = file.readDict(&mut read.names)?;
                assert_eq!((info.version, file.getChunkDataSizeLeft()), (5, 3));
                Ok(true)
            },
        },
    ];
    let file = map();
    let mut read = Read::default();
    assert_eq!(DataChunkInput::new(&file).parse(PARSERS, &mut read), Ok(true));
    let (size, title) = (read.names.nameToKey(b"size"), read.names.nameToKey(b"title"));
    assert_eq!((read.size, read.dict.getInt(size), read.dict.getUnicodeString(title)), (1.5, Some(-7), Some(&UnicodeString::from("hi"))));
    assert_eq!((read.dict.getInt(title), read.dict.iter().len()), (None, 2));
    assert!(!DataChunkInput::new(b"none").isValidFileType());
}

#[test]
fn a_picture_of_a_few_bytes_does_not_get_room_for_one_of_gigabytes() {
    let mut tga = vec![0; 64];
    (tga[2], tga[16]) = (10, 32);
    tga[12..14].copy_from_slice(&23_000i16.to_le_bytes());
    tga[14..16].copy_from_slice(&23_000i16.to_le_bytes());
    assert_eq!(Targa::Load(&tga, TargaOptions::default()).err(), Some(TGAERR_NOTSUPPORTED));
    let dds = |width: u32| {
        let mut file = vec![0; 256];
        for (at, value) in [(4, 124), (12, 64), (16, width), (28, 1)] {
            file[at..at + 4].copy_from_slice(&u32::to_le_bytes(value));
        }
        file[84..88].copy_from_slice(b"DXT1");
        DDSFile::new(&file, 0).is_some()
    };
    assert!(dds(64) && !dds(u32::MAX))
}

#[test]
fn a_text_that_breaks_off_ends_as_in_the_original() {
    let words = |all: &[i32]| all.iter().flat_map(|word| word.to_le_bytes()).collect::<Vec<u8>>();
    let units = |text: &str| text.encode_utf16().flat_map(|c| (!c).to_le_bytes()).collect::<Vec<u8>>();
    let label = || [b" LBL\x01\0\0\0\x01\0\0\0A RTS", &words(&[5])[..]].concat();
    // Of the second text one letter and half of the next are there. Behind them lies the first one, and every bit of it is turned over once more.
    let file = [words(&[0x43534620, 3, 2, 2, 0, 0]), label(), units("hello"), label(), units("ab")[..3].to_vec()].concat();
    let texts: Vec<Vec<u16>> = parseCSF(&file).unwrap().iter().map(|info| info.text.to_string().encode_utf16().collect()).collect();
    assert_eq!(texts, ["hello".encode_utf16().collect::<Vec<_>>(), vec![b'a' as u16, 0xff00 | b'b' as u16, !(b'l' as u16), !(b'l' as u16), !(b'o' as u16)]])
}

#[test]
fn a_table_of_texts_ends_with_its_file() {
    let words = |all: &[i32]| all.iter().flat_map(|word| word.to_le_bytes()).collect::<Vec<u8>>();
    let (ID, LABEL, STRING) = (0x43534620, 0x4c424c20, 0x53545220);
    assert!(parseCSF(&words(&[ID, 3, i32::MAX, 0, 0, 0])).is_none());
    assert_eq!(parseCSF(&words(&[ID, 3, 5, 0, 0, 0])).unwrap().len(), 5);
    assert!(parseCSF(&words(&[ID, 3, 1, 0, 0, 0, LABEL, i32::MAX, 0, STRING, 0])).is_none())
}
