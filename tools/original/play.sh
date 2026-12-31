#!/usr/bin/env bash
# Plays a recording with the judge's reference, without a screen, in the container that build.sh uses.
#
#   GENERALS_JUDGE=<dump> tools/original/play.sh <program> <its build folder, for the libraries> <folder of Zero Hour, with Generals in ZH_Generals, or of Generals> [recording.rep]
#
# Without a recording GENERALS_JUDGE_PLAY says what to play.
# All variables GENERALS_JUDGE... of README.md reach the program. It ends after an hour at the latest, or after LIMIT seconds.
set -euo pipefail
program=$(realpath "$1"); libraries=$(realpath "$2"); game=$(realpath "$3"); out=$(dirname "$(realpath "$GENERALS_JUDGE")")
play=(-headless) mounts=()
if [ -n "${4:-}" ]; then play+=(-replay "/recording/$(basename "$4")"); mounts=(-v "$(dirname "$(realpath "$4")"):/recording:ro"); fi
names=(); for name in $(compgen -e GENERALS_JUDGE); do names+=(-e "$name"); done
exec docker run --rm --user "$(id -u):$(id -g)" -v "$(dirname "$program"):/program:ro" -v "$libraries:/build:ro" -v "$game:/game:ro" "${mounts[@]}" \
  -v "$out:/out" "${names[@]}" -e "GENERALS_JUDGE=/out/$(basename "$GENERALS_JUDGE")" generalsx/linux-builder:latest bash -c "
    mkdir -p /tmp/home /tmp/run && cp -rs /game/. /tmp/run/ && cd /tmp/run
    export HOME=/tmp/home CNC_GENERALS_ZH_PATH=/tmp/run CNC_GENERALS_PATH=/tmp/run/ZH_Generals
    [ -e ZH_Generals ] || export CNC_GENERALS_PATH=/tmp/run
    export LD_LIBRARY_PATH=/build:/build/_deps/sdl3-build:/build/_deps/sdl3_image-build:/build/Patches/SagePatch:/build/_deps/dxvk-src/lib
    exec timeout ${LIMIT:-3600} '/program/$(basename "$program")' ${play[*]@Q}"
