/*
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 *
 * Changes by Ian Lance Taylor, Bruce D. Evans, Steven G. Kargl and the FreeBSD Project,
 * Copyright 1992-2018 The FreeBSD Project, all rights reserved. Its conditions are in NOTICES.md.
 *
 * __ldexp_expf, __ldexp_exp, __frexp_expf and __frexp_exp:
 * Copyright (c) 2011 David Schultz <das@FreeBSD.ORG>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE AUTHOR AND CONTRIBUTORS ``AS IS'' AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED.  IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
 * OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
 * HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
 * LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
 * OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
 * SUCH DAMAGE.
 */

// Translated to TypeScript and changed by tools/gamemath.ts: github.com/TheSuperHackers/GameMath. Do not edit by hand.

const fround = Math.fround
const F64 = new Float64Array(1)
const F32 = new Float32Array(F64.buffer)
const U32 = new Uint32Array(F64.buffer)

/** Conversion of a float to an int as the processor does it: cut off, and the smallest int for what does not fit. */
const toInt = (x: number): number => (x > -2147483649 && x < 2147483648 ? x | 0 : -2147483648)

const pio2_hi = fround(1.5707963)
const pio2_lo = fround(7.5497894e-8)
const huge = fround(1e+30)
const one = 1
const pS0 = fround(0.16666667)
const pS1 = (-fround(0.32556581))
const pS2 = fround(0.20121253)
const pS3 = (-fround(0.040055536))
const pS4 = fround(0.000791535)
const pS5 = fround(0.00003479331)
const qS1 = (-fround(2.403395))
const qS2 = fround(2.0209458)
const qS3 = (-fround(0.688284))
const qS4 = fround(0.077038154)
const pio4_hi = fround(0.7853982)
const pi = fround(3.1415925)
const atanhi = new Float32Array([fround(0.4636476), fround(0.7853981), fround(0.9827937), fround(1.5707963)])
const atanlo = new Float32Array([fround(5.0121582e-9), fround(3.7748947e-8), fround(3.4473217e-8), fround(7.5497894e-8)])
const aT = new Float32Array([fround(0.33333334), (-fround(0.2)), fround(0.14285715), (-fround(0.111111104)), fround(0.09090887), (-fround(0.07691876)), fround(0.06661073), (-fround(0.058335703)), fround(0.04976878), (-fround(0.03653157)), fround(0.01628582)])
const pi_1 = fround(3.1415927)
const tiny = fround(1e-30)
const pi_o_2 = fround(1.5707964)
const pi_o_4 = fround(0.7853982)
const zero = 0
const pi_lo = (-fround(8.742278e-8))
const half = 0.5
const thrd = fround(0.33333334)
const qrtr = 0.25
const ivln2_h = fround(1.442688)
const ivln2_l = fround(0.0000070526075)
const ivln2 = fround(1.442695)
const two24 = 16777216
const bp = new Float32Array([1, 1.5])
const L1 = fround(0.6)
const L2 = fround(0.42857143)
const L3 = fround(0.33333334)
const L4 = fround(0.27272812)
const L5 = fround(0.23066075)
const L6 = fround(0.20697501)
const cp_h = fround(0.96191406)
const cp_l = (-fround(0.000117368574))
const cp = fround(0.9617967)
const dp_l = new Float32Array([0, fround(0.0000015632208)])
const dp_h = new Float32Array([0, fround(0.58496094)])
const ovt = fround(4.2995666e-8)
const lg2_h = fround(0.69314575)
const lg2 = fround(0.6931472)
const lg2_l = fround(0.0000014286065)
const P1 = fround(0.16666667)
const P2 = (-fround(0.0027777778))
const P3 = fround(0.00006613756)
const P4 = (-fround(0.0000016533902))
const P5 = fround(4.138137e-8)
const two = 2
const o_threshold = fround(88.72168)
const u_threshold = (-fround(103.972084))
const twom100 = fround(7.888609e-31)
const ln2HI = new Float32Array([fround(0.6931381), (-fround(0.6931381))])
const ln2LO = new Float32Array([fround(0.000009058001), (-fround(0.000009058001))])
const invln2 = fround(1.442695)
const halF = new Float32Array([0.5, (-0.5)])
const two25 = 33554432
const vzero = 0
const ln2_hi = fround(0.6931381)
const ln2_lo = fround(0.000009058001)
const Lg2 = fround(0.40000972)
const Lg4 = fround(0.24279079)
const Lg1 = fround(0.6666666)
const Lg3 = fround(0.28498787)
const log10_2lo = fround(7.903415e-7)
const ivln10lo = (-fround(0.00003168997))
const ivln10hi = fround(0.43432617)
const log10_2hi = fround(0.3010292)
const shuge = fround(1e+37)
const pio2_hi_1 = 1.5707963267948966
const pio2_lo_1 = 6.123233995736766e-17
const huge_1 = 1e+300
const pS0_1 = 0.16666666666666666
const pS1_1 = (-0.3255658186224009)
const pS2_1 = 0.20121253213486293
const pS3_1 = (-0.04005553450067941)
const pS4_1 = 0.0007915349942898145
const pS5_1 = 0.00003479331075960212
const qS1_1 = (-2.403394911734414)
const qS2_1 = 2.0209457602335057
const qS3_1 = (-0.6882839716054533)
const qS4_1 = 0.07703815055590194
const pio4_hi_1 = 0.7853981633974483
const pi_2 = 3.141592653589793
const o_threshold_1 = 709.782712893384
const u_threshold_1 = (-745.1332191019411)
const twom1000 = 9.332636185032189e-302
const ln2HI_1 = new Float64Array([0.6931471803691238, (-0.6931471803691238)])
const ln2LO_1 = new Float64Array([1.9082149292705877e-10, (-1.9082149292705877e-10)])
const invln2_1 = 1.4426950408889634
const halF_1 = new Float64Array([0.5, (-0.5)])
const P1_1 = 0.16666666666666602
const P2_1 = (-0.0027777777777015593)
const P3_1 = 0.00006613756321437934
const P4_1 = (-0.0000016533902205465252)
const P5_1 = 4.1381367970572385e-8
const two54 = 18014398509481984
const ln2_hi_1 = 0.6931471803691238
const ln2_lo_1 = 1.9082149292705877e-10
const Lg2_1 = 0.3999999999940942
const Lg4_1 = 0.22222198432149784
const Lg6 = 0.15313837699209373
const Lg1_1 = 0.6666666666666735
const Lg3_1 = 0.2857142874366239
const Lg5 = 0.1818357216161805
const Lg7 = 0.14798198605116586
const ivln10hi_1 = 0.4342944818781689
const log10_2hi_1 = 0.30102999566361177
const log10_2lo_1 = 3.694239077158931e-13
const ivln10lo_1 = 2.5082946711645275e-11
const shuge_1 = 1e+307
const tiny_1 = 1e-300
const S2 = fround(0.008333379)
const S3 = (-fround(0.00019853073))
const S4 = fround(0.0000028326756)
const S1 = (-fround(0.16666667))
const pio2_1 = fround(1.5707855)
const pio2_1t = fround(0.000010804334)
const pio2_2 = fround(0.000010804273)
const pio2_2t = fround(6.0771e-11)
const invpio2 = fround(0.6366198)
const npio2_hw = new Int32Array([1070141184, 1078529792, 1083624192, 1086918400, 1090212608, 1092012800, 1093659904, 1095307008, 1096954112, 1098601216, 1099577856, 1100401408, 1101224960, 1102048512, 1102872064, 1103695616, 1104519168, 1105342720, 1106166272, 1106989824, 1107554816, 1107966464, 1108378368, 1108790016, 1109201920, 1109613568, 1110025472, 1110437120, 1110849024, 1111260672, 1111672576, 1112084224])
const pio2_3 = fround(6.0770944e-11)
const pio2_3t = fround(6.123234e-17)
const two8 = 256
const C1 = fround(0.041666646)
const C2 = (-fround(0.0013887311))
const C3 = fround(0.000024432544)
const pio4 = fround(0.7853981)
const pio4lo = fround(3.7748947e-8)
const T = new Float32Array([fround(0.33333334), fround(0.13333334), fround(0.053968254), fround(0.021869488), fround(0.00886324), fround(0.003592079), fround(0.0014562095), fround(0.00058804126), fround(0.00024646314), fround(0.000078179444), fround(0.00007140725), (-fround(0.000018558638)), fround(0.000025907306)])
const twom25 = fround(2.9802322e-8)
const Lg2_2 = fround(0.40000972151756287)
const Lg4_2 = fround(0.24279078841209412)
const Lg1_2 = fround(0.6666666269302368)
const Lg3_2 = fround(0.2849878668785095)
const Q1 = (-fround(0.033333335))
const Q2 = fround(0.0015873016)
const Q3 = (-fround(0.000079365076))
const Q4 = fround(0.0000040082177)
const Q5 = (-fround(2.0109921e-7))
const S2_1 = 0.00833333333332249
const S3_1 = (-0.0001984126982985795)
const S4_1 = 0.0000027557313707070068
const S5 = (-2.5050760253406863e-8)
const S6 = 1.58969099521155e-10
const S1_1 = (-0.16666666666666632)
const pio2_1_1 = 1.5707963267341256
const pio2_1t_1 = 6.077100506506192e-11
const invpio2_1 = 0.6366197723675814
const pio2_2_1 = 6.077100506303966e-11
const pio2_2t_1 = 2.0222662487959506e-21
const pio2_3_1 = 2.0222662487111665e-21
const pio2_3t_1 = 8.4784276603689e-32
const C1_1 = 0.0416666666666666
const C2_1 = (-0.001388888888887411)
const C3_1 = 0.00002480158728947673
const C4 = (-2.7557314351390663e-7)
const C5 = 2.087572321298175e-9
const C6 = (-1.1359647557788195e-11)
const xxx = new Float64Array([0.3333333333333341, 0.13333333333320124, 0.05396825397622605, 0.021869488294859542, 0.0088632398235993, 0.0035920791075913124, 0.0014562094543252903, 0.0005880412408202641, 0.0002464631348184699, 0.00007817944429395571, 0.00007140724913826082, (-0.000018558637485527546), 0.00002590730518636337, 1, 0.7853981633974483, 3.061616997868383e-17])
const Q1_1 = (-0.03333333333333313)
const Q2_1 = 0.0015873015872548146
const Q3_1 = (-0.0000793650757867488)
const Q4_1 = 0.000004008217827329362
const Q5_1 = (-2.0109921818362437e-7)
const init_jk = new Int32Array([4, 7, 9])
const ipio2 = new Int32Array([162, 249, 131, 110, 78, 68, 21, 41, 252, 39, 87, 209, 245, 52, 221, 192, 219, 98, 149, 153, 60, 67, 144, 65, 254, 81, 99, 171, 222, 187, 197, 97, 183, 36, 110, 58, 66, 77, 210, 224, 6, 73, 46, 234, 9, 209, 146, 28, 254, 29, 235, 28, 177, 41, 167, 62, 232, 130, 53, 245, 46, 187, 68, 132, 233, 156, 112, 38, 180, 95, 126, 65, 57, 145, 214, 57, 131, 83, 57, 244, 156, 132, 95, 139, 189, 249, 40, 59, 31, 248, 151, 255, 222, 5, 152, 15, 239, 47, 17, 139, 90, 10, 109, 31, 109, 54, 126, 207, 39, 203, 9, 183, 79, 70, 63, 102, 158, 95, 234, 45, 117, 39, 186, 199, 235, 229, 241, 123, 61, 7, 57, 247, 138, 82, 146, 234, 107, 251, 95, 177, 31, 141, 93, 8, 86, 3, 48, 70, 252, 123, 107, 171, 240, 207, 188, 32, 154, 244, 54, 29, 169, 227, 145, 97, 94, 230, 27, 8, 101, 153, 133, 95, 20, 160, 104, 64, 141, 255, 216, 128, 77, 115, 39, 49, 6, 6, 21, 86, 202, 115, 168, 201, 96, 226, 123, 192, 140, 107])
const twon8 = 0.00390625
const PIo2 = new Float32Array([1.5703125, fround(0.00045776367), fround(0.000025987625), fround(7.543713e-8), fround(6.002665e-11), fround(7.3896445e-13), fround(5.3845817e-15), fround(5.6378513e-18), fround(8.300923e-20), fround(3.2756352e-22), fround(6.3331016e-25)])
const kln2 = fround(162.88959)
const k = (235 >>> 0)
const init_jk_1 = new Int32Array([3, 4, 4, 6])
const ipio2_1 = new Int32Array([10680707, 7228996, 1387004, 2578385, 16069853, 12639074, 9804092, 4427841, 16666979, 11263675, 12935607, 2387514, 4345298, 14681673, 3074569, 13734428, 16653803, 1880361, 10960616, 8533493, 3062596, 8710556, 7349940, 6258241, 3772886, 3769171, 3798172, 8675211, 12450088, 3874808, 9961438, 366607, 15675153, 9132554, 7151469, 3571407, 2607881, 12013382, 4155038, 6285869, 7677882, 13102053, 15825725, 473591, 9065106, 15363067, 6271263, 9264392, 5636912, 4652155, 7056368, 13614112, 10155062, 1944035, 9527646, 15080200, 6658437, 6231200, 6832269, 16767104, 5075751, 3212806, 1398474, 7579849, 6349435, 12618859, 4703257, 12806093, 14477321, 2786137, 12875403, 9837734, 14528324, 13719321, 343717, 16713477, 4161075, 15217346, 14569368, 3308987, 12795174, 15690526, 6224031, 3809077, 13300351, 1935345, 2199676, 8135786, 16412373, 7810352, 4406037, 12981429, 10295747, 12764333, 4279596, 6094860, 4619654, 2978275, 10143387, 25139, 8180404, 9938868, 13980983, 16137943, 1577123, 16545357, 2792804, 11261808, 16284771, 5746810, 15144215, 5654976, 14276155, 3703975, 13312804, 7834326, 2315354, 12132096, 1772273, 14667289, 16724383, 6954598, 6379417, 4717484, 14188414, 12018978, 9037874, 6340582, 13485295, 603756, 13909853, 14147094, 14564184, 9608158, 2630354, 15238696, 5069026, 3328710, 1499912, 13336032, 5292055, 10952179, 6021144, 3412782, 6427267, 84099, 6000373, 8368301, 15919390, 4409928, 13854480, 14212522, 4349870, 13525354, 10758154, 11835859, 15902214, 8353628, 8635043, 8928353, 7893898, 5934255, 12441455, 6530605, 13352948, 15696269, 6799654, 4573781, 3594698, 13805608, 9265602, 7850258, 1320452, 10176018, 12868036, 4507080, 9548365, 15931136, 11355092, 15026473, 1103357, 16563712, 13407262, 15650416, 16072211, 8450540, 12838835, 2685127, 9700755, 4092353, 11733294, 15942923, 10228360, 8069291, 10466606, 12751431, 3093115, 7165196, 9480050, 2090859, 9882417, 4855417, 14842177, 9035764, 9934056, 8709858, 9908633, 7073160, 3563359, 982459, 11835976, 7119975, 4354673, 3300749, 12064159, 648636, 2437517, 3765495, 1836336, 68621, 6817867, 5828140, 9480775, 190324, 2414269, 10911223, 7489646, 15668895, 10917006, 16159156, 5329873, 15862479, 3381280, 8276981, 6841266, 6242013, 220480, 8358277, 2708053, 12608567, 1103981, 3295282, 7687259, 13922638, 7230533, 12650763, 6944042, 13985300, 10290983, 5243997, 14367668, 12941034, 1571207, 8219465, 12199709, 2714006, 11324614, 5510317, 7004816, 9034120, 5272108, 12493828, 9701239, 7352563, 2620416, 11039210, 4833894, 4055140, 8641943, 9912227, 16618563, 9209357, 14565681, 10303890, 9203933, 15185687, 3923720, 2832149, 10518620, 9666650, 9572624, 14215183, 11501676, 4980699, 1019960, 7739481, 1418594, 12307297, 12159431, 12402704, 324306, 2585929, 16168683, 12264155, 11146250, 3090057, 7766884, 3357449, 1741838, 11156049, 12755741, 11464111, 1189468, 5096045, 10254893, 9918144, 8601347, 16183305, 9191467, 10039661, 504889, 1384460, 6013912, 12882677, 4959686, 10865230, 13449127, 3582438, 9736875, 6832861, 14574361, 15699062, 5409640, 3660796, 11248046, 3216863, 10595840, 14351116, 6704484, 11994605, 3171625, 12539479, 3866439, 12188010, 15974005, 14652200, 3178667, 16157798, 1428228, 402170, 1959129, 10793789, 9378647, 642358, 15286862, 10796563, 11871027, 1747696, 11035983, 10863058, 999179, 13465691, 7797027, 297851, 7477129, 5482182, 14839407, 60399, 5786267, 12049092, 12215978, 13619062, 1901265, 3010993, 12687756, 7843267, 14305414, 10509815, 16023750, 3141804, 10153181, 12344383, 7200464, 2082704, 11983658, 3810723, 10137344, 9655213, 284598, 11808041, 8290379, 10946522, 961142, 10574203, 2757142, 2996188, 16639482, 16702345, 16629385, 7108324, 16558342, 7372862, 1404549, 16746493, 474664, 3368801, 8788010, 15383885, 11528115, 7237007, 3762069, 6012721, 4773764, 1498928, 4402631, 3498277, 13529289, 12110640, 16608447, 10616996, 14969861, 10542426, 4681505, 13767266, 8674489, 4809072, 14702187, 86681, 3626320, 12047646, 12906803, 6254099, 14954589, 11087493, 12825117, 3551905, 10794760, 13939178, 2225942, 14969231, 7864103, 8389388, 2965645, 10538319, 10069280, 13869747, 679215, 4389300, 13359633, 13680253, 12704667, 12392363, 8495818, 6056456, 1529134, 5570599, 15733887, 8783841, 6556436, 9257366, 14597767, 2817498, 11937131, 3443067, 16708357, 10403769, 5204584, 11020874, 5948495, 12384301, 9984727, 9816052, 9260301, 10893856, 6248356, 11616020, 9779328, 73932, 8838513, 11984585, 16081087, 1140045, 7014145, 11317388, 13680818, 4740433, 981790, 12808853, 3868323, 3489984, 8117254, 13387232, 16394574, 13159126, 4322280, 14574716, 14181531, 3260121, 12818340, 13916279, 12968809, 1301232, 3947194, 4593734, 6255957, 16104914, 13013614, 6106796, 15549454, 4341276, 8897633, 15334697, 15980263, 13270050, 3510639, 12967944, 9295871, 14838382, 13041072, 12650643, 7626108, 11709803, 10317517, 8090174, 6951366, 11128823, 14644009, 12241333, 5308599, 897762, 2407028, 6323685, 9099380, 2888973, 792705, 9725566, 1452289, 7764639, 12516861, 15680854, 3571417, 1300972, 12171915, 16553924, 2598961, 12807921, 3589524, 5679320, 11905204, 969935, 2984210, 3430255, 9000492, 14929561, 12132566, 11165291, 10234430, 13393681, 4852733, 16512225, 7158670, 2918114, 8705257, 11121916, 13758191, 13186350, 6371631, 4464952, 13162779, 720001, 6966011, 14162991, 8696915, 9214286, 13378132, 14439722, 14075584, 9836811, 12087322, 6591849, 6314534, 15618623, 987519, 1160692, 16108540, 2997300, 15645748, 13393384, 6315741, 10194535, 15676306, 12064713, 10180705, 12343265, 13009745, 1064664, 4747741, 14490669, 10557615, 4598817, 14152537, 9992921, 12604574, 16418383, 16516694, 11434469, 3547785, 2272568, 14455655, 11200597, 3679874, 10217418, 10751313, 11613081, 972713, 4719977, 15774309, 10979455, 9915528, 3592697, 11768353, 4883067, 2215832, 14458688, 5588956, 3831009, 4385639, 14654974, 6280286, 10774395, 8039610, 10679893, 2328619, 5618241, 552537, 8792609, 8603449, 15131529, 13934309, 4258633, 15292159, 13242140, 9066949, 2882196, 12960211, 13616399, 11426523, 8832327, 6439813, 3900961, 9730348, 8872208, 8080426, 1715328, 1228611, 9447048, 8993912, 14992552, 8117221, 12729028, 15397926, 9070583, 12554765, 2859877, 11637565, 752829, 14438820, 6544679, 14541161, 1676442, 9775528, 2674280, 11857161, 2137924, 13277262, 6521456, 2325630, 3324175, 9368999, 15160852, 586017, 2792885, 5078639, 5314981, 11270581, 14081922, 6413718, 144918, 10435268, 10592899, 7204210, 8031545, 11122818, 6042219, 5973830, 15545344, 7798994, 5633276, 5069057, 8417760])
const twon24 = 5.960464477539063e-8
const PIo2_1 = new Float64Array([1.570796251296997, 7.549789415861596e-8, 5.390302529957765e-15, 3.282003415807913e-22, 1.270655753080676e-29, 1.2293330898111133e-36, 2.7337005381646456e-44, 2.1674168387780482e-51])
const kln2_1 = 1246.9717778273416
const k_1 = (1799 >>> 0)
const twom54 = 5.551115123125783e-17
const y_gm_sinf = new Float32Array(2)
const y_gm_cosf = new Float32Array(2)
const y_gm_tanf = new Float32Array(2)
const y_gm_sin = new Float64Array(2)
const y_gm_cos = new Float64Array(2)
const y_gm_tan = new Float64Array(2)
const tx_ieee754_rem_pio2f = new Float32Array(3)
const ex_expt_ldexp_expf = new Int32Array(1)
const tx_ieee754_rem_pio2 = new Float64Array(3)
const ty_ieee754_rem_pio2 = new Float64Array(2)
const ex_expt_ldexp_exp = new Int32Array(1)
const iq_kernel_rem_pio2f = new Int32Array(20)
const f_kernel_rem_pio2f = new Float32Array(20)
const fq_kernel_rem_pio2f = new Float32Array(20)
const q_kernel_rem_pio2f = new Float32Array(20)
const iq_kernel_rem_pio2 = new Int32Array(20)
const f_kernel_rem_pio2 = new Float64Array(20)
const fq_kernel_rem_pio2 = new Float64Array(20)
const q_kernel_rem_pio2 = new Float64Array(20)

