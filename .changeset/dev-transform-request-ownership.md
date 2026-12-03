---
"vite-plugin-svg-solid": patch
---

Fixed direct Vite dev `transformRequest` calls for SVG modules by tracking loaded module ownership per environment instead of relying on `load` metadata before a module enters the module graph.
