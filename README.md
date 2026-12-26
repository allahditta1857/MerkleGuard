# MerkleGuard — A Web-Based Merkle Tree Data Integrity Verifier

**"Trust Every Block. Verify Every Hash."**

| Project Metadata | Details |
|---|---|
| **Project Title** | MerkleGuard: A Web-Based Merkle Tree Data Integrity Verifier |
| **Course** | Analysis of Algorithms (CSC-232) |
| **Institution** | Namal University Mianwali — Department of Computer Science |
| **Instructor** | Mr. Muhammad Shahzad Arif |
| **Group ID** | AoA-Fall-7 |
| **Team Members** | Allah Ditta (`NUM-BSCS-2024-10`), Asad Ullah Khan (`NUM-BSCS-2024-17`) |
| **Project Type** | Client-side Web Application (+ Supplementary C++17 CLI Implementation) |

---

## 1. Project Introduction

Digital files and messages are frequently stored, copied, and transmitted across untrusted or error-prone media. While a single whole-file SHA-256 checksum can detect that *something* changed, it suffers from two major algorithmic limitations:

1. **No Tamper Localization:** A whole-file checksum cannot identify *which* specific block or segment was altered without re-comparing every byte against a trusted copy.
2. **No Isolated Block Verification:** Proving that a single block belongs to a dataset requires downloading and hashing the entire file (`O(N)` work).

**MerkleGuard** solves both problems using a **binary Merkle Tree** with cryptographic domain separation (`0x00` leaf prefix, `0x01` internal prefix) and unchanged odd-node promotion. All hashing, tree construction, proof generation, proof verification, tamper localization, and benchmarking run **100% locally in the user's browser**.

---

## 2. Project Objectives

1. Design and implement binary Merkle Tree construction over configurable fixed-size data blocks using SHA-256.
2. Detect data modification and localize exact altered blocks in `O(k log n)` time via recursive top-down subtree pruning.
3. Generate and independently verify compact `O(log n)` Merkle audit proofs for any block.
4. Support `O(log n)` single-block tree updates without rebuilding unaffected branches.
5. Visualize the tree interactively with SVG (authentication paths, siblings, promoted odd nodes, and tampered branches).
6. Formally analyze time and space complexities (recurrences and Master Theorem Case 1) and validate them empirically in a live Benchmark Laboratory.
7. Provide a supplementary, self-contained **C++17** implementation (without `std::vector`, templates, or external cryptographic libraries) producing bit-for-bit identical Merkle roots.

---

## 3. Features

- **12 Integrated Modules:** Dashboard, Data Input & Chunking, Merkle Tree Builder, Interactive SVG Tree Explorer, Integrity Checker, Proof Generator, Proof Verifier, Single-Block Updater, Complexity Analyzer, Benchmark Laboratory, Export Center, and About/Guide.
- **Strict Cryptographic Rules:** Web Crypto `crypto.subtle.digest("SHA-256", ...)` with raw-byte domain separation (`H(0x00 || block)` and `H(0x01 || left32 || right32)`).
- **Odd-Node Promotion:** Unpaired nodes are promoted unchanged to the next level rather than duplicated, preventing duplicate-leaf ambiguity.
- **Interactive SVG Visualization:** Zoom in/out, fit to screen, reset view, drag-to-pan, hover tooltips, node inspector, animated authentication path, and red/green tamper highlighting.
- **JSON & CSV Exports + Strict Import Validation:** Export Merkle roots, tree summaries, portable audit proofs, integrity reports, and benchmark CSVs.
- **Dark & Light Themes:** Cybersecurity navy dark theme (default) plus light mode toggle, responsive across desktop, laptop, tablet, and mobile.
- **Zero Remote Data Transmission:** Uploaded files and text never leave the browser.

---

## 4. Technologies Used

### Primary Deliverable (Web Application)
- **HTML5 & CSS3** (custom responsive design system, zero frameworks)
- **JavaScript (ES6+ Modules)**
- **Web Crypto API** (`crypto.subtle.digest("SHA-256", data)`)
- **Browser File API** (`file.arrayBuffer()` preserving exact binary bytes)
- **SVG** (plain JavaScript interactive tree & benchmark charts)

### Supplementary Deliverable (C++17 CLI)
- **C++17** (`g++ -std=c++17`)
- **Self-contained FIPS 180-4 SHA-256** (`cpp/sha256.cpp`)
- **Manual dynamic arrays** (`new[]` / `delete[]`, no `std::vector`, no `template`s)

