/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript by tools/w3d_file.ts and changed: w3d_file.h, w3d_obsolete.h, and from meshgeometry, ringobj and sphereobj what a file needs. Do not edit by hand.
// A structure is its size and its fields: kind, offset, length of an array. Fields that nobody reads are left out.

import { struct, type StructOf } from './struct.ts'

export const W3D_CHUNK_MESH = 0, W3D_CHUNK_VERTICES = 2, W3D_CHUNK_VERTEX_NORMALS = 3, W3D_CHUNK_MESH_USER_TEXT = 0xc, W3D_CHUNK_VERTEX_INFLUENCES = 0xe,
  W3D_CHUNK_MESH_HEADER3 = 0x1f, W3D_CHUNK_TRIANGLES = 0x20, W3D_CHUNK_VERTEX_SHADE_INDICES = 0x22, W3D_CHUNK_PRELIT_UNLIT = 0x23,
  W3D_CHUNK_PRELIT_VERTEX = 0x24, W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS = 0x25, W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_TEXTURE = 0x26, W3D_CHUNK_MATERIAL_INFO = 0x28,
  W3D_CHUNK_SHADERS = 0x29, W3D_CHUNK_VERTEX_MATERIALS = 0x2a, W3D_CHUNK_VERTEX_MATERIAL = 0x2b, W3D_CHUNK_VERTEX_MATERIAL_NAME = 0x2c,
  W3D_CHUNK_VERTEX_MATERIAL_INFO = 0x2d, W3D_CHUNK_VERTEX_MAPPER_ARGS0 = 0x2e, W3D_CHUNK_VERTEX_MAPPER_ARGS1 = 0x2f, W3D_CHUNK_TEXTURES = 0x30,
  W3D_CHUNK_TEXTURE = 0x31, W3D_CHUNK_TEXTURE_NAME = 0x32, W3D_CHUNK_TEXTURE_INFO = 0x33, W3D_CHUNK_MATERIAL_PASS = 0x38,
  W3D_CHUNK_VERTEX_MATERIAL_IDS = 0x39, W3D_CHUNK_SHADER_IDS = 0x3a, W3D_CHUNK_DCG = 0x3b, W3D_CHUNK_DIG = 0x3c, W3D_CHUNK_SCG = 0x3e,
  W3D_CHUNK_FXSHADER_IDS = 0x3f, W3D_CHUNK_TEXTURE_STAGE = 0x48, W3D_CHUNK_TEXTURE_IDS = 0x49, W3D_CHUNK_STAGE_TEXCOORDS = 0x4a,
  W3D_CHUNK_PER_FACE_TEXCOORD_IDS = 0x4b, W3D_CHUNK_FX_SHADERS = 0x50, W3D_CHUNK_FX_SHADER = 0x51, W3D_CHUNK_FX_SHADER_INFO = 0x52,
  W3D_CHUNK_FX_SHADER_CONSTANT = 0x53, W3D_CHUNK_DEFORM = 0x58, W3D_CHUNK_DEFORM_SET = 0x59, W3D_CHUNK_DEFORM_KEYFRAME = 0x5a, W3D_CHUNK_DEFORM_DATA = 0x5b,
  W3D_CHUNK_VERTEX_TANGENTS = 0x60, W3D_CHUNK_VERTEX_BINORMALS = 0x61, W3D_CHUNK_PS2_SHADERS = 0x80, W3D_CHUNK_AABTREE = 0x90,
  W3D_CHUNK_AABTREE_HEADER = 0x91, W3D_CHUNK_AABTREE_POLYINDICES = 0x92, W3D_CHUNK_AABTREE_NODES = 0x93, W3D_CHUNK_HIERARCHY = 0x100,
  W3D_CHUNK_HIERARCHY_HEADER = 0x101, W3D_CHUNK_PIVOTS = 0x102, W3D_CHUNK_PIVOT_FIXUPS = 0x103, W3D_CHUNK_ANIMATION = 0x200,
  W3D_CHUNK_ANIMATION_HEADER = 0x201, W3D_CHUNK_ANIMATION_CHANNEL = 0x202, W3D_CHUNK_BIT_CHANNEL = 0x203, W3D_CHUNK_COMPRESSED_ANIMATION = 0x280,
  W3D_CHUNK_COMPRESSED_ANIMATION_HEADER = 0x281, W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL = 0x282, W3D_CHUNK_COMPRESSED_BIT_CHANNEL = 0x283,
  W3D_CHUNK_MORPH_ANIMATION = 0x2c0, W3D_CHUNK_MORPHANIM_HEADER = 0x2c1, W3D_CHUNK_MORPHANIM_CHANNEL = 0x2c2, W3D_CHUNK_MORPHANIM_POSENAME = 0x2c3,
  W3D_CHUNK_MORPHANIM_KEYDATA = 0x2c4, W3D_CHUNK_MORPHANIM_PIVOTCHANNELDATA = 0x2c5, W3D_CHUNK_HMODEL = 0x300, W3D_CHUNK_HMODEL_HEADER = 0x301,
  W3D_CHUNK_NODE = 0x302, W3D_CHUNK_COLLISION_NODE = 0x303, W3D_CHUNK_SKIN_NODE = 0x304, OBSOLETE_W3D_CHUNK_HMODEL_AUX_DATA = 0x305,
  OBSOLETE_W3D_CHUNK_SHADOW_NODE = 0x306, W3D_CHUNK_LODMODEL = 0x400, W3D_CHUNK_LODMODEL_HEADER = 0x401, W3D_CHUNK_LOD = 0x402, W3D_CHUNK_COLLECTION = 0x420,
  W3D_CHUNK_COLLECTION_HEADER = 0x421, W3D_CHUNK_COLLECTION_OBJ_NAME = 0x422, W3D_CHUNK_PLACEHOLDER = 0x423, W3D_CHUNK_TRANSFORM_NODE = 0x424,
  W3D_CHUNK_POINTS = 0x440, W3D_CHUNK_LIGHT = 0x460, W3D_CHUNK_LIGHT_INFO = 0x461, W3D_CHUNK_SPOT_LIGHT_INFO = 0x462, W3D_CHUNK_NEAR_ATTENUATION = 0x463,
  W3D_CHUNK_FAR_ATTENUATION = 0x464, W3D_CHUNK_EMITTER = 0x500, W3D_CHUNK_EMITTER_HEADER = 0x501, W3D_CHUNK_EMITTER_USER_DATA = 0x502,
  W3D_CHUNK_EMITTER_INFO = 0x503, W3D_CHUNK_EMITTER_INFOV2 = 0x504, W3D_CHUNK_EMITTER_PROPS = 0x505, OBSOLETE_W3D_CHUNK_EMITTER_COLOR_KEYFRAME = 0x506,
  OBSOLETE_W3D_CHUNK_EMITTER_OPACITY_KEYFRAME = 0x507, OBSOLETE_W3D_CHUNK_EMITTER_SIZE_KEYFRAME = 0x508, W3D_CHUNK_EMITTER_LINE_PROPERTIES = 0x509,
  W3D_CHUNK_EMITTER_ROTATION_KEYFRAMES = 0x50a, W3D_CHUNK_EMITTER_FRAME_KEYFRAMES = 0x50b, W3D_CHUNK_EMITTER_BLUR_TIME_KEYFRAMES = 0x50c,
  W3D_CHUNK_EMITTER_EXTRA_INFO = 0x50d, W3D_CHUNK_AGGREGATE = 0x600, W3D_CHUNK_AGGREGATE_HEADER = 0x601, W3D_CHUNK_AGGREGATE_INFO = 0x602,
  W3D_CHUNK_TEXTURE_REPLACER_INFO = 0x603, W3D_CHUNK_AGGREGATE_CLASS_INFO = 0x604, W3D_CHUNK_HLOD = 0x700, W3D_CHUNK_HLOD_HEADER = 0x701,
  W3D_CHUNK_HLOD_LOD_ARRAY = 0x702, W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER = 0x703, W3D_CHUNK_HLOD_SUB_OBJECT = 0x704, W3D_CHUNK_HLOD_AGGREGATE_ARRAY = 0x705,
  W3D_CHUNK_HLOD_PROXY_ARRAY = 0x706, W3D_CHUNK_BOX = 0x740, W3D_CHUNK_SPHERE = 0x741, W3D_CHUNK_RING = 0x742, W3D_CHUNK_NULL_OBJECT = 0x750,
  W3D_CHUNK_LIGHTSCAPE = 0x800, W3D_CHUNK_LIGHTSCAPE_LIGHT = 0x801, W3D_CHUNK_LIGHT_TRANSFORM = 0x802, W3D_CHUNK_DAZZLE = 0x900,
  W3D_CHUNK_DAZZLE_NAME = 0x901, W3D_CHUNK_DAZZLE_TYPENAME = 0x902, W3D_CHUNK_SOUNDROBJ = 0xa00, W3D_CHUNK_SOUNDROBJ_HEADER = 0xa01,
  W3D_CHUNK_SOUNDROBJ_DEFINITION = 0xa02, W3D_CHUNK_SHDMESH = 0xb00, W3D_CHUNK_SHDMESH_NAME = 0xb01, W3D_CHUNK_SHDMESH_HEADER = 0xb02,
  W3D_CHUNK_SHDMESH_USER_TEXT = 0xb03, W3D_CHUNK_SHDSUBMESH = 0xb20, W3D_CHUNK_SHDSUBMESH_HEADER = 0xb21, W3D_CHUNK_SHDSUBMESH_SHADER = 0xb40,
  W3D_CHUNK_SHDSUBMESH_SHADER_CLASSID = 0xb41, W3D_CHUNK_SHDSUBMESH_SHADER_DEF = 0xb42, W3D_CHUNK_SHDSUBMESH_VERTICES = 0xb43,
  W3D_CHUNK_SHDSUBMESH_VERTEX_NORMALS = 0xb44, W3D_CHUNK_SHDSUBMESH_TRIANGLES = 0xb45, W3D_CHUNK_SHDSUBMESH_VERTEX_SHADE_INDICES = 0xb46,
  W3D_CHUNK_SHDSUBMESH_UV0 = 0xb47, W3D_CHUNK_SHDSUBMESH_UV1 = 0xb48, W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_S = 0xb49,
  W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_T = 0xb4a, W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_SxT = 0xb4b, W3D_CHUNK_SHDSUBMESH_VERTEX_COLOR = 0xb4c,
  W3D_CHUNK_SHDSUBMESH_VERTEX_INFLUENCES = 0xb4d, W3DSHADER_DEPTHCOMPARE_PASS_NEVER = 0, W3DSHADER_DEPTHCOMPARE_PASS_LESS = 1,
  W3DSHADER_DEPTHCOMPARE_PASS_EQUAL = 2, W3DSHADER_DEPTHCOMPARE_PASS_LEQUAL = 3, W3DSHADER_DEPTHCOMPARE_PASS_GREATER = 4,
  W3DSHADER_DEPTHCOMPARE_PASS_NOTEQUAL = 5, W3DSHADER_DEPTHCOMPARE_PASS_GEQUAL = 6, W3DSHADER_DEPTHCOMPARE_PASS_ALWAYS = 7,
  W3DSHADER_DEPTHMASK_WRITE_DISABLE = 0, W3DSHADER_DEPTHMASK_WRITE_ENABLE = 1, W3DSHADER_ALPHATEST_DISABLE = 0, W3DSHADER_ALPHATEST_ENABLE = 1,
  W3DSHADER_DESTBLENDFUNC_ZERO = 0, W3DSHADER_DESTBLENDFUNC_ONE = 1, W3DSHADER_DESTBLENDFUNC_SRC_COLOR = 2, W3DSHADER_DESTBLENDFUNC_ONE_MINUS_SRC_COLOR = 3,
  W3DSHADER_DESTBLENDFUNC_SRC_ALPHA = 4, W3DSHADER_DESTBLENDFUNC_ONE_MINUS_SRC_ALPHA = 5, W3DSHADER_DESTBLENDFUNC_SRC_COLOR_PREFOG = 6,
  W3DSHADER_PRIGRADIENT_DISABLE = 0, W3DSHADER_PRIGRADIENT_MODULATE = 1, W3DSHADER_PRIGRADIENT_ADD = 2, W3DSHADER_PRIGRADIENT_BUMPENVMAP = 3,
  W3DSHADER_PRIGRADIENT_BUMPENVMAPLUMINANCE = 4, W3DSHADER_PRIGRADIENT_MODULATE2X = 5, W3DSHADER_SECGRADIENT_DISABLE = 0, W3DSHADER_SECGRADIENT_ENABLE = 1,
  W3DSHADER_SRCBLENDFUNC_ZERO = 0, W3DSHADER_SRCBLENDFUNC_ONE = 1, W3DSHADER_SRCBLENDFUNC_SRC_ALPHA = 2, W3DSHADER_SRCBLENDFUNC_ONE_MINUS_SRC_ALPHA = 3,
  W3DSHADER_TEXTURING_DISABLE = 0, W3DSHADER_TEXTURING_ENABLE = 1, W3DSHADER_DETAILCOLORFUNC_DISABLE = 0, W3DSHADER_DETAILCOLORFUNC_DETAIL = 1,
  W3DSHADER_DETAILCOLORFUNC_SCALE = 2, W3DSHADER_DETAILCOLORFUNC_INVSCALE = 3, W3DSHADER_DETAILCOLORFUNC_ADD = 4, W3DSHADER_DETAILCOLORFUNC_SUB = 5,
  W3DSHADER_DETAILCOLORFUNC_SUBR = 6, W3DSHADER_DETAILCOLORFUNC_BLEND = 7, W3DSHADER_DETAILCOLORFUNC_DETAILBLEND = 8, W3DSHADER_DETAILCOLORFUNC_ADDSIGNED = 9,
  W3DSHADER_DETAILCOLORFUNC_ADDSIGNED2X = 10, W3DSHADER_DETAILCOLORFUNC_SCALE2X = 11, W3DSHADER_DETAILCOLORFUNC_MODALPHAADDCOLOR = 12,
  W3DSHADER_DETAILALPHAFUNC_DISABLE = 0, W3DSHADER_DETAILALPHAFUNC_DETAIL = 1, W3DSHADER_DETAILALPHAFUNC_SCALE = 2, W3DSHADER_DETAILALPHAFUNC_INVSCALE = 3,
  W3DSHADER_DEPTHCOMPARE_DEFAULT = 3, W3DSHADER_DEPTHMASK_DEFAULT = 1, W3DSHADER_ALPHATEST_DEFAULT = 0, W3DSHADER_DESTBLENDFUNC_DEFAULT = 0,
  W3DSHADER_PRIGRADIENT_DEFAULT = 1, W3DSHADER_SECGRADIENT_DEFAULT = 0, W3DSHADER_SRCBLENDFUNC_DEFAULT = 1, W3DSHADER_TEXTURING_DEFAULT = 0,
  W3DSHADER_DETAILCOLORFUNC_DEFAULT = 0, W3DSHADER_DETAILALPHAFUNC_DEFAULT = 0, ANIM_CHANNEL_X = 0, ANIM_CHANNEL_Y = 1, ANIM_CHANNEL_Z = 2,
  ANIM_CHANNEL_XR = 3, ANIM_CHANNEL_YR = 4, ANIM_CHANNEL_ZR = 5, ANIM_CHANNEL_Q = 6, ANIM_CHANNEL_TIMECODED_X = 7, ANIM_CHANNEL_TIMECODED_Y = 8,
  ANIM_CHANNEL_TIMECODED_Z = 9, ANIM_CHANNEL_TIMECODED_Q = 0xa, ANIM_CHANNEL_ADAPTIVEDELTA_X = 0xb, ANIM_CHANNEL_ADAPTIVEDELTA_Y = 0xc,
  ANIM_CHANNEL_ADAPTIVEDELTA_Z = 0xd, ANIM_CHANNEL_ADAPTIVEDELTA_Q = 0xe, ANIM_FLAVOR_TIMECODED = 0, ANIM_FLAVOR_ADAPTIVE_DELTA = 1, ANIM_FLAVOR_VALID = 2,
  BIT_CHANNEL_VIS = 0, BIT_CHANNEL_TIMECODED_VIS = 1, EMITTER_TYPEID_DEFAULT = 0, EMITTER_TYPEID_COUNT = 1, W3D_CHUNK_MESH_HEADER = 1,
  W3D_CHUNK_SURRENDER_NORMALS = 4, W3D_CHUNK_TEXCOORDS = 5, O_W3D_CHUNK_MATERIALS = 6, O_W3D_CHUNK_TRIANGLES = 7, O_W3D_CHUNK_QUADRANGLES = 8,
  O_W3D_CHUNK_SURRENDER_TRIANGLES = 9, O_W3D_CHUNK_POV_TRIANGLES = 0xa, O_W3D_CHUNK_POV_QUADRANGLES = 0xb, W3D_CHUNK_VERTEX_COLORS = 0xd,
  W3D_CHUNK_DAMAGE = 0xf, W3D_CHUNK_DAMAGE_HEADER = 0x10, W3D_CHUNK_DAMAGE_VERTICES = 0x11, W3D_CHUNK_DAMAGE_COLORS = 0x12, W3D_CHUNK_DAMAGE_MATERIALS = 0x13,
  O_W3D_CHUNK_MATERIALS2 = 0x14, W3D_CHUNK_MATERIALS3 = 0x15, W3D_CHUNK_MATERIAL3 = 0x16, W3D_CHUNK_MATERIAL3_NAME = 0x17, W3D_CHUNK_MATERIAL3_INFO = 0x18,
  W3D_CHUNK_MATERIAL3_DC_MAP = 0x19, W3D_CHUNK_MAP3_FILENAME = 0x1a, W3D_CHUNK_MAP3_INFO = 0x1b, W3D_CHUNK_MATERIAL3_DI_MAP = 0x1c,
  W3D_CHUNK_MATERIAL3_SC_MAP = 0x1d, W3D_CHUNK_MATERIAL3_SI_MAP = 0x1e, W3D_CHUNK_PER_TRI_MATERIALS = 0x21, W3D_NAME_LEN = 16, W3DVERTMAT_USE_DEPTH_CUE = 1,
  W3DVERTMAT_ARGB_EMISSIVE_ONLY = 2, W3DVERTMAT_COPY_SPECULAR_TO_DIFFUSE = 4, W3DVERTMAT_DEPTH_CUE_TO_ALPHA = 8, W3DVERTMAT_STAGE0_MAPPING_MASK = 0xff0000,
  W3DVERTMAT_STAGE0_MAPPING_UV = 0, W3DVERTMAT_STAGE0_MAPPING_ENVIRONMENT = 0x10000, W3DVERTMAT_STAGE0_MAPPING_CHEAP_ENVIRONMENT = 0x20000,
  W3DVERTMAT_STAGE0_MAPPING_SCREEN = 0x30000, W3DVERTMAT_STAGE0_MAPPING_LINEAR_OFFSET = 0x40000, W3DVERTMAT_STAGE0_MAPPING_SILHOUETTE = 0x50000,
  W3DVERTMAT_STAGE0_MAPPING_SCALE = 0x60000, W3DVERTMAT_STAGE0_MAPPING_GRID = 0x70000, W3DVERTMAT_STAGE0_MAPPING_ROTATE = 0x80000,
  W3DVERTMAT_STAGE0_MAPPING_SINE_LINEAR_OFFSET = 0x90000, W3DVERTMAT_STAGE0_MAPPING_STEP_LINEAR_OFFSET = 0xa0000,
  W3DVERTMAT_STAGE0_MAPPING_ZIGZAG_LINEAR_OFFSET = 0xb0000, W3DVERTMAT_STAGE0_MAPPING_WS_CLASSIC_ENV = 0xc0000,
  W3DVERTMAT_STAGE0_MAPPING_WS_ENVIRONMENT = 0xd0000, W3DVERTMAT_STAGE0_MAPPING_GRID_CLASSIC_ENV = 0xe0000,
  W3DVERTMAT_STAGE0_MAPPING_GRID_ENVIRONMENT = 0xf0000, W3DVERTMAT_STAGE0_MAPPING_RANDOM = 0x100000, W3DVERTMAT_STAGE0_MAPPING_EDGE = 0x110000,
  W3DVERTMAT_STAGE0_MAPPING_BUMPENV = 0x120000, W3DVERTMAT_STAGE0_MAPPING_GRID_WS_CLASSIC_ENV = 0x130000,
  W3DVERTMAT_STAGE0_MAPPING_GRID_WS_ENVIRONMENT = 0x140000, W3DVERTMAT_STAGE1_MAPPING_MASK = 0xff00, W3DVERTMAT_STAGE1_MAPPING_UV = 0,
  W3DVERTMAT_STAGE1_MAPPING_ENVIRONMENT = 0x100, W3DVERTMAT_STAGE1_MAPPING_CHEAP_ENVIRONMENT = 0x200, W3DVERTMAT_STAGE1_MAPPING_SCREEN = 0x300,
  W3DVERTMAT_STAGE1_MAPPING_LINEAR_OFFSET = 0x400, W3DVERTMAT_STAGE1_MAPPING_SILHOUETTE = 0x500, W3DVERTMAT_STAGE1_MAPPING_SCALE = 0x600,
  W3DVERTMAT_STAGE1_MAPPING_GRID = 0x700, W3DVERTMAT_STAGE1_MAPPING_ROTATE = 0x800, W3DVERTMAT_STAGE1_MAPPING_SINE_LINEAR_OFFSET = 0x900,
  W3DVERTMAT_STAGE1_MAPPING_STEP_LINEAR_OFFSET = 0xa00, W3DVERTMAT_STAGE1_MAPPING_ZIGZAG_LINEAR_OFFSET = 0xb00,
  W3DVERTMAT_STAGE1_MAPPING_WS_CLASSIC_ENV = 0xc00, W3DVERTMAT_STAGE1_MAPPING_WS_ENVIRONMENT = 0xd00, W3DVERTMAT_STAGE1_MAPPING_GRID_CLASSIC_ENV = 0xe00,
  W3DVERTMAT_STAGE1_MAPPING_GRID_ENVIRONMENT = 0xf00, W3DVERTMAT_STAGE1_MAPPING_RANDOM = 0x1000, W3DVERTMAT_STAGE1_MAPPING_EDGE = 0x1100,
  W3DVERTMAT_STAGE1_MAPPING_BUMPENV = 0x1200, W3DVERTMAT_STAGE1_MAPPING_GRID_WS_CLASSIC_ENV = 0x1300, W3DVERTMAT_STAGE1_MAPPING_GRID_WS_ENVIRONMENT = 0x1400,
  W3DTEXTURE_PUBLISH = 1, W3DTEXTURE_RESIZE_OBSOLETE = 2, W3DTEXTURE_NO_LOD = 4, W3DTEXTURE_CLAMP_U = 8, W3DTEXTURE_CLAMP_V = 0x10,
  W3DTEXTURE_ALPHA_BITMAP = 0x20, W3DTEXTURE_MIP_LEVELS_MASK = 0xc0, W3DTEXTURE_MIP_LEVELS_ALL = 0, W3DTEXTURE_MIP_LEVELS_2 = 0x40,
  W3DTEXTURE_MIP_LEVELS_3 = 0x80, W3DTEXTURE_MIP_LEVELS_4 = 0xc0, W3DTEXTURE_HINT_SHIFT = 8, W3DTEXTURE_HINT_MASK = 0xff00, W3DTEXTURE_HINT_BASE = 0,
  W3DTEXTURE_HINT_EMISSIVE = 0x100, W3DTEXTURE_HINT_ENVIRONMENT = 0x200, W3DTEXTURE_HINT_SHINY_MASK = 0x300, W3DTEXTURE_TYPE_MASK = 0x1000,
  W3DTEXTURE_TYPE_COLORMAP = 0, W3DTEXTURE_TYPE_BUMPMAP = 0x1000, W3DTEXTURE_ANIM_LOOP = 0, W3DTEXTURE_ANIM_PINGPONG = 1, W3DTEXTURE_ANIM_ONCE = 2,
  W3DTEXTURE_ANIM_MANUAL = 3, W3D_MESH_FLAG_NONE = 0, W3D_MESH_FLAG_COLLISION_BOX = 1, W3D_MESH_FLAG_SKIN = 2, W3D_MESH_FLAG_SHADOW = 4,
  W3D_MESH_FLAG_ALIGNED = 8, W3D_MESH_FLAG_COLLISION_TYPE_MASK = 0xff0, W3D_MESH_FLAG_COLLISION_TYPE_SHIFT = 4, W3D_MESH_FLAG_COLLISION_TYPE_PHYSICAL = 0x10,
  W3D_MESH_FLAG_COLLISION_TYPE_PROJECTILE = 0x20, W3D_MESH_FLAG_COLLISION_TYPE_VIS = 0x40, W3D_MESH_FLAG_COLLISION_TYPE_CAMERA = 0x80,
  W3D_MESH_FLAG_COLLISION_TYPE_VEHICLE = 0x100, W3D_MESH_FLAG_HIDDEN = 0x1000, W3D_MESH_FLAG_TWO_SIDED = 0x2000, OBSOLETE_W3D_MESH_FLAG_LIGHTMAPPED = 0x4000,
  W3D_MESH_FLAG_CAST_SHADOW = 0x8000, W3D_MESH_FLAG_GEOMETRY_TYPE_MASK = 0xff0000, W3D_MESH_FLAG_GEOMETRY_TYPE_NORMAL = 0,
  W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ALIGNED = 0x10000, W3D_MESH_FLAG_GEOMETRY_TYPE_SKIN = 0x20000, OBSOLETE_W3D_MESH_FLAG_GEOMETRY_TYPE_SHADOW = 0x30000,
  W3D_MESH_FLAG_GEOMETRY_TYPE_AABOX = 0x40000, W3D_MESH_FLAG_GEOMETRY_TYPE_OBBOX = 0x50000, W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ORIENTED = 0x60000,
  W3D_MESH_FLAG_PRELIT_MASK = 0xf000000, W3D_MESH_FLAG_PRELIT_UNLIT = 0x1000000, W3D_MESH_FLAG_PRELIT_VERTEX = 0x2000000,
  W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_PASS = 0x4000000, W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_TEXTURE = 0x8000000, W3D_MESH_FLAG_SHATTERABLE = 0x10000000,
  W3D_MESH_FLAG_NPATCHABLE = 0x20000000, W3D_CURRENT_MESH_VERSION = 0x40002, W3D_VERTEX_CHANNEL_LOCATION = 1, W3D_VERTEX_CHANNEL_NORMAL = 2,
  W3D_VERTEX_CHANNEL_TEXCOORD = 4, W3D_VERTEX_CHANNEL_COLOR = 8, W3D_VERTEX_CHANNEL_BONEID = 0x10, W3D_FACE_CHANNEL_FACE = 1, SORT_LEVEL_NONE = 0,
  MAX_SORT_LEVEL = 32, SORT_LEVEL_BIN1 = 20, SORT_LEVEL_BIN2 = 15, SORT_LEVEL_BIN3 = 10, W3D_DEFORM_SET_MANUAL_DEFORM = 1,
  W3D_CURRENT_HTREE_VERSION = 0x40001, W3D_CURRENT_HANIM_VERSION = 0x40001, W3D_CURRENT_COMPRESSED_HANIM_VERSION = 1, W3D_CURRENT_MORPH_HANIM_VERSION = 1,
  W3D_TIMECODED_BINARY_MOVEMENT_FLAG = 0x80000000, W3D_TIMECODED_BIT_MASK = 0x80000000, W3D_CURRENT_HMODEL_VERSION = 0x40002,
  W3D_CURRENT_COLLECTION_VERSION = 0x40002, W3D_CURRENT_PLACEHOLDER_VERSION = 0x10000, W3D_CURRENT_TRANSFORM_VERSION = 0x10000,
  W3D_CURRENT_LIGHT_VERSION = 0x10000, W3D_LIGHT_ATTRIBUTE_TYPE_MASK = 0xff, W3D_LIGHT_ATTRIBUTE_POINT = 1, W3D_LIGHT_ATTRIBUTE_DIRECTIONAL = 2,
  W3D_LIGHT_ATTRIBUTE_SPOT = 3, W3D_LIGHT_ATTRIBUTE_CAST_SHADOWS = 0x100, W3D_CURRENT_EMITTER_VERSION = 0x20000, W3D_EMITTER_RENDER_MODE_TRI_PARTICLES = 0,
  W3D_EMITTER_RENDER_MODE_QUAD_PARTICLES = 1, W3D_EMITTER_RENDER_MODE_LINE = 2, W3D_EMITTER_RENDER_MODE_LINEGRP_TETRA = 3,
  W3D_EMITTER_RENDER_MODE_LINEGRP_PRISM = 4, W3D_EMITTER_FRAME_MODE_1x1 = 0, W3D_EMITTER_FRAME_MODE_2x2 = 1, W3D_EMITTER_FRAME_MODE_4x4 = 2,
  W3D_EMITTER_FRAME_MODE_8x8 = 3, W3D_EMITTER_FRAME_MODE_16x16 = 4, W3D_ELINE_MERGE_INTERSECTIONS = 1, W3D_ELINE_FREEZE_RANDOM = 2,
  W3D_ELINE_DISABLE_SORTING = 4, W3D_ELINE_END_CAPS = 8, W3D_ELINE_TEXTURE_MAP_MODE_MASK = 0xff000000, W3D_ELINE_TEXTURE_MAP_MODE_OFFSET = 0x18,
  W3D_ELINE_UNIFORM_WIDTH_TEXTURE_MAP = 0, W3D_ELINE_UNIFORM_LENGTH_TEXTURE_MAP = 1, W3D_ELINE_TILED_TEXTURE_MAP = 2, W3D_ELINE_DEFAULT_BITS = 1,
  W3D_CURRENT_AGGREGATE_VERSION = 0x10003, W3D_CURRENT_HLOD_VERSION = 0x10000, W3D_BOX_CURRENT_VERSION = 0x10000, W3D_BOX_ATTRIBUTE_ORIENTED = 1,
  W3D_BOX_ATTRIBUTE_ALIGNED = 2, W3D_BOX_ATTRIBUTE_COLLISION_TYPE_MASK = 0xff0, W3D_BOX_ATTRIBUTE_COLLISION_TYPE_SHIFT = 4,
  W3D_BOX_ATTRIBUTE_COLLISION_TYPE_PHYSICAL = 0x10, W3D_BOX_ATTRIBUTE_COLLISION_TYPE_PROJECTILE = 0x20, W3D_BOX_ATTRIBUTE_COLLISION_TYPE_VIS = 0x40,
  W3D_BOX_ATTRIBUTE_COLLISION_TYPE_CAMERA = 0x80, W3D_BOX_ATTRIBUTE_COLLISION_TYPE_VEHICLE = 0x100, W3D_NULL_OBJECT_CURRENT_VERSION = 0x10000,
  W3D_CURRENT_SOUNDROBJ_VERSION = 0x10000, W3D_CURRENT_SHDMESH_VERSION = 0x10000, W3DMATERIAL_USE_ALPHA = 1, W3DMATERIAL_USE_SORTING = 2,
  W3DMATERIAL_HINT_DIT_OVER_DCT = 0x10, W3DMATERIAL_HINT_SIT_OVER_SCT = 0x20, W3DMATERIAL_HINT_DIT_OVER_DIG = 0x40, W3DMATERIAL_HINT_SIT_OVER_SIG = 0x80,
  W3DMATERIAL_HINT_FAST_SPECULAR_AFTER_ALPHA = 0x100, W3DMAPPING_UV = 0, W3DMAPPING_ENVIRONMENT = 1

