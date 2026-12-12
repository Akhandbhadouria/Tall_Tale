#!/usr/bin/env bash
# Fetch the three wrong-nebula engines at pinned commits into world3d-pipeline/vendor/.
#   sculta  - CAD/prop modelling (WASM via Node, no build needed)
#   bonedry - rigging + 2D XPBD physics (WASM via Node, no build needed)
#   jolteon - path-traced lookdev renderer (Rust; built with cargo if available)
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
V="$HERE/vendor"; mkdir -p "$V"
pin() { # name commit
  local d="$V/$1"
  if [ ! -d "$d/.git" ]; then git clone --quiet https://github.com/wrong-nebula/$1.git "$d"; fi
  git -C "$d" fetch --quiet origin "$2" 2>/dev/null || git -C "$d" fetch --quiet origin
  git -C "$d" checkout --quiet "$2"
  echo "  $1 @ $(git -C "$d" rev-parse --short HEAD)"
}
pin sculta  379a72451bfc8ee1498793d4311f81f0679c36f7
pin bonedry be28c17cebe86d4c6d7d508c2ac3c9a39c2efabc
pin jolteon 211fdc43be42782a6597f5432a77b14f6e5b5b29
node "$V/sculta/bin/sculta.mjs" --version
node "$V/bonedry/npm/bin/bonedry.mjs" --version || true
if command -v cargo >/dev/null 2>&1; then
  if [ ! -x "$V/jolteon/target/release/jolteon" ]; then
    echo "  building jolteon (cargo, --features gpu for Metal)..."
    (cd "$V/jolteon" && cargo build --release --features gpu --bin jolteon 2>&1 | tail -2) || \
    (cd "$V/jolteon" && cargo build --release --bin jolteon 2>&1 | tail -2)
  fi
  "$V/jolteon/target/release/jolteon" --version || true
else
  echo "  [WARN] cargo not found: jolteon lookdev stage will be skipped (brew install rust)"
fi
