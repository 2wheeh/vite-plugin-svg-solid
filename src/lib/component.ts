import { DOMParser, type Element, type Node } from '@xmldom/xmldom'
import { createSvgIdRewriter } from './runtime-ids.js'

const svgNamespace = 'http://www.w3.org/2000/svg'

type SvgIdRewriter = ReturnType<typeof createSvgIdRewriter>

function serialize(node: Node, root = false, ids?: SvgIdRewriter): string {
  switch (node.nodeType) {
    case 1: {
      const element = node as Element
      // JSX becomes inline HTML, so SVG elements need their unqualified names.
      const tagName =
        element.namespaceURI === svgNamespace ? element.localName : element.tagName
      const attributes = Array.from(
        element.attributes,
        ({ name, value }) =>
          ` ${name}={${ids ? ids.attribute(name, value, root) : JSON.stringify(value)}}`,
      ).join('')
      const children =
        ids && tagName === 'style'
          ? `{${ids.stylesheet(element.textContent ?? '')}}`
          : Array.from(element.childNodes, (child) => serialize(child, false, ids)).join(
              '',
            )
      return `<${tagName}${attributes}${root ? ' {...props}' : ''}>${children}${root ? '{props.children}' : ''}</${tagName}>`
    }
    case 3:
    case 4:
      return node.nodeValue ? `{${JSON.stringify(node.nodeValue)}}` : ''
    default:
      // XML declarations, doctypes and comments are not JSX content.
      return ''
  }
}

export function parseSvg(source: string, filename: string): Element {
  const document = new DOMParser({
    onError(level, message) {
      throw new Error(`${filename}: ${level}: ${message}`)
    },
  }).parseFromString(source, 'image/svg+xml')
  const root = document.documentElement
  if (root?.localName !== 'svg' || (root.prefix && root.namespaceURI !== svgNamespace)) {
    throw new Error(`${filename}: Expected an <svg> root element`)
  }
  return root
}

export function svgToComponent(source: string, filename: string): string {
  const root = parseSvg(source, filename)
  return `export default function SvgComponent(props = {}) { return ${serialize(root, true)}; }`
}

export function svgToRuntimeIdComponent(source: string, filename: string): string {
  const root = parseSvg(source, filename)
  const ids = createSvgIdRewriter(root)
  const jsx = serialize(root, true, ids)
  const component = 'export default function SvgComponent(props = {})'
  if (!ids) return `${component} { return ${jsx}; }`
  return `import { createUniqueId } from "solid-js";
${component} {
  const svgId = "svg-" + createUniqueId().replace(/[^a-zA-Z0-9-]/gu, (character) => "_" + character.codePointAt(0).toString(16) + "_") + "-";
  return ${jsx};
}`
}
