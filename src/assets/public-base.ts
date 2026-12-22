/** Vite provides the deployment base in browser builds. The Node test runner
 * imports shared catalogue modules directly, so its fallback is root-relative.
 * Keeping the resolver import-safe also preserves subpath deployments. */
export const PUBLIC_BASE_URL = import.meta.env?.BASE_URL ?? '/';
