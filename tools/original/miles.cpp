/**
 * A Miles Sound System that plays nothing. It writes down each call, one in a line behind the frame of the logic, keeps the state that the calls ask for, and has a clock that goes on
 * by a 30th of a second with each frame. tools/original/sound.ts puts Electronic Arts' MilesAudioManager between the two halves of this file.
 * A float is written with its bits, a file image with its length.
 *
 * GENERALS_SOUND         the file to write
 * GENERALS_SOUND_CAMERA  lines of frame, x and y: from this frame on the camera looks at this place. A word behind the frame is an order to the manager (judge/sound.ts lists them)
 */
// GeneralsX has classes of the same names.
#define PlayingAudio JudgePlayingAudio
#define PlayingAudioType JudgePlayingAudioType
#define PlayingStatus JudgePlayingStatus
#define PlayingWhich JudgePlayingWhich
#define AudioFileCache JudgeAudioFileCache
#define OpenAudioFile JudgeOpenAudioFile
#define ProviderInfo JudgeProviderInfo
#define MilesAudioManager JudgeMilesAudioManager
#include "Common/GameAudio.h"
#include "Common/AudioEventRTS.h"
#include "Common/AsciiString.h"
#include "Common/AudioEventInfo.h"
#include "ref_ptr.h"
#include <array>
#include <list>
#include <map>
#include <math.h>
#include <stdarg.h>
#include <string>
#include <vector>

extern UnsignedInt JudgeNum2D, JudgeNum3D, JudgePlaying2D, JudgePlaying3D;
static void notifyOf2DSampleStart() { ++JudgePlaying2D; }
static void notifyOf3DSampleStart() { ++JudgePlaying3D; }
static void notifyOf2DSampleCompletion() { if (JudgePlaying2D > 0) --JudgePlaying2D; }
static void notifyOf3DSampleCompletion() { if (JudgePlaying3D > 0) --JudgePlaying3D; }
static void sayOpenFile(AudioEventRTS *event);
static void setImageSize(UnsignedInt size);

/** What the cache of the manager is here: the file that was opened first comes first. The original walks a hash map (docs/order.md). */
template <class Key, class Value> struct InOrder : std::list<std::pair<Key, Value>>
{
	typename InOrder::iterator find(const Key &key) { auto it = this->begin(); while (it != this->end() && it->first != key) ++it; return it; }
	Value &operator[](const Key &key) { auto it = find(key); if (it == this->end()) it = this->insert(it, { key, Value() }); return it->second; }
};
// ---- MilesAudioManager ----

Coord3D JudgeCameraPosition;
struct Sound { S32 rate; S32 channels; double samples; S32 format; S32 blockAlign; const unsigned char *data; U32 length; };
struct Voice { S32 rate = 11025; F32 volume = 1, pan = 0.5f; int status = 0; double place = 0, since = 0; bool has = false; Sound sound = {}; void *callback = nullptr; int kind = 0; double ms = 0; S32 loops = 1; S32 user = 0; void *file = nullptr; };
static std::map<unsigned, Voice> voices;
static unsigned lastHandle = 1, listener = 0;
static double soundTime = 0;
static FILE *soundLog = nullptr;
static AIL_file_open_callback openFile; static AIL_file_close_callback closeFile; static AIL_file_seek_callback seekFile; static AIL_file_read_callback readFile;

static void say(const char *format, ...)
{
	if (!soundLog) soundLog = fopen(getenv("GENERALS_SOUND"), "w");
	fprintf(soundLog, "%u ", TheGameLogic ? TheGameLogic->getFrame() : 0);
	va_list args; va_start(args, format); vfprintf(soundLog, format, args); va_end(args);
	fputc('\n', soundLog);
}
static unsigned B(F32 f) { unsigned u; memcpy(&u, &f, 4); return u; }
#define N(x) ((unsigned)(uintptr_t)(x))
static Voice *V(const void *h) { auto it = voices.find(N(h)); return it == voices.end() ? nullptr : &it->second; }
static void *addVoice(int kind) { Voice v; v.kind = kind; voices[++lastHandle] = v; return (void*)(uintptr_t)lastHandle; }
static double positionOf(Voice *v) { return v->status == 1 ? v->place + soundTime - v->since : v->place; }
static double lengthOf(Voice *v) { return v->kind == 2 ? v->ms * v->loops : v->has ? v->sound.samples * 1000 / v->rate : 0; }

