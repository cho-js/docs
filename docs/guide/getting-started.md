---
description: Set up a chō project by hand on Deno, Node.js or Bun, from the runtime version to the first tutorial.
---

# Set up a chō project

This page sets up a project by hand, in an empty directory or in a project you already have. To have the files written for you, use [Create a workspace with the chō CLI](/guide/create-workspace) instead: it generates a web application, a command-line tool or a Kafka consumer that runs as it is.

## 1. Check the runtime

| Runtime | Version |
| --- | --- |
| Deno | 2 or later |
| Node.js | 24 or later |
| Bun | 1.3.4 or later |

chō is tested on these versions. The built-in HTTP router needs the global `URLPattern` API, which they provide.

:::: details Check a runtime you did not install yourself

Run the line for your runtime. A result of `function` means the built-in router is available. On a runtime without `URLPattern`, use the [Hono adapter](/adapters/hono). Command-line applications and in-memory message delivery do not use the HTTP router.

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. Create a directory

```sh
mkdir library
cd library
```

## 3. Initialize the project

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

On Node.js, the second line writes `"type": "module"` into `package.json`. The entry points on this site use top-level `await`, and without that line `tsx` stops with `Top-level await is currently not supported with the "cjs" output format`. `tsx` runs the TypeScript files: Node.js does not run TypeScript decorators itself. `typescript` and `@types/node` are for the editor and for a [type check](/guide/runtimes#node-js).

## 4. Install the package of your application

Each kind of application has one package, which brings everything the application imports. Run the line for what you are building. To give the application a second interface later, add its package then.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. Remove the starter files

The tutorials name every file they use, most often `app.ts` and `main.ts`. Clear what the runtime generated so that it does not get in the way.

| Runtime | Generated | What to do |
| --- | --- | --- |
| Deno | `main.ts` and `main_test.ts` | Delete `main_test.ts`: it tests the generated `main.ts` and stops compiling once a tutorial replaces that file. Replace `main.ts` when a tutorial asks for it. Keep `deno.json`. |
| Node.js | `package.json` | Nothing to remove. |
| Bun | `index.ts`, among others | Delete `index.ts`: the tutorials do not use it. Keep `package.json` and `tsconfig.json`. |

On Deno, run the tutorials with the commands they give and not with the `dev` task that `deno init` wrote into `deno.json`. The commands on this site pass `--allow-env`: chō reads its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, when an application is created, and without the flag Deno stops in the terminal to ask for the permission.

## 6. Run your first application

Open the tutorial for the package you installed. Each has a complete application, the command that runs it on each runtime and the expected result.

| Build | Package | First tutorial |
| --- | --- | --- |
| HTTP API | `@chojs/web` | [Serve a book as JSON](/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers) |
| Command-line tool | `@chojs/command` | [Build a shelf-label CLI](/command/quick-start) |
| Message consumer | `@chojs/message` | [Receive an inventory message](/message/quick-start) |

The HTTP tutorial also shows how to send a request to the application before it opens a port.
