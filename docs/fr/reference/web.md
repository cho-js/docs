---
description: "Résumé en un écran de l'API @chojs/web, avec un lien vers la page du guide et l'entrée d'API de chaque partie."
---

# Référence de l'API HTTP

Un résumé en un écran de `@chojs/web`. Chaque ligne nomme ce qui existe et renvoie à la page qui l'explique. Les signatures, les options et les types se trouvent sur les pages d'API.

| Point d'entrée et sa page d'API | Contenu |
| --- | --- |
| [`@chojs/web`](/api/web) | L'application, les décorateurs, les lecteurs d'arguments, les erreurs |
| [`@chojs/web/serve`](/api/web-serve) | `serve`, `bunOptions`, `nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker`, `Linked`, `Route` : le contrat d'un adaptateur de routeur |
| [`@chojs/web/graph`](/api/web-graph) | Les nœuds de `app.graph` |

## Application {#application}

| API | Ce qu'elle fait | En savoir plus |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | Crée les dépendances et lie les routes. Options : `prefix`, `linker`, `onError`, `overrides` | [Créer et servir une application HTTP](/fr/web/application) |
| `app.handler(request)` | Répond à une `Request` Fetch par la promesse d'une `Response` | [Tester une application HTTP en mémoire](/fr/web/testing) |
| `app.upgrade(request)` | Exécute la route d'une requête qui demande un WebSocket. Pour votre propre intégration à un serveur | [Ajouter un point de terminaison WebSocket](/fr/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | Ajoute une route à une application déjà créée. Options : `name`, `middlewares` | [Inspecter les routes avec `@chojs/dev`](/fr/web/mounted-routes) |
| `app.routes`, `app.graph` | Les routes compilées, et l'arbre des modules, des contrôleurs et des méthodes | [Inspecter une application](/fr/advanced/inspect-application) |
| `app.linked.instance`, `app.injector` | Le routeur natif (un [`ChoRouter`](/api/web#symbol-ChoRouter) par défaut), et l'injecteur | [Choisir un adaptateur HTTP](/fr/adapters/) |
| `await app.close()` | Ferme les sockets ouverts et libère les dépendances. Les requêtes ultérieures reçoivent `503` | [Créer et servir une application HTTP](/fr/web/application) |

## Écouteur {#listener}

Importez-le depuis `@chojs/web/serve`. L'écouteur fonctionne sur Deno, Node.js et Bun.

| API | Ce qu'elle fait |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | Démarre un écouteur et se résout avec `{ runtime, hostname, port, close }`. Donnez-lui l'application : cette forme met aussi à niveau les connexions WebSocket sur les trois runtimes |
| `await serve(app.handler, options?)` | Le même écouteur pour un simple gestionnaire de requêtes. Il ne met à niveau aucun WebSocket sur Node.js et Bun, où une route `@Ws` répond alors `426` |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | Les options `fetch` et `websocket` pour votre propre `Bun.serve` |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | L'écouteur de l'événement `"upgrade"` pour votre propre serveur `node:http` |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions) : `port` (par défaut `3000`, `0` pour un port libre), `hostname`, `signal`, `closeTimeout` en millisecondes, et `maxPayload`, le nombre d'octets qu'un message WebSocket peut contenir (par défaut 1 Mio, sur Node.js et Bun). Attendez `server.close()` avant `app.close()`. Sur Cloudflare Workers, exportez plutôt `app.handler` : voir [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers).

## Déclarations {#declarations}

| API | Déclare | En savoir plus |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module), [`@Controller`](/api/web#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Les modules, les contrôleurs, les fournisseurs et les modules configurés. `route` sur un module ou un contrôleur ajoute un segment de chemin | [Injecter un service dans un contrôleur](/fr/di/overview) |
| [`@Get`](/api/web#symbol-Get), `@Post`, `@Put`, `@Patch`, `@Delete`, `@Head`, `@Options` | Une méthode HTTP et une route relative pour un gestionnaire | [Associer des méthodes à des URL](/fr/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args) avec `Param`, `Query`, `Header`, `Body`, `Form` | Les arguments ordonnés d'un gestionnaire, suivis du contexte facultatif | [Lier les données de la requête aux arguments d'une méthode](/fr/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | Le middleware qui exécute les validateurs des lecteurs | [Valider et transformer les entrées](/fr/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | Le middleware d'un module, d'un contrôleur ou d'une méthode | [Exécuter un middleware autour d'une route](/fr/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch), [`HttpError`](/api/web#symbol-HttpError), `isHttpError` | Le gestionnaire d'erreurs d'une portée, et l'erreur qui répond avec un statut | [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | Un flux d'événements envoyés par le serveur. Options : `method`, `keepAlive` | [Envoyer des événements depuis le serveur](/fr/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | La description d'une opération pour OpenAPI | [Décrire une API HTTP pour les outils](/fr/web/api-docs) |

## WebSocket {#websocket}

Un contrôleur a un seul socket : une méthode `@Ws`, et au plus une méthode par événement. [Ajouter un point de terminaison WebSocket](/fr/web/websockets)

| API | Signature de la méthode | Ce qu'elle fait |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | Un gestionnaire `GET` ordinaire, avec `@Args`, `@Middlewares` et `@Catch` | Accepte la mise à niveau. Ce qu'il renvoie est le premier message. Levez une `HttpError` pour refuser la connexion |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | S'exécute quand le socket est ouvert |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`, où `data` est une chaîne ou un `Uint8Array` | S'exécute pour chaque message. Ce qu'elle renvoie est envoyé en retour |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | S'exécute une fois, quand le socket se ferme |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)`, `close(code?, reason?)`, `open`, `ctx`, `native` | Le socket d'une connexion. `ctx` est le contexte de la requête mise à niveau |

Une chaîne est envoyée comme texte, des octets comme message binaire, et toute autre valeur comme JSON. L'adaptateur Fastify ne met pas à niveau les connexions.

## Contexte, résultats et types {#context-results-and-types}

| Surface | Noms | En savoir plus |
| --- | --- | --- |
| Contexte de la requête | [`ChoWebContext`](/api/web#symbol-ChoWebContext) : `req`, `url`, `params`, `state`, `native` | [Lire le contexte de la requête](/fr/web/context) |
| Résultats | Une `Response` est envoyée telle quelle. Rien donne `204`, une chaîne est du texte, et un objet, un tableau ou un nombre est du JSON. Une méthode `@Sse` renvoie un itérable asynchrone ou une `Response` | [Définir le statut, le corps et les en-têtes de la réponse](/fr/web/responses) |
| Types des middlewares et des gestionnaires d'erreurs | `ChoWebMiddlewareFn`, `ChoWebMiddleware`, `ChoWebNext`, `ChoWebErrorHandlerFn`, `ChoWebErrorHandler` | [Exécuter un middleware autour d'une route](/fr/web/middlewares) |
| Validateurs | Un Standard Schema, ou un objet avec une méthode `parse` | [Utiliser un seul schéma à la frontière de l'application](/fr/guide/standard-schema) |
| Erreurs du framework | `ChoError`, `isChoError`, `ChoWebErrorCode`, `ChoCoreErrorCode` | [Codes d'erreur](/fr/reference/error-codes#chojs-web) |
| Environnement | `env`, `envNum`, `envBool`, `setEnv`, `engine` | [Lire la configuration sur tous les runtimes](/fr/guide/environment) |
| Routeur | [`ChoLinker`](/api/web#symbol-ChoLinker) avec `notFound` et `middlewares`, et son `ChoRouter` | [Choisir un adaptateur HTTP](/fr/adapters/) · [Implémenter un linker HTTP](/fr/adapters/custom) |

## OpenAPI {#openapi}

Importez `openApi(app, options)` depuis `@chojs/openapi` pour servir le document et une interface facultative. `openApiDocument(app, options)` renvoie le document brut, et `docsPage(options)` le HTML d'une page autonome. [Publier un document OpenAPI](/fr/web/openapi) · [`@chojs/openapi`](/api/openapi)
