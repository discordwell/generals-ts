#!/usr/bin/env bash
# Builds the judge's reference: Zero Hour from GeneralsX with the three patches, in the container that GeneralsX's own scripts make.
#
#   tools/original/build.sh <clone of GeneralsX with the three patches applied> <clone of vcpkg, bootstrapped> [threads]
#
# The program is then <clone>/build/judge/GeneralsMD/GeneralsXZH.
set -euo pipefail
source=$(realpath "$1"); vcpkg=$(realpath "$2"); threads=${3:-$(nproc)}
# Without optimised tail calls the return address in XferJudge is always the line that hands the field over.
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp/home -e XDG_CACHE_HOME=/tmp/cache -e VCPKG_ROOT=/opt/vcpkg \
  -v "$source:/work" -v "$vcpkg:/opt/vcpkg" -w /work generalsx/linux-builder:latest bash -c "
    set -e
    mkdir -p /tmp/home /tmp/cache
    cmake --preset linux64-deploy -B build/judge -DRTS_BUILD_OPTION_LTO=OFF -DCMAKE_CXX_FLAGS=-fno-optimize-sibling-calls
    # The judge's own file first: a mistake in it shows at once.
    ninja -C build/judge /work/Core/GameEngine/Source/Common/System/XferJudge.cpp^
    cmake --build build/judge --target z_generals -j$threads"
