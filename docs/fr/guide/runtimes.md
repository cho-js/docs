---
description: "Ce qu'il faut à Deno, Node.js, Bun et Cloudflare Workers pour exécuter une application chō : versions, commandes, réglages TypeScript, points d'entrée."
---

# Exécuter chō sur votre plateforme

chō a quatre runtimes officiellement pris en charge : **Deno, Node.js, Bun et Cloudflare Workers**. Les contrôleurs HTTP utilisent le même gestionnaire Fetch sur les quatre. Un processus serveur ouvre un port d'écoute. Cloudflare appelle le gestionnaire `fetch` exporté par le Worker. Choisissez le runtime de chaque point d'entrée en fonction des adaptateurs qu'il utilise.

| Plateforme | Version | Exécuter du TypeScript décoré | Recevoir une requête HTTP | Lire les arguments de CLI |
| --- | --- | --- | --- | --- |
| Deno | 2 ou ultérieure | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 ou ultérieure | `tsx` ou ESM compilé | `serve(app)` ou Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 ou ultérieure | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | Date de compatibilité `2025-09-01` en CI | Bundle avec Wrangler | Exporter `{ fetch: app.handler }` | — |

## Un seul point d'entrée pour trois runtimes {#one-entry-point-for-three-runtimes}

[`serve`](/api/web-serve#symbol-serve), de `@chojs/web/serve`, choisit le serveur du runtime : `Deno.serve` sur Deno, `Bun.serve` sur Bun et le serveur `node:http` sur Node.js. Le même `main.ts` s'exécute donc sur les trois.

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

Ici, `app.ts` exporte le module racine `Library`, comme le fait le `app.ts` de [Servir un livre en JSON](/fr/web/quick-start). Passez l'application à `serve`. Il accepte aussi le gestionnaire seul, `serve(app.handler)`, mais sur Node.js et Bun un serveur démarré de cette façon ne fait passer aucune connexion en [WebSocket](/fr/web/websockets).

Un lanceur en ligne de commande est portable de la même manière. Importez `process` depuis `node:process`, que Deno, Node.js et Bun fournissent tous, passez `process.argv.slice(2)` à `run` et donnez son résultat à `process.exit`. [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start)

## Deno {#deno}

Installez le paquet de l'application avec `deno add jsr:@chojs/web`. Lancez un serveur avec :

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` ouvre le port. `--allow-env` est destiné à chō lui-même : il lit les variables de débogage `CHO_DEBUG` et `CHO_DEBUGLOG` à la création d'une application, et sans ce flag Deno s'arrête dans le terminal et demande la permission. Une application qui n'ouvre aucun port, comme les démarrages rapides en mémoire ou un outil en ligne de commande, s'exécute avec `deno run --allow-env`. Deno exécute directement les décorateurs TypeScript et n'a pas besoin de `tsconfig.json`. Vérifiez les types avec `deno check main.ts`.

## Node.js {#node-js}

Utilisez Node.js 24 ou une version ultérieure et un projet ESM (`"type": "module"` dans `package.json`). Installez avec `npx jsr add @chojs/web` et exécutez les fichiers TypeScript avec `tsx` :

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js n'exécute pas les décorateurs TypeScript, donc `tsx` les transforme. Il prend aussi en charge l'`await` au niveau racine des points d'entrée de ce site. Pour vérifier les types, enregistrez le `tsconfig.json` que `cho new` écrit pour chaque projet et exécutez `npx tsc --noEmit`.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

Les fichiers s'importent entre eux avec leur extension `.ts` et rien n'est compilé dans un dossier : c'est ce que disent `allowImportingTsExtensions` et `noEmit`. `types` désigne les types Node.js de `@types/node`. Un nouveau projet ne définit pas `experimentalDecorators` : chō est écrit pour les décorateurs standard, et accepte aussi les anciens. [Configurer les décorateurs](/fr/guide/decorators)

Sur Node.js, `serve` fait le pont entre le serveur HTTP natif et Fetch. Avec [Fastify](/fr/adapters/fastify), l'instance Fastify peut écouter directement. Sur une version de Node.js sans `URLPattern`, sélectionnez l'[adaptateur Hono](/fr/adapters/hono) à la place du routeur intégré.

## Bun {#bun}

Utilisez Bun 1.3.4 ou une version ultérieure, qui fournit `URLPattern` pour le routeur intégré. Installez avec `bunx jsr add @chojs/web` et exécutez `bun run main.ts`. Bun exécute directement les décorateurs TypeScript. Pour déboguer des différences entre adaptateurs, exercez `app.handler` dans le runtime même où vous déployez.

## Cloudflare Workers {#cloudflare-workers}

Un Worker n'a pas de port d'écoute à ouvrir : exportez le gestionnaire de l'application sous le nom `fetch`, et Wrangler produit le bundle du TypeScript. [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers) contient un point d'entrée complet, la configuration de Wrangler, les bindings et le point d'entrée qui crée l'application à la première requête.

Pour l'état de la prise en charge par paquet, les détails de l'hébergement des WebSockets et les exceptions propres à une version, consultez [Compatibilité des runtimes](/fr/reference/compatibility).

## Outils de développement {#developer-tools}

L'[inspecteur d'application](/fr/advanced/inspect-application) lit les métadonnées sur les quatre runtimes, y compris à l'intérieur d'un Worker. La [CLI d'espace de travail](/fr/guide/create-workspace) et les [questions interactives](/fr/command/prompts) s'exécutent dans un terminal sur Deno, Node.js ou Bun. Si vous ciblez les Workers, créez le projet en local et utilisez un [point d'entrée fetch de Worker](/fr/guide/cloudflare-workers).

## Capacités par runtime {#capabilities-by-runtime}

| Capacité | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| Routeur HTTP intégré, Hono, OpenAPI et injection de dépendances | Oui | Oui | Oui | Testé dans `workerd` |
| Livraison locale de `@chojs/message` par `app.handle` | Oui | Oui | Oui | Testé dans `workerd` |
| Producteur et consommateur Kafka | Runtime natif du client | Testé sur 2.9 | Testé sur 1.4 | — |
| Adaptateur de broker NATS | Oui | Oui | Oui | — |
| Adaptateur HTTP Fastify | Oui | — | — | — |

Kafka utilise les couches de compatibilité Node sur Deno et Bun. Pour l'installation, les permissions Deno et la vérification avec un broker, suivez [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka). Pour NATS, fournissez le [transport de votre runtime](/fr/message/nats).

## Choisir les points d'entrée par déploiement {#choose-entry-points-per-deployment}

Un service peut exposer HTTP depuis Cloudflare Workers et consommer les événements Kafka du même catalogue depuis un processus Node.js, Bun ou Deno. Partagez le code du service et les contrats entre les déploiements. Fournissez les connexions et les bindings de chaque déploiement dans sa propre configuration de module.
