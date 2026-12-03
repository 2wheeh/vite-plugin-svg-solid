import { createHash } from 'node:crypto'
import { optimize, type Config as SvgoConfig } from 'svgo'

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

  const plugins: SvgoConfig['plugins'] =
    prefixPath === undefined
      ? [{ name: 'preset-default', params: { overrides: { cleanupIds: false } } }]
      : [
          'preset-default',
          {
            name: 'prefixIds',
            params: {
              prefix:
                'svg-' +
                createHash('sha256').update(prefixPath).digest('hex').slice(0, 12),
            },
          },
        ]
  return optimize(source, {
    plugins,
    ...(typeof options === 'object' ? componentConfig(options) : {}),
    path: filename,
  }).data
}
