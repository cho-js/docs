---
aside: false
description: "chō のどのパッケージが Deno、Node.js、Bun、Cloudflare Workers で動作するか、そしてそれぞれの主張をどのようにテストしているかを示します。"
---

<script setup>
import CompatibilityTable from '../../.vitepress/theme/CompatibilityTable.vue'
</script>

# ランタイムの互換性

<CompatibilityTable />

[フレームワークのリポジトリにある互換性レポート](https://github.com/cho-js/cho/blob/main/compatibility.html) · [各プラットフォームで chō を実行する](/ja/guide/runtimes) · [WebSocket エンドポイントを追加する](/ja/web/websockets)

## オペレーティングシステムの対象範囲 {#operating-system-coverage}

CI ワークフローは、Linux のジョブに加えて、Deno、Node.js、Bun 上の CLI、HTTP リスナー、WebSocket の提供を対象とする macOS と Windows のジョブを定義しています。どちらのジョブも、パッケージ化された npm の CLI を実行します。macOS のジョブは、さらに実際のターミナルで対話型のプロンプトを実行します。Kafka のジョブは、Linux 上の Node.js でのみ、実際のブローカーに対して実行されます。Deno と Bun では、Kafka アダプターはテスト済みですが、動作を保証していません。テストはブローカーに対して成功しますが、CI では実行されません ([表の注 16](#note-16))。[CI ワークフロー](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
