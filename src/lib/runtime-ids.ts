import type { Element } from '@xmldom/xmldom'
import { generate, ident, parse, walk } from 'css-tree'

const resourceAttributes = new Set([
  'clip-path',
  'color-profile',
  'cursor',
  'fill',
  'filter',
  'marker',
  'marker-end',
  'marker-mid',
  'marker-start',
  'mask',
  'stroke',
])

const idReferenceAttributes = new Set([
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
])

function asciiLower(value: string) {
  return value.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
}

export function createSvgIdRewriter(root: Element) {
  // The root ID remains available as an ordinary component prop.
  const ids = new Set(
    Array.from(root.getElementsByTagName('*'), (element) => element.getAttribute('id')),
  )
  ids.delete(null)
  ids.delete('')
  if (ids.size === 0) return

  const markup = root.toString()
  let marker = 'svg-instance-placeholder-'
  while (markup.includes(marker)) marker += '-'

  function scoped(id: string) {
    return ids.has(id) ? marker + id : id
  }

  function fragment(value: string) {
    return value.startsWith('#') ? '#' + scoped(value.slice(1)) : value
  }

  function expression(value: string) {
    return value
      .split(marker)
      .map((part) => JSON.stringify(part))
      .join(' + svgId + ')
  }

  function css(value: string, context: 'stylesheet' | 'declarationList' | 'value') {
    if (!value.includes('#') && !(context === 'stylesheet' && value.includes('['))) {
      return value
    }

    let tree: ReturnType<typeof parse>
    try {
      tree = parse(value, { context, parseCustomProperty: true })
    } catch {
      return value
    }
    let changed = false
    walk(tree, (node) => {
      if (node.type === 'Url') {
        const url = fragment(node.value)
        changed ||= url !== node.value
        node.value = url
      } else if (node.type === 'IdSelector' && ids.has(ident.decode(node.name))) {
        node.name = marker + node.name
        changed = true
      } else if (
        node.type === 'AttributeSelector' &&
        ident.decode(node.name.name) === 'id' &&
        node.matcher === '=' &&
        node.value
      ) {
        const id =
          node.value.type === 'String' ? node.value.value : ident.decode(node.value.name)
        const matches =
          ids.has(id) ||
          (node.flags?.toLowerCase() === 'i' &&
            [...ids].some((localId) => localId && asciiLower(localId) === asciiLower(id)))
        if (!matches) return
        if (node.value.type === 'String') node.value.value = marker + node.value.value
        else node.value.name = marker + node.value.name
        changed = true
      }
    })
    return changed ? generate(tree) : value
  }

  return {
    attribute(name: string, value: string, isRoot: boolean) {
      if (name === 'id' && !isRoot) return expression(scoped(value))
      if (name === 'href' || name === 'xlink:href') return expression(fragment(value))
      if (idReferenceAttributes.has(name)) {
        return expression(value.replace(/\S+/g, (id) => scoped(id)))
      }
      if (name === 'begin' || name === 'end') {
        // SMIL timing lists can start items with a local ID and event name.
        return expression(
          value.replace(
            /(^|;)(\s*)([^;\s]+)(?=\.[a-zA-Z_])/g,
            (_, separator, space, id) => separator + space + scoped(id),
          ),
        )
      }
      if (name === 'style') return expression(css(value, 'declarationList'))
      if (resourceAttributes.has(name)) return expression(css(value, 'value'))
      return JSON.stringify(value)
    },
    stylesheet(value: string) {
      return expression(css(value, 'stylesheet'))
    },
  }
}
