import { defineConfig } from 'vite-plus'

const consumer = {
  include: ['tests/integration/*.test.ts'],
  hookTimeout: 120_000,
  testTimeout: 30_000,
}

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
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/*.test.ts'] } },
      {
        test: {
          ...consumer,
          name: 'compatibility',
          env: { SVG_SOLID_TEST_PACKED: '0' },
        },
      },
      { test: { ...consumer, name: 'packed', env: { SVG_SOLID_TEST_PACKED: '1' } } },
    ],
  },
})
