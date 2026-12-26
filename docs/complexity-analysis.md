# MerkleGuard — Formal Complexity Analysis (CSC-232)

**Course:** Analysis of Algorithms (CSC-232) — Namal University Mianwali  
**Group:** AoA-Fall-7 (`Allah Ditta`, `Asad Ullah Khan`)

---

## 1. Notation & Cost Model

Let:
- $n$ = number of data blocks (after chunking)
- $N$ = total input dataset size in bytes ($N \approx n \times \text{blockSize}$)
- $k$ = number of modified blocks ($0 \le k \le n$)
- $h$ = tree height $= \lceil \log_2 n \rceil$ (number of non-leaf levels)

**Two distinct cost dimensions must be distinguished:**

| Dimension | Description | Growth |
|---|---|---|
| Byte-processing cost | Hashing raw data at Level 0 reads every input byte once | $O(N)$ |
| Hash-operation count | Each tree node corresponds to exactly one SHA-256 invocation on a **fixed-size** input | $\Theta(n)$ tree-level calls |

An internal node always hashes `0x01 || left32 || right32` = **65 bytes**, regardless of $n$ or $N$. Therefore each internal SHA-256 call costs $\Theta(1)$ when the cost model counts hash operations rather than raw bytes.

---

## 2. Complexity Summary Table

| Operation | Time Complexity | Extra Space Complexity | Implementation |
|---|---|---|---|
| **Leaf Hashing (all blocks)** | $O(N)$ byte operations | $O(n)$ hashes ($32n$ bytes) | `hashLeaf()` × n in `merkle-tree.js` |
| **Merkle Tree Construction** | $\Theta(n)$ hash operations | $\Theta(n)$ | `buildMerkleTree()` bottom-up loop |
| **Generate One Proof** | $O(\log n)$ | $O(\log n)$ proof size | `generateMerkleProof()` |
| **Verify One Proof** | $O(\log n)$ hash operations | $O(1)$ extra | `verifyMerkleProof()` iterative |
| **Update One Block** | $O(\log n)$ hash operations | $O(1)$ extra | `updateBlockInTree()` ancestor path |
| **Locate $k$ Modified Blocks** | $O(k \log n)$; worst case $O(n)$ | $O(\log n)$ recursion stack | `compareTrees()` recursive descent |

---

## 3. Master Theorem Derivation (Merkle Tree Construction)

Consider the top-down recursive structure of a Merkle tree over $n$ leaves. To compute the root, we must:
1. Recursively compute the left subtree root over $\lfloor n/2 \rfloor$ leaves.
2. Recursively compute the right subtree root over $\lceil n/2 \rceil$ leaves.
3. Combine the two roots with one SHA-256 call: $f(n) = \Theta(1)$.

This gives the recurrence:

$$T(n) = 2T\!\left(\frac{n}{2}\right) + \Theta(1)$$

Applying the **Master Theorem** with $T(n) = aT(n/b) + f(n)$:

| Parameter | Value | Meaning |
|---|---|---|
| $a$ | $2$ | Two recursive subproblems (left and right subtrees) |
| $b$ | $2$ | Each subproblem covers half the blocks |
| $f(n)$ | $\Theta(1)$ | One fixed 65-byte SHA-256 call to combine left and right roots |
| Critical exponent | $\log_b a = \log_2 2 = 1$ | $n^{\log_b a} = n^1 = n$ |

**Case 1 check:** Is $f(n) = O(n^{\log_b a - \varepsilon})$ for some $\varepsilon > 0$?

$$f(n) = \Theta(1) = O(n^{1 - 1}) = O(n^0) = O(1) \checkmark \quad (\varepsilon = 1)$$

**Master Theorem Case 1 conclusion:**

$$\boxed{T(n) = \Theta(n^{\log_2 2}) = \Theta(n) \text{ hash operations}}$$

---

## 4. Level-by-Level Geometric Sum Bound (Why < 2n Nodes)

For any $n \ge 1$, the bottom-up construction visits these node counts per level:

$$\text{Level counts:} \quad n,\ \lceil n/2 \rceil,\ \lceil n/4 \rceil,\ \ldots,\ 1$$

For the clean power-of-two case $n = 2^h$:

$$S(n) = n + \frac{n}{2} + \frac{n}{4} + \cdots + 1 = n \cdot \sum_{i=0}^{h} \frac{1}{2^i} = n \cdot \frac{1 - (1/2)^{h+1}}{1 - 1/2} < n \cdot \frac{1}{1 - 1/2} = 2n$$

Specifically: $S(n) = 2n - 1$ (exactly $n$ leaves + $n - 1$ internal nodes).