export function gm_sinf(x: number): number {
  let z = fround(0)
  let n = 0
  let ix = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1061752792)
  {
    if (ix < 964689920)
    {
      if (toInt(x) === 0)
      {
        return x
      }
    }
    return __kernel_sinf(x, z, 0)
  }
  else
  {
    if (ix >= 2139095040)
    {
      return fround(x - x)
    }
    else
    {
      n = __ieee754_rem_pio2f(x, y_gm_sinf)
      switch (((n & 3) | 0)) {
        case 0:
          return __kernel_sinf(y_gm_sinf[0]!, y_gm_sinf[1]!, 1)
        case 1:
          return __kernel_cosf(y_gm_sinf[0]!, y_gm_sinf[1]!)
        case 2:
          return (-__kernel_sinf(y_gm_sinf[0]!, y_gm_sinf[1]!, 1))
        default:
          return (-__kernel_cosf(y_gm_sinf[0]!, y_gm_sinf[1]!))
      }
    }
  }
}

export function gm_cosf(x: number): number {
  let z = fround(0)
  let n = 0
  let ix = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1061752792)
  {
    if (ix < 964689920)
    {
      if (toInt(x) === 0)
      {
        return fround(1)
      }
    }
    return __kernel_cosf(x, z)
  }
  else
  {
    if (ix >= 2139095040)
    {
      return fround(x - x)
    }
    else
    {
      n = __ieee754_rem_pio2f(x, y_gm_cosf)
      switch (((n & 3) | 0)) {
        case 0:
          return __kernel_cosf(y_gm_cosf[0]!, y_gm_cosf[1]!)
        case 1:
          return (-__kernel_sinf(y_gm_cosf[0]!, y_gm_cosf[1]!, 1))
        case 2:
          return (-__kernel_cosf(y_gm_cosf[0]!, y_gm_cosf[1]!))
        default:
          return __kernel_sinf(y_gm_cosf[0]!, y_gm_cosf[1]!, 1)
      }
    }
  }
}

export function gm_tanf(x: number): number {
  let z = fround(0)
  let n = 0
  let ix = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1061752794)
  {
    return __kernel_tanf(x, z, 1)
  }
  else
  {
    if (ix >= 2139095040)
    {
      return fround(x - x)
    }
    else
    {
      n = __ieee754_rem_pio2f(x, y_gm_tanf)
      return __kernel_tanf(y_gm_tanf[0]!, y_gm_tanf[1]!, ((1 - ((((n & 1) | 0) << 1) | 0)) | 0))
    }
  }
}

export function gm_asinf(x: number): number {
  let t = fround(0)
  let w = 0
  let p = 0
  let q = 0
  let c = 0
  let r = 0
  let s = 0
  let hx = 0
  let ix = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix === 1065353216)
  {
    return fround(fround(x * pio2_hi) + fround(x * pio2_lo))
  }
  else
  {
    if (ix > 1065353216)
    {
      return fround(fround(x - x) / fround(x - x))
    }
    else
    {
      if (ix < 1056964608)
      {
        if (ix < 838860800)
        {
          if (fround(huge + x) > one)
          {
            return x
          }
        }
        else
        {
          t = fround(x * x)
        }
        p = fround(t * fround(pS0 + fround(t * fround(pS1 + fround(t * fround(pS2 + fround(t * fround(pS3 + fround(t * fround(pS4 + fround(t * pS5)))))))))))
        q = fround(one + fround(t * fround(qS1 + fround(t * fround(qS2 + fround(t * fround(qS3 + fround(t * qS4))))))))
        w = fround(p / q)
        return fround(x + fround(x * w))
      }
    }
  }
  w = fround(one - Math.abs(x))
  t = fround(w * fround(0.5))
  p = fround(t * fround(pS0 + fround(t * fround(pS1 + fround(t * fround(pS2 + fround(t * fround(pS3 + fround(t * fround(pS4 + fround(t * pS5)))))))))))
  q = fround(one + fround(t * fround(qS1 + fround(t * fround(qS2 + fround(t * fround(qS3 + fround(t * qS4))))))))
  s = fround(Math.sqrt(t))
  if (ix >= 1064933786)
  {
    w = fround(p / q)
    t = fround(pio2_hi - fround(fround(fround(2) * fround(s + fround(s * w))) - pio2_lo))
  }
  else
  {
    let iw = 0
    w = s
    {
      F32[0] = w
      iw = (U32[0] | 0)
    }
    {
      U32[0] = (((iw >>> 0) & 4294963200) >>> 0)
      w = F32[0]
    }
    c = fround(fround(t - fround(w * w)) / fround(s + w))
    r = fround(p / q)
    p = fround(fround(fround(fround(2) * s) * r) - fround(pio2_lo - fround(fround(2) * c)))
    q = fround(pio4_hi - fround(fround(2) * w))
    t = fround(pio4_hi - fround(p - q))
  }
  if (hx > 0)
  {
    return t
  }
  else
  {
    return (-t)
  }
}

export function gm_acosf(x: number): number {
  let z = 0
  let p = 0
  let q = 0
  let r = 0
  let w = 0
  let s = 0
  let c = 0
  let df = 0
  let hx = 0
  let ix = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix === 1065353216)
  {
    if (hx > 0)
    {
      return fround(0)
    }
    else
    {
      return fround(pi + fround(fround(2) * pio2_lo))
    }
  }
  else
  {
    if (ix > 1065353216)
    {
      return fround(fround(x - x) / fround(x - x))
    }
  }
  if (ix < 1056964608)
  {
    if (ix <= 587202560)
    {
      return fround(pio2_hi + pio2_lo)
    }
    z = fround(x * x)
    p = fround(z * fround(pS0 + fround(z * fround(pS1 + fround(z * fround(pS2 + fround(z * fround(pS3 + fround(z * fround(pS4 + fround(z * pS5)))))))))))
    q = fround(one + fround(z * fround(qS1 + fround(z * fround(qS2 + fround(z * fround(qS3 + fround(z * qS4))))))))
    r = fround(p / q)
    return fround(pio2_hi - fround(x - fround(pio2_lo - fround(x * r))))
  }
  else
  {
    if (hx < 0)
    {
      z = fround(fround(one + x) * fround(0.5))
      p = fround(z * fround(pS0 + fround(z * fround(pS1 + fround(z * fround(pS2 + fround(z * fround(pS3 + fround(z * fround(pS4 + fround(z * pS5)))))))))))
      q = fround(one + fround(z * fround(qS1 + fround(z * fround(qS2 + fround(z * fround(qS3 + fround(z * qS4))))))))
      s = fround(Math.sqrt(z))
      r = fround(p / q)
      w = fround(fround(r * s) - pio2_lo)
      return fround(pi - fround(fround(2) * fround(s + w)))
    }
    else
    {
      let idf = 0
      z = fround(fround(one - x) * fround(0.5))
      s = fround(Math.sqrt(z))
      df = s
      {
        F32[0] = df
        idf = (U32[0] | 0)
      }
      {
        U32[0] = (((idf >>> 0) & 4294963200) >>> 0)
        df = F32[0]
      }
      c = fround(fround(z - fround(df * df)) / fround(s + df))
      p = fround(z * fround(pS0 + fround(z * fround(pS1 + fround(z * fround(pS2 + fround(z * fround(pS3 + fround(z * fround(pS4 + fround(z * pS5)))))))))))
      q = fround(one + fround(z * fround(qS1 + fround(z * fround(qS2 + fround(z * fround(qS3 + fround(z * qS4))))))))
      r = fround(p / q)
      w = fround(fround(r * s) + c)
      return fround(fround(2) * fround(df + w))
    }
  }
}