export const CHUNKID_RING = { CHUNKID_RING_DEF: 1, CHUNKID_COLOR_CHANNEL: 2, CHUNKID_ALPHA_CHANNEL: 3, CHUNKID_INNER_SCALE_CHANNEL: 4,
  CHUNKID_OUTER_SCALE_CHANNEL: 5 } as const

export const FlagsType = { DIRTY_BOUNDS: 1, DIRTY_PLANES: 2, DIRTY_VNORMALS: 4, SORT: 16, DISABLE_BOUNDING_BOX: 32, DISABLE_BOUNDING_SPHERE: 64,
  DISABLE_PLANE_EQ: 128, TWO_SIDED: 256, ALIGNED: 512, SKIN: 1024, ORIENTED: 2048, CAST_SHADOW: 4096, PRELIT_MASK: 57344, PRELIT_VERTEX: 8192,
  PRELIT_LIGHTMAP_MULTI_PASS: 16384, PRELIT_LIGHTMAP_MULTI_TEXTURE: 32768, ALLOW_NPATCHES: 65536 } as const

export const CHUNKID_SPHERE = { CHUNKID_SPHERE_DEF: 1, CHUNKID_COLOR_CHANNEL: 2, CHUNKID_ALPHA_CHANNEL: 3, CHUNKID_SCALE_CHANNEL: 4, CHUNKID_VECTOR_CHANNEL: 5 } as const

