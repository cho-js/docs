---
layout: home
markdownStyles: false
pageClass: cho-home
title: chō
titleTemplate: Des applications modulaires, sur chaque runtime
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
    copyStatus.value = "Copié !";
  } catch {
    copyStatus.value = "Sélectionnez la commande pour la copier.";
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
<a class="cho-badge" :href="withBase('/fr/guide/cloudflare-workers')"><b>Nouveau</b> Prise en charge de Cloudflare Workers <span aria-hidden="true">↗</span></a>
<h1 id="hero-title">Un seul framework. <br><span class="cho-grad">Tous les runtimes.</span></h1>
<p class="cho-lead">Construisez des applications d'entreprise en TypeScript. Partagez la logique métier entre API HTTP, outils en ligne de commande et workers de messages, avec des frontières de modules explicites et une vérification des dépendances au démarrage.</p>
<div class="cho-actions">
<a class="cho-btn primary" :href="withBase('/fr/guide/create-workspace')">Commencer <span aria-hidden="true">→</span></a>
<a class="cho-btn" href="https://github.com/cho-js/cho" target="_blank" rel="noreferrer">Voir sur GitHub <span aria-hidden="true">↗</span></a>
</div>
<div class="cho-install-runtimes" role="group" aria-label="Runtime de la commande d'installation">
<button v-for="(item, index) in installs" :key="item.runtime" type="button" :aria-pressed="selected === index" @click="selected = index">{{ item.runtime }}</button>
</div>
<div class="cho-install">
<span aria-hidden="true">$</span><code>{{ installs[selected].command }}</code>
<button v-if="canCopy" type="button" class="cho-copy-install" aria-label="Copier la commande d'installation" @click="copyInstall">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
</button>
<span class="cho-copy-status" role="status">{{ copyStatus }}</span>
</div>
<ul class="cho-principles"><li>Décorateurs standard</li><li>Sans réflexion</li><li>DI vérifiée par les types</li></ul>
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
<p class="cho-preview-note"><span aria-hidden="true">↳</span> Un fichier. Une vraie application. Le runtime de votre choix.</p>
</div>
</div>
</section>

<section class="cho-runs" aria-label="Runtimes pris en charge">
<div class="cho-wrap">
<p>Chez lui sur <br> <strong>votre runtime.</strong></p>
<ul>
<li><span class="cho-logo"><img :src="withBase('/runtimes/deno.svg')" alt=""></span>Deno</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/node.svg')" alt=""></span>Node.js</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/bun.svg')" alt=""></span>Bun</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/cloudflare-workers.svg')" alt=""></span>Cloudflare Workers</li>
</ul>
</div>
</section>
</div>

<nav class="cho-section-nav" aria-label="Explorer chō">
<div class="cho-wrap"><span>Vue d'ensemble du framework</span><a href="#one-shape">Une seule forme</a><a href="#portable">Portable</a><a href="#type-safe">Typage sûr</a><a href="#batteries-included">Fourni d'emblée <span aria-hidden="true">↓</span></a></div>
</nav>

