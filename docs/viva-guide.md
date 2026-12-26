# MerkleGuard — Technical Viva Preparation Guide (CSC-232)

**Course:** Analysis of Algorithms (CSC-232)  
**Institution:** Namal University Mianwali — Department of Computer Science  
**Instructor:** Mr. Muhammad Shahzad Arif  
**Group:** AoA-Fall-7 (`Allah Ditta` — `NUM-BSCS-2024-10`, `Asad Ullah Khan` — `NUM-BSCS-2024-17`)

---

## 1. Core Viva Questions & Model Answers

### Q1. What is a cryptographic hash?
A cryptographic hash function $H$ deterministically maps an arbitrary-length byte sequence to a fixed-length digest while satisfying three security properties:
1. **Preimage resistance:** Given $h$, it is computationally infeasible to find $m$ such that $H(m) = h$.
2. **Second-preimage resistance:** Given $m_1$, it is infeasible to find $m_2 \neq m_1$ with $H(m_2) = H(m_1)$.
3. **Collision resistance:** It is infeasible to find any pair $m_1 \neq m_2$ with $H(m_1) = H(m_2)$.

### Q2. What is SHA-256?
SHA-256 (specified in FIPS 180-4) is a member of the SHA-2 family that produces a **256-bit (32-byte, 64-hex-character)** digest by processing input in 512-bit (64-byte) padded blocks across 64 compression rounds. In MerkleGuard's web app it is invoked via the native `crypto.subtle.digest("SHA-256", data)` API, and in the C++17 companion via a self-contained FIPS 180-4 implementation (`cpp/sha256.cpp`).

### Q3. What is a Merkle Tree?
Proposed by Ralph Merkle, a Merkle Tree (hash tree) is a binary tree in which every leaf holds the cryptographic hash of a data block and every internal node holds the cryptographic hash of the concatenation of its two child hashes. Its single root hash acts as a compact fingerprint of the entire dataset.

### Q4. What is a leaf node?
A leaf node sits at Level 0 and stores the domain-separated hash of one fixed-size data block:
$$\text{LeafHash}_i = \text{SHA-256}(\texttt{0x00} \parallel \text{block}_i)$$

### Q5. What is an internal node?
An internal node sits at Level $\ge 1$ and combines two adjacent child digests (raw 32-byte digests, not hex strings) using the internal prefix:
$$\text{InternalHash} = \text{SHA-256}(\texttt{0x01} \parallel \text{left}_{32} \parallel \text{right}_{32})$$

### Q6. What is a Merkle Root?
The Merkle Root is the single 256-bit digest at the top level of the tree. Because every leaf contributes to its ancestors up to the root, changing even 1 bit in any block changes the Merkle Root with overwhelming probability.

### Q7. What is domain separation?
Domain separation prefixes distinct constant tags to inputs from different structural roles (leaves vs. internal nodes) before hashing, ensuring their hash input spaces never overlap.

### Q8. Why do we use `0x00` and `0x01`?
Without domain separation, a 64-byte concatenation of two child hashes (`left32 || right32`) could be submitted as a fake 64-byte leaf block and yield the same hash as an internal node—enabling a **second-preimage attack** where an internal subtree is misrepresented as raw data. Prefixing a single binary byte `0x00` for leaves and `0x01` for internal nodes (as in RFC 6962 Certificate Transparency) makes leaf inputs and internal inputs mathematically disjoint.

