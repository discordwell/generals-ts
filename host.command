#!/bin/sh
# For a double click on macOS.
# By sh, since macOS starts no script itself that was downloaded.
exec sh "$(dirname "$0")/host.sh" "$@"
