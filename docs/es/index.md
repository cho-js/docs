---
layout: home
markdownStyles: false
pageClass: cho-home
title: chō
titleTemplate: Aplicaciones modulares, en cualquier runtime
---

<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { withBase } from "vitepress";

// The same package, with the command of each runtime.
const installs = [
  { runtime: "Deno", command: "deno add jsr:@chojs/web" },
  { runtime: "Node.js", command: "npx jsr add @chojs/web" },
  { runtime: "Bun", command: "bunx jsr add @chojs/web" },
];
const selected = ref(0);
const copyStatus = ref("");
const canCopy = ref(false);
let observer;
let copyTimer;

async function copyInstall() {
  clearTimeout(copyTimer);
  try {
    await navigator.clipboard.writeText(installs[selected.value].command);
    copyStatus.value = "¡Copiado!";
  } catch {
    copyStatus.value = "Selecciona el comando para copiarlo.";
  }
  copyTimer = setTimeout(() => { copyStatus.value = ""; }, 3000);
}

onMounted(() => {
  canCopy.value = !!navigator.clipboard?.writeText;
  const page = document.querySelector(".cho-page");
  if (!page || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  // Content stays visible without JavaScript or when reduced motion is requested.
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08 });
    page.classList.add("cho-reveal");
    page.querySelectorAll("[data-r]").forEach((el) => observer.observe(el));
  }
});

onUnmounted(() => {
  observer?.disconnect();
  clearTimeout(copyTimer);
});
</script>

<div class="cho-page">
<div class="cho-progress" aria-hidden="true"></div>

<div class="cho-first">
<section class="cho-hero" aria-labelledby="hero-title">
<div class="cho-wrap cho-hero-grid">
<div class="cho-hero-copy">
<a class="cho-badge" :href="withBase('/es/guide/cloudflare-workers')"><b>Nuevo</b> Compatibilidad con Cloudflare Workers <span aria-hidden="true">↗</span></a>
<h1 id="hero-title">Un framework. <br><span class="cho-grad">Todos los runtimes.</span></h1>
<p class="cho-lead">Crea aplicaciones empresariales en TypeScript. Comparte la lógica de negocio entre APIs HTTP, herramientas de línea de comandos y workers de mensajes, con límites de módulo explícitos y comprobación de dependencias al arrancar.</p>
<div class="cho-actions">
<a class="cho-btn primary" :href="withBase('/es/guide/create-workspace')">Empezar <span aria-hidden="true">→</span></a>
<a class="cho-btn" href="https://github.com/cho-js/cho" target="_blank" rel="noreferrer">Ver en GitHub <span aria-hidden="true">↗</span></a>
</div>
<div class="cho-install-runtimes" role="group" aria-label="Runtime del comando de instalación">
<button v-for="(item, index) in installs" :key="item.runtime" type="button" :aria-pressed="selected === index" @click="selected = index">{{ item.runtime }}</button>
</div>
<div class="cho-install">
<span aria-hidden="true">$</span><code>{{ installs[selected].command }}</code>
<button v-if="canCopy" type="button" class="cho-copy-install" aria-label="Copiar el comando de instalación" @click="copyInstall">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
</button>
<span class="cho-copy-status" role="status">{{ copyStatus }}</span>
</div>
<ul class="cho-principles"><li>Decoradores estándar</li><li>Sin reflexión</li><li>DI con comprobación de tipos</li></ul>
</div>
<div class="cho-preview">
<div class="cho-preview-mark" aria-hidden="true"><img :src="withBase('/cho.svg')" alt="" width="72" height="72"></div>
<div class="cho-editor">
<div class="cho-editor-bar"><span><i aria-hidden="true"></i> main.ts</span><span>TypeScript</span></div>
<div class="cho-code vp-doc">

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller()
class HelloController {
  @Get("")
  hello() {
    return { message: "Hello, world!" };
  }
}

@Module({ controllers: [HelloController] })
class App {}

