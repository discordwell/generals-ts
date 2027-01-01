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

//! w3d_file.h, w3d_obsolete.h, and from meshgeometry, ringobj and sphereobj what a file needs. Written by tools/rustw3d_file.ts from src/formats/w3d_file.ts; do not edit.
//!
//! A structure has its size in the file, and its fields with their places there. Fields that nobody reads are left out.

use crate::structs::structure;
use text::AsciiString;

pub const ANIM_CHANNEL_ADAPTIVEDELTA_Q: u32 = 0xe;
pub const ANIM_CHANNEL_ADAPTIVEDELTA_X: u32 = 0xb;
pub const ANIM_CHANNEL_ADAPTIVEDELTA_Y: u32 = 0xc;
pub const ANIM_CHANNEL_ADAPTIVEDELTA_Z: u32 = 0xd;
pub const ANIM_CHANNEL_Q: u32 = 6;
pub const ANIM_CHANNEL_TIMECODED_Q: u32 = 0xa;
pub const ANIM_CHANNEL_TIMECODED_X: u32 = 7;
pub const ANIM_CHANNEL_TIMECODED_Y: u32 = 8;
pub const ANIM_CHANNEL_TIMECODED_Z: u32 = 9;
pub const ANIM_CHANNEL_X: u32 = 0;
pub const ANIM_CHANNEL_XR: u32 = 3;
pub const ANIM_CHANNEL_Y: u32 = 1;
pub const ANIM_CHANNEL_YR: u32 = 4;
pub const ANIM_CHANNEL_Z: u32 = 2;
pub const ANIM_CHANNEL_ZR: u32 = 5;
pub const ANIM_FLAVOR_ADAPTIVE_DELTA: u32 = 1;
pub const ANIM_FLAVOR_TIMECODED: u32 = 0;
pub const ANIM_FLAVOR_VALID: u32 = 2;
pub const BIT_CHANNEL_TIMECODED_VIS: u32 = 1;
pub const BIT_CHANNEL_VIS: u32 = 0;
/// CHUNKID_RING
pub mod CHUNKID_RING {
    pub const CHUNKID_RING_DEF: u32 = 1;
    pub const CHUNKID_COLOR_CHANNEL: u32 = 2;
    pub const CHUNKID_ALPHA_CHANNEL: u32 = 3;
    pub const CHUNKID_INNER_SCALE_CHANNEL: u32 = 4;
    pub const CHUNKID_OUTER_SCALE_CHANNEL: u32 = 5;
}
/// CHUNKID_SPHERE
pub mod CHUNKID_SPHERE {
    pub const CHUNKID_SPHERE_DEF: u32 = 1;
    pub const CHUNKID_COLOR_CHANNEL: u32 = 2;
    pub const CHUNKID_ALPHA_CHANNEL: u32 = 3;
    pub const CHUNKID_SCALE_CHANNEL: u32 = 4;
    pub const CHUNKID_VECTOR_CHANNEL: u32 = 5;
}
pub const EMITTER_TYPEID_COUNT: u32 = 1;
pub const EMITTER_TYPEID_DEFAULT: u32 = 0;
/// FlagsType
pub mod FlagsType {
    pub const DIRTY_BOUNDS: u32 = 1;
    pub const DIRTY_PLANES: u32 = 2;
    pub const DIRTY_VNORMALS: u32 = 4;
    pub const SORT: u32 = 0x10;
    pub const DISABLE_BOUNDING_BOX: u32 = 0x20;
    pub const DISABLE_BOUNDING_SPHERE: u32 = 0x40;
    pub const DISABLE_PLANE_EQ: u32 = 0x80;
    pub const TWO_SIDED: u32 = 0x100;
    pub const ALIGNED: u32 = 0x200;
    pub const SKIN: u32 = 0x400;
    pub const ORIENTED: u32 = 0x800;
    pub const CAST_SHADOW: u32 = 0x1000;
    pub const PRELIT_MASK: u32 = 0xe000;
    pub const PRELIT_VERTEX: u32 = 0x2000;
    pub const PRELIT_LIGHTMAP_MULTI_PASS: u32 = 0x4000;
    pub const PRELIT_LIGHTMAP_MULTI_TEXTURE: u32 = 0x8000;
    pub const ALLOW_NPATCHES: u32 = 0x10000;
}
pub const MAX_SORT_LEVEL: u32 = 0x20;
pub const OBSOLETE_W3D_CHUNK_EMITTER_COLOR_KEYFRAME: u32 = 0x506;
pub const OBSOLETE_W3D_CHUNK_EMITTER_OPACITY_KEYFRAME: u32 = 0x507;
pub const OBSOLETE_W3D_CHUNK_EMITTER_SIZE_KEYFRAME: u32 = 0x508;
pub const OBSOLETE_W3D_CHUNK_HMODEL_AUX_DATA: u32 = 0x305;
pub const OBSOLETE_W3D_CHUNK_SHADOW_NODE: u32 = 0x306;
pub const OBSOLETE_W3D_MESH_FLAG_GEOMETRY_TYPE_SHADOW: u32 = 0x30000;
pub const OBSOLETE_W3D_MESH_FLAG_LIGHTMAPPED: u32 = 0x4000;
pub const O_W3D_CHUNK_MATERIALS: u32 = 6;
pub const O_W3D_CHUNK_MATERIALS2: u32 = 0x14;
pub const O_W3D_CHUNK_POV_QUADRANGLES: u32 = 0xb;
pub const O_W3D_CHUNK_POV_TRIANGLES: u32 = 0xa;
pub const O_W3D_CHUNK_QUADRANGLES: u32 = 8;
pub const O_W3D_CHUNK_SURRENDER_TRIANGLES: u32 = 9;
pub const O_W3D_CHUNK_TRIANGLES: u32 = 7;
pub const SORT_LEVEL_BIN1: u32 = 0x14;
pub const SORT_LEVEL_BIN2: u32 = 0xf;
pub const SORT_LEVEL_BIN3: u32 = 0xa;
pub const SORT_LEVEL_NONE: u32 = 0;
pub const W3DMAPPING_ENVIRONMENT: u32 = 1;
pub const W3DMAPPING_UV: u32 = 0;
pub const W3DMATERIAL_HINT_DIT_OVER_DCT: u32 = 0x10;
pub const W3DMATERIAL_HINT_DIT_OVER_DIG: u32 = 0x40;
pub const W3DMATERIAL_HINT_FAST_SPECULAR_AFTER_ALPHA: u32 = 0x100;
pub const W3DMATERIAL_HINT_SIT_OVER_SCT: u32 = 0x20;
pub const W3DMATERIAL_HINT_SIT_OVER_SIG: u32 = 0x80;
pub const W3DMATERIAL_USE_ALPHA: u32 = 1;
pub const W3DMATERIAL_USE_SORTING: u32 = 2;
pub const W3DSHADER_ALPHATEST_DEFAULT: u32 = 0;
pub const W3DSHADER_ALPHATEST_DISABLE: u32 = 0;
pub const W3DSHADER_ALPHATEST_ENABLE: u32 = 1;
pub const W3DSHADER_DEPTHCOMPARE_DEFAULT: u32 = 3;
pub const W3DSHADER_DEPTHCOMPARE_PASS_ALWAYS: u32 = 7;
pub const W3DSHADER_DEPTHCOMPARE_PASS_EQUAL: u32 = 2;
pub const W3DSHADER_DEPTHCOMPARE_PASS_GEQUAL: u32 = 6;
pub const W3DSHADER_DEPTHCOMPARE_PASS_GREATER: u32 = 4;
pub const W3DSHADER_DEPTHCOMPARE_PASS_LEQUAL: u32 = 3;
pub const W3DSHADER_DEPTHCOMPARE_PASS_LESS: u32 = 1;
pub const W3DSHADER_DEPTHCOMPARE_PASS_NEVER: u32 = 0;
pub const W3DSHADER_DEPTHCOMPARE_PASS_NOTEQUAL: u32 = 5;
pub const W3DSHADER_DEPTHMASK_DEFAULT: u32 = 1;
pub const W3DSHADER_DEPTHMASK_WRITE_DISABLE: u32 = 0;
pub const W3DSHADER_DEPTHMASK_WRITE_ENABLE: u32 = 1;
pub const W3DSHADER_DESTBLENDFUNC_DEFAULT: u32 = 0;
pub const W3DSHADER_DESTBLENDFUNC_ONE: u32 = 1;
pub const W3DSHADER_DESTBLENDFUNC_ONE_MINUS_SRC_ALPHA: u32 = 5;
pub const W3DSHADER_DESTBLENDFUNC_ONE_MINUS_SRC_COLOR: u32 = 3;
pub const W3DSHADER_DESTBLENDFUNC_SRC_ALPHA: u32 = 4;
pub const W3DSHADER_DESTBLENDFUNC_SRC_COLOR: u32 = 2;
pub const W3DSHADER_DESTBLENDFUNC_SRC_COLOR_PREFOG: u32 = 6;
pub const W3DSHADER_DESTBLENDFUNC_ZERO: u32 = 0;
pub const W3DSHADER_DETAILALPHAFUNC_DEFAULT: u32 = 0;
pub const W3DSHADER_DETAILALPHAFUNC_DETAIL: u32 = 1;
pub const W3DSHADER_DETAILALPHAFUNC_DISABLE: u32 = 0;
pub const W3DSHADER_DETAILALPHAFUNC_INVSCALE: u32 = 3;
pub const W3DSHADER_DETAILALPHAFUNC_SCALE: u32 = 2;
pub const W3DSHADER_DETAILCOLORFUNC_ADD: u32 = 4;
pub const W3DSHADER_DETAILCOLORFUNC_ADDSIGNED: u32 = 9;
pub const W3DSHADER_DETAILCOLORFUNC_ADDSIGNED2X: u32 = 0xa;
pub const W3DSHADER_DETAILCOLORFUNC_BLEND: u32 = 7;
pub const W3DSHADER_DETAILCOLORFUNC_DEFAULT: u32 = 0;
pub const W3DSHADER_DETAILCOLORFUNC_DETAIL: u32 = 1;
pub const W3DSHADER_DETAILCOLORFUNC_DETAILBLEND: u32 = 8;
pub const W3DSHADER_DETAILCOLORFUNC_DISABLE: u32 = 0;
pub const W3DSHADER_DETAILCOLORFUNC_INVSCALE: u32 = 3;
pub const W3DSHADER_DETAILCOLORFUNC_MODALPHAADDCOLOR: u32 = 0xc;
pub const W3DSHADER_DETAILCOLORFUNC_SCALE: u32 = 2;
pub const W3DSHADER_DETAILCOLORFUNC_SCALE2X: u32 = 0xb;
pub const W3DSHADER_DETAILCOLORFUNC_SUB: u32 = 5;
pub const W3DSHADER_DETAILCOLORFUNC_SUBR: u32 = 6;
pub const W3DSHADER_PRIGRADIENT_ADD: u32 = 2;
pub const W3DSHADER_PRIGRADIENT_BUMPENVMAP: u32 = 3;
pub const W3DSHADER_PRIGRADIENT_BUMPENVMAPLUMINANCE: u32 = 4;
pub const W3DSHADER_PRIGRADIENT_DEFAULT: u32 = 1;
pub const W3DSHADER_PRIGRADIENT_DISABLE: u32 = 0;
pub const W3DSHADER_PRIGRADIENT_MODULATE: u32 = 1;
pub const W3DSHADER_PRIGRADIENT_MODULATE2X: u32 = 5;
pub const W3DSHADER_SECGRADIENT_DEFAULT: u32 = 0;
pub const W3DSHADER_SECGRADIENT_DISABLE: u32 = 0;
pub const W3DSHADER_SECGRADIENT_ENABLE: u32 = 1;
pub const W3DSHADER_SRCBLENDFUNC_DEFAULT: u32 = 1;
pub const W3DSHADER_SRCBLENDFUNC_ONE: u32 = 1;
pub const W3DSHADER_SRCBLENDFUNC_ONE_MINUS_SRC_ALPHA: u32 = 3;
pub const W3DSHADER_SRCBLENDFUNC_SRC_ALPHA: u32 = 2;
pub const W3DSHADER_SRCBLENDFUNC_ZERO: u32 = 0;
pub const W3DSHADER_TEXTURING_DEFAULT: u32 = 0;
pub const W3DSHADER_TEXTURING_DISABLE: u32 = 0;
pub const W3DSHADER_TEXTURING_ENABLE: u32 = 1;
pub const W3DTEXTURE_ALPHA_BITMAP: u32 = 0x20;
pub const W3DTEXTURE_ANIM_LOOP: u32 = 0;
pub const W3DTEXTURE_ANIM_MANUAL: u32 = 3;
pub const W3DTEXTURE_ANIM_ONCE: u32 = 2;
pub const W3DTEXTURE_ANIM_PINGPONG: u32 = 1;
pub const W3DTEXTURE_CLAMP_U: u32 = 8;
pub const W3DTEXTURE_CLAMP_V: u32 = 0x10;
pub const W3DTEXTURE_HINT_BASE: u32 = 0;
pub const W3DTEXTURE_HINT_EMISSIVE: u32 = 0x100;
pub const W3DTEXTURE_HINT_ENVIRONMENT: u32 = 0x200;
pub const W3DTEXTURE_HINT_MASK: u32 = 0xff00;
pub const W3DTEXTURE_HINT_SHIFT: u32 = 8;
pub const W3DTEXTURE_HINT_SHINY_MASK: u32 = 0x300;
pub const W3DTEXTURE_MIP_LEVELS_2: u32 = 0x40;
pub const W3DTEXTURE_MIP_LEVELS_3: u32 = 0x80;
pub const W3DTEXTURE_MIP_LEVELS_4: u32 = 0xc0;
pub const W3DTEXTURE_MIP_LEVELS_ALL: u32 = 0;
pub const W3DTEXTURE_MIP_LEVELS_MASK: u32 = 0xc0;
pub const W3DTEXTURE_NO_LOD: u32 = 4;
pub const W3DTEXTURE_PUBLISH: u32 = 1;
pub const W3DTEXTURE_RESIZE_OBSOLETE: u32 = 2;
pub const W3DTEXTURE_TYPE_BUMPMAP: u32 = 0x1000;
pub const W3DTEXTURE_TYPE_COLORMAP: u32 = 0;
pub const W3DTEXTURE_TYPE_MASK: u32 = 0x1000;
pub const W3DVERTMAT_ARGB_EMISSIVE_ONLY: u32 = 2;
pub const W3DVERTMAT_COPY_SPECULAR_TO_DIFFUSE: u32 = 4;
pub const W3DVERTMAT_DEPTH_CUE_TO_ALPHA: u32 = 8;
pub const W3DVERTMAT_STAGE0_MAPPING_BUMPENV: u32 = 0x120000;
pub const W3DVERTMAT_STAGE0_MAPPING_CHEAP_ENVIRONMENT: u32 = 0x20000;
pub const W3DVERTMAT_STAGE0_MAPPING_EDGE: u32 = 0x110000;
pub const W3DVERTMAT_STAGE0_MAPPING_ENVIRONMENT: u32 = 0x10000;
pub const W3DVERTMAT_STAGE0_MAPPING_GRID: u32 = 0x70000;
pub const W3DVERTMAT_STAGE0_MAPPING_GRID_CLASSIC_ENV: u32 = 0xe0000;
pub const W3DVERTMAT_STAGE0_MAPPING_GRID_ENVIRONMENT: u32 = 0xf0000;
pub const W3DVERTMAT_STAGE0_MAPPING_GRID_WS_CLASSIC_ENV: u32 = 0x130000;
pub const W3DVERTMAT_STAGE0_MAPPING_GRID_WS_ENVIRONMENT: u32 = 0x140000;
pub const W3DVERTMAT_STAGE0_MAPPING_LINEAR_OFFSET: u32 = 0x40000;
pub const W3DVERTMAT_STAGE0_MAPPING_MASK: u32 = 0xff0000;
pub const W3DVERTMAT_STAGE0_MAPPING_RANDOM: u32 = 0x100000;
pub const W3DVERTMAT_STAGE0_MAPPING_ROTATE: u32 = 0x80000;
pub const W3DVERTMAT_STAGE0_MAPPING_SCALE: u32 = 0x60000;
pub const W3DVERTMAT_STAGE0_MAPPING_SCREEN: u32 = 0x30000;
pub const W3DVERTMAT_STAGE0_MAPPING_SILHOUETTE: u32 = 0x50000;
pub const W3DVERTMAT_STAGE0_MAPPING_SINE_LINEAR_OFFSET: u32 = 0x90000;
pub const W3DVERTMAT_STAGE0_MAPPING_STEP_LINEAR_OFFSET: u32 = 0xa0000;
pub const W3DVERTMAT_STAGE0_MAPPING_UV: u32 = 0;
pub const W3DVERTMAT_STAGE0_MAPPING_WS_CLASSIC_ENV: u32 = 0xc0000;
pub const W3DVERTMAT_STAGE0_MAPPING_WS_ENVIRONMENT: u32 = 0xd0000;
pub const W3DVERTMAT_STAGE0_MAPPING_ZIGZAG_LINEAR_OFFSET: u32 = 0xb0000;
pub const W3DVERTMAT_STAGE1_MAPPING_BUMPENV: u32 = 0x1200;
pub const W3DVERTMAT_STAGE1_MAPPING_CHEAP_ENVIRONMENT: u32 = 0x200;
pub const W3DVERTMAT_STAGE1_MAPPING_EDGE: u32 = 0x1100;
pub const W3DVERTMAT_STAGE1_MAPPING_ENVIRONMENT: u32 = 0x100;
pub const W3DVERTMAT_STAGE1_MAPPING_GRID: u32 = 0x700;
pub const W3DVERTMAT_STAGE1_MAPPING_GRID_CLASSIC_ENV: u32 = 0xe00;
pub const W3DVERTMAT_STAGE1_MAPPING_GRID_ENVIRONMENT: u32 = 0xf00;
pub const W3DVERTMAT_STAGE1_MAPPING_GRID_WS_CLASSIC_ENV: u32 = 0x1300;
pub const W3DVERTMAT_STAGE1_MAPPING_GRID_WS_ENVIRONMENT: u32 = 0x1400;
pub const W3DVERTMAT_STAGE1_MAPPING_LINEAR_OFFSET: u32 = 0x400;
pub const W3DVERTMAT_STAGE1_MAPPING_MASK: u32 = 0xff00;
pub const W3DVERTMAT_STAGE1_MAPPING_RANDOM: u32 = 0x1000;
pub const W3DVERTMAT_STAGE1_MAPPING_ROTATE: u32 = 0x800;
pub const W3DVERTMAT_STAGE1_MAPPING_SCALE: u32 = 0x600;
pub const W3DVERTMAT_STAGE1_MAPPING_SCREEN: u32 = 0x300;
pub const W3DVERTMAT_STAGE1_MAPPING_SILHOUETTE: u32 = 0x500;
pub const W3DVERTMAT_STAGE1_MAPPING_SINE_LINEAR_OFFSET: u32 = 0x900;
pub const W3DVERTMAT_STAGE1_MAPPING_STEP_LINEAR_OFFSET: u32 = 0xa00;
pub const W3DVERTMAT_STAGE1_MAPPING_UV: u32 = 0;
pub const W3DVERTMAT_STAGE1_MAPPING_WS_CLASSIC_ENV: u32 = 0xc00;
pub const W3DVERTMAT_STAGE1_MAPPING_WS_ENVIRONMENT: u32 = 0xd00;
pub const W3DVERTMAT_STAGE1_MAPPING_ZIGZAG_LINEAR_OFFSET: u32 = 0xb00;
pub const W3DVERTMAT_USE_DEPTH_CUE: u32 = 1;
pub const W3D_BOX_ATTRIBUTE_ALIGNED: u32 = 2;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_CAMERA: u32 = 0x80;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_MASK: u32 = 0xff0;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_PHYSICAL: u32 = 0x10;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_PROJECTILE: u32 = 0x20;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_SHIFT: u32 = 4;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_VEHICLE: u32 = 0x100;
pub const W3D_BOX_ATTRIBUTE_COLLISION_TYPE_VIS: u32 = 0x40;
pub const W3D_BOX_ATTRIBUTE_ORIENTED: u32 = 1;
pub const W3D_BOX_CURRENT_VERSION: u32 = 0x10000;
pub const W3D_CHUNK_AABTREE: u32 = 0x90;
pub const W3D_CHUNK_AABTREE_HEADER: u32 = 0x91;
pub const W3D_CHUNK_AABTREE_NODES: u32 = 0x93;
pub const W3D_CHUNK_AABTREE_POLYINDICES: u32 = 0x92;
pub const W3D_CHUNK_AGGREGATE: u32 = 0x600;
pub const W3D_CHUNK_AGGREGATE_CLASS_INFO: u32 = 0x604;
pub const W3D_CHUNK_AGGREGATE_HEADER: u32 = 0x601;
pub const W3D_CHUNK_AGGREGATE_INFO: u32 = 0x602;
pub const W3D_CHUNK_ANIMATION: u32 = 0x200;
pub const W3D_CHUNK_ANIMATION_CHANNEL: u32 = 0x202;
pub const W3D_CHUNK_ANIMATION_HEADER: u32 = 0x201;
pub const W3D_CHUNK_BIT_CHANNEL: u32 = 0x203;
pub const W3D_CHUNK_BOX: u32 = 0x740;
pub const W3D_CHUNK_COLLECTION: u32 = 0x420;
pub const W3D_CHUNK_COLLECTION_HEADER: u32 = 0x421;
pub const W3D_CHUNK_COLLECTION_OBJ_NAME: u32 = 0x422;
pub const W3D_CHUNK_COLLISION_NODE: u32 = 0x303;
pub const W3D_CHUNK_COMPRESSED_ANIMATION: u32 = 0x280;
pub const W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL: u32 = 0x282;
pub const W3D_CHUNK_COMPRESSED_ANIMATION_HEADER: u32 = 0x281;
pub const W3D_CHUNK_COMPRESSED_BIT_CHANNEL: u32 = 0x283;
pub const W3D_CHUNK_DAMAGE: u32 = 0xf;
pub const W3D_CHUNK_DAMAGE_COLORS: u32 = 0x12;
pub const W3D_CHUNK_DAMAGE_HEADER: u32 = 0x10;
pub const W3D_CHUNK_DAMAGE_MATERIALS: u32 = 0x13;
pub const W3D_CHUNK_DAMAGE_VERTICES: u32 = 0x11;
pub const W3D_CHUNK_DAZZLE: u32 = 0x900;
pub const W3D_CHUNK_DAZZLE_NAME: u32 = 0x901;
pub const W3D_CHUNK_DAZZLE_TYPENAME: u32 = 0x902;
pub const W3D_CHUNK_DCG: u32 = 0x3b;
pub const W3D_CHUNK_DEFORM: u32 = 0x58;
pub const W3D_CHUNK_DEFORM_DATA: u32 = 0x5b;
pub const W3D_CHUNK_DEFORM_KEYFRAME: u32 = 0x5a;
pub const W3D_CHUNK_DEFORM_SET: u32 = 0x59;
pub const W3D_CHUNK_DIG: u32 = 0x3c;
pub const W3D_CHUNK_EMITTER: u32 = 0x500;
pub const W3D_CHUNK_EMITTER_BLUR_TIME_KEYFRAMES: u32 = 0x50c;
pub const W3D_CHUNK_EMITTER_EXTRA_INFO: u32 = 0x50d;
pub const W3D_CHUNK_EMITTER_FRAME_KEYFRAMES: u32 = 0x50b;
pub const W3D_CHUNK_EMITTER_HEADER: u32 = 0x501;
pub const W3D_CHUNK_EMITTER_INFO: u32 = 0x503;
pub const W3D_CHUNK_EMITTER_INFOV2: u32 = 0x504;
pub const W3D_CHUNK_EMITTER_LINE_PROPERTIES: u32 = 0x509;
pub const W3D_CHUNK_EMITTER_PROPS: u32 = 0x505;
pub const W3D_CHUNK_EMITTER_ROTATION_KEYFRAMES: u32 = 0x50a;
pub const W3D_CHUNK_EMITTER_USER_DATA: u32 = 0x502;
pub const W3D_CHUNK_FAR_ATTENUATION: u32 = 0x464;
pub const W3D_CHUNK_FXSHADER_IDS: u32 = 0x3f;
pub const W3D_CHUNK_FX_SHADER: u32 = 0x51;
pub const W3D_CHUNK_FX_SHADERS: u32 = 0x50;
pub const W3D_CHUNK_FX_SHADER_CONSTANT: u32 = 0x53;
pub const W3D_CHUNK_FX_SHADER_INFO: u32 = 0x52;
pub const W3D_CHUNK_HIERARCHY: u32 = 0x100;
pub const W3D_CHUNK_HIERARCHY_HEADER: u32 = 0x101;
pub const W3D_CHUNK_HLOD: u32 = 0x700;
pub const W3D_CHUNK_HLOD_AGGREGATE_ARRAY: u32 = 0x705;
pub const W3D_CHUNK_HLOD_HEADER: u32 = 0x701;
pub const W3D_CHUNK_HLOD_LOD_ARRAY: u32 = 0x702;
pub const W3D_CHUNK_HLOD_PROXY_ARRAY: u32 = 0x706;
pub const W3D_CHUNK_HLOD_SUB_OBJECT: u32 = 0x704;
pub const W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER: u32 = 0x703;
pub const W3D_CHUNK_HMODEL: u32 = 0x300;
pub const W3D_CHUNK_HMODEL_HEADER: u32 = 0x301;
pub const W3D_CHUNK_LIGHT: u32 = 0x460;
pub const W3D_CHUNK_LIGHTSCAPE: u32 = 0x800;
pub const W3D_CHUNK_LIGHTSCAPE_LIGHT: u32 = 0x801;
pub const W3D_CHUNK_LIGHT_INFO: u32 = 0x461;
pub const W3D_CHUNK_LIGHT_TRANSFORM: u32 = 0x802;
pub const W3D_CHUNK_LOD: u32 = 0x402;
pub const W3D_CHUNK_LODMODEL: u32 = 0x400;
pub const W3D_CHUNK_LODMODEL_HEADER: u32 = 0x401;
pub const W3D_CHUNK_MAP3_FILENAME: u32 = 0x1a;
pub const W3D_CHUNK_MAP3_INFO: u32 = 0x1b;
pub const W3D_CHUNK_MATERIAL3: u32 = 0x16;
pub const W3D_CHUNK_MATERIAL3_DC_MAP: u32 = 0x19;
pub const W3D_CHUNK_MATERIAL3_DI_MAP: u32 = 0x1c;
pub const W3D_CHUNK_MATERIAL3_INFO: u32 = 0x18;
pub const W3D_CHUNK_MATERIAL3_NAME: u32 = 0x17;
pub const W3D_CHUNK_MATERIAL3_SC_MAP: u32 = 0x1d;
pub const W3D_CHUNK_MATERIAL3_SI_MAP: u32 = 0x1e;
pub const W3D_CHUNK_MATERIALS3: u32 = 0x15;
pub const W3D_CHUNK_MATERIAL_INFO: u32 = 0x28;
pub const W3D_CHUNK_MATERIAL_PASS: u32 = 0x38;
pub const W3D_CHUNK_MESH: u32 = 0;
pub const W3D_CHUNK_MESH_HEADER: u32 = 1;
pub const W3D_CHUNK_MESH_HEADER3: u32 = 0x1f;
pub const W3D_CHUNK_MESH_USER_TEXT: u32 = 0xc;
pub const W3D_CHUNK_MORPHANIM_CHANNEL: u32 = 0x2c2;
pub const W3D_CHUNK_MORPHANIM_HEADER: u32 = 0x2c1;
pub const W3D_CHUNK_MORPHANIM_KEYDATA: u32 = 0x2c4;
pub const W3D_CHUNK_MORPHANIM_PIVOTCHANNELDATA: u32 = 0x2c5;
pub const W3D_CHUNK_MORPHANIM_POSENAME: u32 = 0x2c3;
pub const W3D_CHUNK_MORPH_ANIMATION: u32 = 0x2c0;
pub const W3D_CHUNK_NEAR_ATTENUATION: u32 = 0x463;
pub const W3D_CHUNK_NODE: u32 = 0x302;
pub const W3D_CHUNK_NULL_OBJECT: u32 = 0x750;
pub const W3D_CHUNK_PER_FACE_TEXCOORD_IDS: u32 = 0x4b;
pub const W3D_CHUNK_PER_TRI_MATERIALS: u32 = 0x21;
pub const W3D_CHUNK_PIVOTS: u32 = 0x102;
pub const W3D_CHUNK_PIVOT_FIXUPS: u32 = 0x103;
pub const W3D_CHUNK_PLACEHOLDER: u32 = 0x423;
pub const W3D_CHUNK_POINTS: u32 = 0x440;
pub const W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS: u32 = 0x25;
pub const W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_TEXTURE: u32 = 0x26;
pub const W3D_CHUNK_PRELIT_UNLIT: u32 = 0x23;
pub const W3D_CHUNK_PRELIT_VERTEX: u32 = 0x24;
pub const W3D_CHUNK_PS2_SHADERS: u32 = 0x80;
pub const W3D_CHUNK_RING: u32 = 0x742;
pub const W3D_CHUNK_SCG: u32 = 0x3e;
pub const W3D_CHUNK_SHADERS: u32 = 0x29;
pub const W3D_CHUNK_SHADER_IDS: u32 = 0x3a;
pub const W3D_CHUNK_SHDMESH: u32 = 0xb00;
pub const W3D_CHUNK_SHDMESH_HEADER: u32 = 0xb02;
pub const W3D_CHUNK_SHDMESH_NAME: u32 = 0xb01;
pub const W3D_CHUNK_SHDMESH_USER_TEXT: u32 = 0xb03;
pub const W3D_CHUNK_SHDSUBMESH: u32 = 0xb20;
pub const W3D_CHUNK_SHDSUBMESH_HEADER: u32 = 0xb21;
pub const W3D_CHUNK_SHDSUBMESH_SHADER: u32 = 0xb40;
pub const W3D_CHUNK_SHDSUBMESH_SHADER_CLASSID: u32 = 0xb41;
pub const W3D_CHUNK_SHDSUBMESH_SHADER_DEF: u32 = 0xb42;
pub const W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_S: u32 = 0xb49;
pub const W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_SxT: u32 = 0xb4b;
pub const W3D_CHUNK_SHDSUBMESH_TANGENT_BASIS_T: u32 = 0xb4a;
pub const W3D_CHUNK_SHDSUBMESH_TRIANGLES: u32 = 0xb45;
pub const W3D_CHUNK_SHDSUBMESH_UV0: u32 = 0xb47;
pub const W3D_CHUNK_SHDSUBMESH_UV1: u32 = 0xb48;
pub const W3D_CHUNK_SHDSUBMESH_VERTEX_COLOR: u32 = 0xb4c;
pub const W3D_CHUNK_SHDSUBMESH_VERTEX_INFLUENCES: u32 = 0xb4d;
pub const W3D_CHUNK_SHDSUBMESH_VERTEX_NORMALS: u32 = 0xb44;
pub const W3D_CHUNK_SHDSUBMESH_VERTEX_SHADE_INDICES: u32 = 0xb46;
pub const W3D_CHUNK_SHDSUBMESH_VERTICES: u32 = 0xb43;
pub const W3D_CHUNK_SKIN_NODE: u32 = 0x304;
pub const W3D_CHUNK_SOUNDROBJ: u32 = 0xa00;
pub const W3D_CHUNK_SOUNDROBJ_DEFINITION: u32 = 0xa02;
pub const W3D_CHUNK_SOUNDROBJ_HEADER: u32 = 0xa01;
pub const W3D_CHUNK_SPHERE: u32 = 0x741;
pub const W3D_CHUNK_SPOT_LIGHT_INFO: u32 = 0x462;
pub const W3D_CHUNK_STAGE_TEXCOORDS: u32 = 0x4a;
pub const W3D_CHUNK_SURRENDER_NORMALS: u32 = 4;
pub const W3D_CHUNK_TEXCOORDS: u32 = 5;
pub const W3D_CHUNK_TEXTURE: u32 = 0x31;
pub const W3D_CHUNK_TEXTURES: u32 = 0x30;
pub const W3D_CHUNK_TEXTURE_IDS: u32 = 0x49;
pub const W3D_CHUNK_TEXTURE_INFO: u32 = 0x33;
pub const W3D_CHUNK_TEXTURE_NAME: u32 = 0x32;
pub const W3D_CHUNK_TEXTURE_REPLACER_INFO: u32 = 0x603;
pub const W3D_CHUNK_TEXTURE_STAGE: u32 = 0x48;
pub const W3D_CHUNK_TRANSFORM_NODE: u32 = 0x424;
pub const W3D_CHUNK_TRIANGLES: u32 = 0x20;
pub const W3D_CHUNK_VERTEX_BINORMALS: u32 = 0x61;
pub const W3D_CHUNK_VERTEX_COLORS: u32 = 0xd;
pub const W3D_CHUNK_VERTEX_INFLUENCES: u32 = 0xe;
pub const W3D_CHUNK_VERTEX_MAPPER_ARGS0: u32 = 0x2e;
pub const W3D_CHUNK_VERTEX_MAPPER_ARGS1: u32 = 0x2f;
pub const W3D_CHUNK_VERTEX_MATERIAL: u32 = 0x2b;
pub const W3D_CHUNK_VERTEX_MATERIALS: u32 = 0x2a;
pub const W3D_CHUNK_VERTEX_MATERIAL_IDS: u32 = 0x39;
pub const W3D_CHUNK_VERTEX_MATERIAL_INFO: u32 = 0x2d;
pub const W3D_CHUNK_VERTEX_MATERIAL_NAME: u32 = 0x2c;
pub const W3D_CHUNK_VERTEX_NORMALS: u32 = 3;
pub const W3D_CHUNK_VERTEX_SHADE_INDICES: u32 = 0x22;
pub const W3D_CHUNK_VERTEX_TANGENTS: u32 = 0x60;
pub const W3D_CHUNK_VERTICES: u32 = 2;
pub const W3D_CURRENT_AGGREGATE_VERSION: u32 = 0x10003;
pub const W3D_CURRENT_COLLECTION_VERSION: u32 = 0x40002;
pub const W3D_CURRENT_COMPRESSED_HANIM_VERSION: u32 = 1;
pub const W3D_CURRENT_EMITTER_VERSION: u32 = 0x20000;
pub const W3D_CURRENT_HANIM_VERSION: u32 = 0x40001;
pub const W3D_CURRENT_HLOD_VERSION: u32 = 0x10000;
pub const W3D_CURRENT_HMODEL_VERSION: u32 = 0x40002;
pub const W3D_CURRENT_HTREE_VERSION: u32 = 0x40001;
pub const W3D_CURRENT_LIGHT_VERSION: u32 = 0x10000;
pub const W3D_CURRENT_MESH_VERSION: u32 = 0x40002;
pub const W3D_CURRENT_MORPH_HANIM_VERSION: u32 = 1;
pub const W3D_CURRENT_PLACEHOLDER_VERSION: u32 = 0x10000;
pub const W3D_CURRENT_SHDMESH_VERSION: u32 = 0x10000;
pub const W3D_CURRENT_SOUNDROBJ_VERSION: u32 = 0x10000;
pub const W3D_CURRENT_TRANSFORM_VERSION: u32 = 0x10000;
pub const W3D_DEFORM_SET_MANUAL_DEFORM: u32 = 1;
pub const W3D_ELINE_DEFAULT_BITS: u32 = 1;
pub const W3D_ELINE_DISABLE_SORTING: u32 = 4;
pub const W3D_ELINE_END_CAPS: u32 = 8;
pub const W3D_ELINE_FREEZE_RANDOM: u32 = 2;
pub const W3D_ELINE_MERGE_INTERSECTIONS: u32 = 1;
pub const W3D_ELINE_TEXTURE_MAP_MODE_MASK: u32 = 0xff000000;
pub const W3D_ELINE_TEXTURE_MAP_MODE_OFFSET: u32 = 0x18;
pub const W3D_ELINE_TILED_TEXTURE_MAP: u32 = 2;
pub const W3D_ELINE_UNIFORM_LENGTH_TEXTURE_MAP: u32 = 1;
pub const W3D_ELINE_UNIFORM_WIDTH_TEXTURE_MAP: u32 = 0;
pub const W3D_EMITTER_FRAME_MODE_16x16: u32 = 4;
pub const W3D_EMITTER_FRAME_MODE_1x1: u32 = 0;
pub const W3D_EMITTER_FRAME_MODE_2x2: u32 = 1;
pub const W3D_EMITTER_FRAME_MODE_4x4: u32 = 2;
pub const W3D_EMITTER_FRAME_MODE_8x8: u32 = 3;
pub const W3D_EMITTER_RENDER_MODE_LINE: u32 = 2;
pub const W3D_EMITTER_RENDER_MODE_LINEGRP_PRISM: u32 = 4;
pub const W3D_EMITTER_RENDER_MODE_LINEGRP_TETRA: u32 = 3;
pub const W3D_EMITTER_RENDER_MODE_QUAD_PARTICLES: u32 = 1;
pub const W3D_EMITTER_RENDER_MODE_TRI_PARTICLES: u32 = 0;
pub const W3D_FACE_CHANNEL_FACE: u32 = 1;
pub const W3D_LIGHT_ATTRIBUTE_CAST_SHADOWS: u32 = 0x100;
pub const W3D_LIGHT_ATTRIBUTE_DIRECTIONAL: u32 = 2;
pub const W3D_LIGHT_ATTRIBUTE_POINT: u32 = 1;
pub const W3D_LIGHT_ATTRIBUTE_SPOT: u32 = 3;
pub const W3D_LIGHT_ATTRIBUTE_TYPE_MASK: u32 = 0xff;
pub const W3D_MESH_FLAG_ALIGNED: u32 = 8;
pub const W3D_MESH_FLAG_CAST_SHADOW: u32 = 0x8000;
pub const W3D_MESH_FLAG_COLLISION_BOX: u32 = 1;
pub const W3D_MESH_FLAG_COLLISION_TYPE_CAMERA: u32 = 0x80;
pub const W3D_MESH_FLAG_COLLISION_TYPE_MASK: u32 = 0xff0;
pub const W3D_MESH_FLAG_COLLISION_TYPE_PHYSICAL: u32 = 0x10;
pub const W3D_MESH_FLAG_COLLISION_TYPE_PROJECTILE: u32 = 0x20;
pub const W3D_MESH_FLAG_COLLISION_TYPE_SHIFT: u32 = 4;
pub const W3D_MESH_FLAG_COLLISION_TYPE_VEHICLE: u32 = 0x100;
pub const W3D_MESH_FLAG_COLLISION_TYPE_VIS: u32 = 0x40;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_AABOX: u32 = 0x40000;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ALIGNED: u32 = 0x10000;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ORIENTED: u32 = 0x60000;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_MASK: u32 = 0xff0000;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_NORMAL: u32 = 0;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_OBBOX: u32 = 0x50000;
pub const W3D_MESH_FLAG_GEOMETRY_TYPE_SKIN: u32 = 0x20000;
pub const W3D_MESH_FLAG_HIDDEN: u32 = 0x1000;
pub const W3D_MESH_FLAG_NONE: u32 = 0;
pub const W3D_MESH_FLAG_NPATCHABLE: u32 = 0x20000000;
pub const W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_PASS: u32 = 0x4000000;
pub const W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_TEXTURE: u32 = 0x8000000;
pub const W3D_MESH_FLAG_PRELIT_MASK: u32 = 0xf000000;
pub const W3D_MESH_FLAG_PRELIT_UNLIT: u32 = 0x1000000;
pub const W3D_MESH_FLAG_PRELIT_VERTEX: u32 = 0x2000000;
pub const W3D_MESH_FLAG_SHADOW: u32 = 4;
pub const W3D_MESH_FLAG_SHATTERABLE: u32 = 0x10000000;
pub const W3D_MESH_FLAG_SKIN: u32 = 2;
pub const W3D_MESH_FLAG_TWO_SIDED: u32 = 0x2000;
pub const W3D_NAME_LEN: u32 = 0x10;
pub const W3D_NULL_OBJECT_CURRENT_VERSION: u32 = 0x10000;
pub const W3D_TIMECODED_BINARY_MOVEMENT_FLAG: u32 = 0x80000000;
pub const W3D_TIMECODED_BIT_MASK: u32 = 0x80000000;
pub const W3D_VERTEX_CHANNEL_BONEID: u32 = 0x10;
pub const W3D_VERTEX_CHANNEL_COLOR: u32 = 8;
pub const W3D_VERTEX_CHANNEL_LOCATION: u32 = 1;
pub const W3D_VERTEX_CHANNEL_NORMAL: u32 = 2;
pub const W3D_VERTEX_CHANNEL_TEXCOORD: u32 = 4;
structure!(QuaternionStruct 16 {
    X: f32 = 0,
    Y: f32 = 4,
    Z: f32 = 8,
    W: f32 = 12,
});
structure!(AlphaVectorStruct 20 {
    angle: QuaternionStruct = 0,
    intensity: f32 = 16,
});
structure!(W3dAdaptiveDeltaAnimChannelStruct 16 {
    NumFrames: u32 = 0,
    Pivot: u16 = 4,
    VectorLen: u8 = 6,
    Flags: u8 = 7,
    Scale: f32 = 8,
    Data: [u32; 1] = 12,
});
structure!(W3dAggregateHeaderStruct 20 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
});
structure!(W3dAggregateInfoStruct 36 {
    BaseModelName: AsciiString = chars(0, 32),
    SubobjectCount: u32 = 32,
});
structure!(W3dAggregateMiscInfo 20 {
    OriginalClassID: u32 = 0,
    Flags: u32 = 4,
});
structure!(W3dAggregateSubobjectStruct 64 {
    SubobjectName: AsciiString = chars(0, 32),
    BoneName: AsciiString = chars(32, 32),
});
structure!(W3dAnimChannelStruct 16 {
    FirstFrame: u16 = 0,
    LastFrame: u16 = 2,
    VectorLen: u16 = 4,
    Flags: u16 = 6,
    Pivot: u16 = 8,
    Data: [f32; 1] = 12,
});
structure!(W3dAnimHeaderStruct 44 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    HierarchyName: AsciiString = chars(20, 16),
    NumFrames: u32 = 36,
    FrameRate: u32 = 40,
});
structure!(W3dBitChannelStruct 10 {
    FirstFrame: u16 = 0,
    LastFrame: u16 = 2,
    Flags: u16 = 4,
    Pivot: u16 = 6,
    DefaultVal: u8 = 8,
    Data: [u8; 1] = 9,
});
structure!(W3dRGBStruct 4 {
    R: u8 = 0,
    G: u8 = 1,
    B: u8 = 2,
});
structure!(W3dVectorStruct 12 {
    X: f32 = 0,
    Y: f32 = 4,
    Z: f32 = 8,
});
structure!(W3dBoxStruct 68 {
    Version: u32 = 0,
    Attributes: u32 = 4,
    Name: AsciiString = chars(8, 32),
    Color: W3dRGBStruct = 40,
    Center: W3dVectorStruct = 44,
    Extent: W3dVectorStruct = 56,
});
structure!(W3dCollectionHeaderStruct 32 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    RenderObjectCount: u32 = 20,
});
structure!(W3dCompressedAnimHeaderStruct 44 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    HierarchyName: AsciiString = chars(20, 16),
    NumFrames: u32 = 36,
    FrameRate: u16 = 40,
    Flavor: u16 = 42,
});
structure!(W3dEmitterBlurTimeHeaderStruct 12 {
    KeyframeCount: u32 = 0,
    Random: f32 = 4,
});
structure!(W3dEmitterBlurTimeKeyframeStruct 8 {
    Time: f32 = 0,
    BlurTime: f32 = 4,
});
structure!(W3dRGBAStruct 4 {
    R: u8 = 0,
    G: u8 = 1,
    B: u8 = 2,
    A: u8 = 3,
});
structure!(W3dEmitterColorKeyframeStruct 8 {
    Time: f32 = 0,
    Color: W3dRGBAStruct = 4,
});
structure!(W3dEmitterExtraInfoStruct 40 {
    FutureStartTime: f32 = 0,
});
structure!(W3dEmitterFrameHeaderStruct 16 {
    KeyframeCount: u32 = 0,
    Random: f32 = 4,
});
structure!(W3dEmitterFrameKeyframeStruct 8 {
    Time: f32 = 0,
    Frame: f32 = 4,
});
structure!(W3dEmitterHeaderStruct 20 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
});
structure!(W3dEmitterInfoStruct 332 {
    TextureFilename: AsciiString = chars(0, 260),
    StartSize: f32 = 260,
    EndSize: f32 = 264,
    Lifetime: f32 = 268,
    EmissionRate: f32 = 272,
    MaxEmissions: f32 = 276,
    VelocityRandom: f32 = 280,
    PositionRandom: f32 = 284,
    FadeTime: f32 = 288,
    Gravity: f32 = 292,
    Elasticity: f32 = 296,
    Velocity: W3dVectorStruct = 300,
    Acceleration: W3dVectorStruct = 312,
    StartColor: W3dRGBAStruct = 324,
    EndColor: W3dRGBAStruct = 328,
});
structure!(W3dVolumeRandomizerStruct 32 {
    ClassID: u32 = 0,
    Value1: f32 = 4,
    Value2: f32 = 8,
    Value3: f32 = 12,
});
structure!(W3dShaderStruct 16 {
    DepthCompare: u8 = 0,
    DepthMask: u8 = 1,
    ColorMask: u8 = 2,
    DestBlend: u8 = 3,
    FogFunc: u8 = 4,
    PriGradient: u8 = 5,
    SecGradient: u8 = 6,
    SrcBlend: u8 = 7,
    Texturing: u8 = 8,
    DetailColorFunc: u8 = 9,
    DetailAlphaFunc: u8 = 10,
    ShaderPreset: u8 = 11,
    AlphaTest: u8 = 12,
    PostDetailColorFunc: u8 = 13,
    PostDetailAlphaFunc: u8 = 14,
});
structure!(W3dEmitterInfoStructV2 124 {
    BurstSize: u32 = 0,
    CreationVolume: W3dVolumeRandomizerStruct = 4,
    VelRandom: W3dVolumeRandomizerStruct = 36,
    OutwardVel: f32 = 68,
    VelInherit: f32 = 72,
    Shader: W3dShaderStruct = 76,
    RenderMode: u32 = 92,
    FrameMode: u32 = 96,
});
structure!(W3dEmitterLinePropertiesStruct 64 {
    Flags: u32 = 0,
    SubdivisionLevel: u32 = 4,
    NoiseAmplitude: f32 = 8,
    MergeAbortFactor: f32 = 12,
    TextureTileFactor: f32 = 16,
    UPerSec: f32 = 20,
    VPerSec: f32 = 24,
});
structure!(W3dEmitterOpacityKeyframeStruct 8 {
    Time: f32 = 0,
    Opacity: f32 = 4,
});
structure!(W3dEmitterPropertyStruct 40 {
    ColorKeyframes: u32 = 0,
    OpacityKeyframes: u32 = 4,
    SizeKeyframes: u32 = 8,
    ColorRandom: W3dRGBAStruct = 12,
    OpacityRandom: f32 = 16,
    SizeRandom: f32 = 20,
});
structure!(W3dEmitterRotationHeaderStruct 16 {
    KeyframeCount: u32 = 0,
    Random: f32 = 4,
    OrientationRandom: f32 = 8,
});
structure!(W3dEmitterRotationKeyframeStruct 8 {
    Time: f32 = 0,
    Rotation: f32 = 4,
});
structure!(W3dEmitterSizeKeyframeStruct 8 {
    Time: f32 = 0,
    Size: f32 = 4,
});
structure!(W3dEmitterUserInfoStruct 12 {
    Type: u32 = 0,
    SizeofStringParam: u32 = 4,
    StringParam: AsciiString = chars(8, 1),
});
structure!(W3dHLodArrayHeaderStruct 8 {
    ModelCount: u32 = 0,
    MaxScreenSize: f32 = 4,
});
structure!(W3dHLodHeaderStruct 40 {
    Version: u32 = 0,
    LodCount: u32 = 4,
    Name: AsciiString = chars(8, 16),
    HierarchyName: AsciiString = chars(24, 16),
});
structure!(W3dHLodSubObjectStruct 36 {
    BoneIndex: u32 = 0,
    Name: AsciiString = chars(4, 32),
});
structure!(W3dHModelHeaderStruct 40 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    HierarchyName: AsciiString = chars(20, 16),
    NumConnections: u16 = 36,
});
structure!(W3dHModelNodeStruct 18 {
    RenderObjName: AsciiString = chars(0, 16),
    PivotIdx: u16 = 16,
});
structure!(W3dHierarchyStruct 36 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    NumPivots: u32 = 20,
    Center: W3dVectorStruct = 24,
});
structure!(W3dLODModelHeaderStruct 24 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    NumLODs: u16 = 20,
});
structure!(W3dLODStruct 40 {
    RenderObjName: AsciiString = chars(0, 32),
    LODMin: f32 = 32,
    LODMax: f32 = 36,
});
structure!(W3dMap3Struct 8 {
    MappingType: u16 = 0,
    FrameCount: u16 = 2,
    FrameRate: f32 = 4,
});
structure!(W3dMaterial3Struct 44 {
    Attributes: u32 = 0,
    DiffuseColor: W3dRGBStruct = 4,
    SpecularColor: W3dRGBStruct = 8,
    EmissiveCoefficients: W3dRGBStruct = 12,
    AmbientCoefficients: W3dRGBStruct = 16,
    DiffuseCoefficients: W3dRGBStruct = 20,
    SpecularCoefficients: W3dRGBStruct = 24,
    Shininess: f32 = 28,
    Opacity: f32 = 32,
    Translucency: f32 = 36,
    FogCoeff: f32 = 40,
});
structure!(W3dMaterialInfoStruct 16 {
    PassCount: u32 = 0,
    VertexMaterialCount: u32 = 4,
    ShaderCount: u32 = 8,
    TextureCount: u32 = 12,
});
structure!(W3dMeshAABTreeHeader 32 {
    NodeCount: u32 = 0,
    PolyCount: u32 = 4,
});
structure!(W3dMeshAABTreeNode 32 {
    Min: W3dVectorStruct = 0,
    Max: W3dVectorStruct = 12,
    FrontOrPoly0: u32 = 24,
    BackOrPolyCount: u32 = 28,
});
structure!(W3dMeshHeader3Struct 116 {
    Version: u32 = 0,
    Attributes: u32 = 4,
    MeshName: AsciiString = chars(8, 16),
    ContainerName: AsciiString = chars(24, 16),
    NumTris: u32 = 40,
    NumVertices: u32 = 44,
    NumMaterials: u32 = 48,
    NumDamageStages: u32 = 52,
    SortLevel: i32 = 56,
    PrelitVersion: u32 = 60,
    VertexChannels: u32 = 68,
    FaceChannels: u32 = 72,
    Min: W3dVectorStruct = 76,
    Max: W3dVectorStruct = 88,
    SphCenter: W3dVectorStruct = 100,
    SphRadius: f32 = 112,
});
structure!(W3dMorphAnimHeaderStruct 48 {
    Version: u32 = 0,
    Name: AsciiString = chars(4, 16),
    HierarchyName: AsciiString = chars(20, 16),
    FrameCount: u32 = 36,
    FrameRate: f32 = 40,
    ChannelCount: u32 = 44,
});
structure!(W3dMorphAnimKeyStruct 8 {
    MorphFrame: u32 = 0,
    PoseFrame: u32 = 4,
});
structure!(W3dNullObjectStruct 48 {
    Version: u32 = 0,
    Attributes: u32 = 4,
    Name: AsciiString = chars(16, 32),
});
structure!(W3dQuaternionStruct 16 {
    Q: [f32; 4] = 0,
});
structure!(W3dPivotStruct 60 {
    Name: AsciiString = chars(0, 16),
    ParentIdx: u32 = 16,
    Translation: W3dVectorStruct = 20,
    EulerAngles: W3dVectorStruct = 32,
    Rotation: W3dQuaternionStruct = 44,
});
structure!(W3dPlaceholderStruct 56 {
    version: u32 = 0,
    transform: [f32; 12] = 4,
    name_len: u32 = 52,
});
structure!(Vector2Struct 8 {
    X: f32 = 0,
    Y: f32 = 4,
});
structure!(W3dRingStruct 168 {
    Version: u32 = 0,
    Attributes: u32 = 4,
    Name: AsciiString = chars(8, 32),
    Center: W3dVectorStruct = 40,
    Extent: W3dVectorStruct = 52,
    AnimDuration: f32 = 64,
    DefaultColor: W3dVectorStruct = 68,
    DefaultAlpha: f32 = 80,
    DefaultInnerScale: Vector2Struct = 84,
    DefaultOuterScale: Vector2Struct = 92,
    InnerExtent: Vector2Struct = 100,
    OuterExtent: Vector2Struct = 108,
    TextureName: AsciiString = chars(116, 32),
    Shader: W3dShaderStruct = 148,
    TextureTileCount: i32 = 164,
});
structure!(W3dSphereStruct 164 {
    Version: u32 = 0,
    Attributes: u32 = 4,
    Name: AsciiString = chars(8, 32),
    Center: W3dVectorStruct = 40,
    Extent: W3dVectorStruct = 52,
    AnimDuration: f32 = 64,
    DefaultColor: W3dVectorStruct = 68,
    DefaultAlpha: f32 = 80,
    DefaultScale: W3dVectorStruct = 84,
    DefaultVector: AlphaVectorStruct = 96,
    TextureName: AsciiString = chars(116, 32),
    Shader: W3dShaderStruct = 148,
});
structure!(W3dTexCoordStruct 8 {
    U: f32 = 0,
    V: f32 = 4,
});
structure!(W3dTextureInfoStruct 12 {
    Attributes: u16 = 0,
    AnimType: u16 = 2,
    FrameCount: u32 = 4,
    FrameRate: f32 = 8,
});
structure!(W3dTextureReplacerHeaderStruct 4 {
    ReplacedTexturesCount: u32 = 0,
});
structure!(W3dTimeCodedAnimChannelStruct 12 {
    NumTimeCodes: u32 = 0,
    Pivot: u16 = 4,
    VectorLen: u8 = 6,
    Flags: u8 = 7,
    Data: [u32; 1] = 8,
});
structure!(W3dTimeCodedBitChannelStruct 12 {
    NumTimeCodes: u32 = 0,
    Pivot: u16 = 4,
    Flags: u8 = 6,
    DefaultVal: u8 = 7,
    Data: [u32; 1] = 8,
});
structure!(W3dTriStruct 32 {
    Vindex: [u32; 3] = 0,
    Attributes: u32 = 12,
    Normal: W3dVectorStruct = 16,
    Dist: f32 = 28,
});
structure!(W3dVertInfStruct 8 {
    BoneIdx: u16 = 0,
});
structure!(W3dVertexMaterialStruct 32 {
    Attributes: u32 = 0,
    Ambient: W3dRGBStruct = 4,
    Diffuse: W3dRGBStruct = 8,
    Specular: W3dRGBStruct = 12,
    Emissive: W3dRGBStruct = 16,
    Shininess: f32 = 20,
    Opacity: f32 = 24,
    Translucency: f32 = 28,
});
