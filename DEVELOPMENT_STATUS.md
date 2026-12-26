# MerkleGuard — Development Status

**Last Updated:** December 2024  
**Project:** MerkleGuard: A Web-Based Merkle Tree Data Integrity Verifier  
**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta — NUM-BSCS-2024-10`, `Asad Ullah Khan — NUM-BSCS-2024-17`)

---

## Completed Phases

### Phase 1 — Requirements & Architecture ✅
- Project directory structure created.
- Module architecture finalized: 14 JS modules, 5 C++ modules.
- Cross-language consistency strategy (parity mode) designed.

### Phase 2 — Core Algorithms ✅
- `crypto.js`: Web Crypto SHA-256 integration, `0x00` leaf / `0x01` internal domain separation with raw 32-byte digest concatenation, hex/byte conversion, secure context validation.
- `chunker.js`: Fixed-size chunking (256–4096 B), raw binary file reading, empty-input policy.
- `merkle-tree.js`: `buildMerkleTree` with unchanged odd-node promotion, all-levels storage, `updateBlockInTree` O(log n).
- `proof-generator.js`: `generateMerkleProof` with `idx XOR 1` sibling lookup, skips promoted levels, JSON serialization.
- `proof-verifier.js`: `verifyMerkleProof` with step-by-step trace, JSON schema validation.
- `integrity-checker.js`: Root comparison, recursive `LOCATE-TAMPER` with pruning stats, structural diff for mismatched block counts.

### Phase 3 — Frontend ✅
- `index.html`: Complete 11-view SPA with all 12 modules.
- `assets/css/style.css`: Design system variables, dark/light themes, typography.
- `assets/css/dashboard.css`: Responsive layout shell (sidebar, topbar, grids, mobile breakpoints).
- `assets/css/components.css`: Full component library (panels, KPIs, badges, buttons, forms, dropzones, tables, SVG tree styles, charts, toasts, modal).
- `assets/js/router.js`: Hash-based SPA navigation.
- `assets/js/ui.js`: Toast notifications, confirmation modal, clipboard copy, SVG benchmark charts.
- `assets/js/app.js`: Full application controller for all 12 modules (5000+ lines).
- `assets/js/tree-visualizer.js`: Interactive SVG with zoom/pan/fit/reset, authentication path animation, tamper highlighting.
- `assets/js/storage.js`: In-memory session state.
- `assets/js/samples.js`: 3 sample datasets (4-block, 5-block odd, 8-block audit log).
- `assets/js/benchmark.js`: Live `performance.now()` benchmark suite.
- `assets/js/exporter.js`: JSON/CSV export and import validation.

### Phase 4 — Analysis & Benchmarking ✅
- Complexity Analysis module (view-complexity) with Master Theorem derivation, interactive n calculator.
- Benchmark Lab with live progress bar, timing table, and SVG charts.
- Theoretical Θ(n) reference line plotted against measured data.

### Phase 5 — C++ Implementation ✅
- `cpp/sha256.h/.cpp`: Self-contained FIPS 180-4 SHA-256 without OpenSSL.
- `cpp/merkle_tree.h/.cpp`: `BlockList`, `MerkleTree` with `BUILD-TREE`, odd promotion, `updateBlock`.
- `cpp/proof.h/.cpp`: `generateMerkleProof`, `verifyMerkleProof`, `ProofStep`.
- `cpp/integrity_checker.h/.cpp`: `detectTampering` with recursive LOCATE-TAMPER and structural diff.
- `cpp/main.cpp`: Interactive 10-option console menu + `--self-test` + `--parity` mode.
- Pre-compiled binary: `cpp/merkleguard_cli` (Linux x86-64).

### Phase 6 — Testing ✅
- 34 automated tests: 28 JS unit tests + 6 cross-language parity checks.
- All 34 pass: `node tests/run-all.mjs` → `34 passed, 0 failed`.
- 7 C++ self-tests: `./cpp/merkleguard_cli --self-test` → `7 passed, 0 failed`.
- Browser test runner: `tests/test-runner.html`.
- Edge cases covered: 0 blocks, 1 block, odd counts (3, 5, 7, 11), binary bytes, different block counts.

### Phase 7 — Documentation ✅
- `README.md`: Complete (243 lines) with all 15 required sections.
- `docs/algorithms.md`: All 8 algorithm pseudocode specifications with complexity.
- `docs/complexity-analysis.md`: Master Theorem derivation, geometric bound, concrete examples.
- `docs/architecture.md`: 4-layer architecture, module table, data flow, security model, C++ mirror.
- `docs/test-cases.md`: Test suite table, observed results, edge case coverage, manual checklist.
- `docs/user-guide.md`: Module-by-module guide, 10-minute demo workflow.
- `docs/viva-guide.md`: 19 viva Q&A, algorithm flowcharts, n=3 and n=5 worked examples, instructor follow-up questions.
- `cpp/README.md`: Compilation instructions.

### Phase 8 — Final Delivery ✅
- All 12 UI modules functional with no placeholder buttons.
- All navigation links working (router tested).
- Responsive on mobile, tablet, laptop, desktop.
- Dark/light theme toggle with persistence.
- GitHub Pages compatible (static ES6 modules, relative paths).

---

## Current Status

**STATUS: COMPLETE — All phases delivered.**

All acceptance criteria from the project specification are satisfied:

| Criterion | Status |
|---|---|
| Professional dashboard | ✅ |
| Text input | ✅ |
| File upload | ✅ |
| Configurable chunking | ✅ |
| SHA-256 with correct byte handling | ✅ |
| Domain separation (0x00 / 0x01) | ✅ |
| Merkle Tree construction | ✅ |
| Odd-node promotion (not duplication) | ✅ |
| Merkle Root calculated correctly | ✅ |
| Interactive SVG tree | ✅ |
| Tamper detection | ✅ |
| Modified block localization | ✅ |
| Merkle proof generation | ✅ |
| Merkle proof verification | ✅ |
| Single-block update | ✅ |
| JSON export | ✅ |
| JSON import validation | ✅ |
| Benchmarking | ✅ |
| Complexity analysis | ✅ |
| Responsive GUI | ✅ |
| Client-side privacy | ✅ |
| C++ implementation complete | ✅ |
| C++ and JavaScript matching results | ✅ (parity tested) |
| Automated tests pass | ✅ (34/34) |
| Documentation complete | ✅ |
| GitHub Pages deployment instructions | ✅ (README.md §14) |
| Works without remote backend | ✅ |

---

## Known Limitations

1. **SVG rendering cap at 128 leaves:** For trees with > 128 blocks, Tree Explorer shows a compact level summary. All cryptographic operations (proofs, updates, tamper detection) still work for any block count.
2. **Same-topology assumption:** Primary recursive LOCATE-TAMPER requires the same number of blocks in both trees. Structural diff handles the other case.
3. **Browser timer precision:** `crypto.subtle.digest` runs asynchronously, so sub-millisecond timings in the Benchmark Lab may be noisy.
4. **Memory bound:** Very large files (multi-GB) must fit in browser memory as a single `Uint8Array`.

---

## Commands to Resume or Verify

```bash
# Start the app (from anywhere)
bash /home/ad/CyberTrace/MerkleGuard/start.sh

# Or start with Python directly
cd /home/ad/CyberTrace/MerkleGuard
python3 -m http.server 8080
# → Open: http://localhost:8080/index.html
# → Tests: http://localhost:8080/tests/test-runner.html

# Or from any directory without cd
python3 -m http.server 8080 --directory /home/ad/CyberTrace/MerkleGuard

# Run all automated tests (Node 20+)
cd /home/ad/CyberTrace/MerkleGuard && node tests/run-all.mjs

# Run C++ self-tests
/home/ad/CyberTrace/MerkleGuard/cpp/merkleguard_cli --self-test

# Recompile C++ (if needed)
cd /home/ad/CyberTrace/MerkleGuard/cpp && g++ -std=c++17 -O2 -Wall -Wextra \
  sha256.cpp merkle_tree.cpp proof.cpp integrity_checker.cpp main.cpp \
  -o merkleguard_cli
```
