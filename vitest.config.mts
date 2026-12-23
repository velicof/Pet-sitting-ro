import path from 'node:path';
import { defineConfig } from 'vitest/config';
const resolve = { alias: { '@': path.resolve(import.meta.dirname, 'src') } };
export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      { resolve, test: { name: 'db', include: ['tests/db/**/*.test.ts'], testTimeout: 30000, hookTimeout: 60000, globalSetup: ['tests/db/curatenie.ts'] } },
    ],
  },
});