---

## 5. Project Structure

```text
MerkleGuard/
├── index.html
├── README.md
├── LICENSE
├── .gitignore
├── assets/
│   ├── css/
│   │   ├── style.css
│   │   ├── dashboard.css
│   │   └── components.css
│   └── js/
│       ├── app.js
│       ├── router.js
│       ├── ui.js
│       ├── crypto.js
│       ├── chunker.js
│       ├── merkle-tree.js
│       ├── proof-generator.js
│       ├── proof-verifier.js
│       ├── integrity-checker.js
│       ├── tree-visualizer.js
│       ├── benchmark.js
│       ├── exporter.js
│       ├── samples.js
│       └── storage.js
├── cpp/
│   ├── main.cpp
│   ├── sha256.h / sha256.cpp
│   ├── merkle_tree.h / merkle_tree.cpp
│   ├── proof.h / proof.cpp
│   ├── integrity_checker.h / integrity_checker.cpp
│   └── README.md
├── tests/
│   ├── assert.js
│   ├── test-hashing.js
│   ├── test-chunking.js
│   ├── test-merkle-tree.js
│   ├── test-proofs.js
│   ├── test-tamper.js
│   ├── test-update.js
│   ├── run-all.mjs
│   └── test-runner.html
└── docs/
    ├── architecture.md
    ├── algorithms.md
    ├── complexity-analysis.md
    ├── test-cases.md
    ├── user-guide.md
    └── viva-guide.md
```

---

## 6. Installation Instructions

No package manager (`npm install`), build step, database, or API keys are required.

1. The project lives at `/home/ad/CyberTrace/MerkleGuard/` on this machine.
2. Ensure you have a modern browser (Chrome, Edge, Firefox, or Safari) and Python 3 (or Node `http-server`, or VS Code Live Server).
3. *(Optional, for C++ CLI and Node CLI tests)*: `g++` (GCC 9+ / C++17) and Node.js 20+.

---

## 7. Running Instructions

Because the browser **Web Crypto API** (`crypto.subtle`) requires a **secure context** (`http://localhost`, `http://127.0.0.1`, or `https://`), serve the project over a local HTTP server rather than opening `index.html` via `file://`.

### Option A — One-command startup script (recommended)

```bash
cd /home/ad/CyberTrace/MerkleGuard
bash start.sh
```

The script self-locates the project directory and starts on port 8080 automatically.
An optional port argument overrides the default:

```bash
bash start.sh 9090
```

### Option B — Python 3 directly

```bash
cd /home/ad/CyberTrace/MerkleGuard
python3 -m http.server 8080
```

### Option C — From any directory using the full path

```bash
python3 -m http.server 8080 --directory /home/ad/CyberTrace/MerkleGuard
```

Then open:
- **Main application:** `http://localhost:8080/index.html`
- **Browser test runner:** `http://localhost:8080/tests/test-runner.html`

> **Note:** Do not `cd ~/MerkleGuard` — the project is inside `~/CyberTrace/MerkleGuard`.

---

## 8. How to Use the Application

1. **Quick Classroom Demo:** Click **Run Live Tamper Demo** on the **Dashboard** to load the 4-block reference dataset (`256 B` chunks), simulate tampering on Block #1, localize the altered block, and highlight the tampered branch in **Tree Explorer**.
2. **Build a Merkle Tree:** Open **Build Merkle Tree**, enter UTF-8 text, drop a binary file, or load a sample, pick a block size (`256`–`4096` bytes), and click **Build Merkle Tree**.
3. **Explore the Tree:** Switch to **Tree Explorer** to zoom/pan/fit, click any node to inspect its 64-character SHA-256 digest, or select a leaf to animate its authentication path.
4. **Detect Tampering:** Open **Integrity Checker**, keep a stored Reference Tree, supply modified text or a modified file, and click **Compare & Detect Tampering**.
5. **Generate & Verify Proofs:** Use **Proof Generator** to create an `O(log n)` proof JSON, then verify it independently (or tamper with the candidate text) inside **Proof Verifier**.
6. **Update a Single Block:** Use **Block Updater** to modify one block in `O(log n)` hashes while preserving unaffected subtrees.

---

## 9. Algorithm Explanation

