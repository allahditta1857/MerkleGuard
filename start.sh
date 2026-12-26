#!/usr/bin/env bash
# MerkleGuard — Local Development Server Launcher
# Works correctly when run from ANY directory.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${1:-8080}"

echo "============================================="
echo "  MerkleGuard — Web-Based Merkle Tree Verifier"
echo "  Namal University Mianwali | CSC-232 | AoA-Fall-7"
echo "============================================="
echo ""

# Kill any existing process occupying the target port
if lsof -ti :"$PORT" > /dev/null 2>&1; then
    echo "  ⚠  Port $PORT is in use. Killing existing process..."
    fuser -k "${PORT}/tcp" 2>/dev/null
    sleep 1
fi

echo "  Serving from : $SCRIPT_DIR"
echo "  Port         : $PORT"
echo ""
echo "  Open in your browser:"
echo "  → App   : http://localhost:$PORT/index.html"
echo "  → Tests : http://localhost:$PORT/tests/test-runner.html"
echo ""
echo "  Press Ctrl+C to stop."
echo "============================================="
echo ""

cd "$SCRIPT_DIR"
python3 -m http.server "$PORT"
