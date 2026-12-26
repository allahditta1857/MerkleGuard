# MerkleGuard — User & Classroom Demonstration Guide

**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta`, `Asad Ullah Khan`)

---

## 1. Prerequisites & Launching MerkleGuard

### Browser Requirements
MerkleGuard uses the **Web Crypto API** (`crypto.subtle.digest`), which requires a **secure context**. Use one of:
- `http://localhost:...`  or `http://127.0.0.1:...` (local development)
- `https://` (GitHub Pages or any HTTPS host)

**Do not** open `index.html` directly with `file://` — Web Crypto and ES6 modules require HTTP/HTTPS.

### Project Location

The project is at: `/home/ad/CyberTrace/MerkleGuard/`

> There is **no** `~/MerkleGuard` shortcut. Always use the full path or the startup script.

### Starting a Local Server

**Option 1 — Startup script (easiest, works from anywhere):**
```bash
bash /home/ad/CyberTrace/MerkleGuard/start.sh
# Optional custom port:
bash /home/ad/CyberTrace/MerkleGuard/start.sh 9090
```

**Option 2 — Python 3 from project directory:**
```bash
cd /home/ad/CyberTrace/MerkleGuard
python3 -m http.server 8080
```

**Option 3 — Python 3 from any directory (no cd needed):**
```bash
python3 -m http.server 8080 --directory /home/ad/CyberTrace/MerkleGuard
```

**Option 4 — VS Code Live Server extension:**
Open `/home/ad/CyberTrace/MerkleGuard/index.html` in VS Code, then right-click → "Open with Live Server"

Open in browser: `http://localhost:8080/index.html`

---

## 2. Interface Overview

```
+--Sidebar (Left)--+--------Top Header---------+
|  MerkleGuard     |  Page Title  │ Status │ ☀️ |
|  ───────────     +---------------------------+
|  Dashboard       |                           |
|  Build Tree      |     Main Content Area     |
|  Tree Explorer   |   (changes per module)    |
|  Integrity       |                           |
|  Proof Gen       |                           |
|  Proof Verify    |                           |
|  Block Updater   |                           |
|  Complexity      |                           |
|  Benchmark       |                           |
|  Export Center   |                           |
|  About Project   |                           |
+------------------+---------------------------+
| 🔒 Client-Side   |                           |
+------------------+---------------------------+
```

- **Sidebar:** Click any item to navigate. Active item is highlighted in blue.
- **Top Header:** Shows current page title, Web Crypto status pill (green = SHA-256 ready), and theme toggle.
- **Privacy Banner:** Persistent reminder that no data is uploaded.
- **Mobile:** Sidebar slides in via hamburger menu (☰).

---

## 3. Module-by-Module Guide

### Module 1: Dashboard

**Purpose:** Session overview and quick-start buttons.

The dashboard shows four key metrics in real time:
- **Current Merkle Root:** 64-character SHA-256 hex digest of the active dataset (or `—` if none built).
- **Total Data Blocks:** Number of fixed-size chunks from the last processed dataset.
- **Dataset Size:** Original byte size of the input (B, KiB, or MiB).
- **Integrity Status:** `Not Checked` → `Verified` / `Tampered` after running the Integrity Checker.

**One-Click Demo:** Click **Run Live Tamper Demo** to load the 4-block reference dataset, simulate tampering on Block #1, and immediately see `DATA INTEGRITY COMPROMISED` in the Integrity Checker with the tampered block highlighted.

---

### Module 2: Build Merkle Tree

**Purpose:** Load data and construct the Merkle tree.

**Steps:**
1. Choose input mode: **Text Input**, **File Upload**, or **Sample Data**.
2. For text: type or paste text. The byte counter updates as you type.
3. For files: click the dropzone or drag a file onto it. Any file type works (images, PDFs, binaries).
4. For samples: select a preset from the dropdown and click "Load Selected Sample into Builder".
5. Choose a **Block Size** (256, 512, 1024, 2048, or 4096 bytes).
6. Optionally check **"Also store as Reference Tree"** (default: checked).
7. Click **Build Merkle Tree**.

**Output:**
- Original size, block size, total blocks, final block size, tree height, and SHA-256 call count.
- 64-character Merkle Root hex.
- Level breakdown pills (e.g., "Level 0 (Leaves): 4 nodes", "Level 1: 2 nodes", "Level 2 (Root): 1 node").
- Block table with safe content previews and leaf hashes.

