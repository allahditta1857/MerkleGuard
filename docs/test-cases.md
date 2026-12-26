# MerkleGuard — Test Cases & Verification Report

**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta`, `Asad Ullah Khan`)

---

## 1. Automated Test Suites

| Suite File | Coverage Areas | Run With |
|---|---|---|
| `tests/test-hashing.js` | NIST FIPS 180-4 SHA-256 vectors (empty, `"abc"`, 448-bit string), `0x00` leaf prefix enforcement, `0x01` raw 32-byte internal concatenation, `hexToBytes` / `bytesToHex` roundtrip, error handling | `node tests/run-all.mjs` |
| `tests/test-chunking.js` | Default `1024 B` block size, all presets `256`–`4096 B`, empty `0 B` input → `0` blocks, exact & partial final blocks, raw binary byte preservation (`0x00`, `0xFF`, `0x80`), invalid sizes rejected | `node tests/run-all.mjs` |
| `tests/test-merkle-tree.js` | `0`, `1`, `2`, `3`, `4`, `5`, `7`, `8`, `11` blocks; unchanged odd-node promotion (not duplication); `hashOpsCount == 2n - 1`; total nodes = `hashOpsCount + promotedCount`; level counts verified | `node tests/run-all.mjs` |
| `tests/test-proofs.js` | Single-block tree (0 siblings), first/middle/last block in even (8) and odd (5, 7) trees, proof length ≤ `ceil(log2 n)`, invalid sibling hash → PROOF INVALID, wrong root → PROOF INVALID, wrong block → PROOF INVALID, JSON schema validation, out-of-bounds index → exception | `node tests/run-all.mjs` |
| `tests/test-tamper.js` | Identical trees → `O(1)` root check, single-block tamper (first/middle/last) with subtree pruning verification, 3-block multi-tamper (odd tree), block added, block removed, different file sizes producing structural diff | `node tests/run-all.mjs` |
| `tests/test-update.js` | `O(log n)` update matches full rebuild for `n = 1, 5, 8`, unaffected sibling subtrees verified unchanged, `hashesRecomputed ≤ height + 1`, out-of-bounds and empty-tree updates throw | `node tests/run-all.mjs` |
| `run-all.mjs` (Parity) | Cross-language parity: 6 datasets compared byte-for-byte between JavaScript Web Crypto and compiled C++17 binary (`merkleguard_cli --parity`) for roots, all leaf hashes, proof step count, and sibling hash values | `node tests/run-all.mjs` |
| `cpp/main.cpp --self-test` | C++17 standalone: 3 NIST SHA-256 vectors, 3-block unchanged odd promotion, proof generation & verification on promoted leaf, O(log n) update vs full rebuild parity (5 blocks), empty input (0 bytes → 0 blocks) | `./cpp/merkleguard_cli --self-test` |

---

## 2. Observed Test Execution Results

```
=== SHA-256 & Domain Separation ===
  [PASS] SHA-256 empty input matches NIST vector
  [PASS] SHA-256 "abc" matches NIST vector
  [PASS] SHA-256 standard 448-bit longer vector matches NIST
  [PASS] Leaf hashing prepends single binary byte 0x00 (not text "0x00")
  [PASS] Internal hashing concatenates 0x01 || raw 32-byte left || raw 32-byte right
  [PASS] Hex conversion roundtrip and validation

=== Data Input & Chunking ===
  [PASS] Default block size is 1024 and presets include 256..4096
  [PASS] Empty input (0 bytes) produces 0 blocks consistently
  [PASS] Exact multiple and partial final block sizes
  [PASS] Binary bytes are preserved exactly without text decoding
  [PASS] UTF-8 multi-byte characters split by byte length
  [PASS] Invalid block sizes throw validation error

=== Merkle Tree Construction & Odd Promotion ===
  [PASS] Empty input (0 blocks) returns consistent empty tree
  [PASS] Single-block tree (1 block): root equals leaf hash
  [PASS] 2-block and 4-block balanced trees compute exact internal hashes
  [PASS] 3-block tree promotes unpaired node unchanged (NO duplication)
  [PASS] 5, 7, 8, and 11 block trees satisfy level counts, height, and < 2n bound

=== Merkle Proof Generation & Verification ===
  [PASS] Single-block tree proof has 0 siblings and verifies validly
  [PASS] First, middle, and last blocks verify in even (8-block) and odd (5, 7-block) trees
  [PASS] Invalid sibling hash, wrong expected root, and wrong block content all return PROOF INVALID
  [PASS] Proof JSON export and imported JSON schema validation

=== Tamper Detection & Localization ===
  [PASS] Identical trees report DATA INTEGRITY VERIFIED with O(1) root check
  [PASS] Single modified block (first, middle, last) is localized with subtree pruning
  [PASS] Multiple modified blocks are all reported accurately
  [PASS] Block added, block removed, and different file sizes report structural changes

=== Single-Block Update O(log n) ===
  [PASS] Single-block update matches full rebuild across even (8) and odd (5) trees
  [PASS] Unaffected sibling branches remain unchanged and hashesRecomputed <= height + 1
  [PASS] Out-of-bounds or empty-tree updates reject cleanly

