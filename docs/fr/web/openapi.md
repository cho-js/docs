---
description: "Servir un document OpenAPI 3.1.1 et une page de documentation pour une application HTTP chō avec openApi de @chojs/openapi."
---

# Publier un document OpenAPI

Donnez au catalogue une page où un client peut explorer ses endpoints et télécharger un document OpenAPI 3.1.1. Le catalogue déclare déjà ses chemins, ses arguments, ses validateurs et ses statuts de réponse. `@chojs/openapi` les lit depuis l'application créée.

Cette page s'appuie sur les fichiers `app.ts` et `catalog.ts` de [Construire un catalogue de livres modifiable](/fr/web/example). Elle ajoute un fichier, `openapi.ts`, qui remplace `main.ts` comme point d'entrée.

## 1. Ajouter le paquet {#_1-add-the-package}

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. Servir le catalogue et sa documentation {#_2-serve-the-catalog-and-its-documentation}

Enregistrez ce point d'entrée sous le nom `openapi.ts`, à côté de `app.ts`. Appelez [`openApi`](/api/openapi#symbol-openApi) après avoir créé l'application et avant de démarrer l'écouteur. La valeur `info.version` identifie l'API de votre catalogue.

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

Ouvrez `http://127.0.0.1:3000/docs` pour afficher Swagger UI. Le préfixe du catalogue place ses opérations sous `/api/books`. `openApi` sert la page à `/docs` et le document à `/docs/openapi.json`.

## 3. Vérifier ce que reçoivent les clients {#_3-check-what-clients-receive}

Dans un second terminal :

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| Dans le document | Pour ce catalogue | Source |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | L'opération `findBook` avec un paramètre de chemin `id` obligatoire | `@Get(":id")` et `@Doc` |
| `paths["/api/books"].post.requestBody` | Un objet `application/json` avec une propriété `title` de type chaîne | `Body("title", bookTitle)` et l'option `toJsonSchema` |
| `paths["/api/books"].post.responses` | `201` pour la création et `400` pour une entrée invalide | La réponse de `@Doc`, et `validate()` qui couvre un argument doté d'un validateur |
| `tags` | `Books` | Le nom de classe du contrôleur, car aucun `@Doc` ne définit `tags` |

`openApi` construit le document une seule fois, au moment de son appel. [Décrire une API HTTP pour les outils](/fr/web/api-docs) énumère ce qu'apporte chaque décorateur et ce qu'ajoute `@Doc`.

## Choisir la page et qui peut l'ouvrir {#choose-the-page-and-who-can-open-it}

`openApi` ajoute ses deux routes avec `app.mount`. Ce sont des **routes montées** : des routes ajoutées à une application déjà créée, et non déclarées par un contrôleur. [Monter une route](/fr/web/application#mount-a-route)

| Option | Valeur par défaut | Ce que c'est |
| --- | --- | --- |
| `route` | `"docs"` | La route de base des deux routes, écrite comme la route d'un décorateur. `route: "internal/api-docs"` place le document à `/internal/api-docs/openapi.json` |
| `ui` | `"swagger"` | Le client que charge la page : `"swagger"`, `"scalar"`, `"redoc"`, ou une fonction qui reçoit `{ url, title }` et renvoie le HTML. `false` ne sert que le document |
| `assets` | le CDN jsDelivr | L'URL de base d'une copie des fichiers du client que vous hébergez vous-même |
| `middlewares` | aucun | Des fonctions middleware `(ctx, next)` qui s'exécutent pour les deux routes |

Ce qui découle du montage :

- **Les routes ne sont pas sous le préfixe de l'application.** Avec `prefix: "api"`, la page reste à `/docs`. `route` est le chemin entier.
- **Aucun middleware de module ou de contrôleur ne s'exécute pour elles, ni aucun gestionnaire `@Catch`.** Pour restreindre l'accès à la page et au document, passez votre contrôle d'accès dans `middlewares` ; les deux routes l'exécutent. `securitySchemes` et `security` ne font que décrire les identifiants aux clients de l'API. L'application effective des contrôles relève d'un middleware de requête.
- **Elles ne figurent pas dans le document**, pas plus qu'aucune autre route montée : le document est construit à partir des déclarations.
- **Elles sont enregistrées en dernier.** Sur le routeur intégré et sur Hono, c'est la première route déclarée correspondante qui répond ; un contrôleur avec `@Get(":slug")` à la racine répond donc lui-même à `GET /docs` et la page n'est jamais atteinte. Le document à `/docs/openapi.json` répond toujours, car il a deux segments. Choisissez une `route` à laquelle aucune route déclarée ne correspond.
- **La page trouve le document à partir de sa propre adresse :** le chemin de la requête de la page, auquel s'ajoute `/openapi.json`. Derrière un proxy qui réécrit les chemins, définissez `servers` pour que les clients connaissent l'adresse publique de l'API.
- **Pour n'avoir aucune documentation dans un environnement**, n'y appelez pas `openApi`.

**Avec une politique de sécurité du contenu.** La page charge un script depuis `cdn.jsdelivr.net`, ou depuis `assets`. La page Swagger UI charge aussi une feuille de style depuis le même endroit et contient un court script en ligne ; la page Scalar contient elle aussi un script en ligne. Une politique appliquée à ces deux routes doit les autoriser. Swagger UI, Scalar et Redoc ont en plus leurs propres besoins (styles en ligne, polices, workers), décrits dans leur documentation.

## Publier un second document, avec des options issues d'un fournisseur {#publish-a-second-document-with-options-from-a-provider}

Chaque appel à `openApi` avec une `route` différente donne à l'application une documentation de plus, avec ses propres options. L'application existe quand `openApi` s'exécute, une option peut donc venir d'un fournisseur : demandez-le à l'injecteur.

L'exemple est un fichier complet. Il ne lui faut qu'un projet avec `@chojs/web` et `@chojs/openapi`, et il n'utilise pas le fichier `app.ts` du catalogue. Enregistrez-le sous le nom `two-docs.ts`.

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

Ligne par ligne : le document public porte la version et l'URL du serveur que le fournisseur `Release` a lues dans l'environnement (exécutez-le avec `RELEASE=2.3.0` pour voir la première valeur changer). La page du personnel répond `403` sans l'en-tête et du HTML avec lui. `app.routes` liste les quatre routes montées après la route déclarée. Les trois dernières lignes sont les erreurs décrites ci-dessous.

## Erreurs des options {#errors-of-the-options}

`openApi` vérifie ses options et construit le document au moment de son appel, de sorte qu'une erreur arrête le processus avant qu'il n'écoute. Chaque échec est une `ChoError` avec un `code` stable ; identifiez-le avec [`isChoError`](/api/core#symbol-isChoError).

| Code | Levée quand |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | Il n'y a pas d'options, ou bien `info`, son `title` ou sa `version` est absent ou vide |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` n'est ni `"swagger"`, ni `"scalar"`, ni `"redoc"`, ni `false`, ni une fonction |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | Deux opérations visibles ont le même `operationId`. Comparez le `@Doc` des deux gestionnaires |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | Une exigence `security`, d'un `@Doc` ou des options, nomme un schéma que `securitySchemes` ne contient pas |
| `CHO_CORE_UNKNOWN_OPTION` | Une option n'est pas connue. Le message nomme les options connues |
| `CHO_WEB_DUPLICATE_ROUTE` | `openApi` est appelé deux fois avec la même `route` : les deux routes existent déjà |

[Diagnostiquer l'échec d'une application](/fr/reference/errors) recense tous les codes du framework.

## Exporter un document sans ouvrir de port {#export-a-document-without-opening-a-port}

[`openApiDocument`](/api/openapi#symbol-openApiDocument) renvoie le document sous forme d'objet simple, un nouvel objet à chaque appel. Il accepte les mêmes options que `openApi`, sauf `route`, `ui`, `assets` et `middlewares`. Enregistrez ce fichier sous le nom `export.ts`, à côté de `app.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

Redirigez la sortie vers un fichier pour un générateur de client ou une vérification de contrat en CI :

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

Le fichier commence par :

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

Pour générer la page HTML d'un document déjà hébergé ailleurs, utilisez `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`.

## D'où vient un schéma {#where-a-schema-comes-from}

Le `bookTitle` du catalogue est un objet doté d'une méthode `parse`. Un tel validateur ne peut pas se décrire lui-même, c'est pourquoi `openapi.ts` et `export.ts` passent `toJsonSchema`. Pour chaque validateur, le générateur cherche dans cet ordre :

1. **Le validateur.** S'il implémente Standard JSON Schema (`~standard.jsonSchema`), il est interrogé avec la cible `draft-2020-12`. C'est le cas de Zod à partir de la version 4.2 et d'ArkType à partir de la version 2.1.28, qui n'ont donc besoin d'aucune option.
2. **L'option `toJsonSchema(validator, io)`.** Renvoyez un JSON Schema pour les validateurs que vous reconnaissez et `undefined` pour les autres. `io` vaut `"input"` pour un argument et `"output"` pour une réponse.
3. **Ni l'un ni l'autre.** L'argument ou la réponse figure dans le document sans schéma, et l'opération reste documentée. Exécutez avec `CHO_DEBUGLOG=cho:openapi` pour que chaque schéma manquant soit journalisé.

Avec un schéma qui transforme les données, ce qu'envoie un client peut différer de la valeur que reçoit le gestionnaire. Le générateur demande le schéma d'entrée pour les arguments et le schéma de sortie pour les réponses. Dans les deux cas, la validation à l'exécution utilise le validateur que vous avez attaché. [Utiliser un seul schéma à la frontière de l'application](/fr/guide/standard-schema)

## Autres types d'endpoint, et Workers {#other-kinds-of-endpoint-and-workers}

- **Les routes `@Ws` sont exclues.** OpenAPI décrit des requêtes et des réponses, pas les messages d'un socket. Documentez séparément l'URL de connexion, les événements et les codes de fermeture. [Ajouter un point de terminaison WebSocket](/fr/web/websockets)
- **Les abonnements aux messages ont leur propre document.** Un service qui a des routes HTTP et des gestionnaires de messages peut publier les deux sur une même application web : `openApi` pour les routes et [`asyncApi`](/fr/message/asyncapi) pour les canaux. Les deux utilisent le [convertisseur de schémas partagé](/api/core-utils#shared-json-schema-conversion).
- **Cloudflare Workers.** Le générateur s'exécute dans `workerd` comme sur les runtimes serveur. Pour un bundle de Worker minifié, définissez `keep_names = true` dans `wrangler.toml`, sinon les tags et les identifiants d'opération par défaut, qui viennent des noms de classe, changent avec le renommage du minifieur. [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers)