**Quick Actions in the Block Table:**
- **Proof** button on any block → navigates to Proof Generator with that block selected.
- **Update** button on any block → navigates to Block Updater with that block selected.

---

### Module 3: Tree Explorer

**Purpose:** Visualize the Merkle Tree with interactive SVG.

**Navigation:**
- **Zoom In / Zoom Out:** ± buttons or Ctrl+Scroll.
- **Fit Screen:** Scales tree to fill the viewport.
- **Reset:** Returns to default zoom and position.
- **Drag to Pan:** Click and drag to reposition.

**Node Colors (Legend):**
| Color | Meaning |
|---|---|
| Blue border | Merkle Root |
| Gray border | Internal node (0x01 prefix) |
| Purple dashed | Promoted odd node (unchanged) |
| Cyan border | Leaf node (0x00 prefix) |
| Cyan glow | Authentication path / selected block |
| Amber glow | Proof sibling |
| Red fill | Tampered branch |
| Green fill | Matched / pruned subtree |

**Highlighting Proofs:** Select a block in the "Highlight Proof Path" dropdown → the path from that leaf to the root animates in cyan, with amber siblings.

**Node Inspector (right panel):** Click any node to see its full 64-char hash, block coverage range, promoted status, and content preview (leaf nodes only).

**Large Trees:** SVG rendering is capped at 128 leaves. For larger datasets (benchmark runs), a compact level summary is shown instead. All cryptographic operations (proofs, updates, tamper detection) still work for any size.

---

### Module 4: Integrity Checker

**Purpose:** Compare a reference dataset against a potentially modified dataset.

**Workflow:**
1. **Build a reference tree** in the Builder with "Store as Reference Tree" checked, **or** click **"Use Current Tree"** in the Integrity Checker.
2. Supply the **suspect data** via text box or file upload.
3. Click **Compare & Detect Tampering**.

**Results Display:**
- Large colored banner: `DATA INTEGRITY VERIFIED` (green) or `DATA INTEGRITY COMPROMISED` (red).
- Statistics: modifications found, node comparisons performed, subtrees pruned.
- Modified blocks table: Block #, status (MODIFIED / ADDED / REMOVED), original and current sizes, truncated hashes.
- **"Highlight Tampered Branches in Tree Explorer"** button: Opens Tree Explorer with red/green highlighting.

**Algorithm Notes:**
- Same block count → recursive `LOCATE-TAMPER` (prunes matching subtrees).
- Different block count → structural diff (reports added/removed blocks).

---

### Module 5: Proof Generator

**Purpose:** Generate an O(log n) Merkle audit proof for any block.

**Steps:**
1. Build a Merkle tree first.
2. Select a block index in the dropdown.
3. Click **Generate Proof**.

**Output:**
- Selected block preview, leaf hash, expected root.
- Proof steps table: Step number, level, sibling index, position (LEFT/RIGHT), sibling hash.
- **Export Proof JSON:** Downloads a portable proof file usable in Proof Verifier.
- **Highlight Path in Tree Explorer:** Animates the authentication path in the SVG tree.
- **Send to Proof Verifier:** Pre-fills the Proof Verifier with this proof.

---

### Module 6: Proof Verifier

**Purpose:** Independently verify a Merkle proof (locally generated or externally imported).

**Steps:**
1. Click **Load Last Generated Proof** (from Proof Generator) or **Import Proof JSON File** to upload an external proof.
2. Supply the **candidate block bytes** via:
   - From Current Dataset: select block index (uses exact same bytes from active dataset).
   - Custom UTF-8 Text: type any text.
   - Upload Block File: use raw file bytes as the candidate.
3. Verify or manually edit the **Expected Root** field.
4. Click **Verify Proof Step-by-Step**.

**Results:**
- Status banner: `PROOF VALID` or `PROOF INVALID`.
- Computed root vs Expected root (both 64-char hex).
- Step-by-step hash reconstruction table showing every `H(0x01 || ...)` operation.

**Testing Failure Modes:**
- Load a valid proof, then switch to Custom UTF-8 Text and alter 1 character → `PROOF INVALID` at step 0.
- Change the Expected Root to `0000...0000` → `PROOF INVALID` at the final comparison.

---

### Module 7: Block Updater

**Purpose:** Modify a single data block and recompute only the O(log n) ancestor path.

