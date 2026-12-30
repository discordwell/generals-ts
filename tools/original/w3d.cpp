/*
 * Reads W3D files with the reference's own classes and says what it found, one line for each thing: a name and a checksum of all its words.
 * judge/w3d.ts makes the files, builds this with the flags of the reference, and does the same with the port.
 *
 *   w3d FILE [LINE]     LINE: print all words of that line too
 */
#include "WW3D2/htree.h"
#include "WW3D2/hrawanim.h"
#include "WW3D2/hcanim.h"
#include "WW3D2/hmorphanim.h"
#include "WW3D2/motchan.h"
#include "WW3D2/hanim.h"
#include "WW3D2/assetmgr.h"
#include "WW3D2/hlod.h"
#include "WW3D2/hmdldef.h"
#include "WW3D2/distlod.h"
#include "WW3D2/boxrobj.h"
#include "WW3D2/nullrobj.h"
#include "WW3D2/dazzle.h"
#include "WW3D2/ringobj.h"
#include "WW3D2/sphereobj.h"
#include "WW3D2/part_ldr.h"
#include "WW3D2/agg_def.h"
#include "WW3D2/meshmdl.h"
#include "WW3D2/aabtree.h"
#include "WW3D2/texture.h"
#include "WW3D2/w3derr.h"
#include "WW3D2/ww3d.h"
#include "WW3D2/dx8renderer.h"
#include "WWMath/lookuptable.h"
#include "WWLib/chunkio.h"
#include <cstdio>
#include <string>
#include <vector>
#include "w3d.h"

static std::vector<uint32_t> words;
static long line, detail = -1;
void put(uint32_t w) { words.push_back(w); }
void put(int w) { words.push_back((uint32_t)w); }
void put(float f) { uint32_t w; memcpy(&w, &f, 4); words.push_back(f != f ? 0x7fc00000 : w); }
void put(const char *s) { if (s) for (; *s; s++) put((uint32_t)(unsigned char)*s); put(0u); }
void floats(const void *p, int n) { for (int i = 0; i < n; i++) put(((const float *)p)[i]); }
void ints(const void *p, int n) { for (int i = 0; i < n; i++) put(((const uint32_t *)p)[i]); }
void bytes(const void *p, int n) { for (int i = 0; i < n; i++) put((uint32_t)((const uint8_t *)p)[i]); }
void say(const char *what) {
	uint32_t hash = 2166136261u;
	for (uint32_t w : words) { hash = (hash ^ w) * 16777619u; hash ^= hash >> 15; }
	printf("%s %zu %08x\n", what, words.size(), hash);
	if (line++ == detail) { for (uint32_t w : words) printf("  %08x\n", w); }
	words.clear();
}

/* A file in memory, which behaves like the game's RAMFile. */
struct MemoryFile : FileClass {
	std::vector<char> data; int pos = 0;
	char const *File_Name() const override { return ""; }
	char const *Set_Name(char const *) override { return ""; }
	int Create() override { return 1; } int Delete() override { return 1; }
	bool Is_Available(int) override { return true; } bool Is_Open() const override { return true; }
	int Open(char const *, int) override { return 1; } int Open(int) override { return 1; }
	int Read(void *buffer, int size) override { int n = std::min(size, Size() - pos); if (n > 0) memcpy(buffer, &data[pos], n); pos += n; return n; }
	int Seek(int to, int dir) override { if (dir == SEEK_CUR) to += pos; return pos = std::max(0, std::min(to, Size())); }
	int Size() override { return (int)data.size(); }
	int Write(void const *, int) override { return 0; } void Close() override {}
};

