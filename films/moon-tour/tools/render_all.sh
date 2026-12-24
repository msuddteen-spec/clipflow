#!/bin/bash
# render_all.sh segdir [workers]: 70 s x 60 fps = 4200 frames in 20 independent segments; finished ones are kept
D=$1; mkdir -p $D; HERE=$(dirname "$(readlink -f "$0")")
seq 0 19 | xargs -P ${2:-3} -I{} bash -c 'n=$(printf %02d {}); [ -f '$D'/s$n.mp4 ] || node '$HERE'/render.js '$D'/s$n.mp4 $(({}*210)) $(({}*210+210)) > '$D'/s$n.log 2>&1'
echo RENDERED