export const W3dVectorStruct = struct(12, { X: ['f32', 0], Y: ['f32', 4], Z: ['f32', 8] })
export type W3dVectorStruct = StructOf<typeof W3dVectorStruct>

export const W3dQuaternionStruct = struct(16, { Q: ['f32', 0, 4] })
export type W3dQuaternionStruct = StructOf<typeof W3dQuaternionStruct>

export const W3dRGBStruct = struct(4, { R: ['u8', 0], G: ['u8', 1], B: ['u8', 2] })
export type W3dRGBStruct = StructOf<typeof W3dRGBStruct>

export const W3dRGBAStruct = struct(4, { R: ['u8', 0], G: ['u8', 1], B: ['u8', 2], A: ['u8', 3] })
export type W3dRGBAStruct = StructOf<typeof W3dRGBAStruct>

export const W3dTexCoordStruct = struct(8, { U: ['f32', 0], V: ['f32', 4] })
export type W3dTexCoordStruct = StructOf<typeof W3dTexCoordStruct>

export const W3dMeshHeader3Struct = struct(116, { Version: ['u32', 0], Attributes: ['u32', 4], MeshName: ['char', 8, 16], ContainerName: ['char', 24, 16],
  NumTris: ['u32', 40], NumVertices: ['u32', 44], NumMaterials: ['u32', 48], NumDamageStages: ['u32', 52], SortLevel: ['i32', 56], PrelitVersion: ['u32', 60],
  VertexChannels: ['u32', 68], FaceChannels: ['u32', 72], Min: [W3dVectorStruct, 76], Max: [W3dVectorStruct, 88], SphCenter: [W3dVectorStruct, 100],
  SphRadius: ['f32', 112] })
