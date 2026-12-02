<script setup lang="ts">
import { computed } from "vue";
import { useData, withBase } from "vitepress";
import { type LocaleKey, locales } from "../i18n";

const english = {
  home: "chō home", license: "MIT License", documentation: "Documentation", guides: "Guides",
  api: "API reference", compatibility: "Runtime compatibility", project: "Project", about: "About chō",
  pressKit: "Press kit", blog: "Blog", support: "Support", contact: "Contact", community: "Community",
};

// The language of the page: "root" for English, or the folder of a language.
const { localeIndex } = useData();
const key = computed(() => (localeIndex.value in locales ? localeIndex.value as LocaleKey : undefined));
const t = computed(() => (key.value ? locales[key.value].footer : english));
// A translated page, under the folder of the language.
const to = (path: string) => withBase(key.value ? `/${key.value}${path}` : path);
</script>

<template>
  <footer class="site-footer">
    <nav class="footer-links" aria-label="Footer">
      <div class="identity">
        <a :href="to('/')" :aria-label="t.home"><img :src="withBase('/cho.svg')" alt="" width="38" height="38"> chō</a>
        <a href="https://github.com/cho-js/cho/blob/main/LICENSE">{{ t.license }}</a>
      </div>
      <div>
        <strong>{{ t.documentation }}</strong>
        <a :href="to('/guide/introduction')">{{ t.guides }}</a>
        <a :href="withBase('/api/')">{{ t.api }}</a>
        <a :href="to('/reference/compatibility')">{{ t.compatibility }}</a>
      </div>
      <div>
        <strong>{{ t.project }}</strong>
        <a :href="to('/about')">{{ t.about }}</a>
        <a :href="withBase('/press-kit')">{{ t.pressKit }}</a>
        <a :href="withBase('/blog/')">{{ t.blog }}</a>
        <a :href="to('/support')">{{ t.support }}</a>
        <a :href="to('/contact')">{{ t.contact }}</a>
      </div>
      <div>
        <strong>{{ t.community }}</strong>
        <a href="https://github.com/cho-js/cho">GitHub</a>
        <a href="https://x.com/cho_framework">X / @cho_framework</a>
        <a href="https://github.com/sponsors/ziv">GitHub Sponsors</a>
      </div>
    </nav>
  </footer>
</template>

<style scoped>
.site-footer { background: var(--vp-c-bg-soft); border-top: 1px solid var(--vp-c-divider); }
.footer-links { max-width: 1120px; margin: auto; padding: 36px 24px; display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 28px; }
.footer-links > div { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
.footer-links strong { font-size: 14px; margin-bottom: 4px; }
.footer-links a { color: var(--vp-c-text-2); font-size: 14px; }
.footer-links a:hover, .footer-links a:focus-visible { color: var(--vp-c-brand-1); text-decoration: underline; }
.identity a:first-child { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 650; color: var(--vp-c-text-1); }
</style>

<style>
@media (min-width: 960px) {
  .VPContent.has-sidebar ~ .site-footer { padding-left: var(--vp-sidebar-width); }
}
@media (min-width: 1440px) {
  .VPContent.has-sidebar ~ .site-footer { padding-left: calc((100vw - var(--vp-layout-max-width)) / 2 + var(--vp-sidebar-width)); }
}
</style>