### Q9. Why do we promote an odd node instead of duplicating it?
If a level has an odd number of nodes and the final node is duplicated (`H(0x01 || last || last)`), an attacker can duplicate the last block in the dataset (`[B0, B1, B2, B2]`) and obtain the exact same Merkle Root as `[B0, B1, B2]` (a known vulnerability in Bitcoin's original CVE-2012-2459). Promoting the unpaired node **unchanged** to the next level eliminates this ambiguity and avoids fabricating fake siblings in proofs.

### Q10. What is a Merkle Proof?
A Merkle Proof (audit proof) for block $i$ is the minimal ordered list of sibling hashes and their positions (`LEFT` or `RIGHT`) along the path from leaf $i$ to the root. It has at most $\lceil \log_2 n \rceil$ hashes.

### Q11. How does proof verification work?
Given `(blockBytes, proofSteps, expectedRoot)`:
1. Compute `h = H(0x00 || blockBytes)`.
2. For each `(siblingHash, side)` in `proofSteps`:
   - If `side == RIGHT`, `h = H(0x01 || h || siblingHash)`.
   - If `side == LEFT`, `h = H(0x01 || siblingHash || h)`.
3. Return `h == expectedRoot`.

### Q12. How does tamper localization work?
Given a reference tree and current tree over the same number of blocks $n$, `LOCATE-TAMPER` compares hashes top-down from the root:
- If `hash(refNode) == hash(curNode)`, the entire subtree is identical—stop immediately (prune).
- If they differ and the node is a leaf, report its block index as modified.
- Otherwise, recurse into differing children.
When the number of blocks changes ($n_{\text{ref}} \neq n_{\text{cur}}$), MerkleGuard reports the structural mismatch and identifies modified overlapping blocks plus added or removed blocks.

### Q13. What is the time complexity of tree construction?
- **Byte processing (leaf hashing):** $O(N)$ where $N$ is total input bytes.
- **Tree-level hash operations:** $\Theta(n)$ where $n$ is the number of blocks, because $n$ leaves + $(n - 1)$ internal hashes = $2n - 1$ SHA-256 operations, and every internal hash operates on a fixed 65-byte input ($\Theta(1)$).

### Q14. How does the Master Theorem apply?
Tree construction satisfies $T(n) = 2T(n/2) + \Theta(1)$:
- $a = 2$, $b = 2$, $f(n) = \Theta(1)$
- $n^{\log_b a} = n^{\log_2 2} = n$
- Since $f(n) = O(n^{1 - \epsilon})$ for $\epsilon = 1$, **Case 1** of the Master Theorem gives $T(n) = \Theta(n)$.

### Q15. Why is proof verification $O(\log n)$?
A binary tree over $n$ leaves has height $\lceil \log_2 n \rceil$. Proof verification computes 1 leaf hash plus at most $\lceil \log_2 n \rceil$ internal 65-byte hashes—independent of the total dataset size $N$.

### Q16. What is the avalanche effect?
In SHA-256, flipping a single bit in the input changes each output bit with roughly 50% probability, producing a completely uncorrelated 256-bit digest. In a Merkle Tree, this 1-bit flip cascades upward through every ancestor on the path to the root.

### Q17. What are the limitations of a Merkle Tree?
1. **No root origin authentication:** A Merkle root verifies integrity relative to a trusted root, not *who* signed that root (PKI/digital signatures are needed for origin authenticity).
2. **Block-level localization granularity:** A Merkle tree pinpoints the modified *block*, not the exact byte offset inside that block unless paired with a byte-level diff.
3. **Topology sensitivity to insertions/deletions:** Inserting or deleting bytes shifts subsequent fixed-size chunk offsets, changing multiple block hashes unless content-defined chunking is used.
4. **Memory footprint:** Keeping all levels in memory requires $\Theta(n)$ hash storage ($32$ bytes per node).

### Q18. Why is local browser processing important?
Processing files locally using the Web Crypto API and Browser File API preserves user confidentiality and privacy: sensitive documents never leave the user's machine, no server storage is needed, and verification works offline or on static GitHub Pages hosting.

### Q19. What is the difference between integrity and authenticity?
- **Integrity** ensures data has not been accidentally or maliciously altered relative to a reference hash.
- **Authenticity** proves *who* created or endorsed the reference hash (typically via digital signatures/PKI, which are outside MerkleGuard's scope).

---

## 2. Algorithm Flowcharts

### Tree Construction & Tamper Localization Flow

```text
[Input Text / File Bytes]
          |
          v
  Chunk into n blocks (default 1024 B)
          |
          +--> n == 0 --> [Empty Tree (root = null)]
          |
          v (n >= 1)
  Level 0: H(0x00 || block[i])
          |
          v
  While level.length > 1:
     Pair (2k, 2k+1) -> H(0x01 || left32 || right32)
     If odd leftover -> Promote unchanged
          |
          v
  [Merkle Root (64-char hex)]
```

### Proof Verification Flow

```text
[Candidate Block] + [Proof Steps] + [Expected Root]
          |
          v
  h = H(0x00 || Candidate Block)
          |
          v
  For each (sibling, side) in Proof Steps:
     side == RIGHT ? h = H(0x01 || h || sibling)
                   : h = H(0x01 || sibling || h)
          |
          v
   h == Expected Root ?
     |-- YES --> [PROOF VALID]
     +-- NO  --> [PROOF INVALID]
```

---

## 3. Worked Odd-Tree Example Calculation ($n = 3$ Blocks)

Suppose data is split into $n = 3$ blocks: `B0`, `B1`, `B2`.

1. **Level 0 (Leaves):**
   - `L0[0] = H(0x00 || B0)`
   - `L0[1] = H(0x00 || B1)`
   - `L0[2] = H(0x00 || B2)`
2. **Level 1:**
   - `L1[0] = H(0x01 || L0[0] || L0[1])`
   - `L0[2]` has no partner → **promoted unchanged**: `L1[1] = L0[2]`
3. **Level 2 (Root):**
   - `Root = L2[0] = H(0x01 || L1[0] || L1[1])`
4. **Proof for `B2` (`index = 2`):**
   - Level 0: `idx = 2`, `sibling = 2 XOR 1 = 3`. Since `3 >= 3`, no sibling exists (promoted) → skip!
   - `idx = floor(2 / 2) = 1`.
   - Level 1: `idx = 1`, `sibling = 1 XOR 1 = 0`. Since `0 < 2` and `idx` is odd, record `(L1[0], LEFT)`.
   - Resulting proof has **1 sibling** (`<= ceil(log2 3) = 2`).
5. **Verification of `B2`:**
   - `h = H(0x00 || B2)` (`== L0[2] == L1[1]`)
   - Step 1 (`LEFT`): `h = H(0x01 || L1[0] || h)` (`== Root`) → **PROOF VALID**.

---

## 4. Likely Instructor Follow-Up Questions

- **Q: Why did you concatenate raw 32-byte digests instead of 64-byte hex strings inside `hashInternal`?**  
  *A:* Hashing raw 32-byte digests (`65` bytes total with `0x01`) is the standard binary Merkle specification (e.g., RFC 6962 / Bitcoin), cuts internal SHA-256 input size nearly in half (from 129 bytes to 65 bytes), and ensures exact byte-level interoperability between JavaScript and C++.

- **Q: In `n = 5` blocks, why are there 11 array slots across levels while only 9 SHA-256 calls are executed?**  
  *A:* Every internal combination reduces the tree by 1 node, so there are always `n` leaf hashes + `(n - 1)` internal hashes = `2n - 1 = 9 < 2n` SHA-256 computations. The extra 2 slots in the level arrays hold unchanged pointers/copies of the promoted odd node (`L0[4]` at Level 1 and Level 2) without calling SHA-256.

- **Q: Why did you use `index XOR 1` to locate siblings?**  
  *A:* In a 0-indexed binary pair `(2k, 2k+1)`, flipping the least significant bit (`idx ^ 1`) maps an even left child `2k` to its right sibling `2k+1`, and an odd right child `2k+1` to its left sibling `2k` in $O(1)$ bitwise time.

- **Q: Why couldn't your browser app run directly over `file://` in some browsers?**  
  *A:* Modern browsers restrict `window.crypto.subtle` to **secure contexts** (`https://`, `http://localhost`, or `http://127.0.0.1`), and ES6 modules (`<script type="module">`) require HTTP/HTTPS CORS handling. Running `python3 -m http.server 8080` or hosting on GitHub Pages satisfies both requirements cleanly.

- **Q: What happens when two trees have different block counts during tamper detection?**  
  *A:* The primary recursive `LOCATE-TAMPER` algorithm assumes both trees share the same block count (`n`), because it relies on identical tree topology to index corresponding nodes. When block counts differ, the trees have different levels widths and the topology assumption breaks. MerkleGuard detects this automatically and falls back to a structural diff: it compares leaf hashes at overlapping indices and separately marks extra blocks as ADDED or REMOVED.

- **Q: How does the unchanged odd-node promotion affect proof generation for the promoted leaf?**  
  *A:* Consider block `B4` in a 5-block tree. At Level 0, `idx = 4`, `siblingIdx = 4 XOR 1 = 5`. Since `5 >= 5` (the level only has indices 0–4), the sibling does not exist — no entry is added to the proof for Level 0. The algorithm simply advances to `idx = floor(4/2) = 2` at Level 1. At Level 1, `idx = 2`, `siblingIdx = 2 XOR 1 = 3`. Again `3 >= 3` (Level 1 has indices 0–2), so no sibling there either. At Level 2, `idx = 1`, `siblingIdx = 1 XOR 1 = 0`. Since `0 < 2`, the sibling exists: add `(L2[0], LEFT)` to proof. The resulting proof has just 1 sibling (not the theoretical maximum of `ceil(log2 5) = 3`).

---

## 5. Worked Example — $n = 5$ Blocks (Odd Promotion Full Walkthrough)

**Input:** 5 blocks B0, B1, B2, B3, B4 each of 256 bytes.

**Step 1: Leaf Hashing (Level 0)**
```
L0[0] = SHA-256(0x00 || B0)   <- leaf hash of block 0
L0[1] = SHA-256(0x00 || B1)   <- leaf hash of block 1
L0[2] = SHA-256(0x00 || B2)   <- leaf hash of block 2
L0[3] = SHA-256(0x00 || B3)   <- leaf hash of block 3
L0[4] = SHA-256(0x00 || B4)   <- leaf hash of block 4
5 SHA-256 calls, Level 0 width = 5
```

**Step 2: Level 1 (5 nodes → 3 nodes)**
```
Pair (L0[0], L0[1]): L1[0] = SHA-256(0x01 || L0[0]_32bytes || L0[1]_32bytes)
Pair (L0[2], L0[3]): L1[1] = SHA-256(0x01 || L0[2]_32bytes || L0[3]_32bytes)
L0[4] has no partner → PROMOTED UNCHANGED: L1[2] = copy of L0[4]
+2 SHA-256 calls (not 3!), Level 1 width = 3, promotedCount = 1
```

**Step 3: Level 2 (3 nodes → 2 nodes)**
```
Pair (L1[0], L1[1]): L2[0] = SHA-256(0x01 || L1[0]_32bytes || L1[1]_32bytes)
L1[2] has no partner → PROMOTED UNCHANGED: L2[1] = copy of L1[2] = copy of L0[4]
+1 SHA-256 call, Level 2 width = 2, promotedCount = 2
```

**Step 4: Level 3 / Root (2 nodes → 1 node)**
```
Pair (L2[0], L2[1]): Root = SHA-256(0x01 || L2[0]_32bytes || L2[1]_32bytes)
+1 SHA-256 call, Level 3 width = 1
```

**Summary:**
```
hashOpsCount  = 5 (leaf) + 2 + 1 + 1 (internal) = 9 = 2×5 - 1 ✓
promotedCount = 2
totalNodes    = 9 + 2 = 11
height        = 3 (= ceil(log2(5)) = ceil(2.32))
Level widths: [5, 3, 2, 1]
```

**Proof for Block #1 (index = 1):**
```
Level 0: idx = 1, siblingIdx = 1 XOR 1 = 0, side = LEFT  → record (L0[0], LEFT)
         idx = floor(1/2) = 0
Level 1: idx = 0, siblingIdx = 0 XOR 1 = 1, side = RIGHT → record (L1[1], RIGHT)
         idx = floor(0/2) = 0
Level 2: idx = 0, siblingIdx = 0 XOR 1 = 1, side = RIGHT → record (L2[1], RIGHT)
         idx = floor(0/2) = 0
Level 3: root level → stop
Proof: [(L0[0], LEFT), (L1[1], RIGHT), (L2[1], RIGHT)] — 3 siblings = ceil(log2(5))
```

**Verification of Block #1:**
```
h0 = SHA-256(0x00 || B1)                         == L0[1]
h1 = SHA-256(0x01 || L0[0] || h0)               == L1[0]  (LEFT sibling on left)
h2 = SHA-256(0x01 || h1    || L1[1])             == L2[0]  (RIGHT sibling on right)
h3 = SHA-256(0x01 || h2    || L2[1])             == Root ✓
```
