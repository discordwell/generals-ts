#!/bin/bash
# Several matches at once on one machine: a program for each (rust/host), each in a group of the system of its own with a limit of processors and memory. tools/machine.ts sends this file to the machine, beside the program.
#
#   places.sh up COUNT PROCESSORS MEMORY PORT STEP OTHER [RELAY...]     as many places. What each may have: so many processors, and megabytes. 0: see `share`. The ports of two places lie STEP apart. OTHER: where the same place of the machine is that stands by
#                                                                       for this one, as ADDRESS:PORT for the first place, or -
#   places.sh look | end
#   places.sh run I PORT OTHER [RELAY...]                               one of them, as systemd starts it
set -euo pipefail
cd "$(dirname "$0")"
here=$PWD
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}
if [ "$(id -u)" = 0 ]; then system=--system; else system=--user; fi
# UNITS: another name for a trial in which two machines are two folders of one
unit() { echo "${UNITS:-match-place}-$1"; }

# Twice its even share of the processors, and two at least: one match has much to do while another one is just beginning, and when all have much to do at once each gets as much as the others. Of the memory nine tenths are shared out, since what one takes another cannot have.
share() {
  awk -v all="$(nproc)" -v megabytes="$(free -m | awk '/^Mem/ { print $2 }')" -v n="$1" -v p="$2" -v m="$3" 'BEGIN {
    if (p == 0) { p = 2 * all / n; if (p < 2) p = 2 }
    if (p > all) p = all
    if (m == 0) { m = megabytes * 0.9 / n; if (m > 4096) m = 4096 }
    printf "%d %d", p * 100, m
  }'
}

case $1 in
  up)
    count=$2 port=$5 step=$6 other=$7
    read -r percent memory <<< "$(share "$count" "$3" "$4")"
    shift 7
    systemctl $system show-environment > /dev/null 2>&1 || { echo "No systemd here gives each match its limits, so this machine can only have one place." >&2; exit 1; }
    # What a user has started ends when he goes, unless the system knows that it shall stay.
    [ $system = --system ] || [ "$(loginctl show-user "$(id -un)" -p Linger --value)" = yes ] || loginctl enable-linger "$(id -un)"
    for ((i = 0; i < count; ++i)); do
      mkdir -p "place-$i"
      theirs=-
      [ "$other" = - ] || theirs=${other%:*}:$((${other##*:} + step * i))
      systemctl $system stop "$(unit $i)" 2> /dev/null || true
      # When all of it has ended it starts again. When the program alone has, by a fault or since it had no more memory, `host keep` starts it again. Both go on with the match that lies in the folder.
      systemd-run $system --quiet --collect --unit="$(unit $i)" --setenv=PATH="$PATH" \
        -p CPUQuota="$percent%" -p CPUQuotaPeriodSec=20ms -p CPUWeight=100 -p MemoryMax="${memory}M" -p MemorySwapMax=0 -p OOMPolicy=continue -p Restart=always -p RestartSec=1 -p StartLimitIntervalSec=0 \
        -p StandardOutput="append:$here/place-$i/log" -p StandardError="append:$here/place-$i/log" \
        "$here/places.sh" run $i $((port + step * i)) "$theirs" "$@"
    done
    sleep 2
    for ((i = 0; i < count; ++i)); do
      systemctl $system is-active --quiet "$(unit $i)" || { echo "Place $i does not run:" >&2; tail -3 "place-$i/log" >&2; exit 1; }
    done
    echo "$count places, each with at most $(awk -v p="$percent" 'BEGIN { print p / 100 }') of $(nproc) processors and $memory MB"
    ;;
  run)
    i=$2 port=$3 other=$4
    shift 4
    cd "place-$i"
    at=
    if [ $# -gt 0 ]; then
      at=at=127.0.0.1
      while :; do node ../calls.mjs "$port" ../secret ../key "$i" "$@" || true; sleep 1; done &
    fi
    # What was packed lies there as loose files, as a mod would, and has none in it. One thread has the rules of eight armies done in a sixth of the time. More of them are no sooner done with it, and take some 150 MB more.
    export ZEROHOUR=$here/game GENERALS='' MODS=yes THREADS=1
    exec ../host keep stand port="$port" $at key=../key save=save $([ "$other" = - ] || echo "other=$other")
    ;;
  look)
    for folder in place-*; do
      name=$(unit "${folder#place-}")
      echo "$folder $(systemctl $system is-active "$name" || true), $(systemctl $system show "$name" -p MemoryCurrent --value | awk '{ printf "%d MB", $1 / 1e6 }'): $(tail -1 "$folder/log")"
    done
    ;;
  end)
    for folder in place-*; do
      [ ! -d "$folder" ] || systemctl $system stop "$(unit "${folder#place-}")" 2> /dev/null || true
    done
    ;;
esac
