/**
 * MerkleGuard Main Application Controller
 *
 * Orchestrates all 12 functional modules on top of the pure ES6+ Merkle engine:
 *   Dashboard, Data Input, Tree Builder, Tree Explorer, Integrity Checker,
 *   Proof Generator, Proof Verifier, Block Updater, Complexity Analyzer,
 *   Benchmark Lab, Export Center, and About/Guide.
 */

import {
    ensureWebCrypto,
    utf8ToBytes,
    bytesToSafePreview,
    truncateHash,
    isValidSha256Hex
} from './crypto.js';
import {
    DEFAULT_BLOCK_SIZE,
    chunkBytes,
    readFileAsBytes,
    formatByteSize,
    validateBlockSize
} from './chunker.js';
import { buildMerkleTree, updateBlockInTree } from './merkle-tree.js';
import { generateMerkleProof, serializeProofToJson } from './proof-generator.js';
import { verifyMerkleProof, validateImportedProofJson } from './proof-verifier.js';
import { compareTrees } from './integrity-checker.js';
import { MerkleTreeVisualizer } from './tree-visualizer.js';
import { runBenchmarkSuite } from './benchmark.js';
import {
    buildRootExportJson,
    buildTreeExportJson,
    buildIntegrityReportJson,
    buildBenchmarkCsv,
    validateImportedArtifactJson,
    downloadTextFile
} from './exporter.js';
import { SAMPLE_DATASETS, getSampleDatasetById } from './samples.js';
import { createInitialState, loadThemePreference, saveThemePreference } from './storage.js';
import { Router } from './router.js';
import {
    showToast,
    confirmDialog,
    copyToClipboard,
    createCell,
    renderBenchmarkSvgChart
} from './ui.js';

const state = createInitialState();

let builderInputMode = 'text'; // 'text' | 'file' | 'sample'
let builderSelectedFile = null; // { name, bytes }

let integrityInputMode = 'text'; // 'text' | 'file'
let integritySelectedFile = null; // { name, bytes }

let proofVerifyBlockMode = 'dataset'; // 'dataset' | 'text' | 'file'
let proofVerifySelectedFile = null; // { name, bytes }

let updaterReplacementFile = null; // { name, bytes }

let activeBenchmarkAbort = false;
let visualizer = null;
let router = null;

/* ==================== INITIALIZATION ==================== */

function initTheme() {
    const theme = loadThemePreference();
    applyTheme(theme);
    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        saveThemePreference(next);
    });
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('theme-toggle-icon');
    const label = document.getElementById('theme-toggle-label');
    if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    if (label) label.textContent = theme === 'dark' ? 'Light' : 'Dark';
}

function initCryptoHealthCheck() {
    const dot = document.getElementById('crypto-status-dot');
    const text = document.getElementById('crypto-status-text');
    try {
        ensureWebCrypto();
        if (dot) dot.className = 'status-dot dot-green';
        if (text) text.textContent = 'Web Crypto SHA-256 Ready';
    } catch (err) {
        if (dot) dot.className = 'status-dot dot-red';
        if (text) text.textContent = 'Web Crypto Unavailable';
        showToast(err.message, 'error', 9000);
    }
}

function initMobileMenu() {
    document.getElementById('mobile-menu-toggle')?.addEventListener('click', () => {
        document.body.classList.toggle('sidebar-open');
    });
}

/* ==================== CORE DATASET PIPELINE ==================== */

async function processDataset({ sourceType, name, rawBytes, blockSize, saveAsReference, operationLabel }) {
    ensureWebCrypto();
    const validSize = validateBlockSize(blockSize);
    const chunkInfo = chunkBytes(rawBytes, validSize);
    const tree = await buildMerkleTree(chunkInfo.blocks);

    const dataset = {
        sourceType,
        name,
        originalSize: chunkInfo.originalSize,
        blockSize: validSize,
        chunkInfo,
        blocks: chunkInfo.blocks,
        tree
    };

    state.currentDataset = dataset;
    state.blockSize = validSize;
    state.filesProcessedCount++;
    state.operationsCount++;
    state.lastOperation = operationLabel || `Built Merkle Tree (${chunkInfo.totalBlocks} blocks, ${validSize} B chunks)`;

    if (saveAsReference) {
        state.referenceDataset = {
            ...dataset,
            blocks: dataset.blocks.map((b) => b.slice())
        };
    }

    // Clear stale highlight if block count changed
    state.explorerHighlight = { mode: 'none', selectedNode: null };
    state.lastIntegrityReport = null;

    syncAllViews();
    return dataset;
}

/* ==================== VIEW SYNCHRONIZATION ==================== */

function syncAllViews() {
    syncDashboard();
    syncBuilderOutputs();
    syncBlockSelectors();
    syncIntegrityReference();
    syncTreeExplorer();
}

function syncDashboard() {
    const ds = state.currentDataset;
    const rootEl = document.getElementById('dash-root-value');
    const rootSubEl = document.getElementById('dash-root-sub');
    const blocksEl = document.getElementById('dash-blocks-value');
    const heightSubEl = document.getElementById('dash-height-sub');
    const bsBadge = document.getElementById('dash-blocksize-badge');
    const sizeEl = document.getElementById('dash-size-value');
    const sourceBadge = document.getElementById('dash-source-badge');
    const dsNameEl = document.getElementById('dash-dataset-name');

    if (ds && ds.tree) {
        if (rootEl) rootEl.textContent = ds.tree.rootHex || 'Empty Tree (0 blocks)';
        if (rootSubEl) rootSubEl.textContent = ds.tree.isEmpty ? '0-byte input (0 blocks)' : 'SHA-256 (0x00 leaf / 0x01 internal)';
        if (blocksEl) blocksEl.textContent = ds.tree.blockCount.toLocaleString();
        if (heightSubEl) heightSubEl.textContent = `Tree height: ${ds.tree.height} (${ds.tree.totalNodes.toLocaleString()} nodes)`;
        if (bsBadge) bsBadge.textContent = `${ds.blockSize} B/block`;
        if (sizeEl) sizeEl.textContent = formatByteSize(ds.originalSize);
        if (sourceBadge) sourceBadge.textContent = ds.sourceType.toUpperCase();
        if (dsNameEl) dsNameEl.textContent = ds.name;
    } else {
        if (rootEl) rootEl.textContent = '—';
        if (rootSubEl) rootSubEl.textContent = 'No dataset processed yet';
        if (blocksEl) blocksEl.textContent = '0';
        if (heightSubEl) heightSubEl.textContent = 'Tree height: —';
        if (bsBadge) bsBadge.textContent = `${state.blockSize} B/block`;
        if (sizeEl) sizeEl.textContent = '0 B';
        if (sourceBadge) sourceBadge.textContent = 'No Input';
        if (dsNameEl) dsNameEl.textContent = 'Waiting for text or file';
    }

    const intBadge = document.getElementById('dash-integrity-badge');
    const intValue = document.getElementById('dash-integrity-value');
    const intSub = document.getElementById('dash-integrity-sub');

    if (state.lastIntegrityReport) {
        const rep = state.lastIntegrityReport;
        if (intBadge) {
            intBadge.className = `badge ${rep.intact ? 'badge-green' : 'badge-red'}`;
            intBadge.textContent = rep.intact ? 'Verified' : 'Tampered';
        }
        if (intValue) intValue.textContent = rep.status;
        if (intSub) intSub.textContent = `${rep.modificationCount} modification(s) detected`;
    } else if (state.referenceDataset) {
        if (intBadge) {
            intBadge.className = 'badge badge-blue';
            intBadge.textContent = 'Reference Ready';
        }
        if (intValue) intValue.textContent = 'Baseline Stored';
        if (intSub) intSub.textContent = `Reference: ${state.referenceDataset.name}`;
    } else {
        if (intBadge) {
            intBadge.className = 'badge badge-neutral';
            intBadge.textContent = 'Idle';
        }
        if (intValue) intValue.textContent = 'Not Checked';
        if (intSub) intSub.textContent = 'Save a reference tree to compare';
    }

    const sessFiles = document.getElementById('dash-session-files');
    const refStat = document.getElementById('dash-ref-status');
    const lastOp = document.getElementById('dash-last-op');
    if (sessFiles) sessFiles.textContent = String(state.filesProcessedCount);
    if (refStat) {
        refStat.textContent = state.referenceDataset
            ? `${state.referenceDataset.name} (${state.referenceDataset.tree.blockCount} blocks)`
            : 'None';
    }
    if (lastOp) lastOp.textContent = state.lastOperation;
}

