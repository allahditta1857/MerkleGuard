# MerkleGuard — Algorithms Specification

**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta`, `Asad Ullah Khan`)

This document specifies every core algorithm implemented identically in the JavaScript ES6+ engine and the C++17 CLI.

---

## 1. Data Chunking & Empty Input Rule

**Input Sources:**
- Text input is encoded as **UTF-8 bytes** using `TextEncoder` (JavaScript) or direct byte copy (C++).
- File input is read as **raw binary bytes** (`Uint8Array` / `uint8_t*`) without any character decoding, preserving exact byte values including `0x00`, `0x80`, `0xFF`.

**Chunking Algorithm:**
```text
CHUNK-BYTES(bytes, blockSize):
    if bytes.length == 0:
        return []                           // Empty Input Policy
    totalBlocks = ceil(bytes.length / blockSize)
    for i = 0 to totalBlocks - 1:
        start = i * blockSize
        end   = min(start + blockSize, bytes.length)
        blocks[i] = bytes[start .. end)     // Copy preserving binary bytes
    return blocks
```

**Empty Input Policy:** If `input.length == 0`, chunking produces `0` blocks (`n = 0`), resulting in an empty tree (`levels = []`, `root = null`, `height = 0`). Both JS and C++ handle this consistently.

**Available Block Sizes:** 256, 512, 1024 (default), 2048, 4096 bytes.

---

## 2. Domain-Separated SHA-256 Hashing

**Why domain separation is required:**  
Without prefixes, a 64-byte concatenation of two child hashes (`left32 || right32`) could be submitted as a fake 64-byte leaf data block and produce the same hash as an internal node — a **second-preimage attack**. RFC 6962 (Certificate Transparency) specifies single-byte prefixes to prevent this.

**Leaf Hash (prefix `0x00`):**
```text
HASH-LEAF(blockBytes):
    prefixed = [0x00] || blockBytes          // Single binary byte prepended
    return SHA-256(prefixed)                 // Result: 32-byte digest
```

**Internal Node Hash (prefix `0x01`):**
```text
HASH-INTERNAL(left32, right32):
    prefixed = [0x01] || left32 || right32   // 65 bytes total (1 + 32 + 32)
    return SHA-256(prefixed)                 // Result: 32-byte digest
```

**Critical Implementation Rule:** `left32` and `right32` must be **raw 32-byte binary digests** — not 64-character ASCII hex string representations. Hashing hex strings would produce a different and incorrect result.

---

## 3. Merkle Tree Construction (`BUILD-TREE`)

```text
BUILD-TREE(blocks[0..n-1]):
    // Handle empty input
    if n == 0:
        return emptyTree { isEmpty: true, root: null, levels: [] }

    // Step 1: Leaf hashing  — Time: O(N) byte processing
    level[i] = HASH-LEAF(blocks[i])  for i = 0 to n-1
    levels = [level]

    // Step 2: Bottom-up internal levels — Time: Θ(n) hash operations
    while length(level) > 1:
        next = []
        for i = 0, 2, 4, ... (step 2):
            if i + 1 < length(level):
                // Normal pair: combine with 0x01 prefix
                append HASH-INTERNAL(level[i], level[i+1]) to next
            else:
                // Odd number of nodes: PROMOTE UNCHANGED (no duplication!)
                append copy of level[i] to next
        level = next
        append level to levels

    return levels
    // Merkle Root = levels[length(levels) - 1][0]
```

**Why promote unchanged instead of duplicating:**  
If the final odd node were duplicated and hashed (`H(0x01 || last || last)`), an attacker could append an exact copy of the final block to the dataset and obtain the same Merkle Root — a known vulnerability in Bitcoin's original implementation (CVE-2012-2459). Unchanged promotion eliminates this ambiguity.

**Example — n = 5 blocks:**
```
Level 0 (Leaves):  [H(0x00||B0)]  [H(0x00||B1)]  [H(0x00||B2)]  [H(0x00||B3)]  [H(0x00||B4)]
                    L0[0]           L0[1]           L0[2]           L0[3]           L0[4]
                           pair               pair                        PROMOTE
Level 1:           [H(0x01||L0[0]||L0[1])]   [H(0x01||L0[2]||L0[3])]   [L0[4]]  ← promoted
                    L1[0]                      L1[1]                      L1[2]
                           pair                              PROMOTE
Level 2:           [H(0x01||L1[0]||L1[1])]   [L1[2]]  ← promoted
                    L2[0]                      L2[1]
                           pair
Level 3 (Root):    [H(0x01||L2[0]||L2[1])]
                    Root
```

Level widths: `[5, 3, 2, 1]` — 11 total array slots, 9 SHA-256 calls, 2 promotions.

---

## 4. Merkle Proof Generation (`GENERATE-PROOF`)

A Merkle Proof is the ordered list of sibling hashes (with LEFT/RIGHT positions) required to recompute the root from a single leaf without processing any other blocks.

```text
GENERATE-PROOF(levels, blockIndex):
    proof = []
    idx = blockIndex
    for lvl = 0 to length(levels) - 2:        // Traverse from leaf to root
        siblingIdx = idx XOR 1                 // Flip LSB: even -> odd, odd -> even
        if siblingIdx < length(levels[lvl]):
            side = RIGHT if (idx mod 2 == 0) else LEFT
            append (sibling = levels[lvl][siblingIdx], side) to proof
        // If siblingIdx >= length(levels[lvl]):
        //   the current node was promoted unchanged -> no fake sibling needed
        idx = floor(idx / 2)                   // Move to parent index
    return proof
