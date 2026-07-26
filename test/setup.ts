import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Unmounting between tests keeps one test's live EventSource/timers from leaking
// into the next, which would otherwise make streaming tests order-dependent.
afterEach(() => {
  cleanup();
});
