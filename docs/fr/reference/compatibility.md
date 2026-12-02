---
aside: false
description: "Quels paquets chō fonctionnent sur Deno, Node.js, Bun et Cloudflare Workers, et comment chaque affirmation est testée."
---

<script setup>
import CompatibilityTable from '../../.vitepress/theme/CompatibilityTable.vue'
</script>

# Compatibilité des runtimes

<CompatibilityTable />

[Rapport de compatibilité dans le dépôt du framework](https://github.com/cho-js/cho/blob/main/compatibility.html) · [Exécuter chō sur votre plateforme](/fr/guide/runtimes) · [Ajouter un point de terminaison WebSocket](/fr/web/websockets)

## Couverture des systèmes d'exploitation {#operating-system-coverage}

En plus des jobs Linux, le workflow de CI définit des jobs macOS et Windows pour la CLI, les écouteurs HTTP et le service WebSocket sur Deno, Node.js et Bun. Ces deux jobs exercent aussi la CLI npm empaquetée. Le job macOS exerce en outre les invites interactives dans un vrai terminal. Le job Kafka s'exécute contre un vrai broker, sur Node.js et sous Linux uniquement. Sur Deno et Bun, l'adaptateur Kafka est testé, pas promis : ses tests y passent contre un broker, et la CI ne les exécute pas ([note 16 du tableau](#note-16)). [Workflow de CI](https://github.com/cho-js/cho/blob/main/.github/workflows/ci.yml)
