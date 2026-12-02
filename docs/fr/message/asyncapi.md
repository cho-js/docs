---
description: "Servez un document AsyncAPI 3.0 et une page pour les topics d'une application de messages chō, générés à partir de @Subscribe, @Args, @Doc et des contrats."
cover:
  src: /social/asyncapi.png
  alt: chō prend désormais en charge AsyncAPI 3.0. Publiez vos contrats de messages.
---


# Publier la documentation AsyncAPI des consommateurs de messages

`@chojs/asyncapi` transforme les abonnements d'une application de messages en un document AsyncAPI 3.0.0. Une équipe consommatrice peut consulter dans un navigateur un topic, sa charge utile, ses en-têtes et sa réplique. Le document provient du graphe des messages, vous pouvez donc le publier avant de vous connecter à Kafka ou à NATS.

## Servir un catalogue de topics {#serve-a-topic-catalog}

Dans un [projet configuré pour votre runtime](/fr/guide/getting-started), ajoutez les trois paquets. La documentation est servie par une application web, `@chojs/web` en fait donc partie.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

Dans cet exemple, une bibliothèque enregistre le retour d'un livre. Le gestionnaire déclare le champ et l'en-tête qu'il lit, et donne à son opération un nom stable pour les clients. Enregistrez le fichier sous `catalog.ts`.

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` établit un canal sous `books`. `@Args` déclare le champ de la charge utile et l'en-tête que le générateur peut décrire.
2. `@Doc` sur le contrôleur regroupe les opérations par tag. L'`operationId` au niveau de la méthode donne à cette opération un identifiant stable, indépendant du nom de la méthode TypeScript.
3. `ChoMessage.from(web.injector)` construit le graphe des messages. `asyncApi(web, messages, …)` lit ce graphe et monte le catalogue sur l'application HTTP.
4. `serve` expose les pages montées. Générer ce catalogue ne demande que les déclarations et un point de terminaison web, cet exemple s'exécute donc sans broker.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

Ouvrez `http://localhost:3000/asyncapi` et cherchez **Record a returned copy**. L'opération reçoit sur `books.returned`. Son message décrit un objet avec une propriété `copyId` et un en-tête `branch`. Le document JSON se trouve à `/asyncapi/asyncapi.json`. Arrêtez le serveur avec Ctrl+C. Sur Deno, `--allow-net` autorise l'écoute, et `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

Appelez `asyncApi` une fois les deux applications créées et **avant** `serve`. Il produit le document à ce moment-là, une seule fois, et une erreur est levée à cet endroit, avant le démarrage du serveur. S'il est appelé plus tard, les adaptateurs Hono et Fastify refusent les routes.

