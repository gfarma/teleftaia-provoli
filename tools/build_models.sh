#!/usr/bin/env bash
# Ξαναφτιάχνει τα μοντέλα: bash tools/build_models.sh <human_base_meshes_bundle.blend>
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); TW=$(cygpath -m "$T" 2>/dev/null || echo "$T")
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}" -b "$1" --python-exit-code 1 --python tools/build_models.py -- "$TW" > "$T/log" 2>&1 || { tail -20 "$T/log"; exit 1; }
grep -E 'MESH|MODELS=OK' "$T/log"
for n in stathis glove; do
  npx gltf-transform optimize "$TW/$n.raw.glb" "public/models/$n.glb" --compress meshopt --texture-compress false --simplify false --join false --flatten false --palette false --instance false | tail -1 &
done; wait
rm -r "$T"
