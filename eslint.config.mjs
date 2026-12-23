import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { '@next/next/no-img-element': 'off' } },
  { files: ['tests/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  globalIgnores(['.next/**', '.next-productie/**', 'next-env.d.ts', 'public/sw.js', 'supabase/**', 'probe/**', 'test-results/**', 'playwright-report/**']),
]);
