#!/usr/bin/env bash
# Installs earshot (github.com/Leonxlnx/earshot, MIT): code-rendered sound effects for the World3D mix (sfx.json
# "sound"/"es" cues). Goes into .venv-earshot (Python 3.12, gitignored); world3d-pipeline/kit/tools/mix.py finds it there.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v uv >/dev/null || { echo "needs uv: https://docs.astral.sh/uv/"; exit 1; }
[ -d .venv-earshot ] || uv venv .venv-earshot --python 3.12
uv pip install -p .venv-earshot "git+https://github.com/Leonxlnx/earshot" || {
  echo "git install failed; clone it and run: uv pip install -p .venv-earshot <path-to-clone>"; exit 1; }
.venv-earshot/bin/earshot doctor || true