function syncBuilderOutputs() {
    const ds = state.currentDataset;
    const sizeEl = document.getElementById('build-stat-size');
    const bsEl = document.getElementById('build-stat-blocksize');
    const blocksEl = document.getElementById('build-stat-blocks');
    const finalEl = document.getElementById('build-stat-finalblock');
    const heightEl = document.getElementById('build-stat-height');
    const opsEl = document.getElementById('build-stat-ops');
    const rootOut = document.getElementById('builder-root-output');
    const levelsWrap = document.getElementById('builder-levels-summary');
    const tbody = document.getElementById('builder-blocks-tbody');

    if (!ds) {
        if (sizeEl) sizeEl.textContent = '0 B';
        if (bsEl) bsEl.textContent = `${state.blockSize} B`;
        if (blocksEl) blocksEl.textContent = '0';
        if (finalEl) finalEl.textContent = '0 B';
        if (heightEl) heightEl.textContent = '0';
        if (opsEl) opsEl.textContent = '0 / 0';
        if (rootOut) rootOut.textContent = 'Build a tree to compute the Merkle Root...';
        if (levelsWrap) levelsWrap.innerHTML = '<span class="muted-sm">No tree levels yet.</span>';
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No blocks generated yet. Process text, a file, or a sample above.</td></tr>';
        }
        return;
    }

    const { tree, chunkInfo, blocks } = ds;
    sizeEl.textContent = formatByteSize(chunkInfo.originalSize);
    bsEl.textContent = `${chunkInfo.blockSize} B`;
    blocksEl.textContent = tree.blockCount.toLocaleString();
    finalEl.textContent = `${chunkInfo.finalBlockSize} B`;
    heightEl.textContent = String(tree.height);
    opsEl.textContent = `${tree.hashOpsCount.toLocaleString()} / ${tree.promotedCount}`;
    rootOut.textContent = tree.isEmpty
        ? 'Empty Tree (0 bytes -> 0 blocks -> root = null)'
        : tree.rootHex;

    levelsWrap.innerHTML = '';
    if (tree.isEmpty) {
        const span = document.createElement('span');
        span.className = 'muted-sm';
        span.textContent = '0 levels (empty dataset).';
        levelsWrap.appendChild(span);
    } else {
        for (let lvl = 0; lvl < tree.levels.length; lvl++) {
            const pill = document.createElement('span');
            pill.className = 'level-pill';
            const tag = lvl === tree.levels.length - 1 ? 'Root' : lvl === 0 ? 'Level 0 (Leaves)' : `Level ${lvl}`;
            pill.textContent = `${tag}: ${tree.levels[lvl].length.toLocaleString()} node(s)`;
            levelsWrap.appendChild(pill);
        }
    }

    tbody.innerHTML = '';
    if (tree.isEmpty) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.className = 'table-empty';
        td.textContent = 'Empty input (0 bytes) produced 0 blocks.';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    // Cap rendered table rows at 250 for smooth UI on massive 10k-block datasets
    const displayLimit = Math.min(tree.blockCount, 250);
    for (let i = 0; i < displayLimit; i++) {
        const tr = document.createElement('tr');
        const preview = bytesToSafePreview(blocks[i], 48);

        tr.appendChild(createCell(`#${i}`));
        tr.appendChild(createCell(`${blocks[i].byteLength} B`));
        tr.appendChild(createCell(preview.textPreview, 'mono'));
        tr.appendChild(createCell(truncateHash(tree.hexLevels[0][i], 12, 10), 'mono'));

        const actionTd = document.createElement('td');
        const btnWrap = document.createElement('div');
        btnWrap.className = 'btn-group-sm';

        const proofBtn = document.createElement('button');
        proofBtn.type = 'button';
        proofBtn.className = 'btn btn-secondary btn-xs';
        proofBtn.textContent = 'Proof';
        proofBtn.addEventListener('click', () => {
            document.getElementById('pg-block-select').value = String(i);
            router.navigate('proof-gen');
            runProofGeneration(i);
        });

        const updBtn = document.createElement('button');
        updBtn.type = 'button';
        updBtn.className = 'btn btn-secondary btn-xs';
        updBtn.textContent = 'Update';
        updBtn.addEventListener('click', () => {
            document.getElementById('upd-block-select').value = String(i);
            updateUpdaterPreview();
            router.navigate('updater');
        });

        btnWrap.appendChild(proofBtn);
        btnWrap.appendChild(updBtn);
        actionTd.appendChild(btnWrap);
        tr.appendChild(actionTd);
        tbody.appendChild(tr);
    }

    if (tree.blockCount > displayLimit) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.className = 'table-empty';
        td.textContent = `Showing first ${displayLimit} of ${tree.blockCount.toLocaleString()} blocks. All blocks remain active in Proof Generator, Updater, and Integrity Checker.`;
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
}

function syncBlockSelectors() {
    const ds = state.currentDataset;
    const selects = [
        document.getElementById('explorer-leaf-select'),
        document.getElementById('pg-block-select'),
        document.getElementById('pv-dataset-block-select'),
        document.getElementById('upd-block-select')
    ];

    for (const sel of selects) {
        if (!sel) continue;
        const prev = sel.value;
        sel.innerHTML = '';
        if (!ds || ds.tree.isEmpty) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'No blocks available';
            sel.appendChild(opt);
            sel.disabled = true;
        } else {
            sel.disabled = false;
            const limit = Math.min(ds.tree.blockCount, 500);
            for (let i = 0; i < limit; i++) {
                const opt = document.createElement('option');
                opt.value = String(i);
                opt.textContent = `Block #${i} (${ds.blocks[i].byteLength} B)`;
                sel.appendChild(opt);
            }
            if (prev !== '' && Number(prev) < limit) {
                sel.value = prev;
            }
        }
    }

    updateVerifierDatasetPreview();
    updateUpdaterPreview();
}

function syncIntegrityReference() {
    const ref = state.referenceDataset;
    const nameEl = document.getElementById('int-ref-name');
    const blocksEl = document.getElementById('int-ref-blocks');
    const rootEl = document.getElementById('int-ref-root');

    if (!ref) {
        if (nameEl) nameEl.textContent = 'None stored';
        if (blocksEl) blocksEl.textContent = '—';
        if (rootEl) rootEl.textContent = 'Build a tree with "Store as Reference Tree" or click "Use Current Tree"';
        return;
    }

    if (nameEl) nameEl.textContent = ref.name;
    if (blocksEl) blocksEl.textContent = `${ref.tree.blockCount.toLocaleString()} blocks (${ref.blockSize} B/block)`;
    if (rootEl) rootEl.textContent = ref.tree.rootHex || 'Empty Tree (0 blocks)';
}

