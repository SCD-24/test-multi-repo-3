/**
 * This repo hosts two runtimes with incompatible test setups: the Dashboard
 * (jsdom + React) and the Analytics API (node). They run as separate vitest
 * projects so neither inherits the other's environment or setup files.
 */
export default ['./vitest.config.ts', './server/vitest.config.ts'];