export function gm_atanf(x: number): number {
  let w = 0
  let s1 = 0
  let s2 = 0
  let z = 0
  let ix = 0
  let hx = 0
  let id = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix >= 1350565888)
  {
    if (ix > 2139095040)
    {
      return fround(x + x)
    }
    if (hx > 0)
    {
      return fround(atanhi[3]! + atanlo[3]!)
    }
    else
    {
      return fround((-atanhi[3]!) - atanlo[3]!)
    }
  }
  if (ix < 1054867456)
  {
    if (ix < 822083584)
    {
      if (fround(huge + x) > one)
      {
        return x
      }
    }
    id = (-1 | 0)
  }
  else
  {
    x = Math.abs(x)
    if (ix < 1066926080)
    {
      if (ix < 1060110336)
      {
        id = 0
        x = fround(fround(fround(fround(2) * x) - one) / fround(fround(2) + x))
      }
      else
      {
        id = 1
        x = fround(fround(x - one) / fround(x + one))
      }
    }
    else
    {
      if (ix < 1075576832)
      {
        id = 2
        x = fround(fround(x - fround(1.5)) / fround(one + fround(fround(1.5) * x)))
      }
      else
      {
        id = 3
        x = fround((-fround(1)) / x)
      }
    }
  }
  z = fround(x * x)
  w = fround(z * z)
  s1 = fround(z * fround(aT[0]! + fround(w * fround(aT[2]! + fround(w * fround(aT[4]! + fround(w * fround(aT[6]! + fround(w * fround(aT[8]! + fround(w * aT[10]!)))))))))))
  s2 = fround(w * fround(aT[1]! + fround(w * fround(aT[3]! + fround(w * fround(aT[5]! + fround(w * fround(aT[7]! + fround(w * aT[9]!)))))))))
  if (id < 0)
  {
    return fround(x - fround(x * fround(s1 + s2)))
  }
  else
  {
    z = fround(atanhi[id]! - fround(fround(fround(x * fround(s1 + s2)) - atanlo[id]!) - x))
    return ((hx < 0) ? (-z) : z)
  }
}

export function gm_atan2f(y: number, x: number): number {
  let z = 0
  let k = 0
  let m = 0
  let hx = 0
  let hy = 0
  let ix = 0
  let iy = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  {
    F32[0] = y
    hy = (U32[0] | 0)
  }
  iy = ((hy & 2147483647) | 0)
  if ((ix > 2139095040) || (iy > 2139095040))
  {
    return fround(x + y)
  }
  if (hx === 1065353216)
  {
    return gm_atanf(y)
  }
  m = (((((hy >> 31) & 1) | 0) | (((hx >> 30) & 2) | 0)) | 0)
  if (iy === 0)
  {
    switch (m) {
      case 0:
        case 1:
          return y
      case 2:
        return fround(pi_1 + tiny)
      case 3:
        return fround((-pi_1) - tiny)
    }
  }
  if (ix === 0)
  {
    return ((hy < 0) ? fround((-pi_o_2) - tiny) : fround(pi_o_2 + tiny))
  }
  if (ix === 2139095040)
  {
    if (iy === 2139095040)
    {
      switch (m) {
        case 0:
          return fround(pi_o_4 + tiny)
        case 1:
          return fround((-pi_o_4) - tiny)
        case 2:
          return fround(fround(fround(3) * pi_o_4) + tiny)
        case 3:
          return fround(fround(fround((-3)) * pi_o_4) - tiny)
      }
    }
    else
    {
      switch (m) {
        case 0:
          return zero
        case 1:
          return (-zero)
        case 2:
          return fround(pi_1 + tiny)
        case 3:
          return fround((-pi_1) - tiny)
      }
    }
  }
  if (iy === 2139095040)
  {
    return ((hy < 0) ? fround((-pi_o_2) - tiny) : fround(pi_o_2 + tiny))
  }
  k = (((iy - ix) | 0) >> 23)
  if (k > 26)
  {
    z = fround(pi_o_2 + fround(fround(0.5) * pi_lo))
    m = ((m & 1) | 0)
  }
  else
  {
    if ((hx < 0) && (k < (-26 | 0)))
    {
      z = fround(0)
    }
    else
    {
      z = gm_atanf(Math.abs(fround(y / x)))
    }
  }
  switch (m) {
    case 0:
      return z
    case 1:
      return (-z)
    case 2:
      return fround(pi_1 - fround(z - pi_lo))
    default:
      return fround(fround(z - pi_lo) - pi_1)
  }
}

export function gm_powf(x: number, y: number): number {
  let z = 0
  let ax = 0
  let z_h = 0
  let z_l = 0
  let p_h = 0
  let p_l = 0
  let y1 = 0
  let t1 = 0
  let t2 = 0
  let r = 0
  let s = 0
  let sn = 0
  let t = 0
  let u = 0
  let v = 0
  let w = 0
  let i = 0
  let j = 0
  let k = 0
  let yisint = 0
  let n = 0
  let hx = 0
  let hy = 0
  let ix = 0
  let iy = 0
  let is = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  {
    F32[0] = y
    hy = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  iy = ((hy & 2147483647) | 0)
  if (iy === 0)
  {
    return one
  }
  if (hx === 1065353216)
  {
    return one
  }
  if ((ix > 2139095040) || (iy > 2139095040))
  {
    return fround(fround(x + 0) + fround(y + 0))
  }
  yisint = 0
  if (hx < 0)
  {
    if (iy >= 1266679808)
    {
      yisint = 2
    }
    else
    {
      if (iy >= 1065353216)
      {
        k = (((iy >> 23) - 127) | 0)
        j = (iy >> ((23 - k) | 0))
        if (((j << ((23 - k) | 0)) | 0) === iy)
        {
          yisint = ((2 - ((j & 1) | 0)) | 0)
        }
      }
    }
  }
  if (iy === 2139095040)
  {
    if (ix === 1065353216)
    {
      return one
    }
    else
    {
      if (ix > 1065353216)
      {
        return ((hy >= 0) ? y : zero)
      }
      else
      {
        return ((hy < 0) ? (-y) : zero)
      }
    }
  }
  if (iy === 1065353216)
  {
    if (hy < 0)
    {
      return fround(one / x)
    }
    else
    {
      return x
    }
  }
  if (hy === 1073741824)
  {
    return fround(x * x)
  }
  if (hy === 1056964608)
  {
    if (hx >= 0)
    {
      return fround(Math.sqrt(x))
    }
  }
  ax = Math.abs(x)
  if (((ix === 2139095040) || (ix === 0)) || (ix === 1065353216))
  {
    z = ax
    if (hy < 0)
    {
      z = fround(one / z)
    }
    if (hx < 0)
    {
      if (((((ix - 1065353216) | 0) | yisint) | 0) === 0)
      {
        z = fround(fround(z - z) / fround(z - z))
      }
      else
      {
        if (yisint === 1)
        {
          z = (-z)
        }
      }
    }
    return z
  }
  n = (((((hx >>> 0) >>> 31) - (1 >>> 0)) >>> 0) | 0)
  if (((n | yisint) | 0) === 0)
  {
    return fround(fround(x - x) / fround(x - x))
  }
  sn = one
  if (((n | ((yisint - 1) | 0)) | 0) === 0)
  {
    sn = (-one)
  }
  if (iy > 1291845632)
  {
    if (ix < 1065353208)
    {
      return ((hy < 0) ? fround(fround(sn * huge) * huge) : fround(fround(sn * tiny) * tiny))
    }
    if (ix > 1065353223)
    {
      return ((hy > 0) ? fround(fround(sn * huge) * huge) : fround(fround(sn * tiny) * tiny))
    }
    t = fround(ax - fround(1))
    w = fround(fround(t * t) * fround(half - fround(t * fround(thrd - fround(t * qrtr)))))
    u = fround(ivln2_h * t)
    v = fround(fround(t * ivln2_l) - fround(w * ivln2))
    t1 = fround(u + v)
    {
      F32[0] = t1
      is = (U32[0] | 0)
    }
    {
      U32[0] = (((is >>> 0) & 4294963200) >>> 0)
      t1 = F32[0]
    }
    t2 = fround(v - fround(t1 - u))
  }
  else
  {
    let s2 = 0
    let s_h = 0
    let s_l = 0
    let t_h = 0
    let t_l = 0
    n = 0
    if (ix < 8388608)
    {
      ax = fround(ax * two24)
      n = ((n - 24) | 0)
      {
        F32[0] = ax
        ix = (U32[0] | 0)
      }
    }
    n = ((n + (((ix >> 23) - 127) | 0)) | 0)
    j = ((ix & 8388607) | 0)
    ix = ((j | 1065353216) | 0)
    if (j <= 1885297)
    {
      k = 0
    }
    else
    {
      if (j < 6140887)
      {
        k = 1
      }
      else
      {
        k = 0
        n = ((n + 1) | 0)
        ix = ((ix - 8388608) | 0)
      }
    }
    {
      U32[0] = (ix >>> 0)
      ax = F32[0]
    }
    u = fround(ax - bp[k]!)
    v = fround(one / fround(ax + bp[k]!))
    s = fround(u * v)
    s_h = s
    {
      F32[0] = s_h
      is = (U32[0] | 0)
    }
    {
      U32[0] = (((is >>> 0) & 4294963200) >>> 0)
      s_h = F32[0]
    }
    is = (((((((ix >> 1) >>> 0) & 4294963200) >>> 0) | (536870912 >>> 0)) >>> 0) | 0)
    {
      U32[0] = (((((is + 4194304) | 0) + ((k << 21) | 0)) | 0) >>> 0)
      t_h = F32[0]
    }
    t_l = fround(ax - fround(t_h - bp[k]!))
    s_l = fround(v * fround(fround(u - fround(s_h * t_h)) - fround(s_h * t_l)))
    s2 = fround(s * s)
    r = fround(fround(s2 * s2) * fround(L1 + fround(s2 * fround(L2 + fround(s2 * fround(L3 + fround(s2 * fround(L4 + fround(s2 * fround(L5 + fround(s2 * L6)))))))))))
    r = fround(r + fround(s_l * fround(s_h + s)))
    s2 = fround(s_h * s_h)
    t_h = fround(fround(fround(3) + s2) + r)
    {
      F32[0] = t_h
      is = (U32[0] | 0)
    }
    {
      U32[0] = (((is >>> 0) & 4294963200) >>> 0)
      t_h = F32[0]
    }
    t_l = fround(r - fround(fround(t_h - fround(3)) - s2))
    u = fround(s_h * t_h)
    v = fround(fround(s_l * t_h) + fround(t_l * s))
    p_h = fround(u + v)
    {
      F32[0] = p_h
      is = (U32[0] | 0)
    }
    {
      U32[0] = (((is >>> 0) & 4294963200) >>> 0)
      p_h = F32[0]
    }
    p_l = fround(v - fround(p_h - u))
    z_h = fround(cp_h * p_h)
    z_l = fround(fround(fround(cp_l * p_h) + fround(p_l * cp)) + dp_l[k]!)
    t = fround(n)
    t1 = fround(fround(fround(z_h + z_l) + dp_h[k]!) + t)
    {
      F32[0] = t1
      is = (U32[0] | 0)
    }
    {
      U32[0] = (((is >>> 0) & 4294963200) >>> 0)
      t1 = F32[0]
    }
    t2 = fround(z_l - fround(fround(fround(t1 - t) - dp_h[k]!) - z_h))
  }
  {
    F32[0] = y
    is = (U32[0] | 0)
  }
  {
    U32[0] = (((is >>> 0) & 4294963200) >>> 0)
    y1 = F32[0]
  }
  p_l = fround(fround(fround(y - y1) * t1) + fround(y * t2))
  p_h = fround(y1 * t1)
  z = fround(p_l + p_h)
  {
    F32[0] = z
    j = (U32[0] | 0)
  }
  if (j > 1124073472)
  {
    return fround(fround(sn * huge) * huge)
  }
  else
  {
    if (j === 1124073472)
    {
      if (fround(p_l + ovt) > fround(z - p_h))
      {
        return fround(fround(sn * huge) * huge)
      }
    }
    else
    {
      if (((j & 2147483647) | 0) > 1125515264)
      {
        return fround(fround(sn * tiny) * tiny)
      }
      else
      {
        if ((j >>> 0) === 3272998912)
        {
          if (p_l <= fround(z - p_h))
          {
            return fround(fround(sn * tiny) * tiny)
          }
        }
      }
    }
  }
  i = ((j & 2147483647) | 0)
  k = (((i >> 23) - 127) | 0)
  n = 0
  if (i > 1056964608)
  {
    n = ((j + (8388608 >> ((k + 1) | 0))) | 0)
    k = (((((n & 2147483647) | 0) >> 23) - 127) | 0)
    {
      U32[0] = (((n & (~(8388607 >> k))) | 0) >>> 0)
      t = F32[0]
    }
    n = (((((n & 8388607) | 0) | 8388608) | 0) >> ((23 - k) | 0))
    if (j < 0)
    {
      n = (-n | 0)
    }
    p_h = fround(p_h - t)
  }
  t = fround(p_l + p_h)
  {
    F32[0] = t
    is = (U32[0] | 0)
  }
  {
    U32[0] = (((is >>> 0) & 4294934528) >>> 0)
    t = F32[0]
  }
  u = fround(t * lg2_h)
  v = fround(fround(fround(p_l - fround(t - p_h)) * lg2) + fround(t * lg2_l))
  z = fround(u + v)
  w = fround(v - fround(z - u))
  t = fround(z * z)
  t1 = fround(z - fround(t * fround(P1 + fround(t * fround(P2 + fround(t * fround(P3 + fround(t * fround(P4 + fround(t * P5))))))))))
  r = fround(fround(fround(z * t1) / fround(t1 - two)) - fround(w + fround(z * w)))
  z = fround(one - fround(r - z))
  {
    F32[0] = z
    j = (U32[0] | 0)
  }
  j = ((j + ((n << 23) | 0)) | 0)
  if ((j >> 23) <= 0)
  {
    z = gm_scalbnf(z, n)
  }
  else
  {
    {
      U32[0] = (j >>> 0)
      z = F32[0]
    }
  }
  return fround(sn * z)
}

export function gm_expf(x: number): number {
  let y = 0
  let hi = fround(0)
  let lo = fround(0)
  let c = 0
  let t = 0
  let k = 0
  let xsb = 0
  let hx = 0
  {
    F32[0] = x
    hx = U32[0]
  }
  xsb = ((((hx >>> 31) & (1 >>> 0)) >>> 0) | 0)
  hx = ((hx & (2147483647 >>> 0)) >>> 0)
  if (hx >= (1118925336 >>> 0))
  {
    if (hx > (2139095040 >>> 0))
    {
      return fround(x + x)
    }
    if (hx === (2139095040 >>> 0))
    {
      return ((xsb === 0) ? x : 0)
    }
    if (x > o_threshold)
    {
      return fround(huge * huge)
    }
    if (x < u_threshold)
    {
      return fround(twom100 * twom100)
    }
  }
  if (hx > (1051816472 >>> 0))
  {
    if (hx < (1065686418 >>> 0))
    {
      hi = fround(x - ln2HI[xsb]!)
      lo = ln2LO[xsb]!
      k = ((((1 - xsb) | 0) - xsb) | 0)
    }
    else
    {
      k = toInt(fround(fround(invln2 * x) + halF[xsb]!))
      t = fround(k)
      hi = fround(x - fround(t * ln2HI[0]!))
      lo = fround(t * ln2LO[0]!)
    }
    x = fround(hi - lo)
  }
  else
  {
    if (hx < (830472192 >>> 0))
    {
      if (fround(huge + x) > one)
      {
        return fround(one + x)
      }
    }
    else
    {
      k = 0
    }
  }
  t = fround(x * x)
  c = fround(x - fround(t * fround(P1 + fround(t * fround(P2 + fround(t * fround(P3 + fround(t * fround(P4 + fround(t * P5))))))))))
  if (k === 0)
  {
    return fround(one - fround(fround(fround(x * c) / fround(c - fround(2))) - x))
  }
  else
  {
    y = fround(one - fround(fround(lo - fround(fround(x * c) / fround(fround(2) - c))) - hi))
  }
  if (k >= (-125 | 0))
  {
    let hy = 0
    {
      F32[0] = y
      hy = U32[0]
    }
    {
      U32[0] = ((hy + (((k << 23) | 0) >>> 0)) >>> 0)
      y = F32[0]
    }
    return y
  }
  else
  {
    let hy = 0
    {
      F32[0] = y
      hy = U32[0]
    }
    {
      U32[0] = ((hy + (((((k + 100) | 0) << 23) | 0) >>> 0)) >>> 0)
      y = F32[0]
    }
    return fround(y * twom100)
  }
}

export function gm_logf(x: number): number {
  let hfsq = 0
  let f = 0
  let s = 0
  let z = 0
  let R = 0
  let w = 0
  let t1 = 0
  let t2 = 0
  let dk = 0
  let k = 0
  let ix = 0
  let i = 0
  let j = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  k = 0
  if (ix < 8388608)
  {
    if (((ix & 2147483647) | 0) === 0)
    {
      return fround((-two25) / vzero)
    }
    if (ix < 0)
    {
      return fround(fround(x - x) / zero)
    }
    k = ((k - 25) | 0)
    x = fround(x * two25)
    {
      F32[0] = x
      ix = (U32[0] | 0)
    }
  }
  if (ix >= 2139095040)
  {
    return fround(x + x)
  }
  k = ((k + (((ix >> 23) - 127) | 0)) | 0)
  ix = ((ix & 8388607) | 0)
  i = ((((ix + ((614244 << 3) | 0)) | 0) & 8388608) | 0)
  {
    U32[0] = (((ix | ((i ^ 1065353216) | 0)) | 0) >>> 0)
    x = F32[0]
  }
  k = ((k + (i >> 23)) | 0)
  f = fround(x - fround(1))
  if (((8388607 & ((32768 + ix) | 0)) | 0) < 49152)
  {
    if (f === zero)
    {
      if (k === 0)
      {
        return zero
      }
      else
      {
        dk = fround(k)
        return fround(fround(dk * ln2_hi) + fround(dk * ln2_lo))
      }
    }
    R = fround(fround(f * f) * fround(fround(0.5) - fround(fround(0.3333333333333333) * f)))
    if (k === 0)
    {
      return fround(f - R)
    }
    else
    {
      dk = fround(k)
      return fround(fround(dk * ln2_hi) - fround(fround(R - fround(dk * ln2_lo)) - f))
    }
  }
  s = fround(f / fround(fround(2) + f))
  dk = fround(k)
  z = fround(s * s)
  i = ((ix - ((398458 << 3) | 0)) | 0)
  w = fround(z * z)
  j = ((((440401 << 3) | 0) - ix) | 0)
  t1 = fround(w * fround(Lg2 + fround(w * Lg4)))
  t2 = fround(z * fround(Lg1 + fround(w * Lg3)))
  i = ((i | j) | 0)
  R = fround(t2 + t1)
  if (i > 0)
  {
    hfsq = fround(fround(fround(0.5) * f) * f)
    if (k === 0)
    {
      return fround(f - fround(hfsq - fround(s * fround(hfsq + R))))
    }
    else
    {
      return fround(fround(dk * ln2_hi) - fround(fround(hfsq - fround(fround(s * fround(hfsq + R)) + fround(dk * ln2_lo))) - f))
    }
  }
  else
  {
    if (k === 0)
    {
      return fround(f - fround(s * fround(f - R)))
    }
    else
    {
      return fround(fround(dk * ln2_hi) - fround(fround(fround(s * fround(f - R)) - fround(dk * ln2_lo)) - f))
    }
  }
}

export function gm_log10f(x: number): number {
  let f = 0
  let hfsq = 0
  let hi = 0
  let lo = 0
  let r = 0
  let y = 0
  let i = 0
  let k = 0
  let hx = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  k = 0
  if (hx < 8388608)
  {
    if (((hx & 2147483647) | 0) === 0)
    {
      return fround((-two25) / vzero)
    }
    if (hx < 0)
    {
      return fround(fround(x - x) / zero)
    }
    k = ((k - 25) | 0)
    x = fround(x * two25)
    {
      F32[0] = x
      hx = (U32[0] | 0)
    }
  }
  if (hx >= 2139095040)
  {
    return fround(x + x)
  }
  if (hx === 1065353216)
  {
    return zero
  }
  k = ((k + (((hx >> 23) - 127) | 0)) | 0)
  hx = ((hx & 8388607) | 0)
  i = ((((hx + 4913933) | 0) & 8388608) | 0)
  {
    U32[0] = (((hx | ((i ^ 1065353216) | 0)) | 0) >>> 0)
    x = F32[0]
  }
  k = ((k + (i >> 23)) | 0)
  y = fround(k)
  f = fround(x - fround(1))
  hfsq = fround(fround(fround(0.5) * f) * f)
  r = k_log1pf(f)
  hi = fround(f - hfsq)
  {
    F32[0] = hi
    hx = (U32[0] | 0)
  }
  {
    U32[0] = (((hx >>> 0) & 4294963200) >>> 0)
    hi = F32[0]
  }
  lo = fround(fround(fround(f - hi) - hfsq) + r)
  return fround(fround(fround(fround(fround(y * log10_2lo) + fround(fround(lo + hi) * ivln10lo)) + fround(lo * ivln10hi)) + fround(hi * ivln10hi)) + fround(y * log10_2hi))
}

export function gm_sinhf(x: number): number {
  let t = 0
  let h = 0
  let ix = 0
  let jx = 0
  {
    F32[0] = x
    jx = (U32[0] | 0)
  }
  ix = ((jx & 2147483647) | 0)
  if (ix >= 2139095040)
  {
    return fround(x + x)
  }
  h = fround(0.5)
  if (jx < 0)
  {
    h = (-h)
  }
  if (ix < 1091567616)
  {
    if (ix < 964689920)
    {
      if (fround(shuge + x) > one)
      {
        return x
      }
    }
    t = gm_expm1f(Math.abs(x))
    if (ix < 1065353216)
    {
      return fround(h * fround(fround(fround(2) * t) - fround(fround(t * t) / fround(t + one))))
    }
    return fround(h * fround(t + fround(t / fround(t + one))))
  }
  if (ix < 1118925335)
  {
    return fround(h * gm_expf(Math.abs(x)))
  }
  if (ix <= 1119016188)
  {
    return fround(fround(h * 2) * __ldexp_expf(Math.abs(x), (-1 | 0)))
  }
  return fround(x * shuge)
}

export function gm_coshf(x: number): number {
  let t = 0
  let w = 0
  let ix = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix >= 2139095040)
  {
    return fround(x * x)
  }
  if (ix < 1051816472)
  {
    t = gm_expm1f(Math.abs(x))
    w = fround(one + t)
    if (ix < 964689920)
    {
      return one
    }
    return fround(one + fround(fround(t * t) / fround(w + w)))
  }
  if (ix < 1091567616)
  {
    t = gm_expf(Math.abs(x))
    return fround(fround(half * t) + fround(half / t))
  }
  if (ix < 1118925335)
  {
    return fround(half * gm_expf(Math.abs(x)))
  }
  if (ix <= 1119016188)
  {
    return __ldexp_expf(Math.abs(x), (-1 | 0))
  }
  return fround(huge * huge)
}

