import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import type { Config as SvgoConfig } from 'svgo'
import { normalizePath, type FilterPattern, type Plugin } from 'vite'
import { svgToComponent, svgToRuntimeIdComponent } from './lib/component.js'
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
  /** Scope internal SVG IDs to each rendered component instance. */
  runtimeIds?: boolean
}

/** Import `icon.svg?solid` as a Solid 2 component. Requires `@solidjs/vite-plugin`. */
export default function svgs(options: SvgsOptions = {}): Plugin {
  const matches = createSvgFilter(options.include, options.exclude)
  const owner = Symbol()
  const compile = options.runtimeIds ? svgToRuntimeIdComponent : svgToComponent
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
      const prefixPath = options.runtimeIds
        ? undefined
        : normalizePath(relative(this.environment.config.root, filename))
      const source = optimizeSvg(
        await readFile(filename, 'utf8'),
        filename,
        options.svgo,
        prefixPath,
      )
      return {
        code: compile(source, filename),
        map: null,
        meta: { [name]: { owner } },
      }
    },
    async transform(source, id, transformOptions) {
      if (!matches(id) || this.getModuleInfo(id)?.meta[name]?.owner !== owner) return
      return transformSolid?.call(this, source, id, transformOptions)
    },
  }
}