**Steps:**
1. Select the block to update from the dropdown.
2. Enter replacement text in the "New Block Content" textarea **or** click "Or Load Replacement Bytes from File".
3. Click **Apply O(log n) Block Update**.

**Output:**
- Recomputed hashes count vs total tree nodes (shows how few hashes were recalculated).
- Previous and updated block hash + root.
- Updated Authentication Path table showing each recomputed and promoted node.
- **"Inspect Updated Path in Tree Explorer"** highlights the changed path in the SVG.

**Important:** The active working tree is updated in place. The Reference Tree (in the Integrity Checker) stays unchanged, so you can run a tamper check immediately after the update to confirm it detects the change.

---

### Module 8: Complexity Analysis

**Purpose:** Educational reference for asymptotic bounds.

Displays:
- Full complexity table with time and space bounds for every operation.
- Master Theorem derivation with parameter breakdown.
- Level-by-level geometric sum proof (`< 2n` nodes).
- **Interactive scaling calculator:** Enter any `n` to compute tree height, max node count, proof size in bytes, and verification hash operations.
- **1 GiB preset:** Loads `n = 2^20 = 1,048,576` to demonstrate that proof verification needs only 21 SHA-256 calls and 640 bytes, regardless of the 1 GiB dataset.

---

### Module 9: Benchmark Lab

**Purpose:** Empirically measure execution times and compare with theoretical predictions.

**Configuration:**
- Select block counts to test: 100, 500, 1,000, 5,000, 10,000.
- Choose synthetic block size (256, 512, or 1024 bytes).
- Choose trials per configuration (2, 3, or 5).
- Click **Run Live Benchmark**.

**What is Measured (via `performance.now()`):**
- Tree construction time (Θ(n) reference).
- Proof generation time (O(log n) synchronous traversal).
- Proof verification time (O(log n) async SHA-256 chain).
- Single-block update time (O(log n) path walk).
- 1-block tamper detection time (O(k log n), k = 1).

**Output:**
- Progress bar during the benchmark run.
- Measured timing table (Min / Avg / Max in milliseconds).
- Two SVG line charts: (1) Build Time vs Θ(n) reference line, (2) Logarithmic operations.
- **Export CSV** for detailed analysis.

**Note on Timer Noise:** `crypto.subtle.digest` runs asynchronously over an IPC boundary to the browser's crypto thread, adding scheduling overhead. Sub-millisecond operations may sit near the browser's timer resolution clamp (~1 ms in many browsers for privacy reasons).

---

### Module 10: Export Center

**Downloads:**
| Export | Contents |
|---|---|
| Merkle Root JSON | Root digest, dataset name, chunk size, block count, timestamp |
| Full Tree Metadata JSON | All leaf hashes by block index, level counts, promoted node stats |
| Merkle Proof JSON | Sibling hashes, LEFT/RIGHT positions, expected root, block preview |
| Integrity Report JSON | Reference root, current root, modified/added/removed block list |
| Benchmark CSV | Min/avg/max timing for all operations across all block counts |

**Import Validation:**
Upload any previously exported JSON artifact to validate its structure and SHA-256 hex digest format before trusting it for verification.

---

## 4. Recommended 10-Minute Demonstration Workflow (Instructor)

| Step | Action | Demonstrates |
|---|---|---|
| 1 | Open Dashboard, click **Run Live Tamper Demo** | End-to-end tamper detection pipeline |
| 2 | Open Tree Explorer → click Block #1 node | Node inspector, full 64-char hash, 0x00 domain separation |
| 3 | Select Block #1 in "Highlight Proof Path" | O(log n) sibling path animation |
| 4 | Open Proof Generator → Block #1 → Generate | O(log n) proof length ≤ ceil(log2 4) = 2 |
| 5 | Click "Send to Proof Verifier" → Verify | PROOF VALID with correct block |
| 6 | Switch to Custom UTF-8 Text, change 1 char → Verify | PROOF INVALID — avalanche effect |
| 7 | Load **5-Block Odd-Node Demo** in Builder | Level widths [5, 3, 2, 1], purple promoted edges |
| 8 | Open Block Updater → update Block #2 | Shows `hashesRecomputed = 4`, 11 preserved |
| 9 | Open Benchmark Lab → 100, 500, 1000 → Run | Live Θ(n) vs O(log n) comparison chart |
| 10 | Open Complexity Analysis → set n = 1048576 | 1 GiB verification needs only 21 hashes |
