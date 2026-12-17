import {existsSync} from "node:fs";
import rtlcss from "postcss-rtlcss";
import {fileURLToPath} from "node:url";
import {type DefaultTheme, defineConfig} from "vitepress";
import {type LocaleKey, localeKeys, locales} from "./i18n";
import {localized_sidebar, sidebar} from "./sidebar";

// The path the site is served under. The site has a domain of its own
// (chojs.io), so it is the root.
const base = '/';

const origin = "https://chojs.io";

// The release of chō the pages describe: shown in the top bar. Change it
// when the pages are brought up to a newer release.
const choVersion = "3.9.1";
const sectionBanners: Record<string, string> = {
    guide: "guides", di: "guides", advanced: "guides",
    web: "web", adapters: "web", recipes: "web",
    command: "command", message: "message", api: "api", reference: "api",
};
const bannerLabels: Record<string, string> = {
    framework: "TypeScript framework", guides: "Developer guides", web: "Web applications",
    command: "Command-line tools", message: "Messaging", api: "API reference",
};

/** Whether a page exists: `path` is relative to docs/, as "zh/guide/runtimes.md". */
const hasPage = (path: string) => existsSync(fileURLToPath(new URL(`../${path}`, import.meta.url)));

/** The language of a page, and its path without the folder of the language. */
function splitLocale(page: string): [LocaleKey | undefined, string] {
    const key = localeKeys.find((key) => page.startsWith(`${key}/`));
    return key ? [key, page.slice(key.length + 1)] : [undefined, page];
}

/** The address of a page: "guide/index.md" is "guide/". */
const routeOf = (page: string) => page.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "");

/** The top bar: the same links in every language, under `prefix`. */
function nav(prefix: string, text: {guide: string; web: string; command: string; message: string; api: string; blog: string},
             menu: {packages: string; releases: string; contributing: string}): DefaultTheme.NavItem[] {
    // A section that is not translated yet leads to the English one.
    const to = (path: string, index: string) => hasPage(`${prefix.slice(1)}${prefix ? "/" : ""}${index}`) ? `${prefix}${path}` : path;
    const at = prefix ? `^${prefix}` : "^";
    return [
        {text: text.guide, link: to("/guide/introduction", "guide/introduction.md"), activeMatch: `${at}/(guide|di)/|${at}/advanced/inspect-application`},
        {text: text.web, link: to("/web/", "web/index.md"), activeMatch: `${at}/(web|adapters|recipes)/`},
        {text: text.command, link: to("/command/", "command/index.md"), activeMatch: `${at}/command/`},
        {text: text.message, link: to("/message/", "message/index.md"), activeMatch: `${at}/message/`},
        {text: text.api, link: "/api/", activeMatch: `${at}/(api|reference)/|${at}/advanced/(?!inspect-application)`},
        {text: text.blog, link: "/blog/", activeMatch: "^/blog/"},
        {
            text: `v${choVersion}`,
            items: [
                {text: menu.packages, link: "https://jsr.io/@chojs"},
                {text: menu.releases, link: "https://github.com/cho-js/cho/releases"},
                {text: menu.contributing, link: "https://github.com/cho-js/cho/blob/main/CONTRIBUTING.md"},
            ],
        },
    ];
}

/** What a language changes in the site: its texts, its top bar and its sidebars. */
function localeConfig(key: LocaleKey) {
    const {label, lang, dir, description, nav: text, versionMenu, theme} = locales[key];
    return {
        label,
        lang,
        ...(dir ? {dir} : {}),
        description,
        themeConfig: {
            nav: nav(`/${key}`, text, versionMenu),
            sidebar: localized_sidebar(key),
            outline: {level: [2, 3] as [number, number], label: theme.outline},
            docFooter: {prev: theme.previous, next: theme.next},
            lastUpdated: {text: theme.lastUpdated},
            editLink: {pattern: "https://github.com/cho-js/docs/edit/main/docs/:path", text: theme.editLink},
            darkModeSwitchLabel: theme.darkMode,
            lightModeSwitchTitle: theme.lightSwitch,
            darkModeSwitchTitle: theme.darkSwitch,
            sidebarMenuLabel: theme.sidebarMenu,
            returnToTopLabel: theme.returnToTop,
            langMenuLabel: theme.langMenu,
            skipToContentLabel: theme.skipToContent,
            notFound: {title: theme.notFoundTitle, quote: theme.notFoundQuote, linkText: theme.notFoundLink, link: `/${key}/`},
        },
    };
}

/** The words of the search box in a language. */
function searchWords(key: LocaleKey) {
    const {theme} = locales[key];
    return {
        translations: {
            button: {buttonText: theme.search, buttonAriaLabel: theme.search},
            modal: {
                noResultsText: theme.searchNoResults,
                resetButtonTitle: theme.searchReset,
                backButtonTitle: theme.searchBack,
                footer: {selectText: theme.searchSelect, navigateText: theme.searchNavigate, closeText: theme.searchClose},
            },
        },
    };
}

