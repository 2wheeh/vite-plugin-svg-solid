---
"vite-plugin-svg-solid": minor
---

Fixed default optimization collisions between SVG files with the same name. Added `runtimeIds` to scope internal IDs to each rendered instance.

```ts
svgs({ runtimeIds: true })
```
