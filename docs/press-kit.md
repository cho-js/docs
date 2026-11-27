---
description: Download chō butterfly logos for light and dark backgrounds and cross-runtime banners for articles, talks and social posts.
cover:
  src: /press/cho-cross-runtime-light.png
  alt: chō butterfly beside “One framework. Four runtimes.” and the names of the four supported runtimes.
---

<script setup>
import { withBase } from 'vitepress'
</script>

# Press kit

chō is an open-source TypeScript framework for building applications across Node.js, Deno, Bun and Cloudflare Workers. Use these assets when covering chō in an article, introducing it in a talk or sharing it with your community.

## Butterfly logos

Both SVGs have transparent backgrounds. Choose the version that matches the surface where the butterfly will appear.

<div class="press-logos">
  <figure>
    <div class="press-swatch light"><img :src="withBase('/cho.svg')" alt="chō butterfly in indigo and blue on a light background"></div>
    <figcaption><strong>For light backgrounds</strong><a :href="withBase('/cho.svg')" download="cho-on-light.svg">Download light-background logo (SVG)</a></figcaption>
  </figure>
  <figure>
    <div class="press-swatch dark"><img :src="withBase('/press/cho-on-dark.svg')" alt="chō butterfly in periwinkle and sky blue on a dark background"></div>
    <figcaption><strong>For dark backgrounds</strong><a :href="withBase('/press/cho-on-dark.svg')" download>Download dark-background logo (SVG)</a></figcaption>
  </figure>
</div>

[Download the original light-background logo as a PNG](/press/cho-on-light.png).

## Cross-runtime banners

Each banner pairs the butterfly with **“One framework. Four runtimes.”** and names the four supported runtimes. Both are 1200 × 630 PNGs, ready for a social post or an article cover.

<figure class="press-banner">
  <img :src="withBase('/press/cho-cross-runtime-light.png')" width="1200" height="630" alt="Light chō banner. One framework. Four runtimes. Node.js, Deno, Bun and Cloudflare Workers.">
  <figcaption><a :href="withBase('/press/cho-cross-runtime-light.png')" download>Download the light banner (PNG)</a></figcaption>
</figure>
<figure class="press-banner">
  <img :src="withBase('/press/cho-cross-runtime-dark.png')" width="1200" height="630" alt="Dark chō banner with the same four-runtime message.">
  <figcaption><a :href="withBase('/press/cho-cross-runtime-dark.png')" download>Download the dark banner (PNG)</a></figcaption>
</figure>

## AsyncAPI announcement

![chō now supports AsyncAPI 3.0. Publish your message contracts.](/social/asyncapi.png)

[Download the social card (1200 × 630 PNG)](/social/asyncapi.png) or [download the GitHub social preview (1280 × 640 PNG)](/press/asyncapi-github.png).

For interviews, artwork requests or questions about chō, email [info@chojs.io](mailto:info@chojs.io).

<style scoped>
.press-logos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 20px; }
figure { margin: 0; }
.press-swatch { display: grid; place-items: center; padding: 28px; border-radius: 12px; }
.press-swatch.light { background: #f1f7ff; }
.press-swatch.dark { background: #101d38; }
.press-swatch img { width: 100px; height: auto; }
figcaption { display: grid; gap: 4px; margin-top: 8px; }
.press-banner { margin: 20px 0; }
.press-banner img { width: 100%; height: auto; border-radius: 12px; }
</style>
