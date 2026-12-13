#!/usr/bin/env bash
# Fetch the parts of Lemo-Opuscar (https://github.com/lemomo-ai/lemo-opuscar) our Toon Films use into
# .agents/skills/lemo-opuscar/library/ (gitignored: the docs are CC BY-NC 4.0 and may be used to make our films,
# commercial ones included, but not redistributed). Only docs are copied; none of the repo's code is run.
#   bash tools/get_lemo_opuscar.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REV="${LEMO_REV:-439b98af08b04400f8fd8a8dd19cd773c0c96532}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git clone --quiet --filter=blob:none --no-checkout https://github.com/lemomo-ai/lemo-opuscar "$TMP/repo"
git -C "$TMP/repo" checkout --quiet "$REV" -- DIRECTOR.md TECHNIQUE.md LICENSE LICENSES \
  styles/tilt-shift/STYLE.md styles/blueprint/STYLE.md styles/oscilloscope-math/STYLE.md styles/scifi-toon/STYLE.md styles/brick-toy/STYLE.md styles/ipad-sketch/STYLE.md
L="$ROOT/.agents/skills/lemo-opuscar/library"
mkdir -p "$L/LICENSES" "$L/styles"
cp "$TMP/repo/DIRECTOR.md" "$TMP/repo/TECHNIQUE.md" "$TMP/repo/LICENSE" "$L/"
cp "$TMP/repo/LICENSES/CC-BY-NC-4.0.txt" "$TMP/repo/LICENSES/MIT.txt" "$L/LICENSES/"
for s in tilt-shift blueprint oscilloscope-math scifi-toon brick-toy ipad-sketch; do
  mkdir -p "$L/styles/$s" && cp "$TMP/repo/styles/$s/STYLE.md" "$L/styles/$s/"
done
echo "Lemo-Opuscar docs ($REV) -> $L"
