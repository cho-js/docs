---
aside: false
description: "哪些 chō 包可在 Deno、Node.js、Bun 和 Cloudflare Workers 上运行，以及每项声明是如何测试的。"
---

<script setup>
import CompatibilityTable from '../../.vitepress/theme/CompatibilityTable.vue'
</script>

# 运行时兼容性

<CompatibilityTable />

[框架仓库中的兼容性报告](https://github.com/cho-js/cho/blob/main/compatibility.html) · [在你的平台上运行 chō](/zh/guide/runtimes) · [添加 WebSocket 端点](/zh/web/websockets)

## 操作系统覆盖范围 {#operating-system-coverage}

除 Linux 作业外，CI 工作流还定义了 macOS 和 Windows 作业，用于在 Deno、Node.js 和 Bun 上测试 CLI、HTTP 监听器和 WebSocket 服务。这两个作业还会测试打包后的 npm CLI。macOS 作业另外还在真实终端中测试交互式提示。Kafka 作业只在 Linux 的 Node.js 上针对真实的消息代理运行。在 Deno 和 Bun 上，Kafka 适配器经过测试，但不作承诺：它的测试在那里针对消息代理可以通过，但 CI 不运行它们（[表格的注 16](#note-16)）。[CI 工作流](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
