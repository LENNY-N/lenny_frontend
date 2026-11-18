import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vitest/config';

type VitestPlugin = NonNullable<UserConfig['plugins']>[number];

export default defineConfig({
  plugins: [react() as unknown as VitestPlugin],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    testTimeout: 15000,
    fileParallelism: false,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
    css: {
      modules: {
        classNameStrategy: 'non-scoped',
      },
    },
  },
});