function syncTreeExplorer() {
    if (!visualizer) return;
    const tree = state.currentDataset?.tree || null;
    visualizer.render(tree, state.explorerHighlight);
}

/* ==================== BUILDER MODULE ==================== */

function initBuilderModule() {
    const textInput = document.getElementById('builder-text-input');
    const textBytesLabel = document.getElementById('builder-text-bytes');
    const fileInput = document.getElementById('builder-file-input');
    const dropzone = document.getElementById('builder-dropzone');
    const fileInfo = document.getElementById('builder-file-info');
    const sampleSelect = document.getElementById('builder-sample-select');
    const sampleDesc = document.getElementById('builder-sample-desc');
    const blockSizeSelect = document.getElementById('builder-block-size');

    // Populate samples dropdown
    if (sampleSelect) {
        SAMPLE_DATASETS.forEach((s) => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = s.title;
            sampleSelect.appendChild(opt);
        });
        const updateSampleDesc = () => {
            const sample = getSampleDatasetById(sampleSelect.value);
            if (sampleDesc) sampleDesc.textContent = sample.description;
        };
        sampleSelect.addEventListener('change', updateSampleDesc);
        updateSampleDesc();
    }

    // Tab switching
    document.querySelectorAll('[data-input-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mode = btn.getAttribute('data-input-tab');
            builderInputMode = mode;
            document.querySelectorAll('[data-input-tab]').forEach((b) => {
                const active = b === btn;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-selected', String(active));
            });
            ['text', 'file', 'sample'].forEach((pane) => {
                const el = document.getElementById(`input-pane-${pane}`);
                if (el) el.hidden = pane !== mode;
            });
        });
    });

    // Live UTF-8 byte counter
    textInput?.addEventListener('input', () => {
        const bytes = utf8ToBytes(textInput.value);
        if (textBytesLabel) textBytesLabel.textContent = `${bytes.byteLength.toLocaleString()} UTF-8 bytes`;
    });

    // Insert 4-block sample text directly
    document.getElementById('builder-load-4block-text-btn')?.addEventListener('click', () => {
        const sample = getSampleDatasetById('proposal-4-blocks');
        const txt = sample.buildText();
        textInput.value = txt;
        blockSizeSelect.value = String(sample.recommendedBlockSize);
        textBytesLabel.textContent = `${utf8ToBytes(txt).byteLength.toLocaleString()} UTF-8 bytes`;
        showToast('Loaded 4-block sample text (256-byte aligned). Click "Build Merkle Tree" to hash.', 'info');
    });

    // File selection & drag/drop
    const handleFile = async (file) => {
        if (!file) return;
        try {
            const bytes = await readFileAsBytes(file);
            builderSelectedFile = { name: file.name, bytes };
            if (fileInfo) {
                fileInfo.textContent = `Selected: ${file.name} (${formatByteSize(bytes.byteLength)})`;
            }
            showToast(`Loaded "${file.name}" (${bytes.byteLength.toLocaleString()} bytes) locally.`, 'success');
        } catch (err) {
            showToast(`Failed to read file: ${err.message}`, 'error');
        }
    };

    fileInput?.addEventListener('change', (e) => handleFile(e.target.files?.[0]));
    dropzone?.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
    });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone?.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
        handleFile(e.dataTransfer?.files?.[0]);
    });

    // Apply selected sample into text tab & build immediately
    document.getElementById('builder-apply-sample-btn')?.addEventListener('click', async () => {
        const sample = getSampleDatasetById(sampleSelect.value);
        const text = sample.buildText();
        textInput.value = text;
        textBytesLabel.textContent = `${utf8ToBytes(text).byteLength.toLocaleString()} UTF-8 bytes`;
        blockSizeSelect.value = String(sample.recommendedBlockSize);
        await processDataset({
            sourceType: 'sample',
            name: sample.title,
            rawBytes: utf8ToBytes(text),
            blockSize: sample.recommendedBlockSize,
            saveAsReference: document.getElementById('builder-save-ref-cb')?.checked ?? true,
            operationLabel: `Built sample "${sample.title}"`
        });
        showToast(`Built Merkle Tree for "${sample.title}".`, 'success');
    });

    // Main Process Data button
    document.getElementById('builder-process-btn')?.addEventListener('click', async () => {
        try {
            const blockSize = Number(blockSizeSelect.value || DEFAULT_BLOCK_SIZE);
            const saveAsReference = document.getElementById('builder-save-ref-cb')?.checked ?? true;

            if (builderInputMode === 'file') {
                if (!builderSelectedFile) {
                    showToast('Please select or drop a file first.', 'warning');
                    return;
                }
                await processDataset({
                    sourceType: 'file',
                    name: builderSelectedFile.name,
                    rawBytes: builderSelectedFile.bytes,
                    blockSize,
                    saveAsReference,
                    operationLabel: `Hashed file "${builderSelectedFile.name}"`
                });
                showToast(`Merkle Tree built for "${builderSelectedFile.name}".`, 'success');
            } else if (builderInputMode === 'sample') {
                const sample = getSampleDatasetById(sampleSelect.value);
                const rawBytes = utf8ToBytes(sample.buildText());
                await processDataset({
                    sourceType: 'sample',
                    name: sample.title,
                    rawBytes,
                    blockSize,
                    saveAsReference,
                    operationLabel: `Built sample "${sample.title}"`
                });
                showToast(`Merkle Tree built for "${sample.title}".`, 'success');
            } else {
                const rawBytes = utf8ToBytes(textInput.value);
                await processDataset({
                    sourceType: 'text',
                    name: `UTF-8 Text (${rawBytes.byteLength} B)`,
                    rawBytes,
                    blockSize,
                    saveAsReference,
                    operationLabel: `Hashed UTF-8 text (${rawBytes.byteLength} bytes)`
                });
                showToast(
                    rawBytes.byteLength === 0
                        ? 'Processed empty input (0 blocks).'
                        : 'Merkle Tree built successfully.',
                    rawBytes.byteLength === 0 ? 'warning' : 'success'
                );
            }
        } catch (err) {
            showToast(`Build failed: ${err.message}`, 'error');
        }
    });

    // Clear input with confirmation
    document.getElementById('builder-clear-btn')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
            title: 'Clear Current Input & Working Tree?',
            message: 'This clears the text box, selected file, and current active Merkle tree from memory.',
            confirmText: 'Clear Input'
        });
        if (!ok) return;

        textInput.value = '';
        textBytesLabel.textContent = '0 UTF-8 bytes';
        builderSelectedFile = null;
        if (fileInput) fileInput.value = '';
        if (fileInfo) fileInfo.textContent = 'Raw bytes preserved via Browser File API — never uploaded';
        state.currentDataset = null;
        state.lastGeneratedProof = null;
        state.lastOperation = 'Cleared working input';
        syncAllViews();
        showToast('Input cleared.', 'info');
    });

    document.getElementById('builder-copy-root-btn')?.addEventListener('click', () => {
        copyToClipboard(state.currentDataset?.tree?.rootHex, 'Merkle Root');
    });
    document.getElementById('dash-copy-root-btn')?.addEventListener('click', () => {
        copyToClipboard(state.currentDataset?.tree?.rootHex, 'Merkle Root');
    });
}

