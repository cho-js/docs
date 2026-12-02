---
aside: false
description: "Qué paquetes de chō funcionan en Deno, Node.js, Bun y Cloudflare Workers, y cómo se prueba cada afirmación."
---

<script setup>
import CompatibilityTable from '../../.vitepress/theme/CompatibilityTable.vue'
</script>

# Compatibilidad con los runtimes

<CompatibilityTable />

[Informe de compatibilidad en el repositorio del framework](https://github.com/cho-js/cho/blob/main/compatibility.html) · [Ejecuta chō en tu plataforma](/es/guide/runtimes) · [Añadir un endpoint WebSocket](/es/web/websockets)

## Cobertura de sistemas operativos {#operating-system-coverage}

Junto a los jobs de Linux, el workflow de CI define jobs de macOS y Windows para la CLI, los listeners HTTP y el servicio de WebSocket en Deno, Node.js y Bun. Ambos jobs ejercitan también la CLI empaquetada para npm. El job de macOS ejercita además los prompts interactivos en una terminal real. El job de Kafka se ejecuta contra un broker real en Node.js y solo en Linux. En Deno y Bun el adaptador de Kafka está probado, no prometido: sus pruebas pasan allí contra un broker, y la CI no las ejecuta ([nota 16 de la tabla](#note-16)). [Workflow de CI](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