export function gm_tanhf(x: number): number {
  let t = 0
  let z = 0
  let jx = 0
  let ix = 0
  {
    F32[0] = x
    jx = (U32[0] | 0)
  }
  ix = ((jx & 2147483647) | 0)
  if (ix >= 2139095040)
  {
    if (jx >= 0)
    {
      return fround(fround(one / x) + one)
    }
    else
    {
      return fround(fround(one / x) - one)
    }
  }
  if (ix < 1102053376)
  {
    if (ix < 603979776)
    {
      return fround(x * fround(one + x))
    }
    if (ix >= 1065353216)
    {
      t = gm_expm1f(fround(two * Math.abs(x)))
      z = fround(one - fround(two / fround(t + two)))
    }
    else
    {
      t = gm_expm1f(fround((-two) * Math.abs(x)))
      z = fround((-t) / fround(t + two))
    }
  }
  else
  {
    z = fround(one - tiny)
  }
  return ((jx >= 0) ? z : (-z))
}

export function gm_sin(x: number): number {
  let z = 0
  let n = 0
  let ix = 0
  {
    F64[0] = x
    ix = (U32[1] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1072243195)
  {
    if (ix < 1045430272)
    {
      if (toInt(x) === 0)
      {
        return x
      }
    }
    return __kernel_sin(x, z, 0)
  }
  else
  {
    if (ix >= 2146435072)
    {
      return (x - x)
    }
    else
    {
      n = __ieee754_rem_pio2(x, y_gm_sin)
      switch (((n & 3) | 0)) {
        case 0:
          return __kernel_sin(y_gm_sin[0]!, y_gm_sin[1]!, 1)
        case 1:
          return __kernel_cos(y_gm_sin[0]!, y_gm_sin[1]!)
        case 2:
          return (-__kernel_sin(y_gm_sin[0]!, y_gm_sin[1]!, 1))
        default:
          return (-__kernel_cos(y_gm_sin[0]!, y_gm_sin[1]!))
      }
    }
  }
}

export function gm_cos(x: number): number {
  let z = 0
  let n = 0
  let ix = 0
  {
    F64[0] = x
    ix = (U32[1] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1072243195)
  {
    if (ix < 1044816030)
    {
      if (toInt(x) === 0)
      {
        return 1
      }
    }
    return __kernel_cos(x, z)
  }
  else
  {
    if (ix >= 2146435072)
    {
      return (x - x)
    }
    else
    {
      n = __ieee754_rem_pio2(x, y_gm_cos)
      switch (((n & 3) | 0)) {
        case 0:
          return __kernel_cos(y_gm_cos[0]!, y_gm_cos[1]!)
        case 1:
          return (-__kernel_sin(y_gm_cos[0]!, y_gm_cos[1]!, 1))
        case 2:
          return (-__kernel_cos(y_gm_cos[0]!, y_gm_cos[1]!))
        default:
          return __kernel_sin(y_gm_cos[0]!, y_gm_cos[1]!, 1)
      }
    }
  }
}

export function gm_tan(x: number): number {
  let z = 0
  let n = 0
  let ix = 0
  {
    F64[0] = x
    ix = (U32[1] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix <= 1072243195)
  {
    if (ix < 1044381696)
    {
      if (toInt(x) === 0)
      {
        return x
      }
    }
    return __kernel_tan(x, z, 1)
  }
  else
  {
    if (ix >= 2146435072)
    {
      return (x - x)
    }
    else
    {
      n = __ieee754_rem_pio2(x, y_gm_tan)
      return __kernel_tan(y_gm_tan[0]!, y_gm_tan[1]!, ((1 - ((((n & 1) | 0) << 1) | 0)) | 0))
    }
  }
}

export function gm_asin(x: number): number {
  let t = 0
  let w = 0
  let p = 0
  let q = 0
  let c = 0
  let r = 0
  let s = 0
  let hx = 0
  let ix = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix >= 1072693248)
  {
    let lx = 0
    {
      F64[0] = x
      lx = U32[0]
    }
    if ((((((ix - 1072693248) | 0) >>> 0) | lx) >>> 0) === (0 >>> 0))
    {
      return ((x * pio2_hi_1) + (x * pio2_lo_1))
    }
    return ((x - x) / (x - x))
  }
  else
  {
    if (ix < 1071644672)
    {
      if (ix < 1045430272)
      {
        if ((huge_1 + x) > one)
        {
          return x
        }
      }
      t = (x * x)
      p = (t * (pS0_1 + (t * (pS1_1 + (t * (pS2_1 + (t * (pS3_1 + (t * (pS4_1 + (t * pS5_1)))))))))))
      q = (one + (t * (qS1_1 + (t * (qS2_1 + (t * (qS3_1 + (t * qS4_1))))))))
      w = (p / q)
      return (x + (x * w))
    }
  }
  w = (one - Math.abs(x))
  t = (w * 0.5)
  p = (t * (pS0_1 + (t * (pS1_1 + (t * (pS2_1 + (t * (pS3_1 + (t * (pS4_1 + (t * pS5_1)))))))))))
  q = (one + (t * (qS1_1 + (t * (qS2_1 + (t * (qS3_1 + (t * qS4_1))))))))
  s = Math.sqrt(t)
  if (ix >= 1072640819)
  {
    w = (p / q)
    t = (pio2_hi_1 - ((2 * (s + (s * w))) - pio2_lo_1))
  }
  else
  {
    w = s
    {
      F64[0] = w
      U32[0] = (0 >>> 0)
      w = F64[0]
    }
    c = ((t - (w * w)) / (s + w))
    r = (p / q)
    p = (((2 * s) * r) - (pio2_lo_1 - (2 * c)))
    q = (pio4_hi_1 - (2 * w))
    t = (pio4_hi_1 - (p - q))
  }
  if (hx > 0)
  {
    return t
  }
  else
  {
    return (-t)
  }
}

export function gm_acos(x: number): number {
  let z = 0
  let p = 0
  let q = 0
  let r = 0
  let w = 0
  let s = 0
  let c = 0
  let df = 0
  let hx = 0
  let ix = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix >= 1072693248)
  {
    let lx = 0
    {
      F64[0] = x
      lx = U32[0]
    }
    if ((((((ix - 1072693248) | 0) >>> 0) | lx) >>> 0) === (0 >>> 0))
    {
      if (hx > 0)
      {
        return 0
      }
      else
      {
        return (pi_2 + (2 * pio2_lo_1))
      }
    }
    return ((x - x) / (x - x))
  }
  if (ix < 1071644672)
  {
    if (ix <= 1012924416)
    {
      return (pio2_hi_1 + pio2_lo_1)
    }
    z = (x * x)
    p = (z * (pS0_1 + (z * (pS1_1 + (z * (pS2_1 + (z * (pS3_1 + (z * (pS4_1 + (z * pS5_1)))))))))))
    q = (one + (z * (qS1_1 + (z * (qS2_1 + (z * (qS3_1 + (z * qS4_1))))))))
    r = (p / q)
    return (pio2_hi_1 - (x - (pio2_lo_1 - (x * r))))
  }
  else
  {
    if (hx < 0)
    {
      z = ((one + x) * 0.5)
      p = (z * (pS0_1 + (z * (pS1_1 + (z * (pS2_1 + (z * (pS3_1 + (z * (pS4_1 + (z * pS5_1)))))))))))
      q = (one + (z * (qS1_1 + (z * (qS2_1 + (z * (qS3_1 + (z * qS4_1))))))))
      s = Math.sqrt(z)
      r = (p / q)
      w = ((r * s) - pio2_lo_1)
      return (pi_2 - (2 * (s + w)))
    }
    else
    {
      z = ((one - x) * 0.5)
      s = Math.sqrt(z)
      df = s
      {
        F64[0] = df
        U32[0] = (0 >>> 0)
        df = F64[0]
      }
      c = ((z - (df * df)) / (s + df))
      p = (z * (pS0_1 + (z * (pS1_1 + (z * (pS2_1 + (z * (pS3_1 + (z * (pS4_1 + (z * pS5_1)))))))))))
      q = (one + (z * (qS1_1 + (z * (qS2_1 + (z * (qS3_1 + (z * qS4_1))))))))
      r = (p / q)
      w = ((r * s) + c)
      return (2 * (df + w))
    }
  }
}

export function gm_exp(x: number): number {
  let y = 0
  let hi = 0
  let lo = 0
  let c = 0
  let t = 0
  let twopk = 0
  let k = 0
  let xsb = 0
  let hx = 0
  {
    F64[0] = x
    hx = U32[1]
  }
  xsb = ((((hx >>> 31) & (1 >>> 0)) >>> 0) | 0)
  hx = ((hx & (2147483647 >>> 0)) >>> 0)
  if (hx >= (1082535490 >>> 0))
  {
    if (hx >= (2146435072 >>> 0))
    {
      let lx = 0
      {
        F64[0] = x
        lx = U32[0]
      }
      if (((((hx & (1048575 >>> 0)) >>> 0) | lx) >>> 0) !== (0 >>> 0))
      {
        return (x + x)
      }
      else
      {
        return ((xsb === 0) ? x : 0)
      }
    }
    if (x > o_threshold_1)
    {
      return (huge_1 * huge_1)
    }
    if (x < u_threshold_1)
    {
      return (twom1000 * twom1000)
    }
  }
  if (hx > (1071001154 >>> 0))
  {
    if (hx < (1072734898 >>> 0))
    {
      hi = (x - ln2HI_1[xsb]!)
      lo = ln2LO_1[xsb]!
      k = ((((1 - xsb) | 0) - xsb) | 0)
    }
    else
    {
      k = toInt(((invln2_1 * x) + halF_1[xsb]!))
      t = k
      hi = (x - (t * ln2HI_1[0]!))
      lo = (t * ln2LO_1[0]!)
    }
    x = (hi - lo)
  }
  else
  {
    if (hx < (1043333120 >>> 0))
    {
      if ((huge_1 + x) > one)
      {
        return (one + x)
      }
    }
    else
    {
      k = 0
    }
  }
  t = (x * x)
  if (k >= (-1021 | 0))
  {
    {
      U32[1] = (((1072693248 + ((k << 20) | 0)) | 0) >>> 0)
      U32[0] = (0 >>> 0)
      twopk = F64[0]
    }
  }
  else
  {
    {
      U32[1] = (((1072693248 + ((((k + 1000) | 0) << 20) | 0)) | 0) >>> 0)
      U32[0] = (0 >>> 0)
      twopk = F64[0]
    }
  }
  c = (x - (t * (P1_1 + (t * (P2_1 + (t * (P3_1 + (t * (P4_1 + (t * P5_1))))))))))
  if (k === 0)
  {
    return (one - (((x * c) / (c - 2)) - x))
  }
  else
  {
    y = (one - ((lo - ((x * c) / (2 - c))) - hi))
  }
  if (k >= (-1021 | 0))
  {
    if (k === 1024)
    {
      return ((y * 2) * 8.98846567431158e+307)
    }
    return (y * twopk)
  }
  else
  {
    return ((y * twopk) * twom1000)
  }
}

export function gm_log(x: number): number {
  let hfsq = 0
  let f = 0
  let s = 0
  let z = 0
  let R = 0
  let w = 0
  let t1 = 0
  let t2 = 0
  let dk = 0
  let k = 0
  let hx = 0
  let i = 0
  let j = 0
  let lx = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
    lx = U32[0]
  }
  k = 0
  if (hx < 1048576)
  {
    if ((((((hx & 2147483647) | 0) >>> 0) | lx) >>> 0) === (0 >>> 0))
    {
      return ((-two54) / vzero)
    }
    if (hx < 0)
    {
      return ((x - x) / zero)
    }
    k = ((k - 54) | 0)
    x = (x * two54)
    {
      F64[0] = x
      hx = (U32[1] | 0)
    }
  }
  if (hx >= 2146435072)
  {
    return (x + x)
  }
  k = ((k + (((hx >> 20) - 1023) | 0)) | 0)
  hx = ((hx & 1048575) | 0)
  i = ((((hx + 614244) | 0) & 1048576) | 0)
  {
    F64[0] = x
    U32[1] = (((hx | ((i ^ 1072693248) | 0)) | 0) >>> 0)
    x = F64[0]
  }
  k = ((k + (i >> 20)) | 0)
  f = (x - 1)
  if (((1048575 & ((2 + hx) | 0)) | 0) < 3)
  {
    if (f === zero)
    {
      if (k === 0)
      {
        return zero
      }
      else
      {
        dk = k
        return ((dk * ln2_hi_1) + (dk * ln2_lo_1))
      }
    }
    R = ((f * f) * (0.5 - (0.3333333333333333 * f)))
    if (k === 0)
    {
      return (f - R)
    }
    else
    {
      dk = k
      return ((dk * ln2_hi_1) - ((R - (dk * ln2_lo_1)) - f))
    }
  }
  s = (f / (2 + f))
  dk = k
  z = (s * s)
  i = ((hx - 398458) | 0)
  w = (z * z)
  j = ((440401 - hx) | 0)
  t1 = (w * (Lg2_1 + (w * (Lg4_1 + (w * Lg6)))))
  t2 = (z * (Lg1_1 + (w * (Lg3_1 + (w * (Lg5 + (w * Lg7)))))))
  i = ((i | j) | 0)
  R = (t2 + t1)
  if (i > 0)
  {
    hfsq = ((0.5 * f) * f)
    if (k === 0)
    {
      return (f - (hfsq - (s * (hfsq + R))))
    }
    else
    {
      return ((dk * ln2_hi_1) - ((hfsq - ((s * (hfsq + R)) + (dk * ln2_lo_1))) - f))
    }
  }
  else
  {
    if (k === 0)
    {
      return (f - (s * (f - R)))
    }
    else
    {
      return ((dk * ln2_hi_1) - (((s * (f - R)) - (dk * ln2_lo_1)) - f))
    }
  }
}