For arbitrary $n$ with **unchanged odd-node promotion**:
- Every internal SHA-256 call combines **2** child digests into **1** parent digest, reducing the active count by 1.
- Starting from $n$ leaves and reaching 1 root requires exactly $n - 1$ internal SHA-256 calls.
- Promoted nodes copy an existing digest pointer to the next level **without** invoking SHA-256; they add at most one array slot per level.
- Therefore: $\text{hashOpsCount} = n + (n - 1) = 2n - 1 < 2n$.
- And: $\text{totalNodes} = \text{hashOpsCount} + \text{promotedCount}$ (promoted slots add zero SHA-256 cost).

**Concrete examples from MerkleGuard's empirical measurements:**

| $n$ | hashOpsCount | promotedCount | totalNodes | $2n - 1$ |
|---|---|---|---|---|
| 4 | 7 | 0 | 7 | 7 |
| 5 | 9 | 2 | 11 | 9 |
| 7 | 13 | 1 | 14 | 13 |
| 8 | 15 | 0 | 15 | 15 |
| 11 | 21 | 2 | 23 | 21 |

---

## 5. Why Proof Verification Is $O(\log n)$ — Concrete Example

Suppose a **1 GiB** file is split into **1 KiB** blocks:
- $n = 2^{30} \div 2^{10} = 2^{20} = 1{,}048{,}576$ blocks
- Tree height: $\lceil \log_2(2^{20}) \rceil = 20$

| Verification Method | Data Read | SHA-256 Calls | Cost |
|---|---|---|---|
| Whole-file SHA-256 | 1 GiB | 1,048,576 leaf hashes | $O(N)$ |
| Merkle Proof Verification | 1 KiB (block) + 640 B (proof) | 1 leaf + 20 internal = **21 hashes** | $O(\log n)$ |

The Merkle proof requires 640 bytes (20 × 32-byte sibling hashes) and 21 SHA-256 calls regardless of the total dataset size.

---

## 6. Tamper Localization Complexity

`LOCATE-TAMPER(level, index)` is called recursively from the root down:

- **If `refHash == curHash`:** Stop and prune the entire subtree. No children are visited.
- **If `level == 0` (leaf):** Report the block index as modified. Cost: $O(1)$.
- **Otherwise:** Recurse into both children.

**Case Analysis:**

| Scenario | Comparisons | Complexity |
|---|---|---|
| $k = 0$ (identical data) | 1 (root only) | $O(1)$ |
| $k = 1$ (one modified block) | $O(\log n)$ (one root-to-leaf path) | $O(\log n)$ |
| $k$ modified blocks | $O(k \log n)$ (at most $k$ paths) | $O(k \log n)$ |
| $k = n$ (all blocks modified) | $O(n)$ (all nodes visited) | $O(n)$ worst case |

**Space Complexity:** The recursive call stack reaches depth $\lceil \log_2 n \rceil + 1$, requiring $O(\log n)$ stack frames.

---

## 7. Single-Block Update Complexity

`updateBlockInTree(tree, blocks, i, newBytes)` walks the unique root-to-leaf path for block $i$:

1. Recompute `H(0x00 || newBytes)` for block $i$: **1 SHA-256 call**.
2. For each of the $\lceil \log_2 n \rceil$ ancestor levels:
   - If the node has a sibling (not promoted): **1 SHA-256 call** (`H(0x01 || ...)`).
   - If the node was promoted unchanged: **0 SHA-256 calls** (copy the child digest).
3. Update the root.

**Total recomputed hashes:** At most $1 + \lceil \log_2 n \rceil$ SHA-256 calls.

**Preserved nodes:** Every sibling subtree not on the update path keeps its previous hash unchanged. For an 8-block tree updating Block #1:
- Recomputed: `L0[1]`, `L1[0]`, `L2[0]`, `L3[0]` (root) = **4 hashes**
- Preserved: `L0[0]`, `L0[2..7]`, `L1[1]`, `L1[2..3]`, `L2[1]` = **11 hashes**

---

## 8. Space Complexity of the Stored Tree

The in-memory Merkle tree stores all levels explicitly:
- Level 0: $n$ hashes × 32 bytes = $32n$ bytes
- Level 1: $\lceil n/2 \rceil$ hashes × 32 bytes ≈ $16n$ bytes
- Level 2: $\lceil n/4 \rceil$ hashes × 32 bytes ≈ $8n$ bytes
- ...
- Level $h$: 1 hash × 32 bytes = 32 bytes

Total: $32n \cdot (1 + 1/2 + 1/4 + \cdots) < 32n \cdot 2 = 64n$ bytes $= \Theta(n)$.

For $n = 1{,}000$ blocks: approximately $64 \times 1{,}000 \times 32 = 2{,}048{,}000$ bytes ≈ **2 MiB** of hash storage.
