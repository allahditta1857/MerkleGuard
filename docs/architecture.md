# MerkleGuard — System Architecture

**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta`, `Asad Ullah Khan`)

---

## 1. Architectural Overview

MerkleGuard follows a clean, layered **modular ES6+ client-side architecture** with zero external runtime dependencies and zero backend services. Every cryptographic and algorithmic component is decoupled from DOM manipulation so the core engine can be tested identically in modern browsers and Node.js 20+.

```text
+-------------------------------------------------------------------+
|                   Presentation & Routing Layer                    |
|   index.html  |  router.js  |  ui.js  |  tree-visualizer.js       |
+-------------------------------------------------------------------+
                                 |
                                 v
+-------------------------------------------------------------------+
|                   Application Controller Layer                    |
|             app.js  |  storage.js  |  samples.js                  |
+-------------------------------------------------------------------+
                                 |
                                 v
+-------------------------------------------------------------------+
|                      Core Algorithmic Engine                      |
|  chunker.js  |  merkle-tree.js  |  proof-generator.js             |
|  proof-verifier.js  |  integrity-checker.js  |  benchmark.js      |
+-------------------------------------------------------------------+
                                 |
                                 v
+-------------------------------------------------------------------+
|                   Cryptographic & I/O Primitives                  |
|      crypto.js (Web Crypto SubtleCrypto SHA-256)  |  exporter.js  |
+-------------------------------------------------------------------+
```

The layered separation ensures:
- The cryptographic layer (`crypto.js`) has no DOM dependencies — it can run in Node.js, workers, or the browser.
- The core engine modules have no UI code — they export pure functions and can be tested independently.
- The application controller (`app.js`) orchestrates user interactions but delegates all computation to the engine.
- The presentation layer renders already-computed results without performing hash operations.

---

## 2. Module Responsibilities

| Module | Path | Responsibility |
|---|---|---|
| **Cryptographic Utilities** | `assets/js/crypto.js` | Web Crypto SHA-256 wrapper, `0x00` leaf hashing, `0x01` raw 32-byte internal hashing, hex/byte conversions, safe preview generator, secure context validation |
| **Chunker & File Reader** | `assets/js/chunker.js` | Fixed-size byte splitting (256–4096 B presets), raw binary `File.arrayBuffer()` reading, UTF-8 encoding for text, empty-input policy (`0 bytes → 0 blocks`) |
| **Merkle Tree Engine** | `assets/js/merkle-tree.js` | Bottom-up `BUILD-TREE` with unchanged odd-node promotion, all-levels storage with metadata, `O(log n)` single-block `updateBlockInTree` |
| **Proof Generator** | `assets/js/proof-generator.js` | `O(log n)` sibling path extraction (`idx XOR 1`), skipping promoted odd nodes, JSON proof serialization |
| **Proof Verifier** | `assets/js/proof-verifier.js` | Independent `VERIFY-PROOF` step trace, strict JSON schema validation, hex digest validation |
| **Integrity Checker** | `assets/js/integrity-checker.js` | Root hash comparison, recursive top-down `LOCATE-TAMPER` with pruning statistics, structural fallback for differing block counts, tamper/matched node key sets for SVG highlighting |
| **SVG Tree Visualizer** | `assets/js/tree-visualizer.js` | Interactive SVG rendering with configurable layout geometry, zoom/pan/fit/reset, drag-to-pan, hover tooltips, animated authentication path, red/green tamper highlighting, node inspector |
| **Benchmark Laboratory** | `assets/js/benchmark.js` | Live `performance.now()` timing across 100–10,000 synthetic blocks, multiple trials, min/avg/max statistics |
| **Export Center** | `assets/js/exporter.js` | JSON root/tree/proof/integrity report exports, CSV benchmark export, safe artifact validation on import |
| **Session Storage** | `assets/js/storage.js` | In-memory session state only; theme preference in localStorage; uploaded file bytes never persisted |
| **Sample Datasets** | `assets/js/samples.js` | Deterministic demonstration datasets (4-block proposal, 5-block odd, 8-block audit log) with original and tampered versions |
| **Router** | `assets/js/router.js` | Hash-based SPA routing across 12 views, header title synchronization, mobile sidebar management |
| **UI Helpers** | `assets/js/ui.js` | Toast notifications, accessible confirmation modals, clipboard copy, table cell creation, SVG benchmark chart rendering |
| **Application Controller** | `assets/js/app.js` | Orchestrates all 12 UI modules, processes datasets through the engine pipeline, synchronizes all views on state changes |

---

## 3. Data Flow: Processing a Dataset

```text
User Input (Text / File / Sample)
           |
           v
   utf8ToBytes() / readFileAsBytes()     <- crypto.js / chunker.js
           |
           v
   chunkBytes(rawBytes, blockSize)       <- chunker.js
           |
           v
   buildMerkleTree(blocks[])             <- merkle-tree.js
      - hashLeaf(blocks[i]) x n         <- crypto.js
      - hashInternal(left, right) x n-1 <- crypto.js
           |
           v
   state.currentDataset = { tree, blocks, chunkInfo }  <- storage.js
           |
     ______|______
    |             |
    v             v