static U32 u32(const unsigned char *p) { return p[0] | p[1] << 8 | p[2] << 16 | (U32)p[3] << 24; }
static double samplesOf(double bytes, int ch) { return bytes < 4 * ch ? 0 : floor((bytes - 4 * ch) / (4 * ch)) * 8 + 1; }
static bool parseWav(const unsigned char *d, U32 size, Sound *s)
{
	memset(s, 0, sizeof *s);
	if (memcmp(d, "RIFF", 4) || memcmp(d + 8, "WAVE", 4)) return false;
	double fact = 1e18; int bits = 16;
	for (U32 at = 12; at + 8 <= size; )
	{
		U32 n = u32(d + at + 4);
		if (!memcmp(d + at, "fmt ", 4)) { s->format = d[at + 8] | d[at + 9] << 8; s->channels = d[at + 10]; s->rate = u32(d + at + 12); s->blockAlign = d[at + 20] | d[at + 21] << 8; bits = d[at + 22]; }
		else if (!memcmp(d + at, "fact", 4)) fact = u32(d + at + 8);
		else if (!memcmp(d + at, "data", 4)) { s->data = d + at + 8; s->length = n < size - at - 8 ? n : size - at - 8; break; }
		at += 8 + n + (n & 1);
	}
	if (s->format == 0x11) { double w = floor((double)s->length / s->blockAlign), r = fmod(s->length, s->blockAlign); s->samples = w * samplesOf(s->blockAlign, s->channels) + samplesOf(r, s->channels); if (fact < s->samples) s->samples = fact; }
	else s->samples = floor((double)s->length / (s->channels * bits / 8));
	return true;
}
/** The length of an MP3 of layer III in milliseconds, by counting its frames. The first one says so if it has no sound. */
static double mp3Length(const unsigned char *d, S32 size)
{
	static const int rates[2][16] = { { 0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0 }, { 0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0 } };
	static const int frequencies[4] = { 44100, 48000, 32000, 0 };
	S32 at = memcmp(d, "ID3", 3) ? 0 : 10 + ((d[6] << 21) | (d[7] << 14) | (d[8] << 7) | d[9]);
	double samples = 0; int frequency = 0;
	while (at + 40 < size)
	{
		int version = (d[at + 1] >> 3) & 3, kilobits = rates[version != 3][d[at + 2] >> 4], hertz = frequencies[(d[at + 2] >> 2) & 3] >> (version == 3 ? 0 : version == 2 ? 1 : 2);
		if (d[at] != 0xff || (d[at + 1] & 0xe6) != 0xe2 || version == 1 || !kilobits || !hertz) { ++at; continue; }
		int info = at + 4 + (version == 3 ? (d[at + 3] >> 6 == 3 ? 17 : 32) : (d[at + 3] >> 6 == 3 ? 9 : 17));
		if (samples || (memcmp(d + info, "Xing", 4) && memcmp(d + info, "Info", 4))) samples += version == 3 ? 1152 : 576;
		frequency = hertz;
		at += (version == 3 ? 144000 : 72000) * kilobits / hertz + ((d[at + 2] >> 1) & 1);
	}
	return frequency ? floor(samples * 1000 / frequency) : 0;
}

static std::map<const void*, U32> imageSizes;
static void setImageSize(UnsignedInt size) { imageSizes[nullptr] = size; }
static void halt(Voice *v) { v->place = positionOf(v); if (v->status == 1) v->status = 2; }
static void start(Voice *v) { if (!v || !v->has) return; if (v->status == 1) halt(v); v->place = 0; v->since = soundTime; v->status = 1; }

