/**
 * MerkleGuard Session State Manager
 *
 * Maintains in-memory session state only.
 * Privacy guarantee: Uploaded file contents and user text are NEVER transmitted
 * to any server and are NEVER persisted to localStorage, IndexedDB, or cookies.
 * Only the UI theme preference ("dark" | "light") is optionally persisted.
 */

import { DEFAULT_BLOCK_SIZE } from './chunker.js';

const THEME_STORAGE_KEY = 'merkleguard_theme_preference';

export function createInitialState() {
    return {
        sessionStartedAt: new Date().toISOString(),
        filesProcessedCount: 0,
        operationsCount: 0,
        lastOperation: 'Session initialized — waiting for input',
        blockSize: DEFAULT_BLOCK_SIZE,

        // Current active dataset & tree
        currentDataset: null,
        // { sourceType: 'text'|'file'|'sample', name: string, originalSize: number, blockSize: number, chunkInfo, blocks: Uint8Array[], tree }

        // Stored reference dataset & tree for Integrity Checker
        referenceDataset: null,

        // Last computed artifacts in session
        lastIntegrityReport: null,
        lastGeneratedProof: null,
        lastVerificationReport: null,
        lastUpdateReport: null,
        lastBenchmarkRun: null,

        // Tree Explorer highlight state
        explorerHighlight: {
            mode: 'none', // 'none' | 'proof' | 'tamper' | 'update'
            selectedNode: null, // { level, index }
            proof: null,
            tamperReport: null,
            updateReport: null
        }
    };
}

export function loadThemePreference() {
    try {
        const saved = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
        return saved === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

export function saveThemePreference(theme) {
    try {
        globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme === 'light' ? 'light' : 'dark');
    } catch {
        // Ignore storage restrictions in private browsing
    }
}
