#!/usr/bin/env bash
# Refaz os modelos 3D: ./bake.sh [ids...]. Precisa de python com numpy scipy numba shapely svgelements trimesh embreex.
set -euo pipefail
cd "$(dirname "$0")"
PY=${PYTHON:-python3}; tmp=$(mktemp); trap 'rm -f "$tmp"' EXIT
export PYTHONDONTWRITEBYTECODE=1
node export.mjs > "$tmp"
ids=("$@"); [ $# -gt 0 ] || mapfile -t ids < <($PY -c 'import json,sys;print(*[g["id"] for g in json.load(open(sys.argv[1]))],sep="\n")' "$tmp")
printf '%s\n' "${ids[@]}" | OMP_NUM_THREADS=1 xargs -P"$(nproc)" -I{} $PY bake.py "$tmp" ../web/public/models {}
