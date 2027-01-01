# What patch.ts puts into generalszh.exe of weekly-2026-12-25, at 0x918740, where its code ends and nothing stands. Part of the judge of generals-ts, GPL v3.
# 1. The bytes that the checksum of a frame is made of go into a file: -1 and the frame, then the length and the bytes of each piece.
# 2. acos, asin, pow and fmod as in Microsoft's library: Wine's have other last bits. The first three leave the precision as the game has set it, 24 bits.
.intel_syntax noprefix
.globl _start
.equ fwrite, 0x919394
.equ fopen, 0x919398
.equ _exit, 0x9193a8
.equ fflush, 0x9193ac
.equ original_pow, 0x91933c
.equ TheGameLogic, 0xa00b74
.equ m_frame, 0x3c
# behind the data of the program, in its last page
.equ ON, 0xa48e00
.equ FILE, 0xa48e04
.equ HEAD, 0xa48e08
_start:
  jmp.d32 piece
  jmp.d32 checksum
  jmp.d32 acos
  jmp.d32 asin
  jmp.d32 pow
  jmp.d32 fmod
.balign 4
FIRST: .long 0
LAST: .long 0
name: .asciz "Z:\\out\\words.bin"
mode: .asciz "wb"

# XferCRC::xferImplementation(data, size)
piece:
  cmp dword ptr [ON], 0
  je 1f
  pushad
  push [FILE]
  push 1
  push 4
  lea edx, [esp+32+12+8]
  push edx
  call dword ptr [fwrite]
  add esp, 16
  mov eax, [esp+32+8]
  test eax, eax
  jle 2f
  push [FILE]
  push 1
  push eax
  push [esp+32+12+4]
  call dword ptr [fwrite]
  add esp, 16
2: popad
1: push esi # its first two instructions
  mov esi, [esp+8]
  push 0x5e6515
  ret

# GameLogic::getCRC(mode, name). Behind the last frame the program ends.
checksum:
  cmp dword ptr [esp+4], 0
  je 1f
  pushad
  mov eax, [TheGameLogic]
  mov ebx, [eax+m_frame]
  mov dword ptr [ON], 0
  cmp ebx, [FIRST]
  jb 2f
  cmp ebx, [LAST]
  ja 4f
  cmp dword ptr [FILE], 0
  jne 3f
  push offset mode
  push offset name
  call dword ptr [fopen]
  add esp, 8
  mov [FILE], eax
3: mov dword ptr [ON], 1
  mov dword ptr [HEAD], -1
  mov [HEAD+4], ebx
  push [FILE]
  push 2
  push 4
  push offset HEAD
  call dword ptr [fwrite]
  add esp, 16
2: popad
1: push -1 # its first two instructions
  push 0x8d77b6
  push 0x4b6667
  ret
4: push 0
  call dword ptr [fflush]
  push 0
  call dword ptr [_exit]

# st(0) is x. The square root of (1 - x) * (1 + x), and the angle that it makes with x.
.macro other
  fld st(0)
  fld1
  fadd st, st(1)
  fld1
  fsubrp st(2), st
  fmulp
  fsqrt
.endm
acos:
  other
  fxch
  fpatan
  ret
asin:
  other
  fpatan
  ret
pow: # st(1) to the power of st(0)
  fld st(1)
  ftst
  fnstsw ax
  fstp st(0)
  sahf
  ja 1f
  jmp dword ptr [original_pow]
1: fxch
  fyl2x
  fld st(0)
  frndint
  fsub st(1), st
  fxch
  f2xm1
  fld1
  faddp
  fscale
  fstp st(1)
  ret
fmod:
  fxch
1: fprem
  fnstsw ax
  sahf
  jp 1b
  fstp st(1)
  ret
