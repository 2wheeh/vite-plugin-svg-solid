import { readFile } from 'node:fs/promises'
import {
  addSegment,
  GenMapping,
  setSourceContent,
  toEncodedMap,
} from '@jridgewell/gen-mapping'
import type { Config as SvgoConfig } from 'svgo'
import type { FilterPattern, Plugin } from 'vite'
import { svgToComponent } from './lib/component.js'
import { createSvgFilter } from './lib/filter.js'
import { optimizeSvg } from './lib/optimize.js'
import { createSolidTransform } from './lib/solid.js'

const name = 'vite-plugin-svg-solid'

export interface SvgsOptions {
  /** Filter SVG component module IDs, including their query strings. */
  include?: FilterPattern
  exclude?: FilterPattern
  /** Disable optimization, or provide an SVGO configuration (component imports ignore `datauri`). */
  svgo?: boolean | Omit<SvgoConfig, 'datauri'>
}

/** Import `icon.svg?solid` as a Solid 2 component. Requires `@solidjs/vite-plugin`. */
export default function svgs(options: SvgsOptions = {}): Plugin {
  const matches = createSvgFilter(options.include, options.exclude)
  // Vite dev may run `load` before creating the module graph entry, dropping `meta`.
  const loaded = new WeakMap<object, Set<string>>()
  let transformSolid: ReturnType<typeof createSolidTransform> | undefined

  return {
    name,
    enforce: 'pre',
    configResolved(config) {
      transformSolid = createSolidTransform(config)
    },
    async load(id) {
      if (!matches(id)) return
      const filename = id.split('?', 1)[0] as string
      this.addWatchFile(filename)
      const original = await readFile(filename, 'utf8')
      const source = optimizeSvg(original, filename, options.svgo)
      const code = svgToComponent(source, filename)
      const map = new GenMapping()
      setSourceContent(map, filename, original)
      // Optimization and JSX serialization can change the SVG's entire structure.
      for (const [line, text] of code.split('\n').entries()) {
        if (text) addSegment(map, line, 0, filename, 0, 0)
      }
      let ids = loaded.get(this.environment)
      if (!ids) {
        ids = new Set()
        loaded.set(this.environment, ids)
      }
      ids.add(id)
      return { code, map: JSON.stringify(toEncodedMap(map)) }
    },
    async transform(source, id, transformOptions) {
      if (!matches(id) || !loaded.get(this.environment)?.delete(id)) return
      return transformSolid?.call(this, source, id, transformOptions)
    },
  }
}