const app = await ChoWeb.create(App);
await serve(app, { port: 3000 });
```

</div>
<div class="cho-response"><div><span class="cho-response-method">GET</span><code>localhost:3000/</code><span class="cho-response-status">200 OK</span></div><code>{ "message": "Hello, world!" }</code></div>
</div>
<p class="cho-preview-note"><span aria-hidden="true">↳</span> Un archivo. Una aplicación real. El runtime que elijas.</p>
</div>
</div>
</section>

<section class="cho-runs" aria-label="Runtimes compatibles">
<div class="cho-wrap">
<p>Como en casa en <br> <strong>tu runtime.</strong></p>
<ul>
<li><span class="cho-logo"><img :src="withBase('/runtimes/deno.svg')" alt=""></span>Deno</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/node.svg')" alt=""></span>Node.js</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/bun.svg')" alt=""></span>Bun</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/cloudflare-workers.svg')" alt=""></span>Cloudflare Workers</li>
</ul>
</div>
</section>
</div>

<nav class="cho-section-nav" aria-label="Explora chō">
<div class="cho-wrap"><span>Visión general del framework</span><a href="#one-shape">Una sola forma</a><a href="#portable">Portable</a><a href="#type-safe">Seguridad de tipos</a><a href="#batteries-included">Incluido de serie <span aria-hidden="true">↓</span></a></div>
</nav>

<section id="one-shape" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">01 · Una sola forma</span>
<h2>Aprende el patrón. <br><span class="cho-grad">Construye lo tuyo.</span></h2>
<p>Las aplicaciones HTTP, de comandos y de mensajes usan el mismo modelo de módulos e inyección de dependencias. Cada punto de entrada tiene sus propios decoradores de manejador y tipos de entrada.</p>
<div class="cho-packages">
<a :href="withBase('/es/web/')"><span class="cho-package-icon" aria-hidden="true">↗</span><span><b>Aplicaciones HTTP</b><code>@chojs/web</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/es/command/')"><span class="cho-package-icon" aria-hidden="true">&gt;_</span><span><b>Herramientas de línea de comandos</b><code>@chojs/command</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/es/message/')"><span class="cho-package-icon" aria-hidden="true">⇄</span><span><b>Consumidores de mensajes</b><code>@chojs/message</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
</div>
<a class="cho-more" :href="withBase('/es/guide/introduction')">Cómo se organiza chō <span>→</span></a>
</div>
<div class="cho-code vp-doc" data-r="right" style="--d: 1">

::: code-group

```ts [HTTP]
import {
  ChoWeb,
  type ChoWebContext,
  Controller,
  Get,
  Injectable,
  Module,
} from "@chojs/web";

@Injectable()
class UserStore {
  find(id: string) {
    return { id, name: "Ada" };
  }
}

@Controller({ route: "users", dependencies: [UserStore] })
class UsersController {
  constructor(readonly store: UserStore) {}

  @Get(":id") // GET /users/42
  get(ctx: ChoWebContext) {
    return this.store.find(ctx.params.id!); // sent as JSON
  }
}

@Module({ providers: [UserStore], controllers: [UsersController] })
class App {}

const app = await ChoWeb.create(App);
```

```ts [Command line]
import process from "node:process";
import {
  Action,
  ChoCommand,
  type ChoCommandContext,
  Controller,
  Help,
  Module,
} from "@chojs/command";

@Controller()
class Greeter {
  @Help("Say hello")
  @Action("hello", { string: ["name"] })
  hello(ctx: ChoCommandContext) {
    console.log(`Hello, ${ctx.args.name ?? "world"}!`);
  }
}

@Module({ controllers: [Greeter] })
class App {}

const app = ChoCommand.create(App, { name: "greet" });
const code = await app.run(process.argv.slice(2)); // the exit code
```

```ts [Messages]
import {
  ChoMessage,
  Args, Value,
  Controller,
  Module,
  Subscribe,
} from "@chojs/message";

@Controller({ topic: "orders" })
class OrdersController {
  @Subscribe("created") // the topic orders.created
  @Args(Value<string>("id"))
  created(id: string) {
    console.log("Received order", id);
  }
}

@Module({ controllers: [OrdersController] })
class App {}

