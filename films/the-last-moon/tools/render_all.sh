#!/bin/bash
# render_all.sh segdir [workers]: 19 segments of 6 s, resumable (finished segments are skipped)
D=$1; mkdir -p "$D"; H=$(dirname "$(readlink -f "$0")")
seq 0 18 | xargs -P "${2:-3}" -I{} bash -c 'i={}; o=$(printf "%s/s%02d.mp4" "$1" $i); [ -f "$o" ] || node "$2/render.js" "$o" $((i*360)) $((i*360+360)) || node "$2/render.js" "$o" $((i*360)) $((i*360+360))' _ "$D" "$H"
echo ALL DONE; ls "$D"/s*.mp4 | wc -l
