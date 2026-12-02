---
aside: false
description: Which chō packages run on Deno, Node.js, Bun and Cloudflare Workers, and how each claim is tested.
---

<script setup>
import CompatibilityTable from '../.vitepress/theme/CompatibilityTable.vue'
</script>

# Runtime compatibility

<CompatibilityTable />

[Compatibility report in the framework repository](https://github.com/cho-js/cho/blob/main/compatibility.html) · [Run chō on your platform](/guide/runtimes) · [Add a WebSocket endpoint](/web/websockets)

## Operating-system coverage

Alongside the Linux jobs, the CI workflow defines macOS and Windows jobs for the CLI, HTTP listeners and WebSocket serving on Deno, Node.js and Bun. Both jobs also exercise the packaged npm CLI. The macOS job additionally exercises interactive prompts in a real terminal. The Kafka job runs against a real broker on Node.js on Linux only. On Deno and Bun the Kafka adapter is tested, not promised: its tests pass there against a broker, and the CI does not run them ([note 16 of the table](#note-16)). [CI workflow](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