syncDashboard() syncBuilderOutputs()  <- app.js (DOM updates only)
    |             |
    v             v
 MerkleTreeVisualizer.render(tree)    <- tree-visualizer.js (SVG)
```

---

## 4. Security Architecture

| Concern | Mitigation |
|---|---|
| File data privacy | `File.arrayBuffer()` reads into browser memory only; no network calls |
| XSS prevention | All DOM updates use `textContent`, never `innerHTML` with user data |
| JSON injection | Imported artifacts validated with `validateImportedProofJson` / `validateImportedArtifactJson` before use |
| Second-preimage attacks | Domain separation: `0x00` leaf prefix, `0x01` internal prefix (RFC 6962) |
| Duplicate-leaf attacks | Odd-node unchanged promotion (prevents Bitcoin CVE-2012-2459 class vulnerabilities) |
| Cryptographic correctness | NIST FIPS 180-4 SHA-256 test vectors verified in `tests/test-hashing.js` |
| Persistent storage | Only the UI theme preference is stored in `localStorage`; file contents and computed hashes are session-only |
| Secure context | `ensureWebCrypto()` validates `crypto.subtle` availability at startup; error displayed if unavailable |

---

## 5. Supplementary C++17 Architecture (`cpp/`)

The standalone C++17 CLI mirrors the same layered boundaries without `std::vector`, templates, or external cryptography libraries:

| C++ Module | JavaScript Equivalent | Responsibility |
|---|---|---|
| `sha256.{h,cpp}` | `crypto.js` | FIPS 180-4 SHA-256, `digestToHex`, domain-separated leaf and internal hashing |
| `merkle_tree.{h,cpp}` | `chunker.js` + `merkle-tree.js` | `BlockList` chunking, `MerkleTree` bottom-up construction, odd promotion, O(log n) `updateBlock` |
| `proof.{h,cpp}` | `proof-generator.js` + `proof-verifier.js` | `generateMerkleProof`, `verifyMerkleProof`, `ProofStep` |
| `integrity_checker.{h,cpp}` | `integrity-checker.js` | `detectTampering` with recursive `LOCATE-TAMPER` and structural diff |
| `main.cpp` | `app.js` | Interactive 10-option console menu, `--self-test`, `--parity` mode for JS/C++ cross-language verification |

**Memory Management Rules (C++17 CLI):**
- Dynamic arrays allocated with `new[]` and freed with `delete[]`.
- No `std::vector`, no templates.
- Each class manages its own raw pointer and size fields.
- `cloneFrom()` methods perform deep copies to separate reference trees from active working trees.

---

## 6. Cross-Language Consistency Guarantee

The JavaScript and C++ implementations produce **bit-for-bit identical** Merkle roots because:

1. Both use SHA-256 with binary `0x00` / `0x01` prefix bytes (not text strings).
2. Both concatenate raw 32-byte digests for internal nodes (not 64-char hex strings).
3. Both apply unchanged odd-node promotion (no duplication).
4. Both use the same empty-input policy (0 bytes → empty tree, `root = null`).

This is verified automatically by `tests/run-all.mjs` via the `--parity` mode of `cpp/merkleguard_cli`, which accepts raw bytes on `stdin` and outputs block counts, heights, all leaf hashes, and proof steps for direct comparison with the JavaScript engine.