/* ==================== TREE EXPLORER MODULE ==================== */

function initExplorerModule() {
    const viewport = document.getElementById('tree-svg-viewport');
    const tooltip = document.getElementById('tree-svg-tooltip');
    if (!viewport) return;

    visualizer = new MerkleTreeVisualizer({
        viewportEl: viewport,
        tooltipEl: tooltip,
        onNodeSelect: (meta) => showNodeInspector(meta)
    });

    document.getElementById('svg-zoom-in-btn')?.addEventListener('click', () => visualizer.zoomIn());
    document.getElementById('svg-zoom-out-btn')?.addEventListener('click', () => visualizer.zoomOut());
    document.getElementById('svg-fit-btn')?.addEventListener('click', () => visualizer.fitToScreen());
    document.getElementById('svg-reset-btn')?.addEventListener('click', () => visualizer.resetView());

    document.getElementById('explorer-leaf-select')?.addEventListener('change', (e) => {
        const idx = Number(e.target.value);
        const ds = state.currentDataset;
        if (!ds || ds.tree.isEmpty || !Number.isInteger(idx)) return;
        const proof = generateMerkleProof(ds.tree, idx);
        state.explorerHighlight = { mode: 'proof', proof };
        syncTreeExplorer();
    });

    document.getElementById('explorer-clear-highlight-btn')?.addEventListener('click', () => {
        state.explorerHighlight = { mode: 'none' };
        syncTreeExplorer();
    });
}

function showNodeInspector(meta) {
    const ds = state.currentDataset;
    if (!ds || !meta) return;

    document.getElementById('inspector-hint').hidden = true;
    document.getElementById('inspector-details').hidden = false;

    const isRoot = meta.level === ds.tree.levels.length - 1;
    const isLeaf = meta.level === 0;

    document.getElementById('insp-role').textContent = isRoot
        ? 'Merkle Root'
        : isLeaf
        ? `Leaf Block #${meta.index} (0x00 prefix)`
        : meta.promoted
        ? 'Promoted Odd Node (Unchanged)'
        : 'Internal Node (0x01 prefix)';

    document.getElementById('insp-pos').textContent = `Level ${meta.level}, Index ${meta.index}`;
    document.getElementById('insp-range').textContent =
        meta.leafStart === meta.leafEnd
            ? `Block #${meta.leafStart}`
            : `Blocks #${meta.leafStart} .. #${meta.leafEnd}`;
    document.getElementById('insp-promoted').textContent = meta.promoted ? 'Yes (no sibling at child level)' : 'No';
    document.getElementById('insp-hash').textContent = meta.hashHex;

    const previewEl = document.getElementById('insp-preview');
    const previewLbl = document.getElementById('insp-preview-label');
    const proofBtn = document.getElementById('insp-gen-proof-btn');
    const updBtn = document.getElementById('insp-update-block-btn');

    if (isLeaf && ds.blocks[meta.index]) {
        const preview = bytesToSafePreview(ds.blocks[meta.index], 120);
        previewLbl.hidden = false;
        previewEl.hidden = false;
        previewEl.textContent = preview.textPreview;
        proofBtn.hidden = false;
        updBtn.hidden = false;

        proofBtn.onclick = () => {
            document.getElementById('pg-block-select').value = String(meta.index);
            router.navigate('proof-gen');
            runProofGeneration(meta.index);
        };
        updBtn.onclick = () => {
            document.getElementById('upd-block-select').value = String(meta.index);
            updateUpdaterPreview();
            router.navigate('updater');
        };
    } else {
        previewLbl.hidden = true;
        previewEl.hidden = true;
        proofBtn.hidden = true;
        updBtn.hidden = true;
    }

    document.getElementById('insp-copy-hash-btn').onclick = () => {
        copyToClipboard(meta.hashHex, 'Node Hash');
    };
}

/* ==================== INTEGRITY CHECKER MODULE ==================== */

function initIntegrityModule() {
    document.querySelectorAll('[data-int-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mode = btn.getAttribute('data-int-tab');
            integrityInputMode = mode;
            document.querySelectorAll('[data-int-tab]').forEach((b) =>
                b.classList.toggle('is-active', b === btn)
            );
            document.getElementById('int-pane-text').hidden = mode !== 'text';
            document.getElementById('int-pane-file').hidden = mode !== 'file';
        });
    });

    document.getElementById('int-use-current-ref-btn')?.addEventListener('click', () => {
        if (!state.currentDataset) {
            showToast('Build a Merkle Tree first before storing a reference.', 'warning');
            return;
        }
        state.referenceDataset = {
            ...state.currentDataset,
            blocks: state.currentDataset.blocks.map((b) => b.slice())
        };
        syncIntegrityReference();
        syncDashboard();
        showToast('Current tree saved as Reference Baseline.', 'success');
    });

    document.getElementById('int-suspect-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const bytes = await readFileAsBytes(file);
            integritySelectedFile = { name: file.name, bytes };
            document.getElementById('int-suspect-file-info').textContent =
                `Selected: ${file.name} (${formatByteSize(bytes.byteLength)})`;
        } catch (err) {
            showToast(`Failed to read suspect file: ${err.message}`, 'error');
        }
    });

    document.getElementById('int-load-tamper-demo-btn')?.addEventListener('click', async () => {
        await runOneClickClassroomDemo({ navigateToIntegrity: true });
    });

    document.getElementById('dash-run-demo-btn')?.addEventListener('click', async () => {
        await runOneClickClassroomDemo({ navigateToIntegrity: true });
    });

    document.getElementById('int-compare-btn')?.addEventListener('click', async () => {
        if (!state.referenceDataset) {
            showToast('No Reference Tree stored. Build a reference tree first.', 'warning');
            return;
        }
        try {
            let suspectBytes;
            let suspectName;
            if (integrityInputMode === 'file') {
                if (!integritySelectedFile) {
                    showToast('Please select a suspect file to compare.', 'warning');
                    return;
                }
                suspectBytes = integritySelectedFile.bytes;
                suspectName = integritySelectedFile.name;
            } else {
                suspectBytes = utf8ToBytes(document.getElementById('int-suspect-text').value);
                suspectName = `Suspect Text (${suspectBytes.byteLength} B)`;
            }

            await runIntegrityComparison(suspectName, suspectBytes);
        } catch (err) {
            showToast(`Integrity check failed: ${err.message}`, 'error');
        }
    });

    document.getElementById('int-highlight-explorer-btn')?.addEventListener('click', () => {
        if (!state.lastIntegrityReport) return;
        state.explorerHighlight = {
            mode: 'tamper',
            tamperReport: state.lastIntegrityReport
        };
        router.navigate('explorer');
        syncTreeExplorer();
    });

    document.getElementById('int-export-report-btn')?.addEventListener('click', () => {
        if (!state.lastIntegrityReport) return;
        const json = buildIntegrityReportJson(state.lastIntegrityReport, {
            blockSize: state.referenceDataset?.blockSize,
            referenceName: state.referenceDataset?.name,
            currentName: state.currentDataset?.name
        });
        downloadTextFile('merkleguard-integrity-report.json', JSON.stringify(json, null, 2));
        showToast('Exported Integrity Report JSON.', 'success');
    });
}