export type W3dMeshHeader3Struct = StructOf<typeof W3dMeshHeader3Struct>

export const W3dTriStruct = struct(32, { Vindex: ['u32', 0, 3], Attributes: ['u32', 12], Normal: [W3dVectorStruct, 16], Dist: ['f32', 28] })
export type W3dTriStruct = StructOf<typeof W3dTriStruct>

export const W3dVertInfStruct = struct(8, { BoneIdx: ['u16', 0] })
export type W3dVertInfStruct = StructOf<typeof W3dVertInfStruct>

export const W3dMaterialInfoStruct = struct(16, { PassCount: ['u32', 0], VertexMaterialCount: ['u32', 4], ShaderCount: ['u32', 8], TextureCount: ['u32', 12] })
export type W3dMaterialInfoStruct = StructOf<typeof W3dMaterialInfoStruct>

export const W3dVertexMaterialStruct = struct(32, { Attributes: ['u32', 0], Ambient: [W3dRGBStruct, 4], Diffuse: [W3dRGBStruct, 8],
  Specular: [W3dRGBStruct, 12], Emissive: [W3dRGBStruct, 16], Shininess: ['f32', 20], Opacity: ['f32', 24], Translucency: ['f32', 28] })
export type W3dVertexMaterialStruct = StructOf<typeof W3dVertexMaterialStruct>