const app = await ChoMessage.create(App);
await app.handle("orders.created", { key: "42", value: '{"id":"42"}' });
await app.close();
```

:::

</div>
</div>
</section>

<section id="portable" class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">02 · Portable</span>
<h2>Tu aplicación. <br><span class="cho-grad">Tu stack.</span></h2>
<p>chō prueba las aplicaciones HTTP en cuatro runtimes: Deno, Node.js, Bun y Cloudflare Workers. Un job de CI dedicado ejecuta las pruebas de Workers en <code>workerd</code>, incluidas las peticiones que usan bindings y tareas en segundo plano.</p>
<ul class="cho-ticks">
<li>Incluye un router, basado en el estándar <code>URLPattern</code>.</li>
<li>Usa Hono en los cuatro runtimes o Fastify en Node.js.</li>
<li>Llama a <code>serve(app)</code> en un proceso servidor o exporta <code>fetch: app.handler</code> en Workers.</li>
</ul>
<a class="cho-more" :href="withBase('/es/guide/runtimes')">Runtimes y adaptadores <span>→</span></a>
</div>
<div class="cho-home-diagram" data-r="left">
<img :src="withBase('/diagrams/web-hosts.svg')" alt="ChoWeb compila las rutas decoradas. El router integrado y Hono sirven en Deno, Node.js, Bun y Workers. Fastify se dirige a un servidor Node.js.">
</div>
</div>
</section>

<section id="type-safe" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">03 · Decoradores estándar</span>
<h2>Menos magia. <br><span class="cho-grad">Más confianza.</span></h2>
<p>chō funciona con los decoradores TC39 y con los heredados de TypeScript y Bun. Las dependencias se declaran, no se deducen de los tipos emitidos, y el compilador las comprueba contra el constructor.</p>
<ul class="cho-ticks">
<li>Sin <code>reflect-metadata</code>, sin <code>emitDecoratorMetadata</code>.</li>
<li>La misma aplicación con ambas formas de decoradores.</li>
<li>Una dependencia incorrecta es un error de compilación, no una sorpresa al arrancar.</li>
</ul>
<a class="cho-more" :href="withBase('/es/guide/decorators')">Decoradores <span>→</span></a>
</div>
<div data-r="right" style="--d: 1">
<div class="cho-code vp-doc">

```ts
const PORT = token<number>("PORT");

@Injectable([Logger, PORT]) // in constructor order
class Server {
  constructor(logger: Logger, port: number) {}
}