async function runIntegrityComparison(suspectName, suspectBytes) {
    const ref = state.referenceDataset;
    const chunkInfo = chunkBytes(suspectBytes, ref.blockSize);
    const currentTree = await buildMerkleTree(chunkInfo.blocks);

    state.currentDataset = {
        sourceType: 'verification',
        name: suspectName,
        originalSize: chunkInfo.originalSize,
        blockSize: ref.blockSize,
        chunkInfo,
        blocks: chunkInfo.blocks,
        tree: currentTree
    };
    state.filesProcessedCount++;

    const report = compareTrees(ref.tree, currentTree, ref.blocks, chunkInfo.blocks);
    state.lastIntegrityReport = report;
    state.lastOperation = `Integrity check: ${report.status} (${report.modificationCount} modification(s))`;
    state.explorerHighlight = { mode: 'tamper', tamperReport: report };

    renderIntegrityResults(report);
    syncAllViews();

    showToast(
        report.intact
            ? 'DATA INTEGRITY VERIFIED — roots match.'
            : `DATA INTEGRITY COMPROMISED — ${report.modificationCount} block difference(s) localized.`,
        report.intact ? 'success' : 'error'
    );
    return report;
}

function renderIntegrityResults(report) {
    const panel = document.getElementById('int-results-panel');
    const banner = document.getElementById('int-status-banner');
    const title = document.getElementById('int-status-title');
    const desc = document.getElementById('int-status-desc');

    panel.hidden = false;
    banner.className = `status-banner ${report.intact ? 'is-success' : 'is-danger'}`;
    title.textContent = report.status;
    desc.textContent = report.summary;

    document.getElementById('int-res-modcount').textContent = String(report.modificationCount);
    document.getElementById('int-res-comps').textContent = String(report.comparisonsCount);
    document.getElementById('int-res-pruned').textContent = String(report.prunedSubtrees);
    document.getElementById('int-res-algo').textContent = report.algorithmUsed;

    const tbody = document.getElementById('int-modified-tbody');
    tbody.innerHTML = '';
    if (report.modifiedBlocks.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.className = 'table-empty';
        td.textContent = 'No modified, added, or removed blocks detected.';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    for (const item of report.modifiedBlocks) {
        const tr = document.createElement('tr');
        tr.appendChild(createCell(`Block #${item.blockIndex}`));

        const statusTd = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `badge ${
            item.status === 'MODIFIED' ? 'badge-red' : item.status === 'ADDED' ? 'badge-amber' : 'badge-neutral'
        }`;
        badge.textContent = item.status;
        statusTd.appendChild(badge);
        tr.appendChild(statusTd);

        tr.appendChild(createCell(item.originalSize !== null ? `${item.originalSize} B` : '—'));
        tr.appendChild(createCell(item.currentSize !== null ? `${item.currentSize} B` : '—'));
        tr.appendChild(createCell(item.originalHash ? truncateHash(item.originalHash, 10, 8) : '—', 'mono'));
        tr.appendChild(createCell(item.currentHash ? truncateHash(item.currentHash, 10, 8) : '—', 'mono'));
        tbody.appendChild(tr);
    }
}

async function runOneClickClassroomDemo({ navigateToIntegrity = true } = {}) {
    const sample = getSampleDatasetById('proposal-4-blocks');
    const originalText = sample.buildText();
    const tamperedText = sample.buildTamperedText();

    // Sync builder UI fields for clarity
    const textBox = document.getElementById('builder-text-input');
    const bsSelect = document.getElementById('builder-block-size');
    if (textBox) textBox.value = originalText;
    if (bsSelect) bsSelect.value = String(sample.recommendedBlockSize);

    await processDataset({
        sourceType: 'sample',
        name: `${sample.title} (Reference)`,
        rawBytes: utf8ToBytes(originalText),
        blockSize: sample.recommendedBlockSize,
        saveAsReference: true,
        operationLabel: 'Loaded 4-block reference dataset'
    });

    // Generate proof for Block #1 on the original tree so user can also test proof failure against tampered data
    const origProof = generateMerkleProof(state.referenceDataset.tree, 1);
    state.lastGeneratedProof = origProof;

    document.getElementById('int-suspect-text').value = tamperedText;
    if (navigateToIntegrity) router.navigate('integrity');

    await runIntegrityComparison(`${sample.title} (Tampered Block #1)`, utf8ToBytes(tamperedText));
}

/* ==================== PROOF GENERATOR MODULE ==================== */

function initProofGeneratorModule() {
    document.getElementById('pg-generate-btn')?.addEventListener('click', () => {
        const idx = Number(document.getElementById('pg-block-select').value);
        runProofGeneration(idx);
    });

    document.getElementById('pg-export-json-btn')?.addEventListener('click', () => {
        if (!state.lastGeneratedProof || !state.currentDataset) return;
        const preview = bytesToSafePreview(
            state.currentDataset.blocks[state.lastGeneratedProof.blockIndex],
            80
        ).textPreview;
        const payload = serializeProofToJson(state.lastGeneratedProof, {
            blockSize: state.currentDataset.blockSize,
            datasetName: state.currentDataset.name,
            blockPreview: preview
        });
        downloadTextFile(
            `merkleguard-proof-block-${state.lastGeneratedProof.blockIndex}.json`,
            JSON.stringify(payload, null, 2)
        );
        showToast('Exported Merkle Proof JSON.', 'success');
    });

    document.getElementById('pg-highlight-btn')?.addEventListener('click', () => {
        if (!state.lastGeneratedProof) return;
        state.explorerHighlight = { mode: 'proof', proof: state.lastGeneratedProof };
        router.navigate('explorer');
        syncTreeExplorer();
    });

    document.getElementById('pg-send-to-verifier-btn')?.addEventListener('click', () => {
        if (!state.lastGeneratedProof) return;
        loadProofIntoVerifier(state.lastGeneratedProof);
        router.navigate('proof-verify');
    });
}

function runProofGeneration(blockIndex) {
    const ds = state.currentDataset;
    if (!ds || ds.tree.isEmpty) {
        showToast('Build a non-empty Merkle Tree before generating proofs.', 'warning');
        return;
    }
    try {
        const proof = generateMerkleProof(ds.tree, blockIndex);
        state.lastGeneratedProof = proof;
        state.lastOperation = `Generated Merkle proof for Block #${blockIndex} (${proof.actualProofLength} sibling(s))`;

        document.getElementById('pg-output-area').hidden = false;
        document.getElementById('pg-export-json-btn').disabled = false;

        document.getElementById('pg-out-index').textContent = `Block #${proof.blockIndex} of ${proof.blockCount}`;
        document.getElementById('pg-out-len').textContent = `${proof.actualProofLength} hash(es)`;
        document.getElementById('pg-out-bound').textContent = `${proof.maxPossibleProofLength} max`;
        document.getElementById('pg-out-leaf').textContent = proof.leafHashHex;
        document.getElementById('pg-out-root').textContent = proof.rootHex;
        document.getElementById('pg-out-preview').textContent = bytesToSafePreview(
            ds.blocks[blockIndex],
            140
        ).textPreview;

        const tbody = document.getElementById('pg-steps-tbody');
        tbody.innerHTML = '';
        if (proof.proofSteps.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'table-empty';
            td.textContent = 'Single-block tree (n = 1): leaf hash equals Merkle root, 0 siblings required.';
            tr.appendChild(td);
            tbody.appendChild(tr);
        } else {
            for (const step of proof.proofSteps) {
                const tr = document.createElement('tr');
                tr.appendChild(createCell(`Step ${step.step}`));
                tr.appendChild(createCell(`Level ${step.level}`));
                tr.appendChild(createCell(`Node #${step.siblingIndex}`));

                const sideTd = document.createElement('td');
                const badge = document.createElement('span');
                badge.className = `badge ${step.side === 'LEFT' ? 'badge-blue' : 'badge-cyan'}`;
                badge.textContent = step.side;
                sideTd.appendChild(badge);
                tr.appendChild(sideTd);

                tr.appendChild(createCell(step.siblingHashHex, 'mono'));
                tbody.appendChild(tr);
            }
        }

        syncDashboard();
        showToast(`Generated proof for Block #${blockIndex}.`, 'success');
    } catch (err) {
        showToast(`Proof generation error: ${err.message}`, 'error');
    }
}

/* ==================== PROOF VERIFIER MODULE ==================== */

function initProofVerifierModule() {
    document.querySelectorAll('[data-pv-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const mode = btn.getAttribute('data-pv-tab');
            proofVerifyBlockMode = mode;
            document.querySelectorAll('[data-pv-tab]').forEach((b) =>
                b.classList.toggle('is-active', b === btn)
            );
            ['dataset', 'text', 'file'].forEach((pane) => {
                document.getElementById(`pv-pane-${pane}`).hidden = pane !== mode;
            });
        });
    });

    document.getElementById('pv-dataset-block-select')?.addEventListener('change', updateVerifierDatasetPreview);

    document.getElementById('pv-load-last-btn')?.addEventListener('click', () => {
        if (!state.lastGeneratedProof) {
            showToast('No proof has been generated in this session yet.', 'warning');
            return;
        }
        loadProofIntoVerifier(state.lastGeneratedProof);
        showToast('Loaded last generated proof into verifier.', 'info');
    });

    document.getElementById('pv-import-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const validation = validateImportedProofJson(parsed);
            if (!validation.validSchema) {
                showToast(`Invalid proof JSON: ${validation.error}`, 'error');
                return;
            }
            document.getElementById('pv-proof-json').value = JSON.stringify(parsed, null, 2);
            document.getElementById('pv-expected-root').value = validation.normalized.expectedRoot;
            if (
                validation.normalized.blockIndex !== null &&
                state.currentDataset &&
                validation.normalized.blockIndex < state.currentDataset.tree.blockCount
            ) {
                document.getElementById('pv-dataset-block-select').value = String(
                    validation.normalized.blockIndex
                );
                updateVerifierDatasetPreview();
            }
            showToast(`Imported valid proof JSON from "${file.name}".`, 'success');
        } catch (err) {
            showToast(`Failed to import proof JSON: ${err.message}`, 'error');
        }
    });

    document.getElementById('pv-block-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const bytes = await readFileAsBytes(file);
            proofVerifySelectedFile = { name: file.name, bytes };
            document.getElementById('pv-block-file-info').textContent =
                `Selected: ${file.name} (${formatByteSize(bytes.byteLength)})`;
        } catch (err) {
            showToast(`Failed to read block file: ${err.message}`, 'error');
        }
    });

    document.getElementById('pv-verify-btn')?.addEventListener('click', runProofVerification);
}