export const W3dShaderStruct = struct(16, { DepthCompare: ['u8', 0], DepthMask: ['u8', 1], ColorMask: ['u8', 2], DestBlend: ['u8', 3], FogFunc: ['u8', 4],
  PriGradient: ['u8', 5], SecGradient: ['u8', 6], SrcBlend: ['u8', 7], Texturing: ['u8', 8], DetailColorFunc: ['u8', 9], DetailAlphaFunc: ['u8', 10],
  ShaderPreset: ['u8', 11], AlphaTest: ['u8', 12], PostDetailColorFunc: ['u8', 13], PostDetailAlphaFunc: ['u8', 14] })
export type W3dShaderStruct = StructOf<typeof W3dShaderStruct>

export const W3dTextureInfoStruct = struct(12, { Attributes: ['u16', 0], AnimType: ['u16', 2], FrameCount: ['u32', 4], FrameRate: ['f32', 8] })
export type W3dTextureInfoStruct = StructOf<typeof W3dTextureInfoStruct>

export const W3dMaterial3Struct = struct(44, { Attributes: ['u32', 0], DiffuseColor: [W3dRGBStruct, 4], SpecularColor: [W3dRGBStruct, 8],
  EmissiveCoefficients: [W3dRGBStruct, 12], AmbientCoefficients: [W3dRGBStruct, 16], DiffuseCoefficients: [W3dRGBStruct, 20],
  SpecularCoefficients: [W3dRGBStruct, 24], Shininess: ['f32', 28], Opacity: ['f32', 32], Translucency: ['f32', 36], FogCoeff: ['f32', 40] })
