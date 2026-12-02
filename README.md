# cho-docs

The documentation of the [chō](https://github.com/cho-js/cho) framework, built
with [VitePress](https://vitepress.dev).

```sh
npm install
npm run dev      # local server, with hot reload
npm run build    # static site in docs/.vitepress/dist
npm run preview  # serve the built site
```

The guides start with [the application model](docs/guide/introduction.md).
Each application section has its own overview for [HTTP](docs/web/index.md),
[commands](docs/command/index.md) and [messaging](docs/message/index.md).
Edit the section navigation in `docs/.vitepress/sidebar.ts` and the top-level
menu in `docs/.vitepress/config.ts`.

## Deployment

`.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages
on every push to `main`. In the repository settings, set **Pages → Source** to
**GitHub Actions**. The site is served from the root of its own domain
(chojs.io): `base` in `docs/.vitepress/config.ts` is `/`.

`.github/workflows/check.yml` builds every pull request, and type-checks the
files of `docs/examples/` against the `main` branch of the framework.

The release of chō that the pages describe is `choVersion` in
`docs/.vitepress/config.ts`: it is shown in the top bar.