/* The engine's collection of trees and animations, as far as the loaders ask for it. */
static std::vector<HTreeClass *> trees;
static std::vector<HAnimClass *> anims;
std::vector<std::string> textures;
std::vector<std::string> mapper_args;
struct Manager : WW3DAssetManager {
	HTreeClass *Get_HTree(const char *name) override { for (HTreeClass *t : trees) if (!strcasecmp(t->Get_Name(), name)) return t; return nullptr; }
	HAnimClass *Get_HAnim(const char *name) override { for (HAnimClass *a : anims) if (!strcasecmp(a->Get_Name(), name)) return a; return nullptr; }
	/* Not a texture, only its place in the list. */
	TextureClass *Get_Texture(const char *name, MipCountType, WW3DFormat, bool, TextureBaseClass::TexAssetType, bool) override {
		textures.push_back(name);
		char *fake = (char *)calloc(1, sizeof(TextureClass));
		((TextureClass *)fake)->NumRefs = 1 << 20;
		new (&((TextureClass *)fake)->Name) StringClass(name);
		return (TextureClass *)fake;
	}
};
WW3DAssetManager *WW3DAssetManager::TheInstance;
WW3DAssetManager::WW3DAssetManager() {}
WW3DAssetManager::~WW3DAssetManager() {}

/* What else is called on the way and has nothing to do with files. */
void *createW3DMemPool(const char *, int) { return nullptr; }
void *allocateFromW3DMemPool(void *, int size) { return calloc(1, size); }
void freeFromW3DMemPool(void *, void *p) { free(p); }
void LookupTableMgrClass::Init() {}
WW3D::PrelitModeEnum WW3D::PrelitMode = WW3D::PRELIT_MODE_LIGHTMAP_MULTI_PASS;
void DX8MeshRendererClass::Unregister_Mesh_Type(MeshModelClass *) {}

static uint32_t state = 1;
static uint32_t next() { state ^= state << 13; state ^= state >> 17; state ^= state << 5; return state; }
static uint32_t below(uint32_t n) { return next() % n; }
static float real() { return (float)(int32_t)next() / 268435456.0f; }
static Matrix3D matrix() { Matrix3D m; for (int i = 0; i < 3; i++) for (int j = 0; j < 4; j++) m[i][j] = real(); return m; }

static void put(const Matrix3D &m) { floats(&m, 12); }
static void put(const HTreeClass &t) {
	put(t.Get_Name()); put(t.Num_Pivots()); put(t.ScaleFactor);
	for (int i = 0; i < t.Num_Pivots(); i++) { put(t.Get_Bone_Name(i)); put(t.Get_Parent_Index(i)); put(t.Pivot[i].BaseTransform); }
}
static void pose(const char *what, const HTreeClass &t) {
	for (int i = 0; i < t.Num_Pivots(); i++) { put(t.Get_Transform(i)); put((int)t.Get_Visibility(i)); }
	say(what);
}
static void put(HAnimClass &a) {
	put(a.Get_Name()); put(a.Get_HName()); put(a.Get_Num_Frames()); put(a.Get_Frame_Rate()); put(a.Get_Total_Time()); put(a.Get_Num_Pivots());
	for (int i = 0; i < a.Get_Num_Pivots(); i++) {
		put(a.Is_Node_Motion_Present(i) | a.Has_X_Translation(i) << 1 | a.Has_Y_Translation(i) << 2 | a.Has_Z_Translation(i) << 3 | a.Has_Rotation(i) << 4
			| a.Has_Visibility(i) << 5);
	}
}

template <class T> static void channel(T &c, int width) { put(c.Get_Key_Count()); for (int i = 0; i < c.Get_Key_Count(); i++) floats(&c.Get_Key(i), width + 1); }
template <class T> static void property(T &p, int width) { put((int)p.NumKeyFrames); put(p.Rand); floats(&p.Start, width); for (unsigned i = 0; i < p.NumKeyFrames; i++) { put(p.KeyTimes[i]); floats(&p.Values[i], width); } }
static void put(const Vector3 &v) { floats(&v, 3); }
static void put(HLodDefClass::SubObjectArrayClass &a) {
	put(a.MaxScreenSize); put(a.ModelCount);
	for (int i = 0; i < a.ModelCount; i++) { put(a.ModelName[i]); put(a.BoneIndex[i]); }
}

static void anim(HAnimClass *a, int code) {
	put(code);
	if (!code) { put(*a); anims.push_back(a); }
	say("animation");
}

