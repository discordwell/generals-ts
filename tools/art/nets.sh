#!/usr/bin/env bash
# Fetches the nets that make pictures larger (rust/nets runs them) and looks at their checksums.
#
#   tools/art/nets.sh FOLDER
#
# They stay out of this repository. The set of enlarged pictures names them, their authors and their licences.
set -euo pipefail
[ $# = 1 ] || { echo "usage: tools/art/nets.sh FOLDER" >&2; exit 2; }
mkdir -p "$1"
get() { # NAME SHA256 REPOSITORY FILE: as GitHub has it among the releases of the repository
  [ ! -s "$1.pth" ] || return 0
  local url
  url=$(curl -sSf "https://api.github.com/repos/$3/releases?per_page=100" | grep -oE "https://[^\" )]*/releases/download/[^\" )]*/$4" | sort -u | head -1)
  curl -sSLf --retry 3 -o "$1.new" "$url"
  echo "$2  $1.new" | sha256sum -c --quiet
  mv "$1.new" "$1.pth"
}
cd "$1"
exec 9> lock
flock 9
# Kim2091, 4x-PBRify_RPLKSRd_V3, CC0 1.0: learned from packed textures of materials. It takes the squares away and keeps the grain.
get pbrify 1325a08842ebfc18aea90e71594aa9b9e82b9c7e16321dccf5b757884a22daf1 Kim2091/Kim2091-Models 4x-PBRify_RPLKSRd_V3.pth
# Xintao Wang and others, Real-ESRGAN: realesr-general-wdn-x4v3, BSD 3-Clause: photographs of anything. Straight edges, clean letters, faces, grass.
get general 1641f8c4464b9f097c9fdda5589273713f67cf59f3d909e0bd688f0cee269dca xinntao/Real-ESRGAN realesr-general-wdn-x4v3.pth