Pour une application qui consomme aussi des messages réels, donnez à `ChoMessage.from` le linker de son broker et démarrez le consommateur après `serve`. [Partager un magasin entre HTTP et les messages](/fr/message/with-web#run-a-listener-and-a-consumer-together) présente ce point d'entrée avec son ordre d'arrêt. Une application qui ne traite que des messages crée un `ChoWeb` uniquement pour sa documentation.

## Décrire le format d'échange {#describe-the-wire-format}

| Ce que le gestionnaire déclare | Ce que les lecteurs voient |
| --- | --- |
| `@Subscribe("returned")` | Une opération de réception sur le topic complet, préfixe de l'application de messages compris. |
| `Value(schema)` ou `Value("copyId", schema)` | Une charge utile JSON ou une propriété nommée d'une charge utile objet. Les lecteurs nommés ne suffisent pas à établir quels champs sont obligatoires. |
| `Header("branch")`, `Header(schema)`, `Key(schema)` | Un en-tête nommé, un objet d'en-têtes ou une clé de message sous l'extension `x-key`. |
| `@Subscribe(contract)` | Les schémas de requête et de réplique du [contrat partagé](/fr/message/contracts). Une réplique a son propre canal avec une adresse nulle, car c'est le demandeur qui fournit la destination. |

Les gestionnaires qui lisent directement le contexte, ou utilisent leur propre lecteur d'arguments, ne fournissent aucune charge utile déduite de ces lectures.

## Ajouter ce que le code ne peut pas dire {#add-what-the-code-cannot-tell}

[`@Doc`](/api/message#symbol-Doc), de `@chojs/message`, se place sur un gestionnaire, un contrôleur ou un module fonctionnel.

| Option | Sur | Dans le document |
| --- | --- | --- |
| `summary` | Un gestionnaire | Le résumé de l'opération |
| `description` | Un gestionnaire | Sa description. Le Markdown est affiché tel qu'il est écrit |
| `reply` | Un gestionnaire | Sa réplique : `{ description, schema }`. Un gestionnaire d'un contrat a déjà le schéma du contrat |
| `operationId` | Un gestionnaire | Sa clé. Par défaut, le contrôleur et la méthode, `Returns.record`. Les clés sont uniques |
| `tags` | Un gestionnaire, un contrôleur, un module fonctionnel | Les tags des opérations qu'il contient. Ils s'additionnent. Par défaut, le nom du contrôleur, sans suffixe `Controller` |
| `hidden` | Un gestionnaire, un contrôleur, un module fonctionnel | `true` exclut du document les opérations qu'il contient. Seule la documentation change |

Le graphe décrit ce que l'application reçoit. Documentez les messages sortants avec `sends` : les contrats que l'application envoie, indexés par l'identifiant d'opération que vous voulez. Les autres options décrivent l'application dans son ensemble.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| Option | Valeur par défaut | Ce que c'est |
| --- | --- | --- |
| `info` | Obligatoire | L'objet Info. `title` et `version` sont obligatoires |
| `route` | `"asyncapi"` | La route de base de la page et du document |
| `ui` | La page du paquet | Une fonction pour votre propre page, ou `false` pour ne pas avoir de page |
| `middlewares` | Aucune | Des fonctions middleware de `@chojs/web` pour les deux routes |
| `servers` | Aucune | Les brokers, par nom. Chacun a un `host` et un `protocol` |
| `tags` | Aucune | Une description pour un tag, par nom |
| `sends` | Aucune | Les contrats que l'application envoie, par identifiant d'opération |
| `id` | Aucune | Un identifiant de l'application, un URI |
| `externalDocs` | Aucune | Un lien vers davantage de documentation : `{ url, description? }` |
| `toJsonSchema` | Aucune | Une conversion pour un validateur qui n'a pas son propre JSON Schema |

Les schémas de requête et de réplique décrivent tous deux l'**entrée** du validateur, en JSON Schema draft-07. Les validateurs Standard JSON Schema fournissent leur propre conversion. Pour un autre validateur, fournissez `toJsonSchema(validator, io)`. Une conversion manquante laisse cette partie non documentée et écrit une ligne dans le journal `cho:asyncapi`. Les définitions partagées sont déplacées dans `components.schemas`.

Deux codes appartiennent à ce paquet, et `asyncApi` lève les deux au moment de son appel. `CHO_ASYNCAPI_INVALID_OPTION` signale une option manquante ou erronée, comme un `info` sans `version`. `CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` signale deux opérations avec la même clé, comme une entrée de `sends` nommée comme l'`operationId` d'un gestionnaire. Une option qui n'existe pas donne `CHO_CORE_UNKNOWN_OPTION`.

## Choisir comment publier {#choose-how-to-publish}

**Un catalogue privé.** Les deux routes sont montées, non déclarées. Elles se trouvent hors du préfixe de l'application web, et ses middlewares ne s'exécutent pas pour elles. Donnez-leur les leurs dans `middlewares`, et une autre adresse dans `route`.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

La page se trouve alors à `/internal/events` et le document à `/internal/events/asyncapi.json`, et tous deux répondent `403` sans l'en-tête. Pour n'avoir aucune documentation dans un déploiement donné, n'y appelez pas `asyncApi`.

**JSON seul, ou votre propre page.** Définissez `ui: false` pour ne servir que `<route>/asyncapi.json`. La page HTML par défaut inclut ses styles et n'utilise ni JavaScript client ni ressources externes. Une fonction dans `ui` renvoie le HTML d'une autre page. Elle reçoit le document, l'URL du JSON et le titre.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**Fichiers statiques.** Utilisez `asyncApiDocument` et `docsPage` seuls. Chaque appel renvoie un nouvel objet simple pour le document.

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

Les exports figurent dans l'[API de `@chojs/asyncapi`](/api/asyncapi). Pour les routes HTTP de la même application, voyez [Publier un document OpenAPI](/fr/web/openapi) : les deux catalogues coexistent.
