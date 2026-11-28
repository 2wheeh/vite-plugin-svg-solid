# vite-plugin-svg-solid

Import SVG files as Solid 2 components in Vite.

## Install

Requires Node.js 22.12+ and Vite 8. Use Solid 2 and `@solidjs/vite-plugin` 3
for new projects. Install matching versions of `solid-js` and `@solidjs/web`.

```sh
pnpm add solid-js @solidjs/web
pnpm add -D vite-plugin-svg-solid vite @solidjs/vite-plugin
```

### Tested combinations

| Solid | `@solidjs/vite-plugin` |
| --- | --- |
| `2.0.4` | `3.0.1` |
| `2.0.0-rc.3` | `3.0.0-next.34` |
| `2.0.0-rc.9` | `3.0.0-next.44` |
| `2.0.0-rc.10` | `3.0.0-next.46` |

## Setup

```ts
// vite.config.ts
import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';
import svgs from 'vite-plugin-svg-solid';

export default defineConfig({
  plugins: [svgs(), solid()],
});
```

For SSR, use `solid({ ssr: true })`. HMR and hydration follow Solid's settings.

Add the SVG component types:

```ts
// src/vite-env.d.ts
/// <reference types="vite/client" />
/// <reference types="vite-plugin-svg-solid/client" />
```

Set `jsx: "preserve"` and `jsxImportSource: "@solidjs/web"` in your tsconfig.
For rc.9/rc.10, use `skipLibCheck: true` to bypass upstream declaration errors.

## Usage

```tsx
import Icon from './icon.svg?solid'; // Solid component
import url from './icon.svg'; // Asset URL (also accepts ?url)
import source from './icon.svg?raw'; // SVG source

export default function App() {
  return <Icon width={24} height={24} class='icon' aria-label='Icon' />;
}
```

Props override root SVG attributes. Reactive props, events, and `ref` work as in
Solid. JSX children are appended after the source SVG content. Import SVGs from
your source directory, outside `public`.

Import multiple icons:

```ts
import type Icon from './icon.svg?solid';

const icons = import.meta.glob<typeof Icon>('./icons/*.svg', {
  query: '?solid',
  import: 'default',
  eager: true,
});
```

## Options

Default optimization gives each file its own ID prefix. Enable `runtimeIds`
when you render the same SVG more than once and its internal definitions, such as
gradients or masks, need to resolve within each instance. This also works with
`svgo: false`. The option rewrites IDs and their references within the SVG source
at render time. Keep it disabled for SVG sprites whose IDs are referenced by
other components.

```ts
svgs({
  include: '**/*.svg?solid',
  exclude: '**/vendor/**',
  svgo: false, // Disable optimization (enabled by default).
  runtimeIds: true, // Give each rendered instance its own internal SVG IDs.
});
```

`include` replaces the default `?solid` selection. For custom component imports,
use a query such as `?icon` with a matching TypeScript declaration so bare `.svg`
imports keep their Vite URL types. The bundled declaration matches the exact
`?solid` suffix. Explicit Vite asset queries always take priority.

`svgo` also accepts an SVGO config object. Defaults use `preset-default` and
`prefixIds`, preserving `viewBox`. A custom `plugins` list replaces those defaults.

MIT.
