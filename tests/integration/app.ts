import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, expect as expectPage, type Page } from '@playwright/test'
import type { PreviewServer, ViteDevServer } from 'vite'
import { test as base, expect } from 'vite-plus/test'

export const test = base
  // oxlint-disable-next-line no-empty-pattern -- Vitest requires a destructured fixture context.
  .extend('browser', { scope: 'file' }, async ({}, { onCleanup }) => {
    const browser = await chromium
      .launch({ channel: 'chrome' })
      .catch(() => chromium.launch())
    onCleanup(() => browser.close())
    return browser
  })
  .extend('browserPage', async ({ browser }, { onCleanup }) => {
    const page = await browser.newPage()
    onCleanup(() => page.close())
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    return { page, errors }
  })

export function serverUrl(server: ViteDevServer | PreviewServer) {
  const address = server.httpServer?.address()
  assert.ok(address && typeof address === 'object')
  return `http://127.0.0.1:${address.port}`
}

export async function checkPage(
  { page, errors }: { page: Page; errors: string[] },
  url: string,
) {
  await page.goto(url)
  const icon = page.getByTestId('icon')
  await expectPage(icon).toHaveAttribute('width', '32')
  await expectPage(icon).toHaveAttribute('viewBox', '0 0 24 24')
  await expectPage(icon).toHaveAttribute('class', 'icon')
  await expectPage(icon).toHaveAttribute('aria-label', 'Demo icon')
  expect(await icon.evaluate((node) => node.namespaceURI)).toBe(
    'http://www.w3.org/2000/svg',
  )
  await page.getByRole('button', { name: 'Resize' }).click()
  await expectPage(icon).toHaveAttribute('width', '40')
  await icon.click()
  await expectPage(icon).toHaveAttribute('width', '41')
  await expectPage(icon.locator('title')).toHaveText('Original icon')
  const description = icon.locator('desc')
  await expectPage(description).toHaveText('Width 41')
  expect(await description.evaluate((node) => node.namespaceURI)).toBe(
    'http://www.w3.org/2000/svg',
  )
  await expectPage(page.getByTestId('empty').locator('desc')).toHaveText(
    'Appended to empty SVG',
  )
  await expectPage(page.getByTestId('complex').locator('text')).toHaveText(
    '{literal} & <safe>',
  )
  await expectPage(page.getByTestId('raw')).toContainText('<svg')
  await expectPage(page.getByTestId('glob')).toHaveText('2')
  expect(
    await page
      .getByRole('img', { name: 'URL import' })
      .evaluate(
        (img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0,
      ),
  ).toBe(true)

  const use = page.getByTestId('complex').locator('use')
  const href = await use.getAttribute('xlink:href')
  assert.ok(href)
  expect(href).toMatch(/^#/)
  expect(
    await use.evaluate((node) =>
      node.getAttributeNS('http://www.w3.org/1999/xlink', 'href'),
    ),
  ).toBe(href)
  const path = page.locator(`[id="${href.slice(1)}"]`)
  await expectPage(path).toHaveCount(1)
  expect(await path.evaluate((element) => element instanceof SVGPathElement)).toBe(true)
  const logos = page.getByTestId(/^solid-logo/)
  await expectPage(logos).toHaveCount(2)
  await expectPage(page.getByRole('img', { name: 'Solid', exact: true })).toHaveCount(2)
  const paints = await logos.evaluateAll((elements) =>
    elements.map((logo) => ({
      ids: Array.from(
        logo.querySelectorAll('linearGradient[id]'),
        (gradient) => gradient.id,
      ),
      fills: Array.from(logo.querySelectorAll('[fill^="url("]'), (shape) =>
        shape.getAttribute('fill'),
      ),
    })),
  )
  for (const { ids, fills } of paints) {
    expect(ids).toHaveLength(2)
    expect(new Set(fills)).toEqual(new Set(ids.map((id) => `url(#${id})`)))
  }
  expect(new Set(paints.flatMap(({ ids }) => ids)).size).toBe(4)
  expect(errors).toEqual([])
}

export function checkSsrHtml(html: string) {
  expect(html).toMatch(/<svg/)
  expect(html).toMatch(/width="32"/)
  expect(html).toContain('Original icon')
  expect(html).toMatch(/<desc[^>]*>[^<]*(?:<!--[^>]*-->)*32/)
  expect(html).toContain('Appended to empty SVG')
}

export function installHydrationRoute(server: ViteDevServer) {
  server.middlewares.use('/hydrate', async (_request, response, next) => {
    try {
      const { render, generateHydrationScript } =
        await server.ssrLoadModule('/server.tsx')
      const iconModule = await server.ssrLoadModule('/icon.svg?solid')
      expect(iconModule.$$moduleUrl).toBe('icon.svg?solid')
      const html = await render()
      checkSsrHtml(html)
      const template = (
        await readFile(resolve(server.config.root, 'index.html'), 'utf8')
      ).replace(
        '<div id="app"></div>',
        `<div id="app">${html}</div><script>window.__ssrIcon = document.querySelector('[data-testid="icon"]');window.__ssrSvgHref = document.querySelector('[data-testid="complex"] use')?.getAttribute('xlink:href')</script>`,
      )
      response.setHeader('Content-Type', 'text/html')
      response.end(
        await server.transformIndexHtml(
          '/hydrate',
          template.replace('</head>', `${generateHydrationScript()}</head>`),
        ),
      )
    } catch (error) {
      next(error)
    }
  })
}