static void serve()
{
	std::vector<unsigned> all; for (auto &v : voices) all.push_back(v.first);
	for (unsigned h : all)
	{
		Voice *v = V((void*)(uintptr_t)h);
		if (!v || v->status != 1) continue;
		double ends = v->since + lengthOf(v) - v->place;
		if (ends - soundTime > 0) continue;
		v->status = 0; v->place = 0;
		if (v->callback) ((void (__stdcall *)(void*))v->callback)((void*)(uintptr_t)h);
	}
}

static void sayOpenFile(AudioEventRTS *event)
{
	AsciiString name = event->getNextPlayPortion() == PP_Attack ? event->getAttackFilename() : event->getNextPlayPortion() == PP_Decay ? event->getDecayFilename() : event->getFilename();
	std::string s = name.str(); size_t k = s.find("\\\\"); if (k != std::string::npos) s.erase(k, 1);
	say("openFile %s %s", event->getEventName().str(), s.c_str());
}

S32 __stdcall AIL_startup() { say("AIL_startup "); return 1; }
void __stdcall AIL_shutdown() { say("AIL_shutdown "); }
char *__stdcall AIL_set_redist_directory(const char *dir) { say("AIL_set_redist_directory %s", dir); return nullptr; }
S32 __stdcall AIL_quick_startup(S32 a, S32 b, U32 c, S32 d, S32 e) { say("AIL_quick_startup %s %s %u %d %d", a ? "true" : "false", b ? "true" : "false", (unsigned)c, (int)d, (int)e); return a; }
void __stdcall AIL_quick_handles(HDIGDRIVER *pdig, HMDIDRIVER *, HDLSDEVICE *) { say("AIL_quick_handles & null null"); *pdig = (HDIGDRIVER)(uintptr_t)1; }
void __stdcall AIL_get_DirectSound_info(HSAMPLE s, AILLPDIRECTSOUND *ds, AILLPDIRECTSOUNDBUFFER *) { say("AIL_get_DirectSound_info %u & null", N(s)); if (ds) *ds = (void*)1; }
void __stdcall AIL_set_file_callbacks(AIL_file_open_callback o, AIL_file_close_callback c, AIL_file_seek_callback s, AIL_file_read_callback r) { say("AIL_set_file_callbacks callback callback callback callback"); openFile = o; closeFile = c; seekFile = s; readFile = r; }
S32 __stdcall AIL_enumerate_3D_providers(HPROENUM *next, HPROVIDER *dest, char **name) { say("AIL_enumerate_3D_providers & & &"); if (*next) return 0; *next = 1; *dest = (void*)1; *name = (char*)"Miles Fast 2D Positional Audio"; return 1; }
S32 __stdcall AIL_enumerate_filters(HPROENUM *next, HPROVIDER *dest, char **name) { say("AIL_enumerate_filters & & &"); if (*next) return 0; *next = 1; *dest = (void*)1; *name = (char*)"Mono Delay Filter"; return 1; }
M3DRESULT __stdcall AIL_open_3D_provider(HPROVIDER lib) { say("AIL_open_3D_provider %u", N(lib)); return 0; }
void __stdcall AIL_close_3D_provider(HPROVIDER lib) { say("AIL_close_3D_provider %u", N(lib)); }
void __stdcall AIL_set_3D_speaker_type(HPROVIDER lib, S32 t) { say("AIL_set_3D_speaker_type %u %d", N(lib), (int)t); }
H3DPOBJECT __stdcall AIL_open_3D_listener(HPROVIDER lib) { say("AIL_open_3D_listener %u", N(lib)); listener = ++lastHandle; return (H3DPOBJECT)(uintptr_t)listener; }
void __stdcall AIL_close_3D_listener(H3DPOBJECT l) { say("AIL_close_3D_listener %u", N(l)); }
void __stdcall AIL_set_3D_position(H3DPOBJECT o, F32 x, F32 y, F32 z) { say("AIL_set_3D_position %u %08x %08x %08x", N(o), B(x), B(y), B(z)); }
void __stdcall AIL_set_3D_orientation(H3DPOBJECT o, F32 a, F32 b, F32 c, F32 d, F32 e, F32 f) { say("AIL_set_3D_orientation %u %08x %08x %08x %08x %08x %08x", N(o), B(a), B(b), B(c), B(d), B(e), B(f)); }
void __stdcall AIL_set_3D_user_data(H3DPOBJECT o, U32 i, S32 v) { say("AIL_set_3D_user_data %u %u %d", N(o), (unsigned)i, (int)v); }
void __stdcall AIL_set_sample_user_data(HSAMPLE o, U32 i, S32 v) { say("AIL_set_sample_user_data %u %u %d", N(o), (unsigned)i, (int)v); }

