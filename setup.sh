#!/usr/bin/env bash
# One-time setup for a fresh clone (macOS / Linux).
#   ./setup.sh               full install (Python venv + Toon Film Remotion kit)
#   ./setup.sh --no-toon     skip the Toon Film kit's npm install (~740 MB) if you only use Tall Tale
#   ./setup.sh --check       only report what is installed / missing
set -euo pipefail
cd "$(dirname "$0")"

TOON=1; CHECK=0
for a in "$@"; do case "$a" in --no-toon) TOON=0 ;; --check) CHECK=1 ;; -h|--help) sed -n 2,5p "$0"; exit 0 ;; esac; done

ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
bad()  { printf '  \033[31m✗\033[0m %s\n' "$1"; MISSING=1; }
MISSING=0
OS="$(uname -s)"
hint() { if [ "$OS" = Darwin ]; then echo "brew install $1"; else echo "sudo apt install $2"; fi; }

echo "== System tools"
PY=""
for c in python3.12 python3; do
  if command -v "$c" >/dev/null && "$c" -c 'import sys; sys.exit(0 if sys.version_info[:2] == (3, 12) else 1)' 2>/dev/null; then PY="$c"; break; fi
done
if [ -n "$PY" ]; then ok "Python 3.12 ($PY)"
elif command -v uv >/dev/null; then ok "uv (will fetch Python 3.12)"
else bad "Python 3.12 — $(hint python@3.12 python3.12-venv) (or install uv: https://docs.astral.sh/uv/)"; fi

if command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ]; then ok "Node $(node --version)"
else bad "Node.js 22+ — $(hint node nodejs) (or https://nodejs.org)"; fi

command -v ffmpeg >/dev/null && ok "ffmpeg" || bad "ffmpeg — $(hint ffmpeg ffmpeg)"
command -v espeak-ng >/dev/null && ok "espeak-ng" || warn "espeak-ng (only needed for Hindi Kokoro voices) — $(hint espeak-ng espeak-ng)"

CHROME=""
for p in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" \
         /usr/bin/google-chrome /usr/bin/google-chrome-stable /usr/bin/chromium /usr/bin/chromium-browser /snap/bin/chromium; do
  [ -n "$p" ] && [ -x "$p" ] && CHROME="$p" && break
done
[ -n "$CHROME" ] && ok "Chrome ($CHROME)" || bad "Google Chrome or Chromium (Tall Tale renders through headless Chrome; or set CHROME=/path/to/chrome)"

if [ "$CHECK" = 1 ]; then
  echo "== Project"
  [ -x .venv/bin/python ] && ok ".venv" || warn ".venv not created yet (run ./setup.sh)"
  [ -d .agents/skills/faceless-shorts/styles/toon-film/kit/node_modules ] && ok "Toon Film kit node_modules" || warn "Toon Film kit not installed"
  [ -f .env ] && ok ".env" || warn ".env missing (copied from .env.example by setup)"
  [ -d channel ] && ok "channel/" || warn "channel/ missing (copied from channel.example by setup)"
  exit $MISSING
fi
[ "$MISSING" = 1 ] && { echo; echo "Install the missing tools above, then run ./setup.sh again."; exit 1; }

echo "== Python environment (.venv)"
if [ ! -x .venv/bin/python ]; then
  if [ -n "$PY" ]; then "$PY" -m venv .venv; else uv venv --python 3.12 .venv; fi
fi
if command -v uv >/dev/null; then uv pip install --python .venv/bin/python -r requirements.txt
else .venv/bin/python -m pip install --upgrade pip && .venv/bin/python -m pip install -r requirements.txt; fi
.venv/bin/python -c "import spacy; spacy.load('en_core_web_sm')" 2>/dev/null || .venv/bin/python -m spacy download en_core_web_sm
ok "Python packages"

if [ "$TOON" = 1 ]; then
  echo "== Toon Film kit (Remotion + three.js)"
  (cd .agents/skills/faceless-shorts/styles/toon-film/kit && npm ci --no-audit --no-fund && npx remotion browser ensure)   # also fetches Remotion's headless Chrome (~94 MB) now, not mid-render
  ok "kit node_modules"
fi

echo "== Your files"
[ -f .env ] || { cp .env.example .env; ok "created .env (add GEMINI_API_KEY only if you want Hindi)"; }
[ -d channel ] || { cp -R channel.example channel; ok "created channel/ from channel.example (edit it for your channel)"; }

echo
echo "Setup done. First run downloads the Kokoro voice (~330 MB) and Whisper models automatically."
echo "Try:  .venv/bin/python tools/render_tall_tale.py projects/why-perfect-railroads --stage check"