<section id="one-shape" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">01 · Une seule forme</span>
<h2>Apprenez le modèle. <br><span class="cho-grad">Construisez votre projet.</span></h2>
<p>Les applications HTTP, de commande et de messages utilisent le même modèle de modules et d'injection de dépendances. Chaque point d'entrée a ses propres décorateurs de gestionnaire et types d'entrée.</p>
<div class="cho-packages">
<a :href="withBase('/fr/web/')"><span class="cho-package-icon" aria-hidden="true">↗</span><span><b>Applications HTTP</b><code>@chojs/web</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/fr/command/')"><span class="cho-package-icon" aria-hidden="true">&gt;_</span><span><b>Outils en ligne de commande</b><code>@chojs/command</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/fr/message/')"><span class="cho-package-icon" aria-hidden="true">⇄</span><span><b>Consommateurs de messages</b><code>@chojs/message</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
</div>
<a class="cho-more" :href="withBase('/fr/guide/introduction')">Comment chō est organisé <span>→</span></a>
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
<h2>Votre application. <br><span class="cho-grad">Votre stack.</span></h2>
<p>chō teste les applications HTTP sur quatre runtimes : Deno, Node.js, Bun et Cloudflare Workers. Un job de CI dédié exécute les tests Workers dans <code>workerd</code>, y compris des requêtes qui utilisent des bindings et des tâches d'arrière-plan.</p>
<ul class="cho-ticks">
<li>Un routeur est intégré, fondé sur le standard <code>URLPattern</code>.</li>
<li>Utilisez Hono sur les quatre runtimes ou Fastify sur Node.js.</li>
<li>Appelez <code>serve(app)</code> dans un processus serveur ou exportez <code>fetch: app.handler</code> sur Workers.</li>
</ul>
<a class="cho-more" :href="withBase('/fr/guide/runtimes')">Runtimes et adaptateurs <span>→</span></a>
</div>
<div class="cho-home-diagram" data-r="left">
<img :src="withBase('/diagrams/web-hosts.svg')" alt="ChoWeb compile les routes décorées. Le routeur intégré et Hono servent Deno, Node.js, Bun et Workers. Fastify cible un serveur Node.js.">
</div>
</div>
</section>

<section id="type-safe" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">03 · Décorateurs standard</span>
<h2>Moins de magie. <br><span class="cho-grad">Plus de confiance.</span></h2>
<p>chō fonctionne avec les décorateurs TC39, et avec les anciens décorateurs de TypeScript et de Bun. Les dépendances sont déclarées, non devinées à partir des types émis, et le compilateur les vérifie par rapport au constructeur.</p>
<ul class="cho-ticks">
<li>Ni <code>reflect-metadata</code>, ni <code>emitDecoratorMetadata</code>.</li>
<li>La même application avec les deux formes de décorateurs.</li>
<li>Une dépendance erronée est une erreur de compilation, pas une surprise au démarrage.</li>
</ul>
<a class="cho-more" :href="withBase('/fr/guide/decorators')">Décorateurs <span>→</span></a>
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
<p class="cho-note"><b>Erreur de compilation :</b> le constructeur de <code>Broken</code> attend <code>(Logger, number)</code>.</p>
</div>
</div>
</section>

