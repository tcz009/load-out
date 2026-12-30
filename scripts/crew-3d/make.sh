#!/bin/bash
# Raw model to game file: make.sh NAME RAW.glb WORKDIR   (settings in NAME.json; about 35 seconds)
set -e; name=$1 raw=$2 work=$3; here=$(cd "$(dirname "$0")" && pwd); root=$here/../..; app=${BLENDER:-/Users/theyid/Applications/Blender.app/Contents}
jim=$(ls "$root"/public/assets/models/gaffer/jim-v3-mobile-*.glb | head -1); models=$root/public/assets/models/crew; mkdir -p "$work" "$models"
"$app/MacOS/Blender" -b --factory-startup --python-exit-code 1 -P "$here/build.py" -- "$raw" "$here/$name.json" "$jim" "$work" > "$work/build.log" 2>&1 || { tail -20 "$work/build.log"; exit 1; }
headed=$(sed -n 's/.*"headScript": *"\([a-z_]*\.py\)".*/\1/p' "$here/$name.json") # a head sculpted by its own script (medic.json), nobody else
if [ -n "$headed" ]; then "$app/MacOS/Blender" -b --factory-startup --python-exit-code 1 -P "$here/$headed" -- "$work" "$work" > "$work/head.log" 2>&1 || { tail -20 "$work/head.log"; exit 1; }; fi
"$app/MacOS/Blender" -b --factory-startup --python-exit-code 1 -P "$here/far.py" -- "$here/$name.json" "$work" > "$work/far.log" 2>&1 || { tail -20 "$work/far.log"; exit 1; }
grep "far figure" "$work/far.log"
"$(ls "$app"/Resources/*/python/bin/python3.* | grep -v config | head -1)" "$here/pack.py" "$work" "$jim" "$work/$name.glb"
hash=$(shasum -a 256 "$work/$name.glb" | cut -c1-8); cp "$work/$name.glb" "$models/$name-$hash.glb"
sed -i '' "s/$name-[0-9a-f]\{8\}\.glb/$name-$hash.glb/" "$root/src/render/crew-skin.ts" "$root/public/assets/asset-manifest.json"
echo "In use: $name-$hash.glb. Older ones to take out by hand:"; ls "$models" | grep "^$name-" | grep -v "$hash" || echo none