```

**Why `idx XOR 1` for siblings:**  
In a 0-indexed binary pair `(2k, 2k+1)`, flipping the least significant bit maps `2k → 2k+1` and `2k+1 → 2k` in a single O(1) bitwise operation, correctly identifying the partner regardless of left/right position.

**Proof Length:** At most `ceil(log2(n))` sibling hashes. For a promoted odd node, that level contributes 0 siblings (the node had no partner), keeping actual proof length ≤ theoretical maximum.

---

## 5. Merkle Proof Verification (`VERIFY-PROOF`)

```text
VERIFY-PROOF(blockBytes, proofSteps, expectedRoot):
    // Step 1: Compute leaf hash
    h = HASH-LEAF(blockBytes)

    // Step 2: Combine with each sibling up to root
    for each (siblingHash, side) in proofSteps:
        if side == RIGHT:
            h = HASH-INTERNAL(h, siblingHash)        // current is on left
        else:  // side == LEFT
            h = HASH-INTERNAL(siblingHash, h)        // current is on right

    // Step 3: Compare with expected root
    return (h == expectedRoot)
```

**Security note:** Verification proves that `blockBytes` is a member of the dataset corresponding to `expectedRoot`. It does **not** authenticate the origin of `expectedRoot` itself — that requires digital signatures, which are outside this project's scope.

---

## 6. Single-Block Update (`UPDATE-BLOCK`)

```text
UPDATE-BLOCK(levels, blocks, i, newBlockBytes):
    // Precondition: n remains unchanged (same tree topology)
    blocks[i] = newBlockBytes

    // 1. Recompute leaf hash — 1 SHA-256 call
    levels[0][i] = HASH-LEAF(newBlockBytes)
    idx = i

    // 2. Walk up only the O(log n) ancestor path
    for lvl = 0 to length(levels) - 2:
        siblingIdx = idx XOR 1
        parentIdx = floor(idx / 2)
        if siblingIdx < length(levels[lvl]):
            if idx mod 2 == 0:
                levels[lvl+1][parentIdx] = HASH-INTERNAL(levels[lvl][idx],
                                                          levels[lvl][siblingIdx])
            else:
                levels[lvl+1][parentIdx] = HASH-INTERNAL(levels[lvl][siblingIdx],
                                                          levels[lvl][idx])
        else:
            // This node has no sibling (was promoted) — propagate unchanged
            levels[lvl+1][parentIdx] = copy of levels[lvl][idx]
        idx = parentIdx

    return levels   // All sibling subtrees are UNCHANGED
```

**Efficiency:** This update recomputes at most `1 + ceil(log2(n))` SHA-256 hashes and leaves every other node in the tree untouched.

---

## 7. Tamper Detection & Localization (`LOCATE-TAMPER`)

**Precondition for recursive algorithm:** Both `treeA` and `treeB` are built over the **same number of blocks `n`** with the same block size, guaranteeing identical tree topology (same level widths and promotion structure).

```text
LOCATE-TAMPER(level, index, treeA, treeB):
    comparisonsCount++

    // O(1) check at each node — prune entire matching subtrees
    if treeA.levels[level][index] == treeB.levels[level][index]:
        prunedSubtrees++
        return []           // Entire subtree is identical — stop exploring

    // If we have reached a leaf, report the modified block
    if level == 0:
        return [index]

    // Recurse into differing subtrees only
    modified = []
    leftChild = meta[level][index].leftChildIndex
    modified += LOCATE-TAMPER(level - 1, leftChild, treeA, treeB)
    rightChild = meta[level][index].rightChildIndex
    if rightChild exists:
        modified += LOCATE-TAMPER(level - 1, rightChild, treeA, treeB)
    return modified
```

**When block counts differ (`n_ref ≠ n_cur`):**  
MerkleGuard falls back to a structural comparison: compares leaf hashes at overlapping indices, marks extra blocks as ADDED or REMOVED, and reports the result without attempting recursive topology-matched descent (which would be incorrect under a different tree shape).

**Time Complexity Analysis:**
- k = 0 (roots match): 1 comparison, O(1).
- k = 1 (one modified block): one root-to-leaf path, O(log n).
- k modified blocks: at most k paths of length ceil(log2 n), O(k log n).
- k = n (all modified): all O(n) nodes visited, worst case O(n).

---

## 8. Hexadecimal Encoding

All SHA-256 digests are displayed to users as **64-character lowercase hexadecimal strings**. Conversion is performed by `bytesToHex` in `crypto.js`:

```text
BYTES-TO-HEX(bytes):
    result = ""
    for each byte b in bytes:
        result += b.toString(16).padStart(2, '0')
    return result
```

**Display truncation:** For compact UI display (e.g., in tree node labels), `truncateHash(hex, head, tail)` shows the first `head` and last `tail` characters with `...` in between. Full 64-char hashes are always available via hover tooltip and Node Inspector.
