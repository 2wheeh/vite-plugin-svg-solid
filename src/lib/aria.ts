import { querySelectorAll, type CustomPlugin } from 'svgo'

export const ariaIdReferenceAttributes = new Set([
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
])

export function preserveAriaIds(prefix: string) {
  const preserve: string[] = []
  const originalIds = new Set<string>()
  const collect: CustomPlugin = {
    name: 'collectAriaIds',
    fn(root) {
      const referenced = new Set<string>()
      originalIds.clear()
      for (const node of querySelectorAll(root, '*')) {
        if (node.type !== 'element') continue
        const { attributes } = node
        if (attributes.id) originalIds.add(attributes.id)
        for (const name of ariaIdReferenceAttributes) {
          for (const id of attributes[name]?.match(/\S+/g) ?? []) referenced.add(id)
        }
      }
      // The preset reads this same array when cleanupIds runs.
      preserve.length = 0
      for (const id of referenced) if (originalIds.has(id)) preserve.push(id)
    },
  }
  const rewrite: CustomPlugin = {
    name: 'rewriteAriaIds',
    fn(root) {
      if (preserve.length === 0) return
      const prefixedIds = new Set(
        querySelectorAll(root, '[id]')
          .filter((node) => node.type === 'element')
          .map(({ attributes }) => attributes.id),
      )
      return {
        element: {
          enter({ attributes }) {
            for (const name of ariaIdReferenceAttributes) {
              const value = attributes[name]
              if (!value) continue
              attributes[name] = value.replace(/\S+/g, (id) => {
                const prefixed = prefix + id
                return originalIds.has(id) && prefixedIds.has(prefixed) ? prefixed : id
              })
            }
          },
        },
      }
    },
  }
  return { collect, preserve, rewrite }
}
