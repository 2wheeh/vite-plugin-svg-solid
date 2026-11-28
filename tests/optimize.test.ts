import { describe, expect, it } from 'vite-plus/test'
import { parseSvg, svgToRuntimeIdComponent } from '../src/lib/component.js'
import { optimizeSvg } from '../src/lib/optimize.js'

const source = `<svg xmlns="http://www.w3.org/2000/svg" role="img"
  aria-labelledby="label external" aria-describedby="details">
  <title id="label">Readable title</title>
  <desc id="details">Created using example</desc>
  <circle id="unused" r="8"/>
</svg>`
const filename = '/src/icon.svg'

describe('SVG accessibility', () => {
  it.each([true, { multipass: true }])(
    'preserves local ARIA references with %j',
    (options) => {
      const root = parseSvg(optimizeSvg(source, filename, options, 'icon.svg'), filename)
      const label = root.getElementsByTagName('title')[0]?.getAttribute('id')
      const details = root.getElementsByTagName('desc')[0]?.getAttribute('id')

      expect(label).toMatch(/^svg-.*__label$/)
      expect(details).toMatch(/^svg-.*__details$/)
      expect(root.getAttribute('role')).toBe('img')
      expect(root.getAttribute('aria-labelledby')).toBe(label + ' external')
      expect(root.getAttribute('aria-describedby')).toBe(details)
      expect(root.getElementsByTagName('circle')[0]?.hasAttribute('id')).toBe(false)
    },
  )

  it('keeps referenced IDs available for runtime scoping', () => {
    const optimized = optimizeSvg(source, filename)
    const code = svgToRuntimeIdComponent(optimized, filename)
    expect(code).toContain('role={"img"}')
    expect(code).toContain('aria-labelledby={"" + svgId + "label external"}')
    expect(code).toContain('aria-describedby={"" + svgId + "details"}')
    expect(code).toContain('<title id={"" + svgId + "label"}>')
    expect(code).toContain('<desc id={"" + svgId + "details"}>')
  })
})