=== Cross-Language Parity (JavaScript Web Crypto vs C++17 CLI) ===
  [PASS] Empty input (0 bytes, 1024 B) -> root=null
  [PASS] Single block ("Hello MerkleGuard", 1024 B) -> root=206e7747279b9ce4...
  [PASS] Odd 3-block UTF-8 ("Hello MerkleGuard!", 7 B) -> root=48f1033086dbe3a4...
  [PASS] Binary bytes with 0x00 and 0xFF (5 blocks, 3 B) -> root=faf9e8a22b757ee2...
  [PASS] Sample 4-Block Proposal Demo (256 B) -> root=2f48a9dfc908388d...
  [PASS] Sample 5-Block Odd Demo (256 B) -> root=1ad6282b7191c657...

TOTAL RESULTS: 34 passed, 0 failed
```

**C++17 Self-Test (`./cpp/merkleguard_cli --self-test`):**
```
[PASS] SHA-256 empty string
[PASS] SHA-256 "abc"
[PASS] SHA-256 448-bit vector
[PASS] 3-block unchanged odd-node promotion
[PASS] Proof generation & verification on odd promoted leaf
[PASS] O(log n) single-block update matches full rebuild & tamper localization
[PASS] Empty input produces 0-block empty tree consistently

C++ Self-Test Summary: 7 passed, 0 failed.
```

---

## 3. Key Edge Cases Verified

### Edge Case: 0-Byte Input (Empty Input)
- **Expected:** `n = 0` blocks, `root = null`, `height = 0`, empty levels array.
- **Result:** Both JS and C++ return consistent empty-tree state. `compareTrees` treats two empty trees as `DATA INTEGRITY VERIFIED`.

### Edge Case: 1-Block Tree
- **Expected:** Root = `H(0x00 || block)`. No internal nodes. Tree height = 0. Proof has 0 siblings.
- **Result:** `generateMerkleProof(tree, 0)` returns `proofSteps = []`, `actualProofLength = 0`. `verifyMerkleProof` correctly returns `PROOF VALID` without any sibling combination.

### Edge Case: Odd-Numbered Block Counts (3, 5, 7, 11)
- **Expected:** Unpaired final node is promoted unchanged to the next level (not duplicated).
- **Verification:** `tree.hexLevels[lvl + 1][promotedIdx] === tree.hexLevels[lvl][oddIdx]` confirmed in test.
- **Non-duplication confirmed:** `H(0x01 || last || last) !== promoted value` asserted explicitly.

### Edge Case: Binary Files with Null Bytes
- **Input:** `[0x00, 0x80, 0xFF, 0xFE, 0x10, ...]` — bytes that would corrupt text decoders.
- **Result:** `chunkBytes` preserves exact byte values. Cross-language parity test confirms C++ and JS hash the same binary input identically.

### Edge Case: Proof for Promoted Odd Leaf (Block #2 in 3-Block Tree)
- **Expected:** Block #2 is promoted at Level 1, so it has no sibling at Level 0. Proof has 1 step (sibling at Level 1 = `L1[0]`, position `LEFT`).
- **Result:** `actualProofLength = 1`, verified in both JS and C++.

### Edge Case: Different Block Counts (Structural Diff)
- **Expected:** When reference has 4 blocks and current has 5 blocks, `algorithmUsed = 'structural-block-diff'`, `addedBlocks = [4]`.
- **Result:** Correctly detected and reported without false-positives on overlapping unchanged blocks.

---

## 4. Manual Browser Functional Checklist

| # | Test Item | Expected Result |
|---|---|---|
| 1 | Enter sample text, observe live byte count | Byte count updates in real time as typing occurs |
| 2 | Click "Build Merkle Tree" | 64-char hex root displayed, block table populated |
| 3 | Upload binary file (image or PDF) | File loaded without corruption, block count shown |
| 4 | Switch dark/light theme | UI repainted with correct color variables, no layout break |
| 5 | Zoom in/out in Tree Explorer (up to 128 leaves) | SVG scale changes smoothly, nodes remain readable |
| 6 | Click leaf node in Tree Explorer | Node Inspector populated with full hash and block preview |
| 7 | Select leaf in "Highlight Proof Path" dropdown | Authentication path highlighted in cyan, siblings in amber |
| 8 | Run Live Tamper Demo from Dashboard | Block #1 localized red, matched blocks green in Tree Explorer |
| 9 | Generate proof for Block #0 → Export JSON | Valid proof JSON downloaded with `merkleRoot` and `proofSteps` |
| 10 | Import proof JSON in Proof Verifier → Verify | PROOF VALID with correct block; PROOF INVALID with altered text |
| 11 | Update Block #1 → inspect updated path | `hashesRecomputed ≤ height + 1`, updated root differs from previous |
| 12 | Run Benchmark Lab (100, 500, 1000, 5000) | Timing table populated, SVG charts rendered, CSV exportable |
| 13 | Test on mobile viewport (< 600 px) | No horizontal overflow, sidebar drawer works, tables scroll |
| 14 | Open `tests/test-runner.html` in browser | All 28 tests pass in-browser using `crypto.subtle.digest` |