S32 __stdcall AIL_WAV_info(const void *data, AILSOUNDINFO *info)
{
	say("AIL_WAV_info [%u] &", (unsigned)imageSizes[nullptr]);
	Sound s; if (!parseWav((const unsigned char *)data, imageSizes[nullptr], &s)) return 0;
	imageSizes[data] = imageSizes[nullptr];
	info->format = s.format; info->data_ptr = s.data; info->data_len = s.length; info->rate = s.rate; info->channels = s.channels; info->samples = (U32)s.samples; info->block_size = s.blockAlign; info->initial_ptr = data;
	return 1;
}
S32 __stdcall AIL_decompress_ADPCM(const AILSOUNDINFO *info, void **out, U32 *size)
{
	say("AIL_decompress_ADPCM & & &");
	U32 bytes = info->samples * info->channels * 2;
	unsigned char *d = (unsigned char *)calloc(1, 44 + bytes);
	auto put = [&](int at, U32 v) { d[at] = v; d[at + 1] = v >> 8; d[at + 2] = v >> 16; d[at + 3] = v >> 24; };
	memcpy(d, "RIFF", 4); put(4, 36 + bytes); memcpy(d + 8, "WAVEfmt ", 8); put(16, 16); d[20] = 1; d[22] = info->channels; put(24, info->rate); put(28, info->rate * info->channels * 2); d[32] = info->channels * 2; d[34] = 16; memcpy(d + 36, "data", 4); put(40, bytes);
	*out = d; *size = 44 + bytes; imageSizes[d] = 44 + bytes;
	return 1;
}
void __stdcall AIL_mem_free_lock(void *p) { say("AIL_mem_free_lock [%u]", (unsigned)imageSizes[p]); free(p); }

static S32 setFile(Voice *v, const void *image) { if (!v) return 0; v->has = parseWav((const unsigned char *)image, imageSizes[image], &v->sound); v->rate = v->sound.rate; v->place = 0; return 1; }
HSAMPLE __stdcall AIL_allocate_sample_handle(HDIGDRIVER d) { say("AIL_allocate_sample_handle %u", N(d)); return (HSAMPLE)addVoice(0); }
void __stdcall AIL_release_sample_handle(HSAMPLE s) { say("AIL_release_sample_handle %u", N(s)); }
void __stdcall AIL_init_sample(HSAMPLE s) { say("AIL_init_sample %u", N(s)); if (Voice *v = V(s)) { v->status = 0; v->has = false; v->callback = nullptr; v->volume = 1; v->pan = .5f; v->rate = 11025; v->place = 0; } }
S32 __stdcall AIL_set_sample_file(HSAMPLE s, const void *image, S32 block) { say("AIL_set_sample_file %u [%u] %d", N(s), (unsigned)imageSizes[image], (int)block); return setFile(V(s), image); }
void __stdcall AIL_start_sample(HSAMPLE s) { say("AIL_start_sample %u", N(s)); start(V(s)); }
void __stdcall AIL_stop_sample(HSAMPLE s) { say("AIL_stop_sample %u", N(s)); if (Voice *v = V(s)) if (v->status == 1) halt(v); }
void __stdcall AIL_resume_sample(HSAMPLE s) { say("AIL_resume_sample %u", N(s)); if (Voice *v = V(s)) if (v->status == 2) { v->since = soundTime; v->status = 1; } }
void __stdcall AIL_sample_volume_pan(HSAMPLE s, F32 *volume, F32 *pan) { say("AIL_sample_volume_pan %u null &", N(s)); if (Voice *v = V(s)) if (pan) *pan = v->pan; }
void __stdcall AIL_set_sample_volume_pan(HSAMPLE s, F32 volume, F32 pan) { say("AIL_set_sample_volume_pan %u %08x %08x", N(s), B(volume), B(pan)); if (Voice *v = V(s)) { v->volume = volume; v->pan = pan; } }
S32 __stdcall AIL_sample_playback_rate(HSAMPLE s) { say("AIL_sample_playback_rate %u", N(s)); Voice *v = V(s); return v ? v->rate : 0; }
static void setRate(Voice *v, S32 rate) { if (!v) return; v->place = positionOf(v) * v->rate / rate; v->since = soundTime; v->rate = rate; }
void __stdcall AIL_set_sample_playback_rate(HSAMPLE s, S32 rate) { say("AIL_set_sample_playback_rate %u %d", N(s), (int)rate); setRate(V(s), rate); }
HPROVIDER __stdcall AIL_set_sample_processor(HSAMPLE s, SAMPLESTAGE stage, HPROVIDER p) { say("AIL_set_sample_processor %u %d %u", N(s), (int)stage, N(p)); return nullptr; }
void __stdcall AIL_set_filter_sample_preference(HSAMPLE s, const char *name, const void *val) { say("AIL_set_filter_sample_preference %u %s %08x", N(s), name, B(*(const F32*)val)); }
AIL_sample_callback __stdcall AIL_register_EOS_callback(HSAMPLE s, AIL_sample_callback c) { say("AIL_register_EOS_callback %u %s", N(s), c ? "callback" : "null"); if (Voice *v = V(s)) v->callback = (void*)c; return nullptr; }