export type W3dMaterial3Struct = StructOf<typeof W3dMaterial3Struct>

export const W3dMap3Struct = struct(8, { MappingType: ['u16', 0], FrameCount: ['u16', 2], FrameRate: ['f32', 4] })
export type W3dMap3Struct = StructOf<typeof W3dMap3Struct>

export const W3dMeshAABTreeHeader = struct(32, { NodeCount: ['u32', 0], PolyCount: ['u32', 4] })
export type W3dMeshAABTreeHeader = StructOf<typeof W3dMeshAABTreeHeader>

export const W3dMeshAABTreeNode = struct(32, { Min: [W3dVectorStruct, 0], Max: [W3dVectorStruct, 12], FrontOrPoly0: ['u32', 24], BackOrPolyCount: ['u32', 28] })
export type W3dMeshAABTreeNode = StructOf<typeof W3dMeshAABTreeNode>

export const W3dHierarchyStruct = struct(36, { Version: ['u32', 0], Name: ['char', 4, 16], NumPivots: ['u32', 20], Center: [W3dVectorStruct, 24] })
export type W3dHierarchyStruct = StructOf<typeof W3dHierarchyStruct>

export const W3dPivotStruct = struct(60, { Name: ['char', 0, 16], ParentIdx: ['u32', 16], Translation: [W3dVectorStruct, 20],
  EulerAngles: [W3dVectorStruct, 32], Rotation: [W3dQuaternionStruct, 44] })
export type W3dPivotStruct = StructOf<typeof W3dPivotStruct>

export const W3dAnimHeaderStruct = struct(44, { Version: ['u32', 0], Name: ['char', 4, 16], HierarchyName: ['char', 20, 16], NumFrames: ['u32', 36],
  FrameRate: ['u32', 40] })
export type W3dAnimHeaderStruct = StructOf<typeof W3dAnimHeaderStruct>

export const W3dCompressedAnimHeaderStruct = struct(44, { Version: ['u32', 0], Name: ['char', 4, 16], HierarchyName: ['char', 20, 16], NumFrames: ['u32', 36],
  FrameRate: ['u16', 40], Flavor: ['u16', 42] })
export type W3dCompressedAnimHeaderStruct = StructOf<typeof W3dCompressedAnimHeaderStruct>

export const W3dAnimChannelStruct = struct(16, { FirstFrame: ['u16', 0], LastFrame: ['u16', 2], VectorLen: ['u16', 4], Flags: ['u16', 6], Pivot: ['u16', 8],
  Data: ['f32', 12, 1] })
export type W3dAnimChannelStruct = StructOf<typeof W3dAnimChannelStruct>