export function gm_log10(x: number): number {
  let f = 0
  let hfsq = 0
  let hi = 0
  let lo = 0
  let r = 0
  let val_hi = 0
  let val_lo = 0
  let w = 0
  let y = 0
  let y2 = 0
  let i = 0
  let k = 0
  let hx = 0
  let lx = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
    lx = U32[0]
  }
  k = 0
  if (hx < 1048576)
  {
    if ((((((hx & 2147483647) | 0) >>> 0) | lx) >>> 0) === (0 >>> 0))
    {
      return ((-two54) / vzero)
    }
    if (hx < 0)
    {
      return ((x - x) / zero)
    }
    k = ((k - 54) | 0)
    x = (x * two54)
    {
      F64[0] = x
      hx = (U32[1] | 0)
    }
  }
  if (hx >= 2146435072)
  {
    return (x + x)
  }
  if ((hx === 1072693248) && (lx === (0 >>> 0)))
  {
    return zero
  }
  k = ((k + (((hx >> 20) - 1023) | 0)) | 0)
  hx = ((hx & 1048575) | 0)
  i = ((((hx + 614244) | 0) & 1048576) | 0)
  {
    F64[0] = x
    U32[1] = (((hx | ((i ^ 1072693248) | 0)) | 0) >>> 0)
    x = F64[0]
  }
  k = ((k + (i >> 20)) | 0)
  y = k
  f = (x - 1)
  hfsq = ((0.5 * f) * f)
  r = k_log1p(f)
  hi = (f - hfsq)
  {
    F64[0] = hi
    U32[0] = (0 >>> 0)
    hi = F64[0]
  }
  lo = (((f - hi) - hfsq) + r)
  val_hi = (hi * ivln10hi_1)
  y2 = (y * log10_2hi_1)
  val_lo = (((y * log10_2lo_1) + ((lo + hi) * ivln10lo_1)) + (lo * ivln10hi_1))
  w = (y2 + val_hi)
  val_lo = (val_lo + ((y2 - w) + val_hi))
  val_hi = w
  return (val_lo + val_hi)
}

export function gm_sinh(x: number): number {
  let t = 0
  let h = 0
  let ix = 0
  let jx = 0
  {
    F64[0] = x
    jx = (U32[1] | 0)
  }
  ix = ((jx & 2147483647) | 0)
  if (ix >= 2146435072)
  {
    return (x + x)
  }
  h = 0.5
  if (jx < 0)
  {
    h = (-h)
  }
  if (ix < 1077280768)
  {
    if (ix < 1043333120)
    {
      if ((shuge_1 + x) > one)
      {
        return x
      }
    }
    t = gm_expm1(Math.abs(x))
    if (ix < 1072693248)
    {
      return (h * ((2 * t) - ((t * t) / (t + one))))
    }
    return (h * (t + (t / (t + one))))
  }
  if (ix < 1082535490)
  {
    return (h * gm_exp(Math.abs(x)))
  }
  if (ix <= 1082536910)
  {
    return ((h * 2) * __ldexp_exp(Math.abs(x), (-1 | 0)))
  }
  return (x * shuge_1)
}

export function gm_cosh(x: number): number {
  let t = 0
  let w = 0
  let ix = 0
  {
    F64[0] = x
    ix = (U32[1] | 0)
  }
  ix = ((ix & 2147483647) | 0)
  if (ix >= 2146435072)
  {
    return (x * x)
  }
  if (ix < 1071001155)
  {
    t = gm_expm1(Math.abs(x))
    w = (one + t)
    if (ix < 1015021568)
    {
      return w
    }
    return (one + ((t * t) / (w + w)))
  }
  if (ix < 1077280768)
  {
    t = gm_exp(Math.abs(x))
    return ((half * t) + (half / t))
  }
  if (ix < 1082535490)
  {
    return (half * gm_exp(Math.abs(x)))
  }
  if (ix <= 1082536910)
  {
    return __ldexp_exp(Math.abs(x), (-1 | 0))
  }
  return (huge_1 * huge_1)
}

export function gm_tanh(x: number): number {
  let t = 0
  let z = 0
  let jx = 0
  let ix = 0
  {
    F64[0] = x
    jx = (U32[1] | 0)
  }
  ix = ((jx & 2147483647) | 0)
  if (ix >= 2146435072)
  {
    if (jx >= 0)
    {
      return ((one / x) + one)
    }
    else
    {
      return ((one / x) - one)
    }
  }
  if (ix < 1077280768)
  {
    if (ix < 1043333120)
    {
      if ((huge_1 + x) > one)
      {
        return x
      }
    }
    if (ix >= 1072693248)
    {
      t = gm_expm1((two * Math.abs(x)))
      z = (one - (two / (t + two)))
    }
    else
    {
      t = gm_expm1(((-two) * Math.abs(x)))
      z = ((-t) / (t + two))
    }
  }
  else
  {
    z = (one - tiny_1)
  }
  return ((jx >= 0) ? z : (-z))
}

function __kernel_sinf(x: number, y: number, iy: number): number {
  let z = 0
  let r = 0
  let v = 0
  z = fround(x * x)
  v = fround(z * x)
  r = fround(S2 + fround(z * fround(S3 + fround(z * S4))))
  if (iy === 0)
  {
    return fround(x + fround(v * fround(S1 + fround(z * r))))
  }
  else
  {
    return fround(x - fround(fround(fround(z * fround(fround(half * y) - fround(v * r))) - y) - fround(v * S1)))
  }
}

