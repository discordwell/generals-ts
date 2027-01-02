#!/bin/sh
# Starts the program of whoever hosts. It uses Node.js, and fetches that when it is not there.
cd "$(dirname "$0")/program" 2>/dev/null || {
  echo
  echo " Unpack the whole ZIP first, then start host.sh in the new folder. If macOS asks whether Terminal may open files there, allow it."
  exit 1
}
version=v24.24.0

is_good() { "$1" -e 'process.exit(parseInt(process.versions.node) >= 22 ? 0 : 1)' 2>/dev/null; }
fail() {
  rm -f node.tar.gz
  echo
  echo " That did not work. Is this computer on the internet, and is there room on this disk? If so, install Node.js from https://nodejs.org, then start this again."
  exit 1
}

if is_good node/bin/node; then node=node/bin/node
elif is_good node; then node=node
else
  case "$(uname -s) $(uname -m)" in
    'Darwin arm64') system=darwin-arm64 sum=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 size=53 ;;
    'Darwin x86_64') system=darwin-x64 sum=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 size=55 ;;
    'Linux x86_64') system=linux-x64 sum=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 size=59 ;;
    'Linux aarch64') system=linux-arm64 sum=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 size=58 ;;
    *) fail ;;
  esac
  name=node-$version-$system
  echo
  echo " Generals Unlimited needs Node.js: $size MB from nodejs.org, into this folder."
  printf ' Enter fetches it. '
  read -r _ || exit 1
  if command -v curl >/dev/null; then curl -fL -o node.tar.gz "https://nodejs.org/dist/$version/$name.tar.gz" || fail
  else wget -O node.tar.gz "https://nodejs.org/dist/$version/$name.tar.gz" || fail; fi
  if command -v sha256sum >/dev/null; then real=$(sha256sum node.tar.gz); else real=$(shasum -a 256 node.tar.gz); fi
  [ "${real%% *}" = "$sum" ] || fail
  mkdir -p node
  tar -xzf node.tar.gz -C node --strip-components 1 "$name/bin/node" "$name/LICENSE" || fail
  rm node.tar.gz
  node=node/bin/node
  is_good $node || {
    echo
    echo " Node.js does not run on this system: it needs macOS 13.5, or a Linux from 2019 or later. Let somebody else host, and open his link."
    exit 1
  }
fi
exec "$node" host.mjs "$@"
