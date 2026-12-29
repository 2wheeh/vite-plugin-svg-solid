import { optimize, type Config as SvgoConfig } from 'svgo'
import { parseSvg } from './component.js'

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
): string {
  if (options === false) return source
  if (
    options === true &&
    source.includes('<symbol') &&
    Array.from(parseSvg(source, filename).getElementsByTagName('symbol')).some((symbol) =>
      symbol.hasAttribute('id'),
    )
  ) {
    // A symbol may be referenced by another SVG in the document.
    return source
  }

  return optimize(source, {
    // Preserve viewBox for responsive sizing, and isolate IDs per file.
    plugins: ['preset-default', 'prefixIds'],
    ...(typeof options === 'object' ? componentConfig(options) : {}),
    path: filename,
  }).data
}
