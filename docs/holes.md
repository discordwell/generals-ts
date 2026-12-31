# What the published source lacks

Electronic Arts had to take the libraries of others out of the source. This is a list of what the game asks of each, and what answers here.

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
| A film's sound is late with a wireless headset | It is sent as much earlier as the browser says that the way takes |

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
| 2369, 3511 | sounds of the world fall off sharply at the end of their range | as in the original. They write that the original does not fall off at all before; its `mss32.dll` does |
| 2295, 2313, 2320 | the length of speech, which depends on the language, lets players part | does not happen: in a room no script waits for a sound |
| 1173 | no sound when a rally point cannot be set | repaired, *page* |
| 1311, 1353 | the sound of money is broken in Zero Hour | as in the original |
| 2716 | what is near should come before what is far | as in the original: its limits and priorities stay |
