---
aside: false
---

<script setup>
import CompatibilityTable from '../.vitepress/theme/CompatibilityTable.vue'
</script>

# Runtime compatibility

<CompatibilityTable />

[Compatibility report in the framework repository](https://github.com/cho-js/cho/blob/71ae544b12ab848ab462878702cf89f897188e64/compatibility.html) · [Runtime setup](/guide/runtimes) · [WebSocket hosting](/web/websockets)

## Operating-system coverage

Alongside the Linux jobs, the CI workflow defines macOS and Windows jobs for the CLI, HTTP listeners and WebSocket serving on Deno, Node.js and Bun. Both jobs also exercise the packaged npm CLI. The macOS job additionally exercises interactive prompts in a real terminal. The real-broker Kafka job runs on Node.js on Linux to limit CI time. Kafka consumers support Deno and Bun as well. [CI workflow at this revision](https://github.com/cho-js/cho/blob/07590614be7df86d83cac92169f5c56eb97071b1/.github/workflows/ci.yml)
