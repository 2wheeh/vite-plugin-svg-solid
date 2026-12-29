# vite-plugin-svg-solid

## 1.0.2

### Patch Changes

- [#20](https://github.com/2wheeh/vite-plugin-svg-solid/pull/20) [`6955906`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/695590631aef3076ef4b934154fa5648287877a5) Thanks [@2wheeh](https://github.com/2wheeh)! - Fixed direct Vite dev `transformRequest` calls for SVG modules by tracking loaded module ownership per environment instead of relying on `load` metadata before a module enters the module graph.

## 1.0.1

### Patch Changes

- [#11](https://github.com/2wheeh/vite-plugin-svg-solid/pull/11) [`4450af2`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/4450af2189a76508ca484a843cc4eb44e11261cc) Thanks [@2wheeh](https://github.com/2wheeh)! - Fixed SVG components dropping JSX children when the source SVG already has children. Passed children now appear after the original SVG content.

- [#15](https://github.com/2wheeh/vite-plugin-svg-solid/pull/15) [`8a2cc10`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/8a2cc10cf968b1de91c506b549439db55be13be7) Thanks [@2wheeh](https://github.com/2wheeh)! - Fixed duplicate SSR exports when an SVG matches multiple plugin instances. The first matching instance supplies the SVG options and compiles the module once.

- [#9](https://github.com/2wheeh/vite-plugin-svg-solid/pull/9) [`fae71d8`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/fae71d889536690293b9ce71014754c434100efb) Thanks [@2wheeh](https://github.com/2wheeh)! - Fixed builds that reuse an SVGO configuration with `datauri` enabled by keeping component imports as SVG markup.

- [#16](https://github.com/2wheeh/vite-plugin-svg-solid/pull/16) [`aeae80e`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/aeae80e35f3d58b3af0a8bbace72a0660b1ac5db) Thanks [@2wheeh](https://github.com/2wheeh)! - Fixed component imports for SVGs that use an explicit SVG namespace prefix on their elements.

- [#4](https://github.com/2wheeh/vite-plugin-svg-solid/pull/4) [`c218d42`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/c218d426a46a8c687f8f033100972f4d395aef30) Thanks [@2wheeh](https://github.com/2wheeh)! - Updated the installation guide for stable Solid 2 and `@solidjs/vite-plugin` 3.

- [#13](https://github.com/2wheeh/vite-plugin-svg-solid/pull/13) [`334cee6`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/334cee64f435a9ea2aadb7885833235ec8fbd718) Thanks [@2wheeh](https://github.com/2wheeh)! - Documented how to type custom SVG component import queries without colliding with Vite's `.svg` URL types in the README.

- [#12](https://github.com/2wheeh/vite-plugin-svg-solid/pull/12) [`eb91f44`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/eb91f44790d67b4166249855dca6bbef48b1174d) Thanks [@2wheeh](https://github.com/2wheeh)! - Documented how to type `import.meta.glob` SVG component imports in the README.

## 1.0.0

### Major Changes

- [#2](https://github.com/2wheeh/vite-plugin-svg-solid/pull/2) [`1d47d63`](https://github.com/2wheeh/vite-plugin-svg-solid/commit/1d47d635633641ed4cf7d27c5cfd439c77c6a70b) Thanks [@2wheeh](https://github.com/2wheeh)! - **Breaking:** Raised the minimum peer versions to Solid `2.0.0-rc.3` and `@solidjs/vite-plugin` `3.0.0-next.34`. Upgrade `solid-js` and `@solidjs/web` together, keeping their versions identical, and upgrade the Vite plugin if using an older release.
  
  ```diff
  -pnpm add --save-exact solid-js@2.0.0-rc.2 @solidjs/web@2.0.0-rc.2
  -pnpm add -D --save-exact @solidjs/vite-plugin@3.0.0-next.33
  +pnpm add --save-exact solid-js@2.0.0-rc.3 @solidjs/web@2.0.0-rc.3
  +pnpm add -D --save-exact @solidjs/vite-plugin@3.0.0-next.34
  ```