- **Leaf Hash:** `H(0x00 || blockBytes)`
- **Internal Node Hash:** `H(0x01 || left32Bytes || right32Bytes)`
- **Odd-Node Promotion:** If a level has an odd number of nodes, the final node is promoted unchanged to the next level.
- **Empty Input Policy:** A `0`-byte input yields `0` blocks (`n = 0`) and an empty tree (`root = null`, `height = 0`), handled consistently in both JS and C++.

Full pseudocode and worked examples are documented in [`docs/algorithms.md`](docs/algorithms.md).

---

## 10. Complexity Analysis

Let `n` = number of blocks, `N` = total bytes, `k` = modified blocks:

| Operation | Time Complexity | Extra Space |
|---|---|---|
| Leaf Hashing | `O(N)` byte processing | `O(n)` digests |
| Merkle Tree Construction | `Θ(n)` hash operations | `Θ(n)` |
| Generate One Proof | `O(log n)` | `O(log n)` proof size |
| Verify One Proof | `O(log n)` hash operations | `O(1)` extra |
| Update One Block | `O(log n)` | `O(1)` extra |
| Locate `k` Modified Blocks | `O(k log n)`; worst case `O(n)` | `O(log n)` recursion stack |

See [`docs/complexity-analysis.md`](docs/complexity-analysis.md) for the complete Master Theorem Case 1 derivation (`T(n) = 2T(n/2) + Θ(1)`) and geometric level-sum proof (`< 2n`).

---

## 11. Testing Instructions

### Automated CLI & Cross-Language Parity Tests (Node 20+)
```bash
cd MerkleGuard
node tests/run-all.mjs
```
Executes all 6 JavaScript test suites (28 unit tests) plus 6 cross-language parity tests comparing JavaScript Web Crypto digests against the compiled C++17 binary (`34 passed, 0 failed`).

### Browser-Based Tests
Open `http://localhost:8080/tests/test-runner.html` while running the local HTTP server.

### C++ Self-Tests
```bash
./cpp/merkleguard_cli --self-test
```

---

## 12. C++ Compilation Instructions

```bash
cd MerkleGuard/cpp
g++ -std=c++17 -O2 -Wall -Wextra -Werror \
  sha256.cpp merkle_tree.cpp proof.cpp integrity_checker.cpp main.cpp \
  -o merkleguard_cli
./merkleguard_cli
```

---

## 13. Privacy & Security Explanation

- **Client-Side Only:** All file reads (`FileReader` / `arrayBuffer()`), SHA-256 computations, and report generations occur inside local browser memory. No network requests are made.
- **No Persistent File Storage:** Uploaded file contents are never written to `localStorage`, `IndexedDB`, or cookies.
- **Integrity vs. Authenticity:** A Merkle root guarantees **integrity** relative to a trusted reference root; it does **not** authenticate the identity of whoever created an untrusted root (digital signatures / PKI are outside project scope).

---

## 14. GitHub Pages Deployment Instructions

MerkleGuard is a pure static ES6+ site with relative asset paths (`assets/css/...`, `assets/js/...`), making it immediately compatible with GitHub Pages:

1. Push the `MerkleGuard` repository (or place `MerkleGuard/` contents at the repository root / `/docs` folder) to GitHub.
2. Open **Repository Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**, select `main`, and select `/` (root) or `/MerkleGuard` (if deploying via GitHub Actions).
4. Save and wait ~1 minute. GitHub Pages automatically serves over `https://`, satisfying the Web Crypto secure-context requirement.

---

## 15. Known Limitations

- **Memory Bound:** Large files are read into browser memory (`Uint8Array` blocks); streaming multi-gigabyte files exceeding available RAM is out of scope.
- **SVG Rendering Cap:** Interactive SVG node rendering is capped at `128` leaf blocks so the DOM stays responsive; all cryptographic tree, proof, update, and tamper operations still execute on arbitrarily larger trees (e.g., `10,000+` blocks).
- **Same-Block-Count Assumption for Recursive Localization:** Primary recursive `LOCATE-TAMPER(a, b)` assumes both trees share the same block count `n`. When bytes are inserted/removed causing `n` to change, MerkleGuard falls back to structural block-level diffing to report modified, added, and removed blocks.
- **Browser Timer & Async IPC Overhead:** In the Benchmark Lab, `crypto.subtle.digest` dispatches asynchronously across browser crypto threads, introducing scheduling overhead compared to synchronous native C++ loops.
