#!/usr/bin/env bash
# Ξαναφτιάχνει αντιπάλους, χέρια, γάντια και δέρματα: bash tools/build_models.sh <φάκελος υλικών MakeHuman>
# Μέσα στον φάκελο: base.obj, rig.json (rigs/default.mhskel), weights.json (rigs/default_weights.mhw), t/ (targets, με __ αντί για /),
# x/ (αποσυμπιεσμένα τα πακέτα skins02, eyebrows01, eyelashes01, και sys/ το makehuman_system_assets, από files.makehumancommunity.org/asset_packs)
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); TW=$(cygpath -m "$T" 2>/dev/null || echo "$T"); B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}"
for w in dani lina stathis; do ( "$B" -b --factory-startup --python-exit-code 1 --python tools/build_foe.py -- "$1" "$TW" $w > "$T/$w.log" 2>&1 || { tail -20 "$T/$w.log"; exit 1; }; python tools/build_skin.py "$1" "$TW" public/models $w ) & done
python tools/build_glove.py "$TW" > "$T/glove.log" 2>&1 || { tail -20 "$T/glove.log"; exit 1; } &
"$B" -b --factory-startup --python-exit-code 1 --python tools/build_arms.py -- "$1" "$TW" > "$T/arm.log" 2>&1 || { tail -20 "$T/arm.log"; exit 1; } &
wait; grep -hE 'MESH|=OK' "$T"/*.log
# Το prune πετά τις συντεταγμένες της φωτογραφίας, γιατί το αρχείο δεν έχει υφές μέσα του.
for n in dani lina stathis arm; do npx gltf-transform optimize "$TW/$n.raw.glb" "public/models/$n.glb" --compress meshopt --texture-compress false --simplify false --join false --flatten false --palette false --instance false --prune-attributes false | tail -1 & done; wait
npx gltf-transform optimize "$TW/glove.raw.glb" public/models/glove-near.glb --compress meshopt --simplify true --simplify-ratio .16 --simplify-error .0012 --prune-attributes false | tail -1   # το δικό σου, λεπτομερές
npx gltf-transform optimize "$TW/glove.raw.glb" public/models/glove.glb --compress meshopt --simplify true --simplify-ratio .05 --simplify-error .004 --prune-attributes false | tail -1   # του αντιπάλου
rm -r "${T:?}"