static std::string single(const char *name) { std::string s = name; size_t k = s.find("\\\\"); if (k != std::string::npos) s.erase(k, 1); return s; }
static HSTREAM openStream(const char *name)
{
	void *f; if (!openFile || !openFile(name, &f)) return nullptr;
	S32 size = seekFile(f, 0, 2); seekFile(f, 0, 0);
	unsigned char *all = (unsigned char *)malloc(size); readFile(f, all, size);
	Sound w; double ms = parseWav(all, size, &w) ? floor(w.samples * 1000 / w.rate) : mp3Length(all, size); free(all);
	void *h = addVoice(2); V(h)->ms = ms; V(h)->file = f; return (HSTREAM)h;
}
HSTREAM __stdcall AIL_open_stream(HDIGDRIVER d, const char *name, S32 mem) { say("AIL_open_stream %u %s %d", N(d), single(name).c_str(), (int)mem); return openStream(name); }
void __stdcall AIL_close_stream(HSTREAM s) { say("AIL_close_stream %u", N(s)); if (Voice *v = V(s)) { closeFile(v->file); voices.erase(N(s)); } }
void __stdcall AIL_start_stream(HSTREAM s) { say("AIL_start_stream %u", N(s)); if (Voice *v = V(s)) { v->place = 0; v->since = soundTime; v->status = 1; } }
void __stdcall AIL_pause_stream(HSTREAM s, S32 on) { say("AIL_pause_stream %u %d", N(s), (int)on); if (Voice *v = V(s)) if (v->status == (on ? 1 : 2)) { v->place = positionOf(v); v->since = soundTime; v->status = on ? 2 : 1; } }
void __stdcall AIL_stream_volume_pan(HSTREAM s, F32 *, F32 *pan) { say("AIL_stream_volume_pan %u null &", N(s)); if (Voice *v = V(s)) *pan = v->pan; }
void __stdcall AIL_set_stream_volume_pan(HSTREAM s, F32 volume, F32 pan) { say("AIL_set_stream_volume_pan %u %08x %08x", N(s), B(volume), B(pan)); if (Voice *v = V(s)) { v->volume = volume; v->pan = pan; } }
void __stdcall AIL_set_stream_loop_count(HSTREAM s, S32 n) { say("AIL_set_stream_loop_count %u %d", N(s), (int)n); if (Voice *v = V(s)) v->loops = n; }
S32 __stdcall AIL_stream_loop_count(HSTREAM s) { say("AIL_stream_loop_count %u", N(s)); Voice *v = V(s); return v ? v->loops - (S32)floor(positionOf(v) / v->ms) : 0; }
void __stdcall AIL_stream_ms_position(HSTREAM s, S32 *total, S32 *) { say("AIL_stream_ms_position %u & null", N(s)); Voice *v = V(s); *total = v ? (S32)v->ms : 0; }
AIL_stream_callback __stdcall AIL_register_stream_callback(HSTREAM s, AIL_stream_callback c) { say("AIL_register_stream_callback %u %s", N(s), c ? "callback" : "null"); if (Voice *v = V(s)) v->callback = (void*)c; return nullptr; }

