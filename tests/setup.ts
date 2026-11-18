import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

export const server = setupServer();

beforeAll(async () => {
  // Align jsdom's FormData/File/Blob with Node's native undici fetch primitives
  // so multipart/form-data boundaries are generated accurately in MSW handlers.
  const nativeFormDataSample = await new Response('k=v', {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }).formData();
  globalThis.FormData = nativeFormDataSample.constructor as typeof FormData;
  globalThis.Blob = NodeBlob as unknown as typeof Blob;
  globalThis.File = NodeFile as unknown as typeof File;

  if (typeof URL.createObjectURL !== 'function') {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock-object-url'),
    });
  }

  if (typeof URL.revokeObjectURL !== 'function') {
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
  }

  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

afterAll(() => {
  server.close();
});
