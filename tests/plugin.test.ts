import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import type { Config as SvgoConfig } from 'svgo'
import { build, createServer, type ViteDevServer } from 'vite'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import svgs, { type SvgsOptions } from '../src/index.js'

const servers: ViteDevServer[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

async function load(query: string, options: SvgsOptions = {}) {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    plugins: [svgs(options), { name: 'solid', transform: () => null }],
    server: { middlewareMode: true, watch: null },
  })
  servers.push(server)
  return server.environments.client.pluginContainer.load(
    `${fileURLToPath(new URL('./app/icon.svg', import.meta.url))}${query}`,
  )
}

describe('component selection', () => {
  it('loads SVG components and preserves viewBox', async () => {
    const result = await load('?solid')
    expect(result).toHaveProperty('code', expect.stringContaining('SvgComponent'))
    expect(result).toHaveProperty('code', expect.stringContaining('viewBox'))
  })
  it('recognizes the query flag among other parameters', async () => {
    expect(await load('?v=1&solid')).toHaveProperty(
      'code',
      expect.stringContaining('SvgComponent'),
    )
  })
  it.each(['', '?raw', '?url', '?solid&raw', '?solid&url'])(
    'preserves Vite asset mode %s',
    async (query) => {
      expect(JSON.stringify(await load(query))).not.toContain('SvgComponent')
    },
  )
  it('supports disabling optimization', async () => {
    expect(await load('?solid', { svgo: false })).toHaveProperty(
      'code',
      expect.stringContaining('Original icon'),
    )
  })
  it('allows a custom include and applies exclude', async () => {
    expect(await load('?component', { include: '**/*.svg?component' })).toHaveProperty(
      'code',
      expect.stringContaining('SvgComponent'),
    )
    expect(
      JSON.stringify(await load('?solid', { exclude: '**/icon.svg*' })),
    ).not.toContain('SvgComponent')
  })
  it('reports a missing Solid plugin', async () => {
    await expect(createServer({ configFile: false, plugins: [svgs()] })).rejects.toThrow(
      'requires @solidjs/vite-plugin',
    )
  })
  it.each(['enc', 'base64', 'unenc'] as const)(
    'compiles SVGs when the shared SVGO config sets datauri to %s',
    async (datauri) => {
      const svgo: SvgoConfig = { datauri, plugins: [] }
      const result = await load('?solid', { svgo })
      expect(result).toHaveProperty('code', expect.stringContaining('Original icon'))
      expect(svgo.datauri).toBe(datauri)
    },
  )
  it('omits datauri from direct SVGO option literals while still ignoring it at runtime', async () => {
    // @ts-expect-error Component imports always compile SVG markup, not data URIs.
    const result = await load('?solid', { svgo: { datauri: 'base64', plugins: [] } })
    expect(result).toHaveProperty('code', expect.stringContaining('Original icon'))
  })
})

it('compiles a module once when multiple SVG plugin filters match', async () => {
  const root = fileURLToPath(new URL('./app', import.meta.url))
  const config = {
    root,
    configFile: false as const,
    plugins: [
      svgs({ include: '**/icon.svg?solid', svgo: false }),
      svgs(),
      solid({ ssr: true }),
    ],
  }
  const server = await createServer({
    ...config,
    server: { middlewareMode: true, watch: null, ws: false },
  })
  servers.push(server)
  const icon = await server.ssrLoadModule('/icon.svg?solid')
  expect(icon.default).toBeTypeOf('function')
  expect(icon.$$moduleUrl).toBe('icon.svg?solid')
  await expect(
    build({ ...config, build: { ssr: 'server.tsx', write: false } }),
  ).resolves.toBeDefined()
})

it('transforms direct dev requests before the module enters the graph', async () => {
  const root = fileURLToPath(new URL('./app', import.meta.url))
  const server = await createServer({
    root,
    configFile: false,
    plugins: [
      svgs({ include: '**/icon.svg?solid', svgo: false }),
      svgs(),
      solid({ ssr: true }),
    ],
    server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  })
  servers.push(server)
  const client = await server.transformRequest('/icon.svg?solid')
  expect(client?.code).toContain('Original icon')
  expect(client?.code).not.toContain('{...props}')
  const ssr = await server.transformRequest('/icon.svg?solid', { ssr: true })
  expect(ssr?.code).toContain('Original icon')
  expect(ssr?.code.match(/const \$\$moduleUrl =/g)).toHaveLength(1)
})

it('maps transformed SVG modules to their original XML in development', async () => {
  const root = fileURLToPath(new URL('./app', import.meta.url))
  const original = await readFile(new URL('./app/icon.svg', import.meta.url), 'utf8')
  const server = await createServer({
    root,
    configFile: false,
    plugins: [svgs(), solid({ ssr: true })],
    server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  })
  servers.push(server)
  const result = await server.transformRequest('/icon.svg?solid')
  expect(result?.map).toMatchObject({
    sources: [expect.stringMatching(/(?:^|\/)icon\.svg$/)],
    sourcesContent: [original],
    mappings: expect.stringMatching(/.+/),
  })
})

it('keeps the XML source in production source maps', async () => {
  const root = fileURLToPath(new URL('./app', import.meta.url))
  const original = await readFile(new URL('./app/icon.svg', import.meta.url), 'utf8')
  const result = await build({
    root,
    configFile: false,
    plugins: [svgs(), solid({ ssr: true })],
    build: { ssr: 'server.tsx', sourcemap: true, write: false },
  })
  const sources = [result].flat().flatMap((bundle) =>
    'output' in bundle
      ? bundle.output.flatMap((output) =>
          output.type === 'chunk' && output.map
            ? output.map.sources.map((name, index) => ({
                name,
                content: output.map?.sourcesContent[index],
              }))
            : [],
        )
      : [],
  )
  expect(sources).toContainEqual({
    name: expect.stringMatching(/(?:^|\/)icon\.svg$/),
    content: original,
  })
})