@Injectable([PORT, Logger]) // [!code error]
class Broken {
  constructor(logger: Logger, port: number) {}
}
```

</div>
<p class="cho-note"><b>Error de compilación:</b> el constructor de <code>Broken</code> espera <code>(Logger, number)</code>.</p>
</div>
</div>
</section>

<section class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">04 · Inyección de dependencias</span>
<h2>Detecta los errores de cableado. <br><span class="cho-grad">Antes de la primera petición.</span></h2>
<p>Todo el grafo de módulos se valida y se enlaza una sola vez, al crear la aplicación. Un proveedor que falta, una importación circular o una ruta duplicada nunca esperan a la primera petición.</p>
<ul class="cho-ticks">
<li>Una factory puede abrir una conexión de forma asíncrona. El inyector espera la conexión antes de pasarla a un consumidor.</li>
<li>Todo lo que depende de ella espera, sin tener que escribir un hook <code>onInit</code>.</li>
<li><code>close()</code> libera las instancias en orden inverso.</li>
</ul>
<a class="cho-more" :href="withBase('/es/di/overview')">Inyección de dependencias <span>→</span></a>
</div>
<div>
<div class="cho-term" data-r="left" style="--d: 1">
<header><i></i><i></i><i></i><span>deno run main.ts</span></header>
<pre v-pre><span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Cannot resolve Database (argument #0) of UserStore
in module UsersModule. Provide it there or import a module
that exports it.</span>
<span class="d gap"># fixed, and run again</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Duplicate route "GET /users/:id": declared by
UsersController.get and AdminController.find</span>
<span class="d gap"># fixed</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="ok">listening on http://localhost:3000</span></pre>
</div>
<div class="cho-home-diagram" data-r="left" style="--d: 2">
<img :src="withBase('/diagrams/provider-lifecycle.svg')" alt="El inyector crea Config, Database, UserStore y UsersController en el orden de las dependencias. Al cerrar, recorre los valores creados en orden inverso e invoca sus funciones de liberación.">
</div>
</div>
</div>
</section>

<section id="batteries-included" class="cho-sec tint">
<div class="cho-wrap">
<div class="cho-head" data-r>
<h2>Prueba y ejecuta <br><span class="cho-grad">servicios en producción.</span></h2>
<p>Prueba los manejadores en memoria, valida los datos entrantes y reanuda el procesamiento de eventos tras una caída con un consumidor duradero.</p>
</div>
<div class="cho-bento">
<a class="wide" :href="withBase('/es/web/middlewares')" data-r style="--d: 0"><small>@Middlewares · @Catch</small><h3>Middlewares y manejadores de errores, en todos los niveles</h3><p>En un módulo, un controlador o un solo método. Como función, o como clase que crea el inyector, con sus propias dependencias.</p></a>
<a class="wide" :href="withBase('/es/web/testing')" data-r style="--d: 1"><small>app.handler(new Request(…))</small><h3>Pruebas sin servidor y sin broker</h3><p>Una petición es una llamada a una función, y un mensaje también. Usa <code>overrides</code> para registrar una factory que devuelva un doble de prueba para un token de dependencia.</p></a>
<a :href="withBase('/es/web/arguments')" data-r style="--d: 0"><small>@Args · validate()</small><h3>Argumentos tipados y validados</h3><p>Declara lo que un manejador lee de la petición. Valida y transforma las entradas con bibliotecas Standard Schema como Zod, Valibot o ArkType.</p></a>
<a :href="withBase('/es/web/sse')" data-r style="--d: 1"><small>@Sse</small><h3>Eventos enviados por el servidor</h3><p>Un manejador es un generador asíncrono. Cada <code>yield</code> es un evento, y un cliente que se desconecta termina el bucle.</p></a>
<a :href="withBase('/es/command/')" data-r style="--d: 2"><small>@Main · @Action</small><h3>Líneas de comandos que se explican solas</h3><p><code>--help</code> se genera a partir de los flags que declara cada comando. <code>run()</code> devuelve el código de salida.</p></a>
<a :href="withBase('/es/message/jetstream')" data-r style="--d: 0"><small>NATS JetStream</small><h3>Reanuda el procesamiento de eventos tras una caída</h3><p>Un consumidor duradero recoge los eventos almacenados, reintenta las entregas fallidas y puede enviar los mensajes agotados a un stream de dead letter.</p></a>
<a :href="withBase('/es/message/with-web')" data-r style="--d: 1"><small>ChoMessage.from(web.injector)</small><h3>HTTP y mensajes, un solo conjunto de instancias</h3><p>Un pool de base de datos, una caché, para las peticiones y para los mensajes del mismo proceso.</p></a>
<a :href="withBase('/es/message/kafka')" data-r style="--d: 2"><small>Apache Kafka</small><h3>Consume eventos de Kafka en tres runtimes</h3><p>Ejecuta el mismo consumidor en Node.js, Deno o Bun. Las pruebas con broker cubren los commits de offset, los reintentos y el orden por partición.</p></a>
</div>
</div>
</section>

<section class="cho-end">
<div class="cho-wrap">
<img :src="withBase('/cho.svg')" alt="" width="64" height="64" data-r="zoom">
<span class="cho-eyebrow" data-r>Menos configuración. Más construir.</span>
<h2 data-r style="--d: 1">Tu próxima aplicación <br>empieza con <span class="cho-grad">un paquete.</span></h2>
<p data-r style="--d: 2">Empieza con un solo archivo. Crece hacia los módulos. Llévala al runtime que te convenga.</p>
<div class="cho-code vp-doc" data-r style="--d: 3">

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

</div>
<div class="cho-actions" data-r style="--d: 4">
<a class="cho-btn primary" :href="withBase('/es/guide/getting-started')">Empezar <span>→</span></a>
<a class="cho-btn" :href="withBase('/es/web/')">Web</a>
<a class="cho-btn" :href="withBase('/es/command/')">Comandos</a>
<a class="cho-btn" :href="withBase('/es/message/')">Mensajes</a>
</div>
</div>
</section>

</div>
