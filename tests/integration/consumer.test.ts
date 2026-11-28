import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect as expectPage } from '@playwright/test'
import type { ViteDevServer } from 'vite'
import { describe, expect, vi } from 'vite-plus/test'
import { checkPage, checkSsrHtml, installHydrationRoute, serverUrl, test } from './app.js'

const packed = process.env.SVG_SOLID_TEST_PACKED === '1'
const repository = process.cwd()
const fixtures = ['stable', 'rc3', 'rc9', 'rc10']
let packDirectory: string
let tarball: string

if (packed) {
  // Install the tarball outside the repository so it cannot see local dependencies.
  test.aroundAll(async (runSuite) => {
    packDirectory = await mkdtemp(join(tmpdir(), 'svgs-packed-'))
    try {
      execFileSync('pnpm', ['pack', '--pack-destination', packDirectory], {
        stdio: 'inherit',
      })
      const archive = (await readdir(packDirectory)).find((file) => file.endsWith('.tgz'))
      assert.ok(archive)
      tarball = archive
      await runSuite()
    } finally {
      await rm(packDirectory, { recursive: true, force: true })
    }
  })
}

async function installPackedApp(root: string, fixture: string) {
  const manifest = JSON.parse(await readFile('package.json', 'utf8'))
  const fixtureManifest = JSON.parse(
    await readFile(`tests/fixtures/${fixture}/package.json`, 'utf8'),
  )
  const workspace = (await readFile('pnpm-workspace.yaml', 'utf8')).replace(
    /packages:\n(?: {2}.*\n)+/,
    'packages: []\n',
  )
  await writeFile(join(root, 'pnpm-workspace.yaml'), workspace)
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      packageManager: manifest.packageManager,
      dependencies: {
        ...fixtureManifest.dependencies,
        'vite-plugin-svg-solid': `file:../${tarball}`,
        '@types/node': manifest.devDependencies['@types/node'],
      },
    }),
  )
  // Frozen-lockfile installs may cache packages without registry metadata.
  execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], {
    cwd: root,
    stdio: 'inherit',
  })
}

describe.each(fixtures)('%s', (fixture) => {
  let root: string
  let vite: typeof import('vite')

  test.aroundAll(async (runSuite) => {
    const parent = packed ? packDirectory : resolve('tests/fixtures', fixture, '.tmp')
    await mkdir(parent, { recursive: true })
    root = await mkdtemp(join(parent, `${fixture}-`))
    try {
      await cp('tests/app', root, { recursive: true })
      if (packed) await installPackedApp(root, fixture)
      const require = createRequire(join(root, 'package.json'))
      vite = await import(pathToFileURL(require.resolve('vite')).href)
      await runSuite()
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  // oxlint-disable-next-line no-empty-pattern -- Vitest requires a destructured fixture context.
  const appTest = test.extend('devUrl', async ({}, { onCleanup }) => {
    let server: ViteDevServer | undefined
    vi.stubEnv('NODE_ENV', 'development')
    onCleanup(async () => {
      try {
        await server?.close()
      } finally {
        vi.unstubAllEnvs()
      }
    })
    server = await vite.createServer({
      root,
      logLevel: 'warn',
      plugins: [{ name: 'test:hydration-route', configureServer: installHydrationRoute }],
      server: {
        host: '127.0.0.1',
        port: 0,
        // Keep rapid edit/restore writes observable despite Linux watcher throttling.
        watch: { awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 10 } },
      },
    })
    await server.listen()
    return serverUrl(server)
  })

  test('resolves matching Solid peers and type-checks SVG imports', async () => {
    const require = createRequire(join(root, 'package.json'))
    const { version } = require('solid-js/package.json')
    const web = JSON.parse(
      await readFile(
        resolve(dirname(require.resolve('@solidjs/web')), '../package.json'),
        'utf8',
      ),
    )
    expect(web.version).toBe(version)
    execFileSync('pnpm', ['exec', 'tsc', '-p', root], {
      cwd: repository,
      stdio: 'inherit',
    })
  })

  appTest(
    'serves SVG imports and preserves state on HMR',
    async ({ devUrl, browserPage }) => {
      await checkPage(browserPage, devUrl)
      const icon = browserPage.page.getByTestId('icon')
      const svg = resolve(root, 'icon.svg')
      const original = await readFile(svg, 'utf8')
      try {
        await writeFile(svg, original.replace('0 0 24 24', '0 0 48 48'))
        await expectPage(icon).toHaveAttribute('viewBox', '0 0 48 48')
        await expectPage(icon).toHaveAttribute('width', '41')
      } finally {
        await writeFile(svg, original)
      }
      await expectPage(icon).toHaveAttribute('viewBox', '0 0 24 24')
      expect(browserPage.errors).toEqual([])
    },
  )

  appTest('hydrates the existing SSR markup', async ({ devUrl, browserPage }) => {
    await checkPage(browserPage, `${devUrl}/hydrate`)
    expect(
      await browserPage.page.evaluate(
        () =>
          (window as Window & { __ssrIcon?: Element }).__ssrIcon ===
          document.querySelector('[data-testid="icon"]'),
      ),
    ).toBe(true)
    expect(
      await browserPage.page.evaluate(
        () => (window as Window & { __ssrSvgHref?: string }).__ssrSvgHref,
      ),
    ).toBe(
      await browserPage.page
        .getByTestId('complex')
        .locator('use')
        .getAttribute('xlink:href'),
    )
  })

  test('builds a working client and SSR bundle', async ({
    browserPage,
    onTestFinished,
  }) => {
    vi.stubEnv('NODE_ENV', 'production')
    onTestFinished(() => {
      vi.unstubAllEnvs()
    })
    await vite.build({ root, logLevel: 'warn', build: { outDir: 'dist/client' } })
    const preview = await vite.preview({
      root,
      logLevel: 'warn',
      build: { outDir: 'dist/client' },
      preview: { host: '127.0.0.1', port: 0 },
    })
    onTestFinished(() => preview.close())
    await checkPage(browserPage, serverUrl(preview))

    await vite.build({
      root,
      logLevel: 'warn',
      build: { ssr: 'server.tsx', outDir: 'dist/server' },
    })
    const { render } = await import(
      pathToFileURL(resolve(root, 'dist/server/server.js')).href
    )
    checkSsrHtml(await render())
    expect(browserPage.errors).toEqual([])
  })
})