HAUDIO __stdcall AIL_quick_load_and_play(const char *name, U32 loops, S32 wait)
{
	say("AIL_quick_load_and_play %s %u %d", single(name).c_str(), (unsigned)loops, (int)wait);
	void *h = openStream(name); if (Voice *v = V(h)) { v->loops = loops; v->since = soundTime; v->status = 1; }
	return (HAUDIO)h;
}
void __stdcall AIL_quick_set_volume(HAUDIO a, F32 v, F32 e) { say("AIL_quick_set_volume %u %08x %08x", N(a), B(v), B(e)); }
void __stdcall AIL_quick_unload(HAUDIO a) { say("AIL_quick_unload %u", N(a)); if (Voice *v = V(a)) { closeFile(v->file); voices.erase(N(a)); } }

H3DSAMPLE __stdcall AIL_allocate_3D_sample_handle(HPROVIDER p) { say("AIL_allocate_3D_sample_handle %u", N(p)); return (H3DSAMPLE)addVoice(1); }
void __stdcall AIL_release_3D_sample_handle(H3DSAMPLE s) { say("AIL_release_3D_sample_handle %u", N(s)); }
S32 __stdcall AIL_set_3D_sample_file(H3DSAMPLE s, const void *image) { say("AIL_set_3D_sample_file %u [%u]", N(s), (unsigned)imageSizes[image]); Voice *v = V(s); if (v && v->status == 1) halt(v); return setFile(v, image); }
void __stdcall AIL_start_3D_sample(H3DSAMPLE s) { say("AIL_start_3D_sample %u", N(s)); start(V(s)); }
void __stdcall AIL_stop_3D_sample(H3DSAMPLE s) { say("AIL_stop_3D_sample %u", N(s)); if (Voice *v = V(s)) if (v->status == 1) halt(v); }
void __stdcall AIL_resume_3D_sample(H3DSAMPLE s) { say("AIL_resume_3D_sample %u", N(s)); if (Voice *v = V(s)) if (v->status == 2) { v->since = soundTime; v->status = 1; } }
void __stdcall AIL_set_3D_sample_volume(H3DSAMPLE s, F32 v) { say("AIL_set_3D_sample_volume %u %08x", N(s), B(v)); }
S32 __stdcall AIL_3D_sample_playback_rate(H3DSAMPLE s) { say("AIL_3D_sample_playback_rate %u", N(s)); Voice *v = V(s); return v ? v->rate : 0; }
void __stdcall AIL_set_3D_sample_playback_rate(H3DSAMPLE s, S32 r) { say("AIL_set_3D_sample_playback_rate %u %d", N(s), (int)r); setRate(V(s), r); }
void __stdcall AIL_set_3D_sample_occlusion(H3DSAMPLE s, F32 o) { say("AIL_set_3D_sample_occlusion %u %08x", N(s), B(o)); }
void __stdcall AIL_set_3D_sample_distances(H3DSAMPLE s, F32 a, F32 b) { say("AIL_set_3D_sample_distances %u %08x %08x", N(s), B(a), B(b)); }
AIL_3dsample_callback __stdcall AIL_register_3D_EOS_callback(H3DSAMPLE s, AIL_3dsample_callback c) { say("AIL_register_3D_EOS_callback %u %s", N(s), c ? "callback" : "null"); if (Voice *v = V(s)) v->callback = (void*)c; return nullptr; }

static JudgeMilesAudioManager *manager = nullptr;
AudioManager *createJudgeAudioManager() { return manager = NEW JudgeMilesAudioManager; }
Bool JudgeHas3DSensitiveStreams() { return manager && manager->has3DSensitiveStreamsPlaying(); }