function __ieee754_rem_pio2f(x: number, y: Float32Array): number {
  let z = 0
  let w = 0
  let t = 0
  let r = 0
  let fn = 0
  let e0 = 0
  let i = 0
  let j = 0
  let nx = 0
  let n = 0
  let ix = 0
  let hx = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix <= 1061752792)
  {
    y[0] = x
    y[1] = fround(0)
    return 0
  }
  if (ix < 1075235812)
  {
    if (hx > 0)
    {
      z = fround(x - pio2_1)
      if ((((ix >>> 0) & 4294836224) >>> 0) !== (1070071808 >>> 0))
      {
        y[0] = fround(z - pio2_1t)
        y[1] = fround(fround(z - y[0]!) - pio2_1t)
      }
      else
      {
        z = fround(z - pio2_2)
        y[0] = fround(z - pio2_2t)
        y[1] = fround(fround(z - y[0]!) - pio2_2t)
      }
      return 1
    }
    else
    {
      z = fround(x + pio2_1)
      if ((((ix >>> 0) & 4294836224) >>> 0) !== (1070071808 >>> 0))
      {
        y[0] = fround(z + pio2_1t)
        y[1] = fround(fround(z - y[0]!) + pio2_1t)
      }
      else
      {
        z = fround(z + pio2_2)
        y[0] = fround(z + pio2_2t)
        y[1] = fround(fround(z - y[0]!) + pio2_2t)
      }
      return (-1 | 0)
    }
  }
  if (ix <= 1128861568)
  {
    t = Math.abs(x)
    n = toInt(fround(fround(t * invpio2) + half))
    fn = fround(n)
    r = fround(t - fround(fn * pio2_1))
    w = fround(fn * pio2_1t)
    if ((n < 32) && ((((ix >>> 0) & 4292870144) >>> 0) !== (((npio2_hw[((n - 1) | 0)]! >>> 0) & 4292870144) >>> 0)))
    {
      y[0] = fround(r - w)
    }
    else
    {
      let high = 0
      j = (ix >> 23)
      y[0] = fround(r - w)
      {
        F32[0] = y[0]!
        high = U32[0]
      }
      i = ((((j >>> 0) - (((high >>> 23) & (255 >>> 0)) >>> 0)) >>> 0) | 0)
      if (i > 8)
      {
        t = r
        w = fround(fn * pio2_2)
        r = fround(t - w)
        w = fround(fround(fn * pio2_2t) - fround(fround(t - r) - w))
        y[0] = fround(r - w)
        {
          F32[0] = y[0]!
          high = U32[0]
        }
        i = ((((j >>> 0) - (((high >>> 23) & (255 >>> 0)) >>> 0)) >>> 0) | 0)
        if (i > 25)
        {
          t = r
          w = fround(fn * pio2_3)
          r = fround(t - w)
          w = fround(fround(fn * pio2_3t) - fround(fround(t - r) - w))
          y[0] = fround(r - w)
        }
      }
    }
    y[1] = fround(fround(r - y[0]!) - w)
    if (hx < 0)
    {
      y[0] = (-y[0]!)
      y[1] = (-y[1]!)
      return (-n | 0)
    }
    else
    {
      return n
    }
  }
  if (ix >= 2139095040)
  {
    y[0] = y[1] = fround(x - x)
    return 0
  }
  e0 = (((ix >> 23) - 134) | 0)
  {
    U32[0] = (((ix - ((e0 << 23) | 0)) | 0) >>> 0)
    z = F32[0]
  }
  for (i = 0; (i < 2); i++)
  {
    tx_ieee754_rem_pio2f[i] = fround(toInt(z))
    z = fround(fround(z - tx_ieee754_rem_pio2f[i]!) * two8)
  }
  tx_ieee754_rem_pio2f[2] = z
  nx = 3
  while (tx_ieee754_rem_pio2f[((nx - 1) | 0)]! === zero)
  {
    nx--
  }
  n = __kernel_rem_pio2f(tx_ieee754_rem_pio2f, y, e0, nx, 2)
  if (hx < 0)
  {
    y[0] = (-y[0]!)
    y[1] = (-y[1]!)
    return (-n | 0)
  }
  return n
}

function __kernel_cosf(x: number, y: number): number {
  let hz = 0
  let z = 0
  let r = 0
  let w = 0
  z = fround(x * x)
  r = fround(z * fround(C1 + fround(z * fround(C2 + fround(z * C3)))))
  hz = fround(fround(0.5) * z)
  w = fround(one - hz)
  return fround(w + fround(fround(fround(one - w) - hz) + fround(fround(z * r) - fround(x * y))))
}

function __kernel_tanf(x: number, y: number, iy: number): number {
  let z = 0
  let r = 0
  let v = 0
  let w = 0
  let s = 0
  let ix = 0
  let hx = 0
  {
    F32[0] = x
    hx = (U32[0] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix >= 1059889472)
  {
    if (hx < 0)
    {
      x = (-x)
      y = (-y)
    }
    z = fround(pio4 - x)
    w = fround(pio4lo - y)
    x = fround(z + w)
    y = fround(0)
  }
  z = fround(x * x)
  w = fround(z * z)
  r = fround(T[1]! + fround(w * fround(T[3]! + fround(w * T[5]!))))
  v = fround(z * fround(T[2]! + fround(w * T[4]!)))
  s = fround(z * x)
  r = fround(y + fround(z * fround(fround(s * fround(r + v)) + y)))
  r = fround(r + fround(T[0]! * s))
  w = fround(x + r)
  if (ix >= 1059889472)
  {
    v = fround(iy)
    return fround(fround(((1 - (((hx >> 30) & 2) | 0)) | 0)) * fround(v - fround(fround(2) * fround(x - fround(fround(fround(w * w) / fround(w + v)) - r)))))
  }
  if (iy === 1)
  {
    return w
  }
  else
  {
    let a = 0
    let t = 0
    let i = 0
    z = w
    {
      F32[0] = z
      i = (U32[0] | 0)
    }
    {
      U32[0] = (((i >>> 0) & 4294963200) >>> 0)
      z = F32[0]
    }
    v = fround(r - fround(z - x))
    t = a = fround((-fround(1)) / w)
    {
      F32[0] = t
      i = (U32[0] | 0)
    }
    {
      U32[0] = (((i >>> 0) & 4294963200) >>> 0)
      t = F32[0]
    }
    s = fround(fround(1) + fround(t * z))
    return fround(t + fround(a * fround(s + fround(t * v))))
  }
}

export function gm_scalbnf(x: number, n: number): number {
  let k = 0
  let ix = 0
  {
    F32[0] = x
    ix = (U32[0] | 0)
  }
  k = (((ix & 2139095040) | 0) >> 23)
  if (k === 0)
  {
    if (((ix & 2147483647) | 0) === 0)
    {
      return x
    }
    x = fround(x * two25)
    {
      F32[0] = x
      ix = (U32[0] | 0)
    }
    k = (((((ix & 2139095040) | 0) >> 23) - 25) | 0)
    if (n < (-50000 | 0))
    {
      return fround(tiny * x)
    }
  }
  if (k === 255)
  {
    return fround(x + x)
  }
  k = ((k + n) | 0)
  if (k > 254)
  {
    return fround(huge * gm_copysignf(huge, x))
  }
  if (k > 0)
  {
    {
      U32[0] = (((((ix >>> 0) & 2155872255) >>> 0) | (((k << 23) | 0) >>> 0)) >>> 0)
      x = F32[0]
    }
    return x
  }
  if (k <= (-25 | 0))
  {
    if (n > 50000)
    {
      return fround(huge * gm_copysignf(huge, x))
    }
    else
    {
      return fround(tiny * gm_copysignf(tiny, x))
    }
  }
  k = ((k + 25) | 0)
  {
    U32[0] = (((((ix >>> 0) & 2155872255) >>> 0) | (((k << 23) | 0) >>> 0)) >>> 0)
    x = F32[0]
  }
  return fround(x * twom25)
}

function k_log1pf(f: number): number {
  let hfsq = 0
  let s = 0
  let z = 0
  let R = 0
  let w = 0
  let t1 = 0
  let t2 = 0
  s = fround(f / fround(fround(2) + f))
  z = fround(s * s)
  w = fround(z * z)
  t1 = fround(w * fround(Lg2_2 + fround(w * Lg4_2)))
  t2 = fround(z * fround(Lg1_2 + fround(w * Lg3_2)))
  R = fround(t2 + t1)
  hfsq = fround(fround(fround(0.5) * f) * f)
  return fround(s * fround(hfsq + R))
}

export function gm_expm1f(x: number): number {
  let y = 0
  let hi = 0
  let lo = 0
  let c = 0
  let t = 0
  let e = 0
  let hxs = 0
  let hfx = 0
  let r1 = 0
  let k = 0
  let xsb = 0
  let hx = 0
  {
    F32[0] = x
    hx = U32[0]
  }
  xsb = (((hx & 2147483648) >>> 0) | 0)
  if (xsb === 0)
  {
    y = x
  }
  else
  {
    y = (-x)
  }
  hx = ((hx & (2147483647 >>> 0)) >>> 0)
  if (hx >= (1100331076 >>> 0))
  {
    if (hx >= (1118925336 >>> 0))
    {
      if (hx > (2139095040 >>> 0))
      {
        return fround(x + x)
      }
      if (hx === (2139095040 >>> 0))
      {
        return ((xsb === 0) ? x : (-1))
      }
      if (x > o_threshold)
      {
        return fround(huge * huge)
      }
    }
    if (xsb !== 0)
    {
      if (fround(x + tiny) < fround(0))
      {
        return fround(tiny - one)
      }
    }
  }
  if (hx > (1051816472 >>> 0))
  {
    if (hx < (1065686418 >>> 0))
    {
      if (xsb === 0)
      {
        hi = fround(x - ln2_hi)
        lo = ln2_lo
        k = 1
      }
      else
      {
        hi = fround(x + ln2_hi)
        lo = (-ln2_lo)
        k = (-1 | 0)
      }
    }
    else
    {
      k = toInt(fround(fround(invln2 * x) + ((xsb === 0) ? fround(0.5) : fround((-0.5)))))
      t = fround(k)
      hi = fround(x - fround(t * ln2_hi))
      lo = fround(t * ln2_lo)
    }
    x = fround(hi - lo)
    c = fround(fround(hi - x) - lo)
  }
  else
  {
    if (hx < (855638016 >>> 0))
    {
      t = fround(huge + x)
      return fround(x - fround(t - fround(huge + x)))
    }
    else
    {
      k = 0
    }
  }
  hfx = fround(fround(0.5) * x)
  hxs = fround(x * hfx)
  r1 = fround(one + fround(hxs * fround(Q1 + fround(hxs * fround(Q2 + fround(hxs * fround(Q3 + fround(hxs * fround(Q4 + fround(hxs * Q5))))))))))
  t = fround(fround(3) - fround(r1 * hfx))
  e = fround(hxs * fround(fround(r1 - t) / fround(fround(6) - fround(x * t))))
  if (k === 0)
  {
    return fround(x - fround(fround(x * e) - hxs))
  }
  else
  {
    e = fround(fround(x * fround(e - c)) - c)
    e = fround(e - hxs)
    if (k === (-1 | 0))
    {
      return fround(fround(fround(0.5) * fround(x - e)) - fround(0.5))
    }
    if (k === 1)
    {
      if (x < fround((-0.25)))
      {
        return fround((-fround(2)) * fround(e - fround(x + fround(0.5))))
      }
      else
      {
        return fround(one + fround(fround(2) * fround(x - e)))
      }
    }
    if ((k <= (-2 | 0)) || (k > 56))
    {
      let i = 0
      y = fround(one - fround(e - x))
      {
        F32[0] = y
        i = (U32[0] | 0)
      }
      {
        U32[0] = (((i + ((k << 23) | 0)) | 0) >>> 0)
        y = F32[0]
      }
      return fround(y - one)
    }
    t = one
    if (k < 23)
    {
      let i = 0
      {
        U32[0] = (((1065353216 - (16777216 >> k)) | 0) >>> 0)
        t = F32[0]
      }
      y = fround(t - fround(e - x))
      {
        F32[0] = y
        i = (U32[0] | 0)
      }
      {
        U32[0] = (((i + ((k << 23) | 0)) | 0) >>> 0)
        y = F32[0]
      }
    }
    else
    {
      let i = 0
      {
        U32[0] = (((((127 - k) | 0) << 23) | 0) >>> 0)
        t = F32[0]
      }
      y = fround(x - fround(e + t))
      y = fround(y + one)
      {
        F32[0] = y
        i = (U32[0] | 0)
      }
      {
        U32[0] = (((i + ((k << 23) | 0)) | 0) >>> 0)
        y = F32[0]
      }
    }
  }
  return y
}

function __ldexp_expf(x: number, expt: number): number {
  let exp_x = 0
  let scale = 0
  exp_x = __frexp_expf(x, ex_expt_ldexp_expf)
  expt = ((expt + ex_expt_ldexp_expf[0]!) | 0)
  {
    U32[0] = (((((127 + expt) | 0) << 23) | 0) >>> 0)
    scale = F32[0]
  }
  return fround(exp_x * scale)
}

function __kernel_sin(x: number, y: number, iy: number): number {
  let z = 0
  let r = 0
  let v = 0
  let w = 0
  z = (x * x)
  w = (z * z)
  r = ((S2_1 + (z * (S3_1 + (z * S4_1)))) + ((z * w) * (S5 + (z * S6))))
  v = (z * x)
  if (iy === 0)
  {
    return (x + (v * (S1_1 + (z * r))))
  }
  else
  {
    return (x - (((z * ((half * y) - (v * r))) - y) - (v * S1_1)))
  }
}

function __ieee754_rem_pio2(x: number, y: Float64Array): number {
  let z = 0
  let w = 0
  let t = 0
  let r = 0
  let fn = 0
  let e0 = 0
  let i = 0
  let j = 0
  let nx = 0
  let n = 0
  let ix = 0
  let hx = 0
  let low = 0
  let to_medium = false
  medium: {
    {
      F64[0] = x
      hx = (U32[1] | 0)
    }
    ix = ((hx & 2147483647) | 0)
    if (ix <= 1074752122)
    {
      if (((ix & 1048575) | 0) === 598523)
      {
        to_medium = true
        break medium
      }
      if (ix <= 1073928572)
      {
        if (hx > 0)
        {
          z = (x - pio2_1_1)
          y[0] = (z - pio2_1t_1)
          y[1] = ((z - y[0]!) - pio2_1t_1)
          return 1
        }
        else
        {
          z = (x + pio2_1_1)
          y[0] = (z + pio2_1t_1)
          y[1] = ((z - y[0]!) + pio2_1t_1)
          return (-1 | 0)
        }
      }
      else
      {
        if (hx > 0)
        {
          z = (x - (2 * pio2_1_1))
          y[0] = (z - (2 * pio2_1t_1))
          y[1] = ((z - y[0]!) - (2 * pio2_1t_1))
          return 2
        }
        else
        {
          z = (x + (2 * pio2_1_1))
          y[0] = (z + (2 * pio2_1t_1))
          y[1] = ((z - y[0]!) + (2 * pio2_1t_1))
          return (-2 | 0)
        }
      }
    }
    if (ix <= 1075594811)
    {
      if (ix <= 1075183036)
      {
        if (ix === 1074977148)
        {
          to_medium = true
          break medium
        }
        if (hx > 0)
        {
          z = (x - (3 * pio2_1_1))
          y[0] = (z - (3 * pio2_1t_1))
          y[1] = ((z - y[0]!) - (3 * pio2_1t_1))
          return 3
        }
        else
        {
          z = (x + (3 * pio2_1_1))
          y[0] = (z + (3 * pio2_1t_1))
          y[1] = ((z - y[0]!) + (3 * pio2_1t_1))
          return (-3 | 0)
        }
      }
      else
      {
        if (ix === 1075388923)
        {
          to_medium = true
          break medium
        }
        if (hx > 0)
        {
          z = (x - (4 * pio2_1_1))
          y[0] = (z - (4 * pio2_1t_1))
          y[1] = ((z - y[0]!) - (4 * pio2_1t_1))
          return 4
        }
        else
        {
          z = (x + (4 * pio2_1_1))
          y[0] = (z + (4 * pio2_1t_1))
          y[1] = ((z - y[0]!) + (4 * pio2_1t_1))
          return (-4 | 0)
        }
      }
    }
  }
  if (to_medium || (ix < 1094263291))
  {
    fn = rnint((x * invpio2_1))
    n = toInt(fn)
    r = (x - (fn * pio2_1_1))
    w = (fn * pio2_1t_1)
    {
      let high = 0
      j = (ix >> 20)
      y[0] = (r - w)
      {
        F64[0] = y[0]!
        high = U32[1]
      }
      i = ((((j >>> 0) - (((high >>> 20) & (2047 >>> 0)) >>> 0)) >>> 0) | 0)
      if (i > 16)
      {
        t = r
        w = (fn * pio2_2_1)
        r = (t - w)
        w = ((fn * pio2_2t_1) - ((t - r) - w))
        y[0] = (r - w)
        {
          F64[0] = y[0]!
          high = U32[1]
        }
        i = ((((j >>> 0) - (((high >>> 20) & (2047 >>> 0)) >>> 0)) >>> 0) | 0)
        if (i > 49)
        {
          t = r
          w = (fn * pio2_3_1)
          r = (t - w)
          w = ((fn * pio2_3t_1) - ((t - r) - w))
          y[0] = (r - w)
        }
      }
    }
    y[1] = ((r - y[0]!) - w)
    return n
  }
  if (ix >= 2146435072)
  {
    y[0] = y[1] = (x - x)
    return 0
  }
  {
    F64[0] = x
    low = U32[0]
  }
  e0 = (((ix >> 20) - 1046) | 0)
  {
    U32[1] = (((ix - ((e0 << 20) | 0)) | 0) >>> 0)
    U32[0] = low
    z = F64[0]
  }
  for (i = 0; (i < 2); i++)
  {
    tx_ieee754_rem_pio2[i] = toInt(z)
    z = ((z - tx_ieee754_rem_pio2[i]!) * two24)
  }
  tx_ieee754_rem_pio2[2] = z
  nx = 3
  while (tx_ieee754_rem_pio2[((nx - 1) | 0)]! === zero)
  {
    nx--
  }
  n = __kernel_rem_pio2(tx_ieee754_rem_pio2, ty_ieee754_rem_pio2, e0, nx, 1)
  if (hx < 0)
  {
    y[0] = (-ty_ieee754_rem_pio2[0]!)
    y[1] = (-ty_ieee754_rem_pio2[1]!)
    return (-n | 0)
  }
  y[0] = ty_ieee754_rem_pio2[0]!
  y[1] = ty_ieee754_rem_pio2[1]!
  return n
}

function __kernel_cos(x: number, y: number): number {
  let hz = 0
  let z = 0
  let r = 0
  let w = 0
  z = (x * x)
  w = (z * z)
  r = ((z * (C1_1 + (z * (C2_1 + (z * C3_1))))) + ((w * w) * (C4 + (z * (C5 + (z * C6))))))
  hz = (0.5 * z)
  w = (one - hz)
  return (w + (((one - w) - hz) + ((z * r) - (x * y))))
}

function __kernel_tan(x: number, y: number, iy: number): number {
  let z = 0
  let r = 0
  let v = 0
  let w = 0
  let s = 0
  let ix = 0
  let hx = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
  }
  ix = ((hx & 2147483647) | 0)
  if (ix >= 1072010280)
  {
    if (hx < 0)
    {
      x = (-x)
      y = (-y)
    }
    z = (xxx[14]! - x)
    w = (xxx[15]! - y)
    x = (z + w)
    y = 0
  }
  z = (x * x)
  w = (z * z)
  r = (xxx[1]! + (w * (xxx[3]! + (w * (xxx[5]! + (w * (xxx[7]! + (w * (xxx[9]! + (w * xxx[11]!))))))))))
  v = (z * (xxx[2]! + (w * (xxx[4]! + (w * (xxx[6]! + (w * (xxx[8]! + (w * (xxx[10]! + (w * xxx[12]!)))))))))))
  s = (z * x)
  r = (y + (z * ((s * (r + v)) + y)))
  r = (r + (xxx[0]! * s))
  w = (x + r)
  if (ix >= 1072010280)
  {
    v = iy
    return (((1 - (((hx >> 30) & 2) | 0)) | 0) * (v - (2 * (x - (((w * w) / (w + v)) - r)))))
  }
  if (iy === 1)
  {
    return w
  }
  else
  {
    let a = 0
    let t = 0
    z = w
    {
      F64[0] = z
      U32[0] = (0 >>> 0)
      z = F64[0]
    }
    v = (r - (z - x))
    t = a = ((-1) / w)
    {
      F64[0] = t
      U32[0] = (0 >>> 0)
      t = F64[0]
    }
    s = (1 + (t * z))
    return (t + (a * (s + (t * v))))
  }
}

