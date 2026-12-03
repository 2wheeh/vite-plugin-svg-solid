import type { JSX } from '@solidjs/web'
import assetUrl from './asset.svg'
import Icon from './icon.svg?solid'

const typedAssetUrl: string = assetUrl
void typedAssetUrl

const icon: JSX.Element = <Icon width={24} class="icon" aria-hidden="true" />
// @ts-expect-error SVG components are functions, not asset URLs.
const url: string = Icon
// @ts-expect-error Unknown SVG props should remain type errors.
const invalid = <Icon notAnSvgAttribute="invalid" />
const eagerIcons = import.meta.glob<typeof Icon>('./*.svg', {
  query: '?solid',
  import: 'default',
  eager: true,
})
const lazyIcons = import.meta.glob<typeof Icon>('./*.svg', {
  query: '?solid',
  import: 'default',
})
const typedEager: Record<string, typeof Icon> = eagerIcons
const typedLazy: Record<string, () => Promise<typeof Icon>> = lazyIcons
void [icon, url, invalid, typedEager, typedLazy]
