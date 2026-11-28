import { describe, expect, it } from 'vite-plus/test'
import { svgToComponent } from '../src/lib/component.js'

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