export const W3dBitChannelStruct = struct(10, { FirstFrame: ['u16', 0], LastFrame: ['u16', 2], Flags: ['u16', 4], Pivot: ['u16', 6], DefaultVal: ['u8', 8],
  Data: ['u8', 9, 1] })
export type W3dBitChannelStruct = StructOf<typeof W3dBitChannelStruct>

export const W3dTimeCodedAnimChannelStruct = struct(12, { NumTimeCodes: ['u32', 0], Pivot: ['u16', 4], VectorLen: ['u8', 6], Flags: ['u8', 7],
  Data: ['u32', 8, 1] })
export type W3dTimeCodedAnimChannelStruct = StructOf<typeof W3dTimeCodedAnimChannelStruct>

export const W3dTimeCodedBitChannelStruct = struct(12, { NumTimeCodes: ['u32', 0], Pivot: ['u16', 4], Flags: ['u8', 6], DefaultVal: ['u8', 7],
  Data: ['u32', 8, 1] })
export type W3dTimeCodedBitChannelStruct = StructOf<typeof W3dTimeCodedBitChannelStruct>

export const W3dAdaptiveDeltaAnimChannelStruct = struct(16, { NumFrames: ['u32', 0], Pivot: ['u16', 4], VectorLen: ['u8', 6], Flags: ['u8', 7],
  Scale: ['f32', 8], Data: ['u32', 12, 1] })
export type W3dAdaptiveDeltaAnimChannelStruct = StructOf<typeof W3dAdaptiveDeltaAnimChannelStruct>

export const W3dMorphAnimHeaderStruct = struct(48, { Version: ['u32', 0], Name: ['char', 4, 16], HierarchyName: ['char', 20, 16], FrameCount: ['u32', 36],
  FrameRate: ['f32', 40], ChannelCount: ['u32', 44] })
export type W3dMorphAnimHeaderStruct = StructOf<typeof W3dMorphAnimHeaderStruct>

export const W3dMorphAnimKeyStruct = struct(8, { MorphFrame: ['u32', 0], PoseFrame: ['u32', 4] })
export type W3dMorphAnimKeyStruct = StructOf<typeof W3dMorphAnimKeyStruct>

export const W3dHModelHeaderStruct = struct(40, { Version: ['u32', 0], Name: ['char', 4, 16], HierarchyName: ['char', 20, 16], NumConnections: ['u16', 36] })
export type W3dHModelHeaderStruct = StructOf<typeof W3dHModelHeaderStruct>

export const W3dHModelNodeStruct = struct(18, { RenderObjName: ['char', 0, 16], PivotIdx: ['u16', 16] })
export type W3dHModelNodeStruct = StructOf<typeof W3dHModelNodeStruct>

export const W3dLODModelHeaderStruct = struct(24, { Version: ['u32', 0], Name: ['char', 4, 16], NumLODs: ['u16', 20] })
export type W3dLODModelHeaderStruct = StructOf<typeof W3dLODModelHeaderStruct>

export const W3dLODStruct = struct(40, { RenderObjName: ['char', 0, 32], LODMin: ['f32', 32], LODMax: ['f32', 36] })
export type W3dLODStruct = StructOf<typeof W3dLODStruct>

export const W3dCollectionHeaderStruct = struct(32, { Version: ['u32', 0], Name: ['char', 4, 16], RenderObjectCount: ['u32', 20] })
export type W3dCollectionHeaderStruct = StructOf<typeof W3dCollectionHeaderStruct>

export const W3dPlaceholderStruct = struct(56, { version: ['u32', 0], transform: ['f32', 4, 12], name_len: ['u32', 52] })
export type W3dPlaceholderStruct = StructOf<typeof W3dPlaceholderStruct>

export const W3dHLodHeaderStruct = struct(40, { Version: ['u32', 0], LodCount: ['u32', 4], Name: ['char', 8, 16], HierarchyName: ['char', 24, 16] })
export type W3dHLodHeaderStruct = StructOf<typeof W3dHLodHeaderStruct>

export const W3dHLodArrayHeaderStruct = struct(8, { ModelCount: ['u32', 0], MaxScreenSize: ['f32', 4] })
export type W3dHLodArrayHeaderStruct = StructOf<typeof W3dHLodArrayHeaderStruct>

export const W3dHLodSubObjectStruct = struct(36, { BoneIndex: ['u32', 0], Name: ['char', 4, 32] })
export type W3dHLodSubObjectStruct = StructOf<typeof W3dHLodSubObjectStruct>

export const W3dBoxStruct = struct(68, { Version: ['u32', 0], Attributes: ['u32', 4], Name: ['char', 8, 32], Color: [W3dRGBStruct, 40],
  Center: [W3dVectorStruct, 44], Extent: [W3dVectorStruct, 56] })
export type W3dBoxStruct = StructOf<typeof W3dBoxStruct>

export const W3dNullObjectStruct = struct(48, { Version: ['u32', 0], Attributes: ['u32', 4], Name: ['char', 16, 32] })
export type W3dNullObjectStruct = StructOf<typeof W3dNullObjectStruct>

export const W3dAggregateHeaderStruct = struct(20, { Version: ['u32', 0], Name: ['char', 4, 16] })
export type W3dAggregateHeaderStruct = StructOf<typeof W3dAggregateHeaderStruct>

export const W3dAggregateInfoStruct = struct(36, { BaseModelName: ['char', 0, 32], SubobjectCount: ['u32', 32] })
export type W3dAggregateInfoStruct = StructOf<typeof W3dAggregateInfoStruct>

export const W3dAggregateSubobjectStruct = struct(64, { SubobjectName: ['char', 0, 32], BoneName: ['char', 32, 32] })
export type W3dAggregateSubobjectStruct = StructOf<typeof W3dAggregateSubobjectStruct>

export const W3dTextureReplacerHeaderStruct = struct(4, { ReplacedTexturesCount: ['u32', 0] })
export type W3dTextureReplacerHeaderStruct = StructOf<typeof W3dTextureReplacerHeaderStruct>

export const W3dAggregateMiscInfo = struct(20, { OriginalClassID: ['u32', 0], Flags: ['u32', 4] })
export type W3dAggregateMiscInfo = StructOf<typeof W3dAggregateMiscInfo>

export const W3dEmitterHeaderStruct = struct(20, { Version: ['u32', 0], Name: ['char', 4, 16] })
export type W3dEmitterHeaderStruct = StructOf<typeof W3dEmitterHeaderStruct>

export const W3dEmitterUserInfoStruct = struct(12, { Type: ['u32', 0], SizeofStringParam: ['u32', 4], StringParam: ['char', 8, 1] })
export type W3dEmitterUserInfoStruct = StructOf<typeof W3dEmitterUserInfoStruct>