export default defineConfig({
    base,
    title: "chō",
    description:
        "chō is a TypeScript framework for modular applications: HTTP APIs, command-line tools and message consumers, on Deno, Node.js, Bun and Cloudflare Workers.",
    lang: "en-US",
    cleanUrls: true,
    lastUpdated: true,
    sitemap: {hostname: origin},
    // Arabic is written from right to left: this turns each rule of the theme
    // that names a side (margin-left, right: 0) into one rule per direction.
    // The prefixes keep the weight of the selectors as it was.
    vite: {
        css: {
            postcss: {
                plugins: [rtlcss({ltrPrefix: ':where([dir="ltr"])', rtlPrefix: ':where([dir="rtl"])'})],
            },
        },
    },
    // The English pages are at the root. A language has a folder of its own
    // (docs/zh/, docs/ja/, ...) and its words in i18n.ts.
    locales: {
        root: {label: "English", lang: "en-US"},
        ...Object.fromEntries(localeKeys.map((key) => [key, localeConfig(key)])),
    },
    head: [
        ["link", {rel: "preconnect", href: "https://fonts.googleapis.com"}],
        ["link", {rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "anonymous"}],
        ["link", {
            rel: "stylesheet",
            href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
        }],
        ["link", {rel: "icon", href: `${base}favicon.ico?v=b360b42`}],
        ["link", {rel: "apple-touch-icon", href: `${base}apple-touch-icon.png`}],
        // Google Tag Manager (analytics): the snippet Google gives, on every page.
        [
            "script",
            {
                async: "",
                src: "https://www.googletagmanager.com/gtm.js?id=GTM-T6PN74KC",
            },
        ],
        [
            "script",
            {},
            `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`,
        ],
        // Cloudflare Web Analytics. The script finds its own tag by the
        // data-cf-beacon attribute and reads the token from it as JSON. In the
        // built page the quotes are written as &quot;, which a browser reads
        // back as quotes.
        [
            "script",
            {
                type: "module",
                src: "https://static.cloudflareinsights.com/beacon.min.js",
                "data-cf-beacon": JSON.stringify({token: "2c003d76cd43430b92975026f1ff7632"}),
            },
        ],
    ],
    transformHead({page, pageData, title, description}) {
        if (pageData.isNotFound || page === "404.md") return [];
        const route = routeOf(page);
        const [locale, english] = splitLocale(page);
        const banner = sectionBanners[english.split("/")[0]] ?? "framework";
        // The same page in the other languages, for a search engine.
        const versions = [
            ...(hasPage(english) ? [{lang: "en", page: english}] : []),
            ...localeKeys.filter((key) => hasPage(`${key}/${english}`))
                .map((key) => ({lang: locales[key].lang, page: `${key}/${english}`})),
        ];
        const alternates: [string, Record<string, string>][] = versions.length < 2 ? [] : [
            ...versions.map(({lang, page}): [string, Record<string, string>] =>
                ["link", {rel: "alternate", hreflang: lang, href: new URL(routeOf(page), origin).href}]),
            ["link", {rel: "alternate", hreflang: "x-default", href: new URL(routeOf(english), origin).href}],
        ];
        const url = new URL(route, origin).href;
        const cover = pageData.frontmatter.cover;
        const imageUrl = new URL(cover?.src ?? `/social/${banner}.png`, origin);
        if (imageUrl.origin === origin && ["/social/", "/press/"].some(prefix => imageUrl.pathname.startsWith(prefix))) {
            imageUrl.searchParams.set("v", "wordmark-2");
        }
        const image = imageUrl.href;
        const alt = cover?.alt ?? `chō — ${bannerLabels[banner]}, with the blue butterfly logo`;
        return [
            ["link", {rel: "canonical", href: url}],
            ...alternates,
            ["meta", {property: "og:locale", content: (locale ? locales[locale].lang : "en-US").replace("-", "_")}],
            ["meta", {property: "og:type", content: route ? "article" : "website"}],
            ["meta", {property: "og:site_name", content: "chō"}],
            ["meta", {property: "og:url", content: url}],
            ["meta", {property: "og:title", content: title}],
            ["meta", {property: "og:description", content: description}],
            ["meta", {property: "og:image", content: image}],
            ["meta", {property: "og:image:type", content: "image/png"}],
            ["meta", {property: "og:image:width", content: "1200"}],
            ["meta", {property: "og:image:height", content: "630"}],
            ["meta", {property: "og:image:alt", content: alt}],
            ["meta", {name: "twitter:card", content: "summary_large_image"}],
            ["meta", {name: "twitter:site", content: "@cho_framework"}],
            ["meta", {name: "twitter:title", content: title}],
            ["meta", {name: "twitter:description", content: description}],
            ["meta", {name: "twitter:image", content: image}],
            ["meta", {name: "twitter:image:alt", content: alt}],
        ];
    },
    markdown: {
        theme: {light: "github-light", dark: "github-dark"},
    },
    themeConfig: {
        siteTitle: false,
        logo: {light: "/cho.svg", dark: "/press/cho-on-dark.svg", alt: "chō"},
        outline: [2, 3],
        search: {
            provider: "local",
            options: {locales: Object.fromEntries(localeKeys.map((key) => [key, searchWords(key)]))},
        },
        nav: nav("", {guide: "Guide", web: "Web", command: "Command", message: "Message", api: "API", blog: "Blog"},
            {packages: "Packages on JSR", releases: "Releases", contributing: "Contributing"}),
        sidebar,
        socialLinks: [
            {icon: "github", link: "https://github.com/cho-js/cho"},
            {icon: "x", link: "https://x.com/cho_framework"},
        ],
        editLink: {
            pattern: "https://github.com/cho-js/docs/edit/main/docs/:path",
            text: "Edit this page",
        },
    },
});
