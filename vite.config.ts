import { defineConfig } from 'vite-plus'

export default defineConfig({
  fmt: {
    ignorePatterns: ['**/*.md', 'pnpm-lock.yaml'],
    printWidth: 90,
    semi: false,
    singleQuote: true,
    sortPackageJson: false,
  },
  pack: {
    entry: ['src/index.ts'],
    format: ['esm'],
    platform: 'node',
    target: 'es2022',
    clean: true,
    dts: true,
    sourcemap: true,
    failOnWarn: 'ci-only',
    publint: { strict: true },
    attw: { profile: 'esm-only', level: 'error' },
  },
  test: { include: ['tests/*.test.ts'] },
})