function loadProofIntoVerifier(proof) {
    const ds = state.currentDataset;
    const jsonObj = serializeProofToJson(proof, {
        blockSize: ds?.blockSize,
        datasetName: ds?.name,
        blockPreview: ds?.blocks[proof.blockIndex]
            ? bytesToSafePreview(ds.blocks[proof.blockIndex], 80).textPreview
            : null
    });
    document.getElementById('pv-proof-json').value = JSON.stringify(jsonObj, null, 2);
    document.getElementById('pv-expected-root').value = proof.rootHex;
    if (ds && proof.blockIndex < ds.tree.blockCount) {
        document.getElementById('pv-dataset-block-select').value = String(proof.blockIndex);
        updateVerifierDatasetPreview();
    }
}

function updateVerifierDatasetPreview() {
    const sel = document.getElementById('pv-dataset-block-select');
    const previewEl = document.getElementById('pv-dataset-block-preview');
    const ds = state.currentDataset;
    if (!sel || !previewEl) return;

    if (!ds || ds.tree.isEmpty || sel.value === '') {
        previewEl.textContent = 'No active dataset loaded.';
        return;
    }
    const idx = Number(sel.value);
    const blk = ds.blocks[idx];
    if (blk) {
        previewEl.textContent = bytesToSafePreview(blk, 140).textPreview;
    }
}

async function runProofVerification() {
    try {
        const rawJsonText = document.getElementById('pv-proof-json').value.trim();
        if (!rawJsonText) {
            showToast('Please supply or import a Proof JSON payload.', 'warning');
            return;
        }

        let parsed;
        try {
            parsed = JSON.parse(rawJsonText);
        } catch (err) {
            showToast(`Malformed JSON: ${err.message}`, 'error');
            return;
        }

        const schemaCheck = validateImportedProofJson(parsed);
        if (!schemaCheck.validSchema) {
            showToast(`Invalid proof schema: ${schemaCheck.error}`, 'error');
            return;
        }

        const expectedRootInput = document.getElementById('pv-expected-root').value.trim();
        const expectedRoot = expectedRootInput || schemaCheck.normalized.expectedRoot;
        if (!isValidSha256Hex(expectedRoot)) {
            showToast('Expected root must be a valid 64-character hexadecimal SHA-256 hash.', 'error');
            return;
        }

        let candidateBytes;
        if (proofVerifyBlockMode === 'dataset') {
            const ds = state.currentDataset;
            const idxStr = document.getElementById('pv-dataset-block-select').value;
            if (!ds || idxStr === '') {
                showToast('No block selected from active dataset. Switch to Custom UTF-8 Text or Upload Block File.', 'warning');
                return;
            }
            candidateBytes = ds.blocks[Number(idxStr)];
        } else if (proofVerifyBlockMode === 'file') {
            if (!proofVerifySelectedFile) {
                showToast('Select a candidate block file first.', 'warning');
                return;
            }
            candidateBytes = proofVerifySelectedFile.bytes;
        } else {
            candidateBytes = utf8ToBytes(document.getElementById('pv-custom-text').value);
        }

        const result = await verifyMerkleProof(
            candidateBytes,
            schemaCheck.normalized.proofSteps,
            expectedRoot
        );

        state.lastVerificationReport = result;
        state.lastOperation = `Verified proof: ${result.status}`;

        const panel = document.getElementById('pv-results-panel');
        const banner = document.getElementById('pv-status-banner');
        const title = document.getElementById('pv-status-title');
        const desc = document.getElementById('pv-status-desc');

        panel.hidden = false;
        banner.className = `status-banner ${result.valid ? 'is-success' : 'is-danger'}`;
        title.textContent = result.status;
        desc.textContent = result.valid
            ? `Computed root matches expected root in ${result.hashOpsCount} SHA-256 hash operation(s).`
            : `Computed root does NOT match expected root (${result.hashOpsCount} SHA-256 operation(s) performed).`;

        document.getElementById('pv-res-computed').textContent = result.computedRootHex;
        document.getElementById('pv-res-expected').textContent = result.expectedRootHex;

        const tbody = document.getElementById('pv-trace-tbody');
        tbody.innerHTML = '';
        for (const s of result.steps) {
            const tr = document.createElement('tr');
            tr.appendChild(createCell(`Step ${s.step}`));
            tr.appendChild(createCell(s.operation, 'mono'));
            tr.appendChild(createCell(s.side));
            tr.appendChild(createCell(s.siblingHashHex ? truncateHash(s.siblingHashHex, 10, 8) : '—', 'mono'));
            tr.appendChild(createCell(truncateHash(s.outputHashHex, 12, 10), 'mono'));
            tbody.appendChild(tr);
        }

        syncDashboard();
        showToast(result.status, result.valid ? 'success' : 'error');
    } catch (err) {
        showToast(`Proof verification error: ${err.message}`, 'error');
    }
}