static void nothing(int id) { put(id); say("nothing"); }
static void prototype(ChunkLoadClass &cload) {
	int id = cload.Cur_Chunk_ID();
	switch (id) {
		case W3D_CHUNK_MESH: { MeshModelClass *m = new MeshModelClass; textures.clear(); mapper_args.clear(); if (m->Load_W3D(cload) != WW3D_ERROR_OK) nothing(id); break; }
		case W3D_CHUNK_HLOD: {
			HLodDefClass &d = *new HLodDefClass; if (d.Load_W3D(cload) != 0) return nothing(id);
			{ put(d.Name); put(d.HierarchyTreeName); put(d.LodCount); for (int i = 0; i < d.LodCount; i++) put(d.Lod[i]); put(d.Aggregates); put_proxies(d); }
			say("hlod"); break;
		}
		case W3D_CHUNK_HMODEL: {
			HModelDefClass &d = *new HModelDefClass; if (d.Load_W3D(cload) != 0) return nothing(id);
			{ put(d.Name); put(d.BasePoseName); put(d.SubObjectCount); for (int i = 0; i < d.SubObjectCount; i++) { put(d.SubObjects[i].RenderObjName); put(d.SubObjects[i].PivotID); } put_points(d.SnapPoints); }
			say("hmodel"); break;
		}
		case W3D_CHUNK_COLLECTION: { if (put_collection(cload)) say("collection"); else nothing(id); break; }
		case W3D_CHUNK_LODMODEL: {
			DistLODDefClass &d = *new DistLODDefClass; if (d.Load_W3D(cload) != 0) return nothing(id);
			{ put(d.Name); put(d.LodCount); for (int i = 0; i < d.LodCount; i++) { put(d.Lods[i].Name); put(d.Lods[i].ResUpDist); put(d.Lods[i].ResDownDist); } }
			say("distlod"); break;
		}
		case W3D_CHUNK_AGGREGATE: {
			AggregateDefClass &d = *new AggregateDefClass; if (d.Load_W3D(cload) != 0) return nothing(id);
			{
				put(d.m_pName); put((uint32_t)d.m_Version); put(d.m_Info.BaseModelName); put(d.m_Info.SubobjectCount);
				for (int i = 0; i < d.m_SubobjectList.Count(); i++) { put(d.m_SubobjectList[i]->SubobjectName); put(d.m_SubobjectList[i]->BoneName); }
				put(d.m_MiscInfo.OriginalClassID); put(d.m_MiscInfo.Flags);
			}
			say("aggregate"); break;
		}
		case W3D_CHUNK_BOX: { BoxPrototypeClass *p = (BoxPrototypeClass *)_BoxLoader.Load_W3D(cload); W3dBoxStruct &b = p->Definition; ints(&b, 2); put(b.Name); bytes(&b.Color, 3); floats(&b.Center, 6); say("box"); break; }
		case W3D_CHUNK_NULL_OBJECT: { NullPrototypeClass *p = (NullPrototypeClass *)_NullLoader.Load_W3D(cload); ints(&p->Definition, 2); put(p->Definition.Name); say("null"); break; }
		case W3D_CHUNK_DAZZLE: { DazzlePrototypeClass *p = new DazzlePrototypeClass; p->Load_W3D(cload); put(p->Get_Name()); say("dazzle"); break; }
		case W3D_CHUNK_RING: {
			RingPrototypeClass &p = *new RingPrototypeClass; p.Load(cload); W3dRingStruct &d = p.Definition;
			ints(&d, 2); put(d.Name); floats(&d.Center, 19); put(d.TextureName); bytes(&d.Shader, 15); put(d.TextureTileCount);
			channel(p.ColorChannel, 3); channel(p.AlphaChannel, 1); channel(p.InnerScaleChannel, 2); channel(p.OuterScaleChannel, 2); say("ring"); break;
		}
		case W3D_CHUNK_SPHERE: {
			SpherePrototypeClass &p = *new SpherePrototypeClass; memset(&p.Definition, 0, sizeof(p.Definition)); p.Load(cload); W3dSphereStruct &d = p.Definition;
			ints(&d, 2); put(d.Name); floats(&d.Center, 19); put(d.TextureName); bytes(&d.Shader, 15);
			channel(p.ColorChannel, 3); channel(p.AlphaChannel, 1); channel(p.ScaleChannel, 3); channel(p.VectorChannel, 5); say("sphere"); break;
		}
		case W3D_CHUNK_EMITTER: {
			ParticleEmitterDefClass &d = *new ParticleEmitterDefClass; if (d.Load_W3D(cload) != 0) return nothing(id);
			{
				put(d.m_pName); put(d.m_Version); put(d.m_iUserType); put(d.m_pUserString); put(d.m_Info.TextureFilename); floats(&d.m_Info.StartSize, 16); bytes(&d.m_Info.StartColor, 8);
				if (d.m_Version > 0x10000) {
					put(d.m_InfoV2.BurstSize); ints(&d.m_InfoV2.CreationVolume, 4); ints(&d.m_InfoV2.VelRandom, 4); floats(&d.m_InfoV2.OutwardVel, 2); bytes(&d.m_InfoV2.Shader, 15); ints(&d.m_InfoV2.RenderMode, 2);
					property(d.m_ColorKeyframes, 3); property(d.m_OpacityKeyframes, 1); property(d.m_SizeKeyframes, 1);
				}
				ints(&d.m_LineProperties, 7); property(d.m_RotationKeyframes, 1); put(d.m_InitialOrientationRandom); property(d.m_FrameKeyframes, 1); property(d.m_BlurTimeKeyframes, 1); put(d.m_ExtraInfo.FutureStartTime);
			}
			say("emitter"); break;
		}
		default: nothing(id);
	}
}

