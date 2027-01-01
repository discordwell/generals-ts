#!/bin/bash
# play.sh <folder with generalszh.exe> <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> [--maps <folder>] [--words <first frame> <last frame> <file>]
#   Plays a recording in TheSuperHackers' build for Visual C++ 6, without a screen and without network: it is in step with the program that was sold, and says the first frame in which it is not.
#   The program is generalszh.exe of https://github.com/TheSuperHackers/GeneralsGameCode/releases/tag/weekly-2026-12-25. --maps has the player's own maps, NAME/NAME.map.
#   --words writes the words of the checksums of these frames into a file, for judge/retail/words.ts.
set -e
here=$(cd "$(dirname "$0")" && pwd); program=$(realpath "$1") game=$(realpath "$2") recording=$(realpath "$3"); shift 3
maps=/var/empty frames=() words=
while [ $# -gt 0 ]; do case $1 in --maps) maps=$(realpath "$2"); shift 2;; --words) frames=("$2" "$3") words=$4; shift 4;; *) echo "what is $1?"; exit 1;; esac; done
docker image inspect generals-ts-visualc > /dev/null 2>&1 || docker build -q -t generals-ts-visualc "$here" > /dev/null
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
run() { docker run --rm --network none --user "$(id -u):$(id -g)" -v "$here:/here:ro" -v "$work:/out" "$@"; }
run generals-ts-visualc sh -c 'as --32 /here/record.S -o /tmp/record.o && ld -m elf_i386 -Ttext=0x918740 -o /tmp/record /tmp/record.o && objcopy -O binary -j .text /tmp/record /out/record.bin'
node "$here/patch.ts" "$program/generalszh.exe" "$work/record.bin" "$work/generalszh.exe" "${frames[@]}"
run -v "$game:/game:ro" -v "$recording:/recording.rep:ro" -v "$maps:/maps:ro" generals-ts-visualc bash -c '
  export HOME=/tmp/home WINEARCH=win32 WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml="; data="$HOME/Command and Conquer Generals Zero Hour Data"
  mkdir -p /tmp/game "$data/Replays" "$data/Maps"; cp -rs /game/. /tmp/game/; cp /out/generalszh.exe /tmp/game/; cp /recording.rep "$data/Replays/"; cp -r /maps/. "$data/Maps/"; cd /tmp/game
  wineboot -i > /dev/null 2>&1; wineserver -w
  wine reg add "HKLM\SOFTWARE\Electronic Arts\EA Games\Generals" /v InstallPath /t REG_SZ /d "Z:\tmp\game\ZH_Generals\\" /f > /dev/null 2>&1
  wine generalszh.exe -headless -replay recording.rep 2>&1 | tr -d "\r"'
if [ -n "$words" ]; then mv "$work/words.bin" "$words"; fi