/* ==================== BLOCK UPDATER MODULE ==================== */

function initBlockUpdaterModule() {
    document.getElementById('upd-block-select')?.addEventListener('change', updateUpdaterPreview);

    document.getElementById('upd-new-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const bytes = await readFileAsBytes(file);
            updaterReplacementFile = { name: file.name, bytes };
            document.getElementById('upd-file-badge').textContent =
                `Loaded replacement file: ${file.name} (${bytes.byteLength} B)`;
        } catch (err) {
            showToast(`Failed to read replacement file: ${err.message}`, 'error');
        }
    });

    document.getElementById('upd-apply-btn')?.addEventListener('click', async () => {
        const ds = state.currentDataset;
        if (!ds || ds.tree.isEmpty) {
            showToast('Build a non-empty Merkle Tree first.', 'warning');
            return;
        }
        const blockIndex = Number(document.getElementById('upd-block-select').value);
        if (!Number.isInteger(blockIndex)) return;

        const newBytes = updaterReplacementFile
            ? updaterReplacementFile.bytes
            : utf8ToBytes(document.getElementById('upd-new-text').value);

        try {
            const upd = await updateBlockInTree(ds.tree, ds.blocks, blockIndex, newBytes);

            // Update active working dataset (while leaving state.referenceDataset untouched!)
            ds.tree = upd.tree;
            ds.blocks = upd.blocks;
            ds.chunkInfo.blockSizes[blockIndex] = newBytes.byteLength;
            ds.originalSize = upd.blocks.reduce((sum, b) => sum + b.byteLength, 0);

            state.lastUpdateReport = upd;
            state.lastOperation = `Updated Block #${blockIndex} in O(log n) (${upd.hashesRecomputed} hashes)`;
            state.explorerHighlight = { mode: 'update', updateReport: upd };

            // Reset replacement file handle after applying
            updaterReplacementFile = null;
            document.getElementById('upd-file-badge').textContent = '';

            renderUpdateResults(upd);
            syncAllViews();
            showToast(
                `Updated Block #${blockIndex}: recomputed ${upd.hashesRecomputed} hash(es), preserved ${upd.preservedNodesCount} node(s).`,
                'success'
            );
        } catch (err) {
            showToast(`Block update failed: ${err.message}`, 'error');
        }
    });

    document.getElementById('upd-highlight-explorer-btn')?.addEventListener('click', () => {
        if (!state.lastUpdateReport) return;
        state.explorerHighlight = { mode: 'update', updateReport: state.lastUpdateReport };
        router.navigate('explorer');
        syncTreeExplorer();
    });
}

function updateUpdaterPreview() {
    const sel = document.getElementById('upd-block-select');
    const previewEl = document.getElementById('upd-current-preview');
    const ds = state.currentDataset;
    if (!sel || !previewEl) return;

    if (!ds || ds.tree.isEmpty || sel.value === '') {
        previewEl.textContent = 'Build a tree first to select a block.';
        return;
    }
    const blk = ds.blocks[Number(sel.value)];
    if (blk) {
        previewEl.textContent = bytesToSafePreview(blk, 140).textPreview;
    }
}

function renderUpdateResults(upd) {
    document.getElementById('upd-results-area').hidden = false;
    document.getElementById('upd-res-recomputed').textContent = String(upd.hashesRecomputed);
    document.getElementById('upd-res-preserved').textContent = String(upd.preservedNodesCount);
    document.getElementById('upd-res-total').textContent = String(upd.totalTreeNodes);

    document.getElementById('upd-prev-block-hash').textContent = upd.previousBlockHash;
    document.getElementById('upd-new-block-hash').textContent = upd.updatedBlockHash;
    document.getElementById('upd-prev-root').textContent = upd.previousRoot;
    document.getElementById('upd-new-root').textContent = upd.updatedRoot;

    const tbody = document.getElementById('upd-path-tbody');
    tbody.innerHTML = '';
    for (const step of upd.updatedPath) {
        const tr = document.createElement('tr');
        tr.appendChild(createCell(`Level ${step.level}`));
        tr.appendChild(createCell(`Node #${step.nodeIndex}`));
        tr.appendChild(
            createCell(
                step.level === 0
                    ? 'Leaf Rehashed (0x00)'
                    : step.promoted
                    ? 'Promoted Unchanged'
                    : 'Internal Rehashed (0x01)'
            )
        );
        tr.appendChild(createCell(truncateHash(step.oldHashHex, 10, 8), 'mono'));
        tr.appendChild(createCell(truncateHash(step.newHashHex, 10, 8), 'mono'));
        tbody.appendChild(tr);
    }
}

/* ==================== COMPLEXITY ANALYZER MODULE ==================== */

function initComplexityModule() {
    const nInput = document.getElementById('comp-n-input');
    const updateScaling = () => {
        const raw = Number(nInput.value);
        const n = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
        const height = n === 1 ? 0 : Math.ceil(Math.log2(n));
        const maxNodes = 2 * n - 1;
        const proofBytes = height * 32;

        document.getElementById('comp-out-height').textContent = String(height);
        document.getElementById('comp-out-nodes').textContent = maxNodes.toLocaleString();
        document.getElementById('comp-out-proofbytes').textContent = `${proofBytes.toLocaleString()} B (${height} hashes)`;
        document.getElementById('comp-out-verifyops').textContent = `${height + 1} hashes`;
    };

    nInput?.addEventListener('input', updateScaling);
    document.getElementById('comp-preset-1gib-btn')?.addEventListener('click', () => {
        nInput.value = '1048576';
        updateScaling();
    });
    updateScaling();
}

/* ==================== BENCHMARK LAB MODULE ==================== */

