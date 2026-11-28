import { createHash } from 'node:crypto'
import { optimize, type Config as SvgoConfig, type PluginConfig } from 'svgo'
import { preserveAriaIds } from './aria.js'

function componentConfig(options: SvgoConfig): SvgoConfig {
  const config = { ...options }
  // Component compilation needs SVG markup, even when sharing an asset config.
  delete config.datauri
  return config
}

export function optimizeSvg(
  source: string,
  filename: string,
  options: boolean | SvgoConfig = true,
  prefixPath?: string,
): string {
  if (options === false) return source

  const prefix =
    prefixPath === undefined
      ? undefined
      : 'svg-' + createHash('sha256').update(prefixPath).digest('hex').slice(0, 12)
  const aria = prefix ? preserveAriaIds(prefix + '__') : undefined
  const preset: PluginConfig = {
    name: 'preset-default',
    params: {
      overrides: {
        cleanupIds: aria ? { preserve: aria.preserve } : false,
        removeUnknownsAndDefaults: { keepRoleAttr: true },
        removeDesc: false,
      },
    },
  }
  const plugins: SvgoConfig['plugins'] =
    aria && prefix
      ? [aria.collect, preset, { name: 'prefixIds', params: { prefix } }, aria.rewrite]
      : [preset]
  return optimize(source, {
    plugins,
    ...(typeof options === 'object' ? componentConfig(options) : {}),
    path: filename,
  }).data
}
