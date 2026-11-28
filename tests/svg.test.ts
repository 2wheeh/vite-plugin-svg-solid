import { describe, expect, it } from 'vite-plus/test'
import { svgToComponent, svgToRuntimeIdComponent } from '../src/lib/component.js'
import { optimizeSvg } from '../src/lib/optimize.js'

describe('SVG to JSX', () => {
  it('preserves XML values without interpreting braces as expressions', () => {
    const code = svgToComponent(
      '<svg data-label="&quot;{value}&quot;"><text>{literal} &amp; &lt;safe&gt;</text></svg>',
      'icon.svg',
    )
    expect(code).toContain('data-label={"\\"{value}\\""}')
    expect(code).toContain('{"{literal} & <safe>"}')
    expect(code).toContain(' {...props}')
  })

  it('emits unqualified tags for elements in the SVG namespace', () => {
    const code = svgToComponent(
      '<s:svg xmlns:s="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><s:circle id="dot"/><s:use xlink:href="#dot"/></s:svg>',
      'prefixed.svg',
    )
    expect(code).toContain('<svg xmlns:s=')
    expect(code).toContain('<circle id={"dot"}></circle>')
    expect(code).toContain('<use xlink:href={"#dot"}></use>')
    expect(code).toContain('</svg>')
    expect(code).not.toContain('<s:')
  })

  it('rejects an svg local name in a different prefixed namespace', () => {
    expect(() => svgToComponent('<s:svg xmlns:s="urn:other"/>', 'other.svg')).toThrow(
      'Expected an <svg> root element',
    )
  })

  it('preserves CDATA, SVG casing, namespaces, and whitespace', () => {
    const code = svgToComponent(
      '<?xml version="1.0"?><svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><!-- comment --><style><![CDATA[path { fill: red; }]]></style><use xlink:href="#a"/><text xml:space="preserve"> a  b </text></svg>',
      'icon.svg',
    )
    expect(code).toContain('viewBox={"0 0 10 10"}')
    expect(code).toContain('xlink:href={"#a"}')
    expect(code).toContain('{"path { fill: red; }"}')
    expect(code).toContain('{" a  b "}')
    expect(code).not.toContain('comment')
    expect(code).not.toContain('<?xml')
  })

  it.each(['', '<html/>', '<svg><path></svg>', '<svg/><svg/>'])(
    'rejects invalid input: %s',
    (source) => {
      expect(() => svgToComponent(source, 'broken.svg')).toThrow()
    },
  )
})

describe('SVG IDs', () => {
  it('uses different default prefixes for files with the same basename', () => {
    const source =
      '<svg><defs><linearGradient id="paint"><stop stop-color="red"/></linearGradient></defs><rect width="24" height="24" fill="url(#paint)"/></svg>'
    const first = optimizeSvg(source, '/app/a/icon.svg', true, 'a/icon.svg')
    const second = optimizeSvg(source, '/app/b/icon.svg', true, 'b/icon.svg')
    const firstId = /id="([^"]+)"/.exec(first)?.[1]
    const secondId = /id="([^"]+)"/.exec(second)?.[1]
    expect(firstId).toBeTruthy()
    expect(secondId).toBeTruthy()
    expect(firstId).not.toBe(secondId)
    expect(first).toContain(`url(#${firstId})`)
    expect(second).toContain(`url(#${secondId})`)
  })

  it('rewrites internal references and retains the root ID and external references', () => {
    const source = `<svg id="root" aria-labelledby="label external">
      <style><![CDATA[#shape{fill:url(#paint)}#external{mask:url(#global)}]]></style>
      <title id="label">Label</title>
      <linearGradient id="paint"/>
      <path id="shape" style="fill:url('#paint')" stroke="url(#paint)"/>
      <animate id="animation" begin="shape.click; external.end"/>
      <use href="#shape"/>
      <use href="#external"/>
      <use href="sprite.svg#shape"/>
    </svg>`
    const code = svgToRuntimeIdComponent(source, 'icon.svg')
    expect(code).toContain('createUniqueId()')
    expect(code).toContain('id={"root"}')
    expect(code).toContain('aria-labelledby={"" + svgId + "label external"}')
    expect(code).toContain(
      '{"#" + svgId + "shape{fill:url(#" + svgId + "paint)}#external{mask:url(#global)}"}',
    )
    expect(code).toContain('style={"fill:url(#" + svgId + "paint)"}')
    expect(code).toContain('stroke={"url(#" + svgId + "paint)"}')
    expect(code).toContain('begin={"" + svgId + "shape.click; external.end"}')
    expect(code).toContain('href={"#" + svgId + "shape"}')
    expect(code).toContain('href={"#external"}')
    expect(code).toContain('href={"sprite.svg#shape"}')
  })

  it('rewrites local CSS references in variables and exact attribute selectors', () => {
    const source = `<svg>
      <style><![CDATA[[id="target"]{--paint:url(#paint);fill:var(--paint)}
        [id=TARGET i]{stroke:var(--stroke,url(#paint))}
        [id="external"]{--paint:url(#external)}]]></style>
      <linearGradient id="paint"/>
      <path id="target" style="--paint:url(#paint);fill:var(--paint)"/>
    </svg>`
    const code = svgToRuntimeIdComponent(source, 'icon.svg')
    expect(code).toContain('[id=\\"' + '" + svgId + "target\\"')
    expect(code).toContain('[id=" + svgId + "TARGET i]')
    expect(code).toContain('--paint:url(#" + svgId + "paint)')
    expect(code).toContain('var(--stroke,url(#" + svgId + "paint))')
    expect(code).toContain('[id=\\"external\\"]{--paint:url(#external)}')
    expect(code).toContain('style={"--paint:url(#" + svgId + "paint);fill:var(--paint)"}')

    const selector = svgToRuntimeIdComponent(
      '<svg><style>[id="target"]{opacity:.5}</style><path id="target"/></svg>',
      'icon.svg',
    )
    expect(selector).toContain('[id=\\"' + '" + svgId + "target\\"')
  })

  it('skips runtime ID generation for an SVG without internal IDs', () => {
    expect(
      svgToRuntimeIdComponent('<svg id="root"><path/></svg>', 'icon.svg'),
    ).not.toContain('createUniqueId')
  })
})