function initBenchmarkModule() {
    const runBtn = document.getElementById('bench-run-btn');
    const stopBtn = document.getElementById('bench-stop-btn');
    const csvBtn = document.getElementById('bench-export-csv-btn');
    const progWrap = document.getElementById('bench-progress-wrap');
    const progBar = document.getElementById('bench-progress-bar');
    const progText = document.getElementById('bench-progress-text');

    renderBenchmarkSvgChart(document.getElementById('bench-chart-build'), [], 'build-vs-theory');
    renderBenchmarkSvgChart(document.getElementById('bench-chart-log'), [], 'log-ops');

    stopBtn?.addEventListener('click', () => {
        activeBenchmarkAbort = true;
        stopBtn.disabled = true;
        progText.textContent = 'Stopping after current trial...';
    });

    runBtn?.addEventListener('click', async () => {
        const selectedSizes = Array.from(document.querySelectorAll('.bench-size-cb:checked'))
            .map((cb) => Number(cb.value))
            .filter((n) => n > 0)
            .sort((a, b) => a - b);

        if (selectedSizes.length === 0) {
            showToast('Select at least one block count to benchmark.', 'warning');
            return;
        }

        const blockSize = Number(document.getElementById('bench-blocksize').value || 256);
        const trials = Number(document.getElementById('bench-trials').value || 3);

        activeBenchmarkAbort = false;
        runBtn.disabled = true;
        stopBtn.disabled = false;
        csvBtn.disabled = true;
        progWrap.hidden = false;
        progBar.style.width = '0%';

        try {
            const result = await runBenchmarkSuite({
                blockCounts: selectedSizes,
                blockSize,
                trials,
                shouldAbort: () => activeBenchmarkAbort,
                onProgress: ({ completedSteps, totalSteps, message }) => {
                    const pct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
                    progBar.style.width = `${pct}%`;
                    progText.textContent = message;
                }
            });

            progBar.style.width = '100%';
            progText.textContent = result.aborted
                ? `Benchmark stopped early (${result.rows.length} size(s) completed).`
                : `Completed ${result.rows.length} block size configuration(s).`;

            state.lastBenchmarkRun = result;
            state.lastOperation = `Ran Benchmark Lab (${result.rows.length} size(s), ${trials} trial(s))`;
            renderBenchmarkResults(result);
            syncDashboard();
            csvBtn.disabled = result.rows.length === 0;

            showToast('Benchmark suite finished.', 'success');
        } catch (err) {
            showToast(`Benchmark error: ${err.message}`, 'error');
        } finally {
            runBtn.disabled = false;
            stopBtn.disabled = true;
        }
    });

    csvBtn?.addEventListener('click', () => {
        if (!state.lastBenchmarkRun) return;
        const csv = buildBenchmarkCsv(state.lastBenchmarkRun);
        downloadTextFile('merkleguard-benchmarks.csv', csv, 'text/csv');
        showToast('Exported Benchmark CSV.', 'success');
    });
}

function renderBenchmarkResults(benchRun) {
    const tbody = document.getElementById('bench-results-tbody');
    tbody.innerHTML = '';

    if (!benchRun.rows || benchRun.rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="table-empty">No benchmark rows recorded.</td></tr>';
        return;
    }

    const fmt = (stat) => `${stat.min.toFixed(2)} / ${stat.avg.toFixed(2)} / ${stat.max.toFixed(2)}`;

    for (const r of benchRun.rows) {
        const tr = document.createElement('tr');
        tr.appendChild(createCell(r.blockCount.toLocaleString()));
        tr.appendChild(createCell(String(r.treeHeight)));
        tr.appendChild(createCell(fmt(r.build), 'mono'));
        tr.appendChild(createCell(`${r.proofGen.avg.toFixed(3)} ms`, 'mono'));
        tr.appendChild(createCell(`${r.proofVerify.avg.toFixed(3)} ms`, 'mono'));
        tr.appendChild(createCell(`${r.update.avg.toFixed(3)} ms`, 'mono'));
        tr.appendChild(createCell(`${r.tamper.avg.toFixed(3)} ms`, 'mono'));
        tbody.appendChild(tr);
    }

    renderBenchmarkSvgChart(document.getElementById('bench-chart-build'), benchRun.rows, 'build-vs-theory');
    renderBenchmarkSvgChart(document.getElementById('bench-chart-log'), benchRun.rows, 'log-ops');
}

/* ==================== EXPORT CENTER MODULE ==================== */

function initExportModule() {
    document.getElementById('exp-root-btn')?.addEventListener('click', () => {
        if (!state.currentDataset) {
            showToast('Build a Merkle Tree first before exporting the root.', 'warning');
            return;
        }
        const json = buildRootExportJson(state.currentDataset);
        downloadTextFile('merkleguard-root.json', JSON.stringify(json, null, 2));
        showToast('Exported Merkle Root JSON.', 'success');
    });

    document.getElementById('exp-tree-btn')?.addEventListener('click', () => {
        if (!state.currentDataset) {
            showToast('Build a Merkle Tree first before exporting tree metadata.', 'warning');
            return;
        }
        const json = buildTreeExportJson(state.currentDataset);
        downloadTextFile('merkleguard-tree-summary.json', JSON.stringify(json, null, 2));
        showToast('Exported Full Tree & Block Hashes JSON.', 'success');
    });

    document.getElementById('exp-proof-btn')?.addEventListener('click', () => {
        if (!state.lastGeneratedProof || !state.currentDataset) {
            showToast('Generate a Merkle Proof first before exporting.', 'warning');
            return;
        }
        const preview = bytesToSafePreview(
            state.currentDataset.blocks[state.lastGeneratedProof.blockIndex],
            80
        ).textPreview;
        const json = serializeProofToJson(state.lastGeneratedProof, {
            blockSize: state.currentDataset.blockSize,
            datasetName: state.currentDataset.name,
            blockPreview: preview
        });
        downloadTextFile('merkleguard-proof.json', JSON.stringify(json, null, 2));
        showToast('Exported Merkle Proof JSON.', 'success');
    });

    document.getElementById('exp-integrity-btn')?.addEventListener('click', () => {
        if (!state.lastIntegrityReport) {
            showToast('Run an Integrity Check first before exporting a report.', 'warning');
            return;
        }
        const json = buildIntegrityReportJson(state.lastIntegrityReport, {
            blockSize: state.referenceDataset?.blockSize,
            referenceName: state.referenceDataset?.name,
            currentName: state.currentDataset?.name
        });
        downloadTextFile('merkleguard-integrity-report.json', JSON.stringify(json, null, 2));
        showToast('Exported Integrity Report JSON.', 'success');
    });

    document.getElementById('exp-benchmark-btn')?.addEventListener('click', () => {
        if (!state.lastBenchmarkRun) {
            showToast('Run Benchmark Lab first before exporting CSV.', 'warning');
            return;
        }
        const csv = buildBenchmarkCsv(state.lastBenchmarkRun);
        downloadTextFile('merkleguard-benchmarks.csv', csv, 'text/csv');
        showToast('Exported Benchmark CSV.', 'success');
    });

    document.getElementById('exp-import-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const out = document.getElementById('exp-inspect-output');
        const badge = document.getElementById('exp-inspect-status');
        const pre = document.getElementById('exp-inspect-pre');
        try {
            const text = await file.text();
            const res = validateImportedArtifactJson(text);
            out.hidden = false;
            if (!res.valid) {
                badge.className = 'badge badge-red mb-8';
                badge.textContent = `Invalid Artifact: ${res.error}`;
                pre.textContent = text.slice(0, 1200);
                showToast(res.error, 'error');
            } else {
                badge.className = 'badge badge-green mb-8';
                badge.textContent = `Valid JSON (${res.exportType})`;
                pre.textContent = JSON.stringify(res.data, null, 2);
                showToast(`Validated "${file.name}" (${res.exportType}).`, 'success');
            }
        } catch (err) {
            showToast(`Failed to inspect file: ${err.message}`, 'error');
        }
    });
}

/* ==================== BOOTSTRAP ==================== */

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initCryptoHealthCheck();
    initMobileMenu();

    initBuilderModule();
    initExplorerModule();
    initIntegrityModule();
    initProofGeneratorModule();
    initProofVerifierModule();
    initBlockUpdaterModule();
    initComplexityModule();
    initBenchmarkModule();
    initExportModule();

    router = new Router((route) => {
        if (route === 'explorer') {
            syncTreeExplorer();
        }
    });
    router.init();
    syncAllViews();
});
