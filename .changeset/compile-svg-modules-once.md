---
"vite-plugin-svg-solid": patch
---

Fixed duplicate SSR exports when an SVG matches multiple plugin instances. The first matching instance supplies the SVG options and compiles the module once.