function k_log1p(f: number): number {
  let hfsq = 0
  let s = 0
  let z = 0
  let R = 0
  let w = 0
  let t1 = 0
  let t2 = 0
  s = (f / (2 + f))
  z = (s * s)
  w = (z * z)
  t1 = (w * (Lg2_1 + (w * (Lg4_1 + (w * Lg6)))))
  t2 = (z * (Lg1_1 + (w * (Lg3_1 + (w * (Lg5 + (w * Lg7)))))))
  R = (t2 + t1)
  hfsq = ((0.5 * f) * f)
  return (s * (hfsq + R))
}

export function gm_expm1(x: number): number {
  let y = 0
  let hi = 0
  let lo = 0
  let c = 0
  let t = 0
  let e = 0
  let hxs = 0
  let hfx = 0
  let r1 = 0
  let twopk = 0
  let k = 0
  let xsb = 0
  let hx = 0
  {
    F64[0] = x
    hx = U32[1]
  }
  xsb = (((hx & 2147483648) >>> 0) | 0)
  hx = ((hx & (2147483647 >>> 0)) >>> 0)
  if (hx >= (1078159482 >>> 0))
  {
    if (hx >= (1082535490 >>> 0))
    {
      if (hx >= (2146435072 >>> 0))
      {
        let low = 0
        {
          F64[0] = x
          low = U32[0]
        }
        if (((((hx & (1048575 >>> 0)) >>> 0) | low) >>> 0) !== (0 >>> 0))
        {
          return (x + x)
        }
        else
        {
          return ((xsb === 0) ? x : (-1))
        }
      }
      if (x > o_threshold_1)
      {
        return (huge_1 * huge_1)
      }
    }
    if (xsb !== 0)
    {
      if ((x + tiny_1) < 0)
      {
        return (tiny_1 - one)
      }
    }
  }
  if (hx > (1071001154 >>> 0))
  {
    if (hx < (1072734898 >>> 0))
    {
      if (xsb === 0)
      {
        hi = (x - ln2_hi_1)
        lo = ln2_lo_1
        k = 1
      }
      else
      {
        hi = (x + ln2_hi_1)
        lo = (-ln2_lo_1)
        k = (-1 | 0)
      }
    }
    else
    {
      k = toInt(((invln2_1 * x) + ((xsb === 0) ? 0.5 : (-0.5))))
      t = k
      hi = (x - (t * ln2_hi_1))
      lo = (t * ln2_lo_1)
    }
    x = (hi - lo)
    c = ((hi - x) - lo)
  }
  else
  {
    if (hx < (1016070144 >>> 0))
    {
      t = (huge_1 + x)
      return (x - (t - (huge_1 + x)))
    }
    else
    {
      k = 0
    }
  }
  hfx = (0.5 * x)
  hxs = (x * hfx)
  r1 = (one + (hxs * (Q1_1 + (hxs * (Q2_1 + (hxs * (Q3_1 + (hxs * (Q4_1 + (hxs * Q5_1))))))))))
  t = (3 - (r1 * hfx))
  e = (hxs * ((r1 - t) / (6 - (x * t))))
  if (k === 0)
  {
    return (x - ((x * e) - hxs))
  }
  else
  {
    {
      U32[1] = (((1072693248 + ((k << 20) | 0)) | 0) >>> 0)
      U32[0] = (0 >>> 0)
      twopk = F64[0]
    }
    e = ((x * (e - c)) - c)
    e = (e - hxs)
    if (k === (-1 | 0))
    {
      return ((0.5 * (x - e)) - 0.5)
    }
    if (k === 1)
    {
      if (x < (-0.25))
      {
        return ((-2) * (e - (x + 0.5)))
      }
      else
      {
        return (one + (2 * (x - e)))
      }
    }
    if ((k <= (-2 | 0)) || (k > 56))
    {
      y = (one - (e - x))
      if (k === 1024)
      {
        y = ((y * 2) * 8.98846567431158e+307)
      }
      else
      {
        y = (y * twopk)
      }
      return (y - one)
    }
    t = one
    if (k < 20)
    {
      {
        F64[0] = t
        U32[1] = (((1072693248 - (2097152 >> k)) | 0) >>> 0)
        t = F64[0]
      }
      y = (t - (e - x))
      y = (y * twopk)
    }
    else
    {
      {
        F64[0] = t
        U32[1] = (((((1023 - k) | 0) << 20) | 0) >>> 0)
        t = F64[0]
      }
      y = (x - (e + t))
      y = (y + one)
      y = (y * twopk)
    }
  }
  return y
}

function __ldexp_exp(x: number, expt: number): number {
  let exp_x = 0
  let scale = 0
  exp_x = __frexp_exp(x, ex_expt_ldexp_exp)
  expt = ((expt + ex_expt_ldexp_exp[0]!) | 0)
  {
    U32[1] = (((((1023 + expt) | 0) << 20) | 0) >>> 0)
    U32[0] = (0 >>> 0)
    scale = F64[0]
  }
  return (exp_x * scale)
}

function __kernel_rem_pio2f(x: Float32Array, y: Float32Array, e0: number, nx: number, prec: number): number {
  let jz = 0
  let jx = 0
  let jv = 0
  let jp = 0
  let jk = 0
  let carry = 0
  let n = 0
  let i = 0
  let j = 0
  let k = 0
  let m = 0
  let q0 = 0
  let ih = 0
  let z = 0
  let fw = 0
  jk = init_jk[prec]!
  jp = jk
  jx = ((nx - 1) | 0)
  jv = ((((e0 - 3) | 0) / 8) | 0)
  if (jv < 0)
  {
    jv = 0
  }
  q0 = ((e0 - Math.imul(8, ((jv + 1) | 0))) | 0)
  j = ((jv - jx) | 0)
  m = ((jx + jk) | 0)
  for (i = 0; (i <= m); (i++, j++))
  {
    f_kernel_rem_pio2f[i] = ((j < 0) ? zero : fround(ipio2[j]!))
  }
  for (i = 0; (i <= jk); i++)
  {
    for ((j = 0, fw = fround(0)); (j <= jx); j++)
    {
      fw = fround(fw + fround(x[j]! * f_kernel_rem_pio2f[((((jx + i) | 0) - j) | 0)]!))
    }
    q_kernel_rem_pio2f[i] = fw
  }
  jz = jk
  recompute: for (;;) {
    for (((i = 0, j = jz), z = q_kernel_rem_pio2f[jz]!); (j > 0); (i++, j--))
    {
      fw = fround(toInt(fround(twon8 * z)))
      iq_kernel_rem_pio2f[i] = toInt(fround(z - fround(two8 * fw)))
      z = fround(q_kernel_rem_pio2f[((j - 1) | 0)]! + fw)
    }
    z = gm_scalbnf(z, q0)
    z = fround(z - fround(fround(8) * Math.floor(fround(z * fround(0.125)))))
    n = toInt(z)
    z = fround(z - fround(n))
    ih = 0
    if (q0 > 0)
    {
      i = (iq_kernel_rem_pio2f[((jz - 1) | 0)]! >> ((8 - q0) | 0))
      n = ((n + i) | 0)
      iq_kernel_rem_pio2f[((jz - 1) | 0)] = ((iq_kernel_rem_pio2f[((jz - 1) | 0)]! - ((i << ((8 - q0) | 0)) | 0)) | 0)
      ih = (iq_kernel_rem_pio2f[((jz - 1) | 0)]! >> ((7 - q0) | 0))
    }
    else
    {
      if (q0 === 0)
      {
        ih = (iq_kernel_rem_pio2f[((jz - 1) | 0)]! >> 7)
      }
      else
      {
        if (z >= fround(0.5))
        {
          ih = 2
        }
      }
    }
    if (ih > 0)
    {
      n = ((n + 1) | 0)
      carry = 0
      for (i = 0; (i < jz); i++)
      {
        j = iq_kernel_rem_pio2f[i]!
        if (carry === 0)
        {
          if (j !== 0)
          {
            carry = 1
            iq_kernel_rem_pio2f[i] = ((256 - j) | 0)
          }
        }
        else
        {
          iq_kernel_rem_pio2f[i] = ((255 - j) | 0)
        }
      }
      if (q0 > 0)
      {
        switch (q0) {
          case 1:
            iq_kernel_rem_pio2f[((jz - 1) | 0)] = ((iq_kernel_rem_pio2f[((jz - 1) | 0)]! & 127) | 0)
          break
          case 2:
            iq_kernel_rem_pio2f[((jz - 1) | 0)] = ((iq_kernel_rem_pio2f[((jz - 1) | 0)]! & 63) | 0)
          break
        }
      }
      if (ih === 2)
      {
        z = fround(one - z)
        if (carry !== 0)
        {
          z = fround(z - gm_scalbnf(one, q0))
        }
      }
    }
    if (z === zero)
    {
      j = 0
      for (i = ((jz - 1) | 0); (i >= jk); i--)
      {
        j = ((j | iq_kernel_rem_pio2f[i]!) | 0)
      }
      if (j === 0)
      {
        for (k = 1; (iq_kernel_rem_pio2f[((jk - k) | 0)]! === 0); k++)
        {
        }
        for (i = ((jz + 1) | 0); (i <= ((jz + k) | 0)); i++)
        {
          f_kernel_rem_pio2f[((jx + i) | 0)] = fround(ipio2[((jv + i) | 0)]!)
          for ((j = 0, fw = fround(0)); (j <= jx); j++)
          {
            fw = fround(fw + fround(x[j]! * f_kernel_rem_pio2f[((((jx + i) | 0) - j) | 0)]!))
          }
          q_kernel_rem_pio2f[i] = fw
        }
        jz = ((jz + k) | 0)
        continue recompute
      }
    }
    if (z === fround(0))
    {
      jz = ((jz - 1) | 0)
      q0 = ((q0 - 8) | 0)
      while (iq_kernel_rem_pio2f[jz]! === 0)
      {
        jz--
        q0 = ((q0 - 8) | 0)
      }
    }
    else
    {
      z = gm_scalbnf(z, (-q0 | 0))
      if (z >= two8)
      {
        fw = fround(toInt(fround(twon8 * z)))
        iq_kernel_rem_pio2f[jz] = toInt(fround(z - fround(two8 * fw)))
        jz = ((jz + 1) | 0)
        q0 = ((q0 + 8) | 0)
        iq_kernel_rem_pio2f[jz] = toInt(fw)
      }
      else
      {
        iq_kernel_rem_pio2f[jz] = toInt(z)
      }
    }
    fw = gm_scalbnf(one, q0)
    for (i = jz; (i >= 0); i--)
    {
      q_kernel_rem_pio2f[i] = fround(fw * fround(iq_kernel_rem_pio2f[i]!))
      fw = fround(fw * twon8)
    }
    for (i = jz; (i >= 0); i--)
    {
      for ((fw = fround(0), k = 0); ((k <= jp) && (k <= ((jz - i) | 0))); k++)
      {
        fw = fround(fw + fround(PIo2[k]! * q_kernel_rem_pio2f[((i + k) | 0)]!))
      }
      fq_kernel_rem_pio2f[((jz - i) | 0)] = fw
    }
    switch (prec) {
      case 0:
        fw = fround(0)
      for (i = jz; (i >= 0); i--)
      {
        fw = fround(fw + fq_kernel_rem_pio2f[i]!)
      }
      y[0] = ((ih === 0) ? fw : (-fw))
      break
      case 1:
        case 2:
          fw = fround(0)
      for (i = jz; (i >= 0); i--)
      {
        fw = fround(fw + fq_kernel_rem_pio2f[i]!)
      }
      fw = fw
      y[0] = ((ih === 0) ? fw : (-fw))
      fw = fround(fq_kernel_rem_pio2f[0]! - fw)
      for (i = 1; (i <= jz); i++)
      {
        fw = fround(fw + fq_kernel_rem_pio2f[i]!)
      }
      y[1] = ((ih === 0) ? fw : (-fw))
      break
      case 3:
        for (i = jz; (i > 0); i--)
        {
          fw = fround(fq_kernel_rem_pio2f[((i - 1) | 0)]! + fq_kernel_rem_pio2f[i]!)
          fq_kernel_rem_pio2f[i] = fround(fq_kernel_rem_pio2f[i]! + fround(fq_kernel_rem_pio2f[((i - 1) | 0)]! - fw))
          fq_kernel_rem_pio2f[((i - 1) | 0)] = fw
        }
      for (i = jz; (i > 1); i--)
      {
        fw = fround(fq_kernel_rem_pio2f[((i - 1) | 0)]! + fq_kernel_rem_pio2f[i]!)
        fq_kernel_rem_pio2f[i] = fround(fq_kernel_rem_pio2f[i]! + fround(fq_kernel_rem_pio2f[((i - 1) | 0)]! - fw))
        fq_kernel_rem_pio2f[((i - 1) | 0)] = fw
      }
      for ((fw = fround(0), i = jz); (i >= 2); i--)
      {
        fw = fround(fw + fq_kernel_rem_pio2f[i]!)
      }
      if (ih === 0)
      {
        y[0] = fq_kernel_rem_pio2f[0]!
        y[1] = fq_kernel_rem_pio2f[1]!
        y[2] = fw
      }
      else
      {
        y[0] = (-fq_kernel_rem_pio2f[0]!)
        y[1] = (-fq_kernel_rem_pio2f[1]!)
        y[2] = (-fw)
      }
    }
    return ((n & 7) | 0)
    break
  }
}