<section class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">04 · Injection de dépendances</span>
<h2>Détectez les erreurs de câblage. <br><span class="cho-grad">Avant la première requête.</span></h2>
<p>Tout le graphe de modules est validé et lié une seule fois, à la création de l'application. Un fournisseur manquant, un import circulaire ou une route en double n'attendent jamais la première requête.</p>
<ul class="cho-ticks">
<li>Une fabrique peut ouvrir une connexion de façon asynchrone. L'injecteur attend la connexion avant de la passer à un consommateur.</li>
<li>Tout ce qui en dépend attend, sans hook <code>onInit</code> à écrire.</li>
<li><code>close()</code> libère les instances dans l'ordre inverse.</li>
</ul>
<a class="cho-more" :href="withBase('/fr/di/overview')">Injection de dépendances <span>→</span></a>
</div>
<div>
<div class="cho-term" data-r="left" style="--d: 1">
<header><i></i><i></i><i></i><span>deno run main.ts</span></header>
<pre v-pre><span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Cannot resolve Database (argument #0) of UserStore
in module UsersModule. Provide it there or import a module
that exports it.</span>
<span class="d gap"># corrigé, puis relancé</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Duplicate route "GET /users/:id": declared by
UsersController.get and AdminController.find</span>
<span class="d gap"># corrigé</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="ok">listening on http://localhost:3000</span></pre>
</div>
<div class="cho-home-diagram" data-r="left" style="--d: 2">
<img :src="withBase('/diagrams/provider-lifecycle.svg')" alt="L'injecteur crée Config, Database, UserStore et UsersController dans l'ordre des dépendances. À la fermeture, il parcourt les valeurs créées dans l'ordre inverse et appelle leurs fonctions de libération.">
</div>
</div>
</div>
</section>

<section id="batteries-included" class="cho-sec tint">
<div class="cho-wrap">
<div class="cho-head" data-r>
<h2>Tester et exploiter <br><span class="cho-grad">des services de production.</span></h2>
<p>Testez les gestionnaires en mémoire, validez les données entrantes et reprenez le traitement des événements après une interruption grâce à un consommateur durable.</p>
</div>
<div class="cho-bento">
<a class="wide" :href="withBase('/fr/web/middlewares')" data-r style="--d: 0"><small>@Middlewares · @Catch</small><h3>Middlewares et gestionnaires d'erreurs, à chaque niveau</h3><p>Sur un module, un contrôleur ou une seule méthode. Sous forme de fonction, ou de classe créée par l'injecteur, avec ses propres dépendances.</p></a>
<a class="wide" :href="withBase('/fr/web/testing')" data-r style="--d: 1"><small>app.handler(new Request(…))</small><h3>Des tests sans serveur ni broker</h3><p>Une requête est un appel de fonction, un message aussi. Utilisez <code>overrides</code> pour enregistrer une fabrique qui renvoie une doublure de test pour un jeton de dépendance.</p></a>
<a :href="withBase('/fr/web/arguments')" data-r style="--d: 0"><small>@Args · validate()</small><h3>Des arguments typés et validés</h3><p>Déclarez ce qu'un gestionnaire lit dans la requête. Validez et transformez les entrées avec des bibliothèques Standard Schema telles que Zod, Valibot ou ArkType.</p></a>
<a :href="withBase('/fr/web/sse')" data-r style="--d: 1"><small>@Sse</small><h3>Événements envoyés par le serveur</h3><p>Un gestionnaire est un générateur asynchrone. Chaque <code>yield</code> est un événement, et un client qui part met fin à la boucle.</p></a>
<a :href="withBase('/fr/command/')" data-r style="--d: 2"><small>@Main · @Action</small><h3>Des lignes de commande qui s'expliquent d'elles-mêmes</h3><p><code>--help</code> est généré à partir des flags que chaque commande déclare. <code>run()</code> renvoie le code de sortie.</p></a>
<a :href="withBase('/fr/message/jetstream')" data-r style="--d: 0"><small>NATS JetStream</small><h3>Reprendre le traitement des événements après une interruption</h3><p>Un consommateur durable reprend les événements stockés, retente les livraisons échouées et peut envoyer les messages épuisés vers un flux de dead letter.</p></a>
<a :href="withBase('/fr/message/with-web')" data-r style="--d: 1"><small>ChoMessage.from(web.injector)</small><h3>HTTP et messages, un seul jeu d'instances</h3><p>Un seul pool de base de données, un seul cache, pour les requêtes et pour les messages du même processus.</p></a>
<a :href="withBase('/fr/message/kafka')" data-r style="--d: 2"><small>Apache Kafka</small><h3>Consommer des événements Kafka sur trois runtimes</h3><p>Exécutez le même consommateur sur Node.js, Deno ou Bun. Des tests avec broker couvrent les commits d'offset, les nouvelles tentatives et l'ordre au sein des partitions.</p></a>
</div>
</div>
</section>

<section class="cho-end">
<div class="cho-wrap">
<img :src="withBase('/cho.svg')" alt="" width="64" height="64" data-r="zoom">
<span class="cho-eyebrow" data-r>Moins de configuration. Plus de construction.</span>
<h2 data-r style="--d: 1">Votre prochaine application <br>commence par <span class="cho-grad">un seul paquet.</span></h2>
<p data-r style="--d: 2">Commencez par un seul fichier. Évoluez vers des modules. Emportez le tout sur le runtime qui vous convient.</p>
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
<a class="cho-btn primary" :href="withBase('/fr/guide/getting-started')">Commencer <span>→</span></a>
<a class="cho-btn" :href="withBase('/fr/web/')">Web</a>
<a class="cho-btn" :href="withBase('/fr/command/')">Commande</a>
<a class="cho-btn" :href="withBase('/fr/message/')">Message</a>
</div>
</div>
</section>

</div>
