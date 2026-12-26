/**
 * MerkleGuard Client-Side View Router
 *
 * Manages single-page navigation across all application modules with
 * header title/subtitle synchronization and responsive mobile drawer closing.
 */

export const ROUTE_META = Object.freeze({
    dashboard: {
        title: 'Dashboard',
        subtitle: 'Session telemetry, current Merkle root fingerprint, and quick workflows'
    },
    builder: {
        title: 'Build Merkle Tree',
        subtitle: 'Input text or binary files, configure chunk size, and inspect tree levels'
    },
    explorer: {
        title: 'Tree Explorer',
        subtitle: 'Interactive SVG binary Merkle tree with path and tamper highlighting'
    },
    integrity: {
        title: 'Integrity Checker',
        subtitle: 'Compare reference vs current data and localize modified blocks via O(k log n) pruning'
    },
    'proof-gen': {
        title: 'Proof Generator',
        subtitle: 'Generate O(log n) sibling audit paths and export JSON proofs'
    },
    'proof-verify': {
        title: 'Proof Verifier',
        subtitle: 'Step-by-step independent Merkle proof verification and JSON import'
    },
    updater: {
        title: 'Block Updater',
        subtitle: 'Modify an individual block and recompute only O(log n) ancestor hashes'
    },
    complexity: {
        title: 'Complexity Analysis',
        subtitle: 'Asymptotic bounds, Master Theorem Case 1 derivation, and proof scaling'
    },
    benchmark: {
        title: 'Benchmark Lab',
        subtitle: 'Live performance.now() timing trials across 100 to 10,000 blocks'
    },
    export: {
        title: 'Export Center',
        subtitle: 'Download JSON roots, tree metadata, proofs, integrity reports, and CSV benchmarks'
    },
    about: {
        title: 'About & Algorithm Guide',
        subtitle: 'Namal University Mianwali — CSC-232 Analysis of Algorithms (Group AoA-Fall-7)'
    }
});

export class Router {
    constructor(onRouteChange) {
        this.onRouteChange = typeof onRouteChange === 'function' ? onRouteChange : () => {};
        this.currentRoute = 'dashboard';
    }

    init() {
        document.querySelectorAll('[data-route-link]').forEach((el) => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                const target = el.getAttribute('data-route-link');
                if (target) this.navigate(target);
            });
        });

        window.addEventListener('hashchange', () => {
            const hash = window.location.hash.replace(/^#/, '');
            if (hash && ROUTE_META[hash] && hash !== this.currentRoute) {
                this.navigate(hash, { updateHash: false });
            }
        });

        const initial = window.location.hash.replace(/^#/, '');
        this.navigate(ROUTE_META[initial] ? initial : 'dashboard', { updateHash: false });
    }

    navigate(route, { updateHash = true } = {}) {
        const target = ROUTE_META[route] ? route : 'dashboard';
        this.currentRoute = target;

        if (updateHash) {
            window.location.hash = target;
        }

        // Toggle active view section
        document.querySelectorAll('.module-view').forEach((sec) => {
            const active = sec.id === `view-${target}`;
            sec.classList.toggle('is-active', active);
            sec.hidden = !active;
        });

        // Toggle active sidebar item
        document.querySelectorAll('.nav-item').forEach((btn) => {
            const active = btn.getAttribute('data-route-link') === target;
            btn.classList.toggle('is-active', active);
            if (active) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
        });

        // Update top header title & description
        const meta = ROUTE_META[target];
        const titleEl = document.getElementById('page-title');
        const subtitleEl = document.getElementById('page-subtitle');
        if (titleEl) titleEl.textContent = meta.title;
        if (subtitleEl) subtitleEl.textContent = meta.subtitle;

        // Close mobile sidebar if open
        document.body.classList.remove('sidebar-open');

        this.onRouteChange(target);
    }
}