/* The same calls with the same numbers as in judge/w3d.ts. */
static void play(HAnimClass *a, HTreeClass *original) {
	HTreeClass scaled(*original);
	if (below(4) == 0) scaled.Scale(1.0f + real() / 16.0f);
	HTreeClass t(scaled);
	if (t.Num_Pivots() > 1 && below(3) == 0) { int bone = 1 + below(t.Num_Pivots() - 1); t.Capture_Bone(bone); Matrix3D m = matrix(); t.Control_Bone(bone, m, below(2) == 1); }
	HAnimClass *other = a;
	for (HAnimClass *b : anims) if (b != a && b->Get_Num_Pivots() == a->Get_Num_Pivots()) other = b;
	float frame = 0.0f;
	for (int step = 0; step < 40; step++) {
		switch (below(4)) {
			case 0: frame += 0.5f; break;
			case 1: frame += 1.0f; break;
			case 2: frame = (float)below(a->Get_Num_Frames() + 2); break;
			case 3: frame = (float)below(a->Get_Num_Frames() * 1024) / 1000.0f; break;
		}
		if (frame > a->Get_Num_Frames()) frame = 0.0f;
		Matrix3D root = matrix(), m;
		int bone = below(t.Num_Pivots());
		t.Anim_Update(root, a, frame); pose("Anim_Update", t);
		if (a->Class_ID() == HAnimClass::CLASSID_HRAWANIM) { t.Anim_Update_Without_Interpolation(root, (HRawAnimClass *)a, frame); pose("Anim_Update_Without_Interpolation", t); }
		Vector3 v; Quaternion q;
		a->Get_Translation(v, bone, frame); floats(&v, 3); a->Get_Orientation(q, bone, frame); floats(&q, 4); a->Get_Transform(m, bone, frame); put(m); put((int)a->Get_Visibility(bone, frame)); say("Get_Transform");
		put((int)t.Simple_Evaluate_Pivot(a, bone, frame, root, &m)); put(m); put((int)t.Simple_Evaluate_Pivot(bone, root, &m)); put(m); say("Simple_Evaluate_Pivot");
		if (below(4) == 0) {
			float percentage = (float)below(1001) / 1000.0f;
			t.Blend_Update(root, a, frame, other, frame * 0.5f, percentage); pose("Blend_Update", t);
			HAnimComboClass combo(below(4));
			for (int i = 0; i < combo.Get_Num_Anims(); i++) { combo.Set_Motion(i, i & 1 ? other : a); combo.Set_Frame(i, frame * 0.25f * i); combo.Set_Weight(i, (float)below(5) / 4.0f); }
			if (below(2)) for (int i = 0; i < combo.Get_Num_Anims(); i++) { combo.Peek_Anim_Combo_Data(i)->Build_Active_Pivot_Map(); }
			t.Combo_Update(root, &combo); pose("Combo_Update", t);
			put((int)combo.Normalize_Weights()); for (int i = 0; i < combo.Get_Num_Anims(); i++) { put(combo.Get_Weight(i)); if (combo.Peek_Pivot_Weight_Map(i)) for (int p = 0; p < a->Get_Num_Pivots(); p++) put((*combo.Peek_Pivot_Weight_Map(i))[p]); } say("Normalize_Weights");
		}
		if (below(8) == 0) { t.Base_Update(root); pose("Base_Update", t); }
	}
}
static void morph(HTreeClass *t) {
	const HTreeClass *same[4] = {t, t, t, t};
	for (HTreeClass *o : trees) if (o->Num_Pivots() == t->Num_Pivots()) { same[0] = same[1]; same[1] = same[2]; same[2] = same[3]; same[3] = o; }
	float weights[4]; for (float &w : weights) w = (float)below(5) / 4.0f;
	float a = real(), b = real();
	put(*HTreeClass::Create_Morphed(4, weights, same)); put(*HTreeClass::Create_Interpolated(same[0], same[1], same[2], same[3], a, b)); put(*HTreeClass::Create_Interpolated(same[0], same[1], same[2], a, b)); say("Create_Interpolated");
	Matrix3D root(1); t->Base_Update(root); Vector3 scale; scale.X = real(); scale.Y = real(); scale.Z = real(); put(*HTreeClass::Alter_Avatar_HTree(t, scale)); say("Alter_Avatar_HTree");
	Matrix3D m; t->Get_Bone_Control(0, m); put(m); for (int i = 0; i < t->Num_Pivots(); i++) put(t->Get_Bone_Index(t->Get_Bone_Name(i))); put(t->Get_Bone_Index("nobody")); put(t->Get_Bone_Index("bONE 1")); say("Get_Bone_Index");
}

