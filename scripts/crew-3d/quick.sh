#!/bin/bash
# The quick route: raw model to game file. quick.sh NAME RAW.glb WORKDIR [joints|body|head|pack ...]   (settings in NAME.json; all steps if none are named)
# HOLDS: folder with hand-holds.ts and crew-hands.ts, if src/render has none.
# QUEUE: a command to run Blender through. PICTURES: where NAME-head-front/picture.png and NAME-head-side/picture.png are.
set -e; name=$1 raw=$2 work=$3; shift 3; steps=${*:-joints body head pack}; here=$(cd "$(dirname "$0")" && pwd); root=$here/../..; app=${BLENDER:-/Users/theyid/Applications/Blender.app/Contents}
export PICTURES=${PICTURES:-/Users/theyid/Documents/Codex/LOAD-OUT-PICTURES}; jim=$(ls "$root"/public/assets/models/gaffer/jim-v3-mobile-*.glb | head -1); models=$root/public/assets/models/crew; mkdir -p "$work" "$work/../tools"
py=$(ls "$app"/Resources/*/python/bin/python3.* | grep -v config | head -1); set_=$here/$name.json; height=$(sed -n 's/.*"height": *\([0-9.]*\).*/\1/p' "$set_" | head -1)
for t in pose face_marks; do [ "$work/../tools/$t" -nt "$here/$t.swift" ] || swiftc -O "$here/$t.swift" -o "$work/../tools/$t" 2>/dev/null; done
blend() { $QUEUE "$app/MacOS/Blender" -b --factory-startup --python-exit-code 1 -P "$@" > "$work/blender.log" 2>&1 || { tail -20 "$work/blender.log"; exit 1; }; }
for s in $steps; do case $s in
  joints) "$py" -B "$here/quick_joints.py" "$raw" "$height" "$work/joints.json" "$work/../tools/pose" "$work";;
  body) blend "$here/quick_body.py" -- "$raw" "$set_" "$work/joints.json" "$jim" "$work"; grep "no heat\|kit\|left alone\|thinned\|knuckles\|leaned\|finger pad" "$work/blender.log"
    "$py" -B "$here/quick_check.py" "$raw" "$height" "$work" "$work/paint.jpg";;
  head) "$py" -B "$here/quick_head.py" "$raw" "$set_" "$work" "$work/../tools/face_marks" $HEAD_ARGS
    "$py" -B "$here/quick_freeze.py" check "$work" "$set_"
    "$py" -B "$here/quick_neck.py" "$work" "$set_" "$work/neck.jpg";;
  pack) blend "$here/far.py" -- "$set_" "$work"; grep "far figure" "$work/blender.log"; "$py" -B "$here/pack.py" "$work" "$jim" "$work/$name.glb" "$name"
    blend "$here/light_head.py" -- "$work/$name.glb" "$work/light.glb" 2500; grep "light head done" "$work/blender.log"; "$py" -B "$here/light_check.py" "$work/$name.glb" "$work/light.glb"; mv "$work/light.glb" "$work/$name.glb"
    "$py" -B "$here/quick_freeze.py" check "$work" "$set_" "$work/$name.glb"
    node --no-warnings "$here/quick_reach.mts" "$work/$name.glb"
    hash=$(shasum -a 256 "$work/$name.glb" | cut -c1-8); rm -f "$models/$name"-????????.glb; cp "$work/$name.glb" "$models/$name-$hash.glb"; sed -i '' "s/$name-[0-9a-f]\{8\}\.glb/$name-$hash.glb/" "$root/src/render/crew-skin.ts" "$root/public/assets/asset-manifest.json"; echo "In use: $name-$hash.glb";;
esac; done