export const W3dEmitterInfoStruct = struct(332, { TextureFilename: ['char', 0, 260], StartSize: ['f32', 260], EndSize: ['f32', 264], Lifetime: ['f32', 268],
  EmissionRate: ['f32', 272], MaxEmissions: ['f32', 276], VelocityRandom: ['f32', 280], PositionRandom: ['f32', 284], FadeTime: ['f32', 288],
  Gravity: ['f32', 292], Elasticity: ['f32', 296], Velocity: [W3dVectorStruct, 300], Acceleration: [W3dVectorStruct, 312], StartColor: [W3dRGBAStruct, 324],
  EndColor: [W3dRGBAStruct, 328] })
export type W3dEmitterInfoStruct = StructOf<typeof W3dEmitterInfoStruct>

export const W3dVolumeRandomizerStruct = struct(32, { ClassID: ['u32', 0], Value1: ['f32', 4], Value2: ['f32', 8], Value3: ['f32', 12] })
export type W3dVolumeRandomizerStruct = StructOf<typeof W3dVolumeRandomizerStruct>

export const W3dEmitterInfoStructV2 = struct(124, { BurstSize: ['u32', 0], CreationVolume: [W3dVolumeRandomizerStruct, 4],
  VelRandom: [W3dVolumeRandomizerStruct, 36], OutwardVel: ['f32', 68], VelInherit: ['f32', 72], Shader: [W3dShaderStruct, 76], RenderMode: ['u32', 92],
  FrameMode: ['u32', 96] })
export type W3dEmitterInfoStructV2 = StructOf<typeof W3dEmitterInfoStructV2>

export const W3dEmitterPropertyStruct = struct(40, { ColorKeyframes: ['u32', 0], OpacityKeyframes: ['u32', 4], SizeKeyframes: ['u32', 8],
  ColorRandom: [W3dRGBAStruct, 12], OpacityRandom: ['f32', 16], SizeRandom: ['f32', 20] })
export type W3dEmitterPropertyStruct = StructOf<typeof W3dEmitterPropertyStruct>

export const W3dEmitterColorKeyframeStruct = struct(8, { Time: ['f32', 0], Color: [W3dRGBAStruct, 4] })
export type W3dEmitterColorKeyframeStruct = StructOf<typeof W3dEmitterColorKeyframeStruct>

export const W3dEmitterOpacityKeyframeStruct = struct(8, { Time: ['f32', 0], Opacity: ['f32', 4] })
export type W3dEmitterOpacityKeyframeStruct = StructOf<typeof W3dEmitterOpacityKeyframeStruct>

export const W3dEmitterSizeKeyframeStruct = struct(8, { Time: ['f32', 0], Size: ['f32', 4] })
export type W3dEmitterSizeKeyframeStruct = StructOf<typeof W3dEmitterSizeKeyframeStruct>

export const W3dEmitterLinePropertiesStruct = struct(64, { Flags: ['u32', 0], SubdivisionLevel: ['u32', 4], NoiseAmplitude: ['f32', 8],
  MergeAbortFactor: ['f32', 12], TextureTileFactor: ['f32', 16], UPerSec: ['f32', 20], VPerSec: ['f32', 24] })
export type W3dEmitterLinePropertiesStruct = StructOf<typeof W3dEmitterLinePropertiesStruct>

export const W3dEmitterRotationHeaderStruct = struct(16, { KeyframeCount: ['u32', 0], Random: ['f32', 4], OrientationRandom: ['f32', 8] })
export type W3dEmitterRotationHeaderStruct = StructOf<typeof W3dEmitterRotationHeaderStruct>

export const W3dEmitterRotationKeyframeStruct = struct(8, { Time: ['f32', 0], Rotation: ['f32', 4] })
export type W3dEmitterRotationKeyframeStruct = StructOf<typeof W3dEmitterRotationKeyframeStruct>

export const W3dEmitterFrameHeaderStruct = struct(16, { KeyframeCount: ['u32', 0], Random: ['f32', 4] })
export type W3dEmitterFrameHeaderStruct = StructOf<typeof W3dEmitterFrameHeaderStruct>

export const W3dEmitterFrameKeyframeStruct = struct(8, { Time: ['f32', 0], Frame: ['f32', 4] })
export type W3dEmitterFrameKeyframeStruct = StructOf<typeof W3dEmitterFrameKeyframeStruct>

export const W3dEmitterBlurTimeHeaderStruct = struct(12, { KeyframeCount: ['u32', 0], Random: ['f32', 4] })
export type W3dEmitterBlurTimeHeaderStruct = StructOf<typeof W3dEmitterBlurTimeHeaderStruct>

export const W3dEmitterBlurTimeKeyframeStruct = struct(8, { Time: ['f32', 0], BlurTime: ['f32', 4] })
export type W3dEmitterBlurTimeKeyframeStruct = StructOf<typeof W3dEmitterBlurTimeKeyframeStruct>

export const W3dEmitterExtraInfoStruct = struct(40, { FutureStartTime: ['f32', 0] })
export type W3dEmitterExtraInfoStruct = StructOf<typeof W3dEmitterExtraInfoStruct>

const Vector2 = struct(8, { X: ['f32', 0], Y: ['f32', 4] })

const Quaternion = struct(16, { X: ['f32', 0], Y: ['f32', 4], Z: ['f32', 8], W: ['f32', 12] })

export const AlphaVectorStruct = struct(20, { angle: [Quaternion, 0], intensity: ['f32', 16] })
export type AlphaVectorStruct = StructOf<typeof AlphaVectorStruct>

export const W3dRingStruct = struct(168, { Version: ['u32', 0], Attributes: ['u32', 4], Name: ['char', 8, 32], Center: [W3dVectorStruct, 40],
  Extent: [W3dVectorStruct, 52], AnimDuration: ['f32', 64], DefaultColor: [W3dVectorStruct, 68], DefaultAlpha: ['f32', 80], DefaultInnerScale: [Vector2, 84],
  DefaultOuterScale: [Vector2, 92], InnerExtent: [Vector2, 100], OuterExtent: [Vector2, 108], TextureName: ['char', 116, 32], Shader: [W3dShaderStruct, 148],
  TextureTileCount: ['i32', 164] })
export type W3dRingStruct = StructOf<typeof W3dRingStruct>

export const W3dSphereStruct = struct(164, { Version: ['u32', 0], Attributes: ['u32', 4], Name: ['char', 8, 32], Center: [W3dVectorStruct, 40],
  Extent: [W3dVectorStruct, 52], AnimDuration: ['f32', 64], DefaultColor: [W3dVectorStruct, 68], DefaultAlpha: ['f32', 80],
  DefaultScale: [W3dVectorStruct, 84], DefaultVector: [AlphaVectorStruct, 96], TextureName: ['char', 116, 32], Shader: [W3dShaderStruct, 148] })
export type W3dSphereStruct = StructOf<typeof W3dSphereStruct>
