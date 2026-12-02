import {defineConfig} from "vitepress";
import {sidebar} from "./sidebar";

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

export default defineConfig({
    base,
    title: "chō",
    description:
        "chō is a TypeScript framework for modular applications: HTTP APIs, command-line tools and message consumers, on Deno, Node.js, Bun and Cloudflare Workers.",
    lang: "en-US",
    cleanUrls: true,
    lastUpdated: true,
    sitemap: {hostname: origin},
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
        [
            "script",
            {
                "data-website-id": '{ "token": "2c003d76cd43430b92975026f1ff7632" }',
                src: "https://static.cloudflareinsights.com/beacon.min.js",
                type: "module",
            },
        ]
    ],
    transformHead({page, pageData, title, description}) {
        if (pageData.isNotFound || page === "404.md") return [];
        const route = page.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "");
        const banner = sectionBanners[route.split("/")[0]] ?? "framework";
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
        search: {provider: "local"},
        nav: [
            {text: "Guide", link: "/guide/introduction", activeMatch: "^/(guide|di)/|^/advanced/inspect-application"},
            {text: "Web", link: "/web/", activeMatch: "^/(web|adapters|recipes)/"},
            {text: "Command", link: "/command/", activeMatch: "^/command/"},
            {text: "Message", link: "/message/", activeMatch: "^/message/"},
            {text: "API", link: "/api/", activeMatch: "^/(api|reference)/|^/advanced/(?!inspect-application)"},
            {text: "Blog", link: "/blog/", activeMatch: "^/blog/"},
            {
                text: `v${choVersion}`,
                items: [
                    {text: "Packages on JSR", link: "https://jsr.io/@chojs"},
                    {text: "Releases", link: "https://github.com/cho-js/cho/releases"},
                    {text: "Contributing", link: "https://github.com/cho-js/cho/blob/main/CONTRIBUTING.md"},
                ],
            },
        ],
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
