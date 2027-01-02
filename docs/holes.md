# What the published source lacks

Electronic Arts had to take the libraries of others out of the source. This is a list of what the game asks of each, and what answers here.

| Taken out, as its README names it | What it was for | Here |
|---|---|---|
| DirectX SDK | picture, keyboard | Direct3D 8 on WebGL 2 and what the engine asks of D3DX and DirectInput, [below](#picture) |
| NVASM | shaders | `src/engine/d3dxasm.ts` reads their text, and `src/browser/d3d8asm.ts` makes GLSL of them, also of the compiled ones among the player's files |
| Miles Sound System | sound | our own, with Web Audio, [below](#sound) |
| Miles' `Asimp3` | MP3 for the library WPAudio | not needed: nothing in the game calls WPAudio |
| Bink | films | our own decoder, after FFmpeg's: `src/formats/bink.ts`, [below](#films-keyboard-window-and-the-rest) |
| ZLib, LZH-Light | packed files | unpacked, [below](#packed-files) |
| STLport | lists and tables | JavaScript's. Where the order of equals counts, [order.md](order.md) settles it |
| GameSpy | play over the internet | rooms of our own: [multiplayer.md](multiplayer.md) |
| BYTEmark | how quick is this computer? | not run, [below](#which-detail-at-the-first-start) |
| SafeDisk | copy protection | not needed |
| 3DSMax 4 SDK | a tool of its makers | not needed |

## Picture

The engine asks Direct3D 8 through `src/engine/d3d8.ts` and D3DX through `d3dx8.ts`. `src/browser/d3d8.ts` answers with WebGL 2.

| What the engine calls or sets | Answer | What is different, and why |
|---|---|---|
| `IDirect3D8`: adapters, modes, formats, abilities, `CreateDevice` | whole | There is one adapter, `WebGL`, without a maker or a number. So none of the workarounds for certain cards is ever on |
| `Reset`, `TestCooperativeLevel`, `Present` | whole | A context that the browser takes away is a lost device. The game stands still meanwhile and makes its pictures anew afterwards |
| Textures, surfaces, buffers, `CopyRects`, `GetFrontBuffer` | whole | What the card alone has is read back when somebody locks it |
| `CreateVolumeTexture`, `CreateCubeTexture` | whole | The engine never calls them |
| Drawing, `Clear`, targets, viewport, lights, material, matrices | whole | |
| Render states: 48 of the 49 that the engine names | whole | |
| `D3DRS_WRAP0` | nothing | WebGL has no such thing. Only water of the type 2 sets it, and both games have type 0 |
| `D3DRS_SHADEMODE` with flat shading | partly | Without WebGL's extension for it a triangle takes the colour of its last corner and not of its first. Only flat shading shows it |
| Texture stages: operations, arguments, bump maps, coordinates that are made | whole | Eight stages, where cards had two to four |
| Filters | partly | WebGL has no anisotropic filter for enlarging. A linear one takes its place |
| Vertex shaders 1.1, pixel shaders 1.0 to 1.3 | whole | They may name eight textures, and the river uses five |
| `SetGammaRamp` | whole | The picture goes through it, since a page cannot change the screen's |
| `SetCursorProperties`, `ShowCursor` | whole | The page shows the pointer |
| `SetCursorPosition` | nothing | No page may move the mouse |
| `BeginScene`, `EndScene`, `ResourceManagerDiscardBytes`, unlocking | nothing to do | The browser looks after it |
| D3DX: matrices, `D3DXCreateTexture`, `D3DXFilterTexture`, `D3DXLoadSurfaceFromSurface`, `D3DXAssembleShader`, `D3DXGetFVFVertexSize` | whole | Smaller levels are made with a box, the only filter the engine asks for |

## Films, keyboard, window and the rest

| Library | Answer | What is different, and why |
|---|---|---|
| Bink (`src/engine/bink.ts`): all ten functions the game calls | whole | One sound for each film, and the films have one |
| DirectInput (`dinput.ts`) | whole | A letter is the one that stands on the key. The original knows the places of the keys on the keyboard of the game's own language only |
| Windows' messages and pointers (`winmain.ts`, `winuser.ts`) | whole | |
| Input methods for Chinese, Japanese, Korean and accents (`imemanager.ts`) | partly | The browser shows the window in which one chooses, and the game gets the finished sign |
| Fonts (`gdi.ts`) | whole | Drawn by the browser. Where Arial and its like are missing, free fonts of the same widths stand in |
| Registry (`registry.ts`) | partly | It holds what the game reads: language, version and the place of the first game, found out from the player's files. What is written is gone with the page |
| Memory pools (`gamememory.ts`) | partly | JavaScript has the memory. Only the order in which a pool gives its blocks away is kept, since the path finder depends on it |
| Dialogs for files | not asked | The game has none. The page has its own for saved games, recordings and maps |
| Internet Explorer inside a window | nothing | It showed pages of 2003 that are gone |

## Packed files

The first four letters of a map say how it is packed. Of the 171 maps in the archives of both games 166 are packed with RefPack, one with zlib and 4 not at all. No other file there is packed so, and the game does not pack what it saves. The editor that came with the game writes RefPack or plain files.
TheSuperHackers' editor of today lets one choose any of the kinds, so all of them are read: `NOX` (LZH-Light), `ZL1` to `ZL9` (zlib), `EAB` (pairs of bytes), `EAH` (Huffman) and `EAR` (RefPack), in `src/formats` and in `rust/files`. They were held against the published packers. A map that cannot be read is left out of the list.

## Which detail at the first start

The original looks up processor and graphics card in a list of 2002, and runs BYTEmark for a processor that it does not know. A browser tells neither, and any graphics card with WebGL 2 is above the best in that list.
`src/browser/gamelod.ts` says so: high detail, low when the processor has to draw because there is no graphics card, and medium with less than 2 GB of memory. It asks at each start. The original asks once and keeps the answer in `Options.ini`, so a wrong "low" from another computer would halve the size of all textures for ever.
Whoever has chosen a detail keeps it.

## What went wrong for players on newer computers

Each was tried in the page by machine, in Chromium on Linux with a graphics card that the processor plays, but for the last two, which follow from the code.

| Fault | Here |
|---|---|
| The game does not start without an `Options.ini` | It makes one. Every try begins without |
| Wide screens are stretched or cut | Nothing is stretched at 3840x2160, 3440x1440 and 5120x1440. Beyond 16:9 the menus and the control bar stand in the middle, and the camera may stand higher |
| On very wide screens the view runs up and down two or three times as fast | Repaired |
| High screens squeeze the menus and the control bar | The picture is never higher than 5:4, with bars above and below |
| Films are stretched | They keep their shape on each screen |
| Heat haze is black or missing | It is there. The cause was smoothing of edges that the driver forced upon the game |
| The banks of rivers are dark and have a sharp edge in the fog of war | Repaired. The shroud is drawn together with the water |
| Many textures of Zero Hour have half the size of the same ones in the first game | The larger one is taken where both show the same. What a mod has put before them stays |
| The picture is lost after switching windows | A lost context comes back with everything in it, rivers, trees and shadows too |
| The control bar and the menus creep in on a slow graphics card | They take as long as on a fast one, and the credits too |
| Letters outside Latin are lost in names | Chinese, Korean, Russian, Arabic, umlauts and emoji stay whole in the menu, in the game, in recordings and rooms, and in the names of saved games |
| Y and Z are exchanged on a German keyboard | Repaired, for each keyboard with Latin letters |
| The clock of the computer is changed in the middle of a game | The game does not notice: a day back, two days and 400 days ahead were tried |
| One bad map in the player's folder keeps the game from starting | It is left out of the list |
| Two hours of play | 21 battles one after the other in the same page, 122 minutes of play, as fast as it went and without drawing: no error, and the memory stays between 210 and 225 MB from the 13th on. Until then it grows by the models of units that come for the first time |
| A river is black when its corners lie beyond the edge of the map | Does not happen. The shroud is looked up for each pixel, not for each corner |
| The credits creep on a large screen | A screen of them takes 10 seconds on each size |
| Who flashes by a script's order loses his tint, and a tint turns to another colour while it fades | Repaired |
| Some kinds of roads of a mod are not drawn | Repaired |
| A double click opens a menu twice, and the shell breaks | Tried on five buttons of the main menu with three speeds: it opens once |
| Buttons do nothing while the view runs | They work |
| Control, Alt or Shift stay down when they are let go inside a menu | They do not |
| A map with thousands of objects | Armies of thousands have rules of their own: [large-battles.md](large-battles.md) |
| The screen goes dark in a long recording or while one waits | It stays on while a game runs, where the browser allows it |
| Many cores, much memory | The engine does not count either: it runs in a thread of its own, and a browser tells no page how much memory there really is |

### What only Windows or a hand can show

- A graphics card that the system really takes away. Only the browser's own test for it was used.
- A real screen of 21:9, 32:9 or on end, and a change between two screens of different density during a game.
- Typing with a real input method. The tests hand over the finished sign.
- Whether the screen really stays on.
- Speed on a real graphics card.
- The game in Safari itself. Its engine on Linux has no WebGL 2 in a worker. What Safari does otherwise than the others is asked of a real one, without the game: [safari.md](safari.md).

## Sound

The original plays with the Miles Sound System 6.5c, `mss32.dll`. The engine asks it through `src/engine/mss.ts` under the old names. `src/browser/miles.ts` answers in the engine's thread, and `miles-page.ts` plays with Web Audio.

What Miles makes of these questions is measured and not guessed: a small program of our own asks the `mss32.dll` of a player's copy through its published functions, as `MilesAudioManager.cpp` does, plays tones and measures both channels. Ours gives the same numbers to a five-hundredth (`test/miles.test.ts`).

- **Loudness:** a volume *v* is the amplitude *v*^(10/6).
- **Side:** sounds without a place have (1 - *p*)^0.3 on the left and *p*^0.3 on the right, for a pan *p* from 0 to 1. That is 0.81 on both sides in the middle.
- **Sounds with a place:** the pan goes with the angle, 1 - *p* on the left and *p* on the right, 0.5 on both sides ahead. What is behind has three quarters of that.
- **Distance:** whole up to the smaller distance *m*, then *m* / distance, and nothing beyond the greater one. The game gives the two the wrong way round, and Miles puts them right.
- **Muffled sounds:** a filter of two poles at (1.01 - occlusion) of half the file's rate.

### Function by function

| Functions | Answer | What is different, and why |
|---|---|---|
| `AIL_startup`, `AIL_shutdown`, `AIL_quick_handles`, `AIL_set_file_callbacks` | whole | |
| `AIL_set_redist_directory` | nothing | It says where the plug-ins of Miles lie, and there are none |
| `AIL_quick_startup` | partly | The output has 44,100 samples a second, as the game asks. The browser converts them for the device. It succeeds without a device too, since one can be plugged in later |
| `AIL_quick_load_and_play`, `AIL_quick_set_volume`, `AIL_quick_unload` | whole | |
| `AIL_get_DirectSound_info` | partly | It is only asked for the loudspeakers that Windows knows, and always says two. The page knows what is there and chooses, also in the middle of a game (below) |
| `AIL_WAV_info`, `AIL_decompress_ADPCM`, `AIL_mem_free_lock` | whole | |
| `AIL_allocate_sample_handle`, `AIL_release_sample_handle`, `AIL_init_sample`, `AIL_set_sample_file`, `AIL_start_sample`, `AIL_stop_sample`, `AIL_resume_sample` | whole | What is cut off falls silent in a few hundredths of a second, so that nothing clicks |
| `AIL_sample_volume_pan`, `AIL_set_sample_volume_pan`, `AIL_sample_playback_rate`, `AIL_set_sample_playback_rate`, `AIL_sample_user_data`, `AIL_set_sample_user_data` | whole | |
| `AIL_enumerate_filters`, `AIL_set_sample_processor`, `AIL_set_filter_sample_preference` | nothing | The game sets up one filter, an echo of the strength 0. Miles itself then gives the sound as it is |
| `AIL_register_EOS_callback`, `AIL_register_3D_EOS_callback`, `AIL_register_stream_callback` | partly | In the original they come from a thread of Miles at any time, here between two frames, and a little before the end, so that the next sound of a loop follows without a gap. While one frame takes longer than 0.4 seconds a loop has a hole, since the engine has one thread |
| `AIL_open_stream`, `AIL_close_stream`, `AIL_start_stream`, `AIL_pause_stream`, `AIL_stream_volume_pan`, `AIL_set_stream_volume_pan`, `AIL_stream_loop_count`, `AIL_set_stream_loop_count` | whole | Music is decoded by the browser in pieces of some seconds (`tune.ts`). It has no gap where it comes round, which the original has |
| `AIL_stream_ms_position` | partly | The length is the number of samples. Miles reckons it from the size of the file and says up to 49 thousandths of a second more. Only scripts of missions ask for it |
| `AIL_enumerate_3D_providers`, `AIL_open_3D_provider`, `AIL_close_3D_provider` | partly | There is one, `Miles Fast 2D Positional Audio`, which the original takes for two loudspeakers. The others belong to sound cards of 2002. For headphones and more loudspeakers the original takes `Dolby Surround`, two channels for a receiver; here the page has that and better |
| `AIL_set_3D_speaker_type` | nothing | The page has chosen already |
| `AIL_open_3D_listener`, `AIL_close_3D_listener`, `AIL_set_3D_position`, `AIL_set_3D_orientation`, `AIL_3D_user_data`, `AIL_set_3D_user_data` | whole | |
| `AIL_allocate_3D_sample_handle`, `AIL_release_3D_sample_handle`, `AIL_set_3D_sample_file`, `AIL_start_3D_sample`, `AIL_stop_3D_sample`, `AIL_resume_3D_sample`, `AIL_set_3D_sample_volume`, `AIL_3D_sample_playback_rate`, `AIL_set_3D_sample_playback_rate`, `AIL_set_3D_sample_distances`, `AIL_set_3D_sample_occlusion` | whole | |
| `AIL_MSS_version`, `AIL_get_timer_highest_delay` | not asked | Only debug builds of the original ask |

The pitch of what drives past does not change: the original never tells Miles how fast a thing is, so it does not do so either. When all sounds together are louder than a loudspeaker can be, Miles cuts them off; here the loudest places are bent instead.

### Loudspeakers

`speakers.ts` has the laws, and the page's settings have the choice.

| Speakers | What one hears |
|---|---|
| Automatic | 5.1 or 7.1 when the machine has exactly 6 or 8 channels, else 2. One with 4 or with more than 8 is mostly for making music, and what is behind would go to a socket where nothing is plugged in |
| 2 speakers | As the original, to the number |
| Headphones | Each sound of the world comes from its direction, also from behind and from below, as both ears would hear it (the browser's HRTF). Music, speech and the sounds of the windows stay as they are |
| Surround receiver | Two channels from which a receiver makes the ones at the back: what is behind is the opposite on the left and on the right |
| 4 speakers, 5.1, 7.1 | A sound is shared out between the two loudspeakers next to its direction, and is as loud everywhere. What is below or above comes from all. The channel for the depths stays empty, since receivers send them there by themselves |

What a machine has no channels for is not offered. When it loses them in the middle of a game, the page goes back to what it has.

This was tried with a sound server whose devices are files, and which come and go while a sound plays. In Firefox each direction of 5.1 comes out of its own channel, a headset takes the sound over and gives it back, and nothing falls silent. Firefox never gives a page more channels than were there when it was loaded.
Chromium on Linux says two for every device, so there its 5.1 and 7.1 are proved only as far as the channels that the page fills. Nobody has listened to real 5.1 or 7.1 loudspeakers yet, nor tried any of this in Safari itself. In 7.1 the channels stand in the order of Windows: the two at the back before the two at the sides.

### What went wrong for players

| Fault | Here |
|---|---|
| No device | The game begins all the same, and is heard when there is one |
| A headset is plugged in or out during a battle | The browser goes over to the new device. When that has another number of channels, or the sound stands still, the page opens a new way out within some seconds, and each sound goes on where the game is |
| The machine slept, or another program had the sound | Everything goes on where the game is, so that speech does not run into speech |
| Music stops at a key for media, with a headset pulled out, or never begins in Safari | It is no media element any more, and only the page stops it |
| Sounds are cut off when many play | The numbers of the original hold: they are in the player's files. Nothing here cuts more, and in large battles the memory for sounds is larger |
| Sounds are gone after switching windows | Turning down and up is done once for each change of the window, whatever the order |
| A film's sound is late with a wireless headset | It is sent as much earlier as the browser says that the way takes. Firefox on Linux is not asked, and there it stays late: see below |

**Firefox on Linux stood still for ever when it was asked how long its way to the ear is** (`AudioContext.outputLatency`), with its sound from PulseAudio or PipeWire. Four wait for each other then, seen in Firefox 140 and 162, and on a page without the game too:

| Who | Holds | Waits for |
|---|---|---|
| The page's main thread, which asks (`MediaTrackGraphImpl::AudioOutputLatency`) | the lock of the page's sound graph | the answer of the browser's sound server |
| The browser's sound server | nothing | the lock of PulseAudio's loop |
| PulseAudio's loop | its lock | the next piece of sound from the page |
| The page's sound graph, which makes that piece | nothing | the lock of the graph |

The page asked with each piece of a film's sound, and stood in one of three to one of twenty starts while the films of the beginning played, more often on a full machine. So it does not ask there (`saysLatency` in `src/browser/bink-page.ts`), and nobody may ask elsewhere: `getOutputTimestamp` is the same question. By Firefox's source a Mac has the answer lying there, and Windows holds
no lock while the piece is made; neither was tried.

TheSuperHackers' long list of repaired faults (`GeneralsGameCode`) has these about sound. Those marked *page* are repaired when people play (`Comfort.m_repairSounds`), and stay as they are for recordings and comparisons. None of them reaches the logic.

| Their number | Fault | Here |
|---|---|---|
| 169, 1363, 1674, 2236, 2502 | silent after switching windows | does not happen |
| 1941, 2019 | some sounds in menus are loud for a moment with the volume at 0 | repaired, *page* |
| 3252 | sounds of the world keep their volume while somebody speaks and the camera moves | repaired, *page* |
| 3600 | speech that is taken away before its end silences all that follows | repaired, *page* |
| 60, 2976 | a helicopter in the fog is heard, and tells where it is | repaired, *page*, for sounds that go on. Others end by themselves |
| 211 | the sound of hacking never ends when one begins anew | repaired, *page* |
| 2023, 2302, 2419, 2682, 2684, 2937 | after loading a saved game fires, falling helicopters, hackers and the particle cannon are silent | repaired, *page*, also for building sites, falling jets and some more (`soundsafterload.ts`) |
| 2686 | a dam that breaks is silent after loading | open: nothing in the saved game says that it is just breaking |
| 2850, 3083, 2362, 2950 | films do not follow the volume, or go on behind another window | repaired, *page* |
| 3229 | speech goes on when the film of a mission is skipped | does not happen: these films cannot be skipped |
| 2784, 3281, 154, 464 | wrong comparison, reading beside a list, a list taken for another | repaired from the beginning |
| 2718, 3254, 3599, 3623 | two threads in one list | does not happen: there is one |
| 3254 | a loop with pauses that is stopped in one of them goes on for ever: damaged cars, oil derricks | repaired, *page*. It ends at once; theirs has one more round |
| 3637 | who has no words of its own for an attack on aircraft says nothing, as most do | repaired, *page* |
| 2369, 3511 | sounds of the world fall off sharply at the end of their range | as in the original. They write that the original does not fall off at all before; its `mss32.dll` does |
| 2295, 2313, 2320 | the length of speech, which depends on the language, lets players part | does not happen: in a room no script waits for a sound |
| 1156 | who is ordered to attack the ground says nothing | repaired, *page* |
| 1199 | the credits are silent when a battle goes on behind the menu | repaired from the beginning |
| 33, 148, 166, 226, 1014 | a bomber that dies sounds as if it bombed; a group speaks with the voice of who cannot attack; a jamming tank is heard anew when the camera comes back; up to three voices for one aircraft; who dies in a building is heard leaving it | as in the original |
| 1173 | no sound when a rally point cannot be set | repaired, *page* |
| 1311, 1353 | the sound of money is broken in Zero Hour | as in the original |
| 2716 | what is near should come before what is far | as in the original: its limits and priorities stay |