/** An order of the camera file. */
static void obey(char *line)
{
	static std::vector<AudioHandle> handles;
	std::array<const char *, 4> w = { "", "", "", "" };
	size_t n = 0;
	for (char *word = strtok(line, " \n"); word && n < w.size(); word = strtok(nullptr, " \n")) w[n++] = word;
	const std::string order = w[0]; const AsciiString name = w[1];
	auto handle = [&] { size_t back = atoi(w[1]); return back < handles.size() ? handles[handles.size() - 1 - back] : (AudioHandle)0; };
	auto add = [&](AudioEventRTS &event) { handles.push_back(TheAudio->addAudioEvent(&event)); say("handle %u", (unsigned)handles.back()); };
	const AudioAffect which = (AudioAffect)atoi(w[1]);
	if (order == "play") { AudioEventRTS event(name); add(event); }
	else if (order == "insist") { AudioEventRTS event(name); event.setUninterruptible(TRUE); add(event); }
	else if (order == "at") { Coord3D at; at.set((Real)atoi(w[2]), (Real)atoi(w[3]), 0); AudioEventRTS event(name, &at); add(event); }
	else if (order == "force") { AudioEventRTS event(name); TheAudio->friend_forcePlayAudioEventRTS(&event); }
	else if (order == "remove") TheAudio->removeAudioEvent(handle());
	else if (order == "kill") TheAudio->killAudioEventImmediately(handle());
	else if (order == "drop") TheAudio->removeAudioEvent(name);
	else if (order == "music") TheAudio->removeAudioEvent((AudioHandle)atoi(w[1]));
	else if (order == "next") TheAudio->nextMusicTrack();
	else if (order == "previous") TheAudio->prevMusicTrack();
	else if (order == "override") TheAudio->setAudioEventVolumeOverride(name, atoi(w[2]) / 4.0f);
	else if (order == "muted") TheAudio->removeDisabledEvents();
	else if (order == "volume") TheAudio->setVolume(atoi(w[2]) / 4.0f, which);
	else if (order == "stop") TheAudio->stopAudio(which);
	else if (order == "pause") TheAudio->pauseAudio(which);
	else if (order == "resume") TheAudio->resumeAudio(which);
	else if (order == "reset") TheAudio->reset();
	else if (order == "ask")
	{
		AudioEventRTS event(name);
		Real length = TheAudio->getAudioLengthMS(&event);
		std::string playing; for (AudioHandle h : handles) if (TheAudio->isCurrentlyPlaying(h)) playing += " " + std::to_string((unsigned)h);
		AsciiString track = manager->getMusicTrackName();
		say("ask %08x %d %s %d%s", B(length), TheAudio->isMusicPlaying() ? 1 : 0, track.str(), TheAudio->hasMusicTrackCompleted(track, 1) ? 1 : 0, playing.c_str());
	}
}

void JudgeSoundFrame()
{
	static FILE *camera = nullptr; static char line[256]; static bool waiting = false; static int frames = 0;
	if (!frames) camera = fopen(getenv("GENERALS_SOUND_CAMERA"), "r");
	while (camera && (waiting || fgets(line, sizeof line, camera)))
	{
		int frame, x, y, read = 0;
		if (sscanf(line, "%d %n", &frame, &read) != 1) continue;
		waiting = frame > (int)TheGameLogic->getFrame();
		if (waiting) break;
		if (sscanf(line + read, "%d %d", &x, &y) != 2) { obey(line + read); continue; }
		Coord3D at; at.set((Real)x, (Real)y, 0);
		TheTacticalView->setPosition(at);
		JudgeCameraPosition.set(at.x, at.y - 200, 300);
	}
	soundTime = ++frames * 1000.0 / 30;
	serve();
	TheAudio->UPDATE();
	if (soundLog) fflush(soundLog);
}

/** Each sound that the game asks for, also when nobody hears it: it may draw random numbers. */
void JudgeSayEvent(const AudioEventRTS *event) { if (manager) say("addAudioEvent %s", event->getEventName().str()); }