export function gm_copysignf(x: number, y: number): number {
  let ix = 0
  let iy = 0
  {
    F32[0] = x
    ix = U32[0]
  }
  {
    F32[0] = y
    iy = U32[0]
  }
  {
    U32[0] = ((((ix & (2147483647 >>> 0)) >>> 0) | ((iy & 2147483648) >>> 0)) >>> 0)
    x = F32[0]
  }
  return x
}

function __frexp_expf(x: number, expt: Int32Array): number {
  let exp_x = 0
  let hx = 0
  exp_x = gm_expf(fround(x - kln2))
  {
    F32[0] = exp_x
    hx = U32[0]
  }
  expt[0] = ((((((hx >>> 23) - (((127 + 127) | 0) >>> 0)) >>> 0) + k) >>> 0) | 0)
  {
    U32[0] = ((((hx & (8388607 >>> 0)) >>> 0) | (((((127 + 127) | 0) << 23) | 0) >>> 0)) >>> 0)
    exp_x = F32[0]
  }
  return exp_x
}

function rnint(x: number): number {
  return ((x + 6755399441055744) - 6755399441055744)
}

function __kernel_rem_pio2(x: Float64Array, y: Float64Array, e0: number, nx: number, prec: number): number {
  let jz = 0
  let jx = 0
  let jv = 0
  let jp = 0
  let jk = 0
  let carry = 0
  let n = 0
  let i = 0
  let j = 0
  let k = 0
  let m = 0
  let q0 = 0
  let ih = 0
  let z = 0
  let fw = 0
  jk = init_jk_1[prec]!
  jp = jk
  jx = ((nx - 1) | 0)
  jv = ((((e0 - 3) | 0) / 24) | 0)
  if (jv < 0)
  {
    jv = 0
  }
  q0 = ((e0 - Math.imul(24, ((jv + 1) | 0))) | 0)
  j = ((jv - jx) | 0)
  m = ((jx + jk) | 0)
  for (i = 0; (i <= m); (i++, j++))
  {
    f_kernel_rem_pio2[i] = ((j < 0) ? zero : ipio2_1[j]!)
  }
  for (i = 0; (i <= jk); i++)
  {
    for ((j = 0, fw = 0); (j <= jx); j++)
    {
      fw = (fw + (x[j]! * f_kernel_rem_pio2[((((jx + i) | 0) - j) | 0)]!))
    }
    q_kernel_rem_pio2[i] = fw
  }
  jz = jk
  recompute: for (;;) {
    for (((i = 0, j = jz), z = q_kernel_rem_pio2[jz]!); (j > 0); (i++, j--))
    {
      fw = toInt((twon24 * z))
      iq_kernel_rem_pio2[i] = toInt((z - (two24 * fw)))
      z = (q_kernel_rem_pio2[((j - 1) | 0)]! + fw)
    }
    z = gm_scalbn(z, q0)
    z = (z - (8 * Math.floor((z * 0.125))))
    n = toInt(z)
    z = (z - n)
    ih = 0
    if (q0 > 0)
    {
      i = (iq_kernel_rem_pio2[((jz - 1) | 0)]! >> ((24 - q0) | 0))
      n = ((n + i) | 0)
      iq_kernel_rem_pio2[((jz - 1) | 0)] = ((iq_kernel_rem_pio2[((jz - 1) | 0)]! - ((i << ((24 - q0) | 0)) | 0)) | 0)
      ih = (iq_kernel_rem_pio2[((jz - 1) | 0)]! >> ((23 - q0) | 0))
    }
    else
    {
      if (q0 === 0)
      {
        ih = (iq_kernel_rem_pio2[((jz - 1) | 0)]! >> 23)
      }
      else
      {
        if (z >= 0.5)
        {
          ih = 2
        }
      }
    }
    if (ih > 0)
    {
      n = ((n + 1) | 0)
      carry = 0
      for (i = 0; (i < jz); i++)
      {
        j = iq_kernel_rem_pio2[i]!
        if (carry === 0)
        {
          if (j !== 0)
          {
            carry = 1
            iq_kernel_rem_pio2[i] = ((16777216 - j) | 0)
          }
        }
        else
        {
          iq_kernel_rem_pio2[i] = ((16777215 - j) | 0)
        }
      }
      if (q0 > 0)
      {
        switch (q0) {
          case 1:
            iq_kernel_rem_pio2[((jz - 1) | 0)] = ((iq_kernel_rem_pio2[((jz - 1) | 0)]! & 8388607) | 0)
          break
          case 2:
            iq_kernel_rem_pio2[((jz - 1) | 0)] = ((iq_kernel_rem_pio2[((jz - 1) | 0)]! & 4194303) | 0)
          break
        }
      }
      if (ih === 2)
      {
        z = (one - z)
        if (carry !== 0)
        {
          z = (z - gm_scalbn(one, q0))
        }
      }
    }
    if (z === zero)
    {
      j = 0
      for (i = ((jz - 1) | 0); (i >= jk); i--)
      {
        j = ((j | iq_kernel_rem_pio2[i]!) | 0)
      }
      if (j === 0)
      {
        for (k = 1; (iq_kernel_rem_pio2[((jk - k) | 0)]! === 0); k++)
        {
        }
        for (i = ((jz + 1) | 0); (i <= ((jz + k) | 0)); i++)
        {
          f_kernel_rem_pio2[((jx + i) | 0)] = ipio2_1[((jv + i) | 0)]!
          for ((j = 0, fw = 0); (j <= jx); j++)
          {
            fw = (fw + (x[j]! * f_kernel_rem_pio2[((((jx + i) | 0) - j) | 0)]!))
          }
          q_kernel_rem_pio2[i] = fw
        }
        jz = ((jz + k) | 0)
        continue recompute
      }
    }
    if (z === 0)
    {
      jz = ((jz - 1) | 0)
      q0 = ((q0 - 24) | 0)
      while (iq_kernel_rem_pio2[jz]! === 0)
      {
        jz--
        q0 = ((q0 - 24) | 0)
      }
    }
    else
    {
      z = gm_scalbn(z, (-q0 | 0))
      if (z >= two24)
      {
        fw = toInt((twon24 * z))
        iq_kernel_rem_pio2[jz] = toInt((z - (two24 * fw)))
        jz = ((jz + 1) | 0)
        q0 = ((q0 + 24) | 0)
        iq_kernel_rem_pio2[jz] = toInt(fw)
      }
      else
      {
        iq_kernel_rem_pio2[jz] = toInt(z)
      }
    }
    fw = gm_scalbn(one, q0)
    for (i = jz; (i >= 0); i--)
    {
      q_kernel_rem_pio2[i] = (fw * iq_kernel_rem_pio2[i]!)
      fw = (fw * twon24)
    }
    for (i = jz; (i >= 0); i--)
    {
      for ((fw = 0, k = 0); ((k <= jp) && (k <= ((jz - i) | 0))); k++)
      {
        fw = (fw + (PIo2_1[k]! * q_kernel_rem_pio2[((i + k) | 0)]!))
      }
      fq_kernel_rem_pio2[((jz - i) | 0)] = fw
    }
    switch (prec) {
      case 0:
        fw = 0
      for (i = jz; (i >= 0); i--)
      {
        fw = (fw + fq_kernel_rem_pio2[i]!)
      }
      y[0] = ((ih === 0) ? fw : (-fw))
      break
      case 1:
        case 2:
          fw = 0
      for (i = jz; (i >= 0); i--)
      {
        fw = (fw + fq_kernel_rem_pio2[i]!)
      }
      fw = fw
      y[0] = ((ih === 0) ? fw : (-fw))
      fw = (fq_kernel_rem_pio2[0]! - fw)
      for (i = 1; (i <= jz); i++)
      {
        fw = (fw + fq_kernel_rem_pio2[i]!)
      }
      y[1] = ((ih === 0) ? fw : (-fw))
      break
      case 3:
        for (i = jz; (i > 0); i--)
        {
          fw = (fq_kernel_rem_pio2[((i - 1) | 0)]! + fq_kernel_rem_pio2[i]!)
          fq_kernel_rem_pio2[i] = (fq_kernel_rem_pio2[i]! + (fq_kernel_rem_pio2[((i - 1) | 0)]! - fw))
          fq_kernel_rem_pio2[((i - 1) | 0)] = fw
        }
      for (i = jz; (i > 1); i--)
      {
        fw = (fq_kernel_rem_pio2[((i - 1) | 0)]! + fq_kernel_rem_pio2[i]!)
        fq_kernel_rem_pio2[i] = (fq_kernel_rem_pio2[i]! + (fq_kernel_rem_pio2[((i - 1) | 0)]! - fw))
        fq_kernel_rem_pio2[((i - 1) | 0)] = fw
      }
      for ((fw = 0, i = jz); (i >= 2); i--)
      {
        fw = (fw + fq_kernel_rem_pio2[i]!)
      }
      if (ih === 0)
      {
        y[0] = fq_kernel_rem_pio2[0]!
        y[1] = fq_kernel_rem_pio2[1]!
        y[2] = fw
      }
      else
      {
        y[0] = (-fq_kernel_rem_pio2[0]!)
        y[1] = (-fq_kernel_rem_pio2[1]!)
        y[2] = (-fw)
      }
    }
    return ((n & 7) | 0)
    break
  }
}

function __frexp_exp(x: number, expt: Int32Array): number {
  let exp_x = 0
  let hx = 0
  exp_x = gm_exp((x - kln2_1))
  {
    F64[0] = exp_x
    hx = U32[1]
  }
  expt[0] = ((((((hx >>> 20) - (((1023 + 1023) | 0) >>> 0)) >>> 0) + k_1) >>> 0) | 0)
  {
    F64[0] = exp_x
    U32[1] = ((((hx & (1048575 >>> 0)) >>> 0) | (((((1023 + 1023) | 0) << 20) | 0) >>> 0)) >>> 0)
    exp_x = F64[0]
  }
  return exp_x
}

export function gm_scalbn(x: number, n: number): number {
  let k = 0
  let hx = 0
  let lx = 0
  {
    F64[0] = x
    hx = (U32[1] | 0)
    lx = (U32[0] | 0)
  }
  k = (((hx & 2146435072) | 0) >> 20)
  if (k === 0)
  {
    if (((lx | ((hx & 2147483647) | 0)) | 0) === 0)
    {
      return x
    }
    x = (x * two54)
    {
      F64[0] = x
      hx = (U32[1] | 0)
    }
    k = (((((hx & 2146435072) | 0) >> 20) - 54) | 0)
    if (n < (-50000 | 0))
    {
      return (tiny_1 * x)
    }
  }
  if (k === 2047)
  {
    return (x + x)
  }
  k = ((k + n) | 0)
  if (k > 2046)
  {
    return (huge_1 * gm_copysign(huge_1, x))
  }
  if (k > 0)
  {
    {
      F64[0] = x
      U32[1] = (((((hx >>> 0) & 2148532223) >>> 0) | (((k << 20) | 0) >>> 0)) >>> 0)
      x = F64[0]
    }
    return x
  }
  if (k <= (-54 | 0))
  {
    if (n > 50000)
    {
      return (huge_1 * gm_copysign(huge_1, x))
    }
    else
    {
      return (tiny_1 * gm_copysign(tiny_1, x))
    }
  }
  k = ((k + 54) | 0)
  {
    F64[0] = x
    U32[1] = (((((hx >>> 0) & 2148532223) >>> 0) | (((k << 20) | 0) >>> 0)) >>> 0)
    x = F64[0]
  }
  return (x * twom54)
}

export function gm_copysign(x: number, y: number): number {
  let hx = 0
  let hy = 0
  {
    F64[0] = x
    hx = U32[1]
  }
  {
    F64[0] = y
    hy = U32[1]
  }
  {
    F64[0] = x
    U32[1] = ((((hx & (2147483647 >>> 0)) >>> 0) | ((hy & 2147483648) >>> 0)) >>> 0)
    x = F64[0]
  }
  return x
}