int main(int argc, char **argv) {
	if (argc > 2) detail = atol(argv[2]);
	WWMath::Init();
	WW3DAssetManager::TheInstance = new Manager;
	{ AdaptiveDeltaMotionChannelClass once; put_filtertable(); say("filtertable"); }
	FILE *f = fopen(argv[1], "rb"); MemoryFile file; fseek(f, 0, SEEK_END); file.data.resize(ftell(f)); rewind(f); if (fread(file.data.data(), 1, file.data.size(), f) != file.data.size()) return 1;
	state = (uint32_t)file.data.size() * 2654435761u | 1; /* each file asks for other poses */
	ChunkLoadClass cload(&file);
	while (cload.Open_Chunk()) {
		switch (cload.Cur_Chunk_ID()) {
			case W3D_CHUNK_HIERARCHY: { HTreeClass *t = new HTreeClass; int e = t->Load_W3D(cload); put(e); if (!e) { put(*t); trees.push_back(t); } say("hierarchy"); break; }
			case W3D_CHUNK_ANIMATION: { HRawAnimClass *a = new HRawAnimClass; anim(a, a->Load_W3D(cload)); break; }
			case W3D_CHUNK_COMPRESSED_ANIMATION: { HCompressedAnimClass *a = new HCompressedAnimClass; anim(a, a->Load_W3D(cload)); break; }
			case W3D_CHUNK_MORPH_ANIMATION: { HMorphAnimClass *a = new HMorphAnimClass; anim(a, a->Load_W3D(cload)); break; }
			default: prototype(cload);
		}
		cload.Close_Chunk();
	}
	for (HAnimClass *a : anims) play(a, WW3DAssetManager::TheInstance->Get_HTree(a->Get_HName()));
	for (HTreeClass *t : trees) morph(t);
	fflush(stdout);
	_exit(0);
}
