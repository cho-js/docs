---
description: "Tous les codes d'erreur des paquets chō, un tableau par paquet, avec ce qui ne va pas et le moment où l'erreur est levée."
---

# Codes d'erreur

Chaque erreur que chō détecte est une [`ChoError`](/api/core#symbol-ChoError) : une `Error` avec un `code` de type chaîne. Le code fait partie de l'API. Il n'est pas renommé, et il n'est pas réutilisé pour une autre erreur. Le message s'adresse à une personne et peut être reformulé dans n'importe quelle version : comparez donc le code, jamais le texte.

Cette page liste les 137 codes de chō 3.9.1, un tableau par paquet. Pour partir d'un symptôme plutôt que d'un code, voir [Diagnostiquer l'échec d'une application](/fr/reference/errors).

## Reconnaître un code {#match-a-code}

[`isChoError(error, code)`](/api/core#symbol-isChoError) vaut `true` pour une `ChoError` qui porte ce code, et affine le type de `error.code`. `isChoError(error)` accepte n'importe quel code. Utilisez-la à la place de `instanceof` : elle reconnaît aussi une erreur créée par une autre copie du paquet dans le même processus. `@chojs/web`, `@chojs/command` et `@chojs/message` exportent `ChoError` et `isChoError`, de sorte qu'une application les importe depuis le paquet qu'elle utilise déjà.

Enregistrez ce fichier sous le nom `codes.ts`. Les deux méthodes ont le même verbe et le même chemin, donc `ChoWeb.create` rejette.

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

Sur Deno, `--allow-env` permet à chō de lire `CHO_DEBUG` et `CHO_DEBUGLOG` sans demande de permission. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

Trois choses ne sont pas une `ChoError` et n'ont pas de code :

- Ce que votre propre code lève. Une erreur venue d'une fabrique, d'un gestionnaire, d'un middleware ou d'un validateur est transmise telle quelle, ou conservée comme `cause` d'une `ChoError`.
- Une [`HttpError`](/fr/web/error-handling). C'est ce qu'un gestionnaire lève pour répondre à une requête, et elle a un statut. Une [`ReplyError`](/fr/message/contracts) joue le même rôle pour la réplique à un message.
- Le rejet de `dispose()` et de `app.close()`. C'est une `AggregateError` native dont les `errors` sont des `ChoError` avec le code [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED).

## Le type de chaque liste {#the-type-of-each-list}

Chaque paquet exporte l'union de ses codes sous forme de type. Utilisez-le pour typer un `switch` sur `error.code`, ou une table de messages.

| Paquet | Type | Codes |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode), également exporté par `@chojs/web`, `@chojs/command` et `@chojs/message` | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`, interne à l'outil et non exporté | [12](#chojs-cli) |

Un code commence par le paquet qui le lève. Une erreur que le cœur détecte pour un autre paquet garde le code du cœur : une option inconnue de `@Controller()` est `CHO_CORE_UNKNOWN_OPTION` dans une application web, de commandes ou de messages aussi.

## Quand une erreur est levée {#when-an-error-is-thrown}

La troisième colonne de chaque tableau nomme l'étape à laquelle l'erreur est détectée.

| Étape | Signification |
| --- | --- |
| Décoration | Quand la classe est définie, c'est-à-dire quand son fichier est importé. Un décorateur, ou une fonction appelée dans une déclaration comme `configure()`, `contract()` ou `cors()`, lève l'erreur |
| Création | `ChoWeb.create`, `ChoMessage.create` et `ChoMessage.from` rejettent. `ChoCommand.create` et `new Injector()` lèvent |
| Démarrage | `serve()` et `app.start()` rejettent |
| Appel | La fonction nommée lève l'erreur quand elle est appelée, après la création de l'application |
| Exécution | Pendant le traitement d'une requête, d'une commande ou d'un message. Sauf indication contraire dans la ligne, l'erreur va au gestionnaire d'erreurs de la route, de la commande ou de l'abonnement |
| Fermeture | `app.close()` et `injector.dispose()` rejettent |

## @chojs/core {#chojs-core}

Le moteur d'injection de dépendances. Tous les paquets d'application reposent sur lui, donc ces codes apparaissent dans les applications web, de commandes et de messages. [Injecter un service dans un contrôleur](/fr/di/overview)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | Une classe porte un deuxième décorateur parmi `@Injectable`, `@Module` et `@Controller` | Décoration |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | Un module utilise un jeton que deux de ses imports exportent comme des instances différentes | Création. Rejette aussi `injector.resolve()` pour un tel jeton |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | Des modules s'importent en cercle, ou des fournisseurs d'un même module dépendent les uns des autres en cercle. Le message montre la chaîne | Création |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | Une fabrique ou un constructeur a levé une erreur. L'erreur d'origine est la `cause` | Quand la valeur est créée. Création pour une application web ou de messages, qui crée tout. Exécution pour une commande, qui crée ce dont la commande sélectionnée a besoin. Rejette `injector.init()` et `injector.resolve()` |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | L'injecteur a été libéré, et une valeur lui est demandée | Rejette `injector.init()` et `injector.resolve()` après `dispose()`. Rejette `ChoMessage.from` sur un injecteur libéré qui a un contrôleur à résoudre |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | Une valeur n'a pas pu être libérée. L'erreur d'origine est la `cause` | Fermeture. Le rejet est une `AggregateError`, et chaque entrée de ses `errors` porte ce code. Les autres valeurs sont libérées malgré tout |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | Une classe ou une méthode porte un deuxième `@Catch` | Décoration |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | Deux entrées de `overrides` remplacent le même jeton | Création |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | Un jeton est déclaré plus d'une fois dans un même module | Création |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | Un gestionnaire d'erreurs n'est ni une fonction ni une classe avec une méthode `handle` | Décoration pour l'argument de `@Catch`. Création pour l'option `onError`, et pour une classe sans `handle` |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | Un module exporte un jeton qu'il ne fournit ni n'importe, ou il exporte un module importé | Création |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | Un middleware n'est ni une fonction ni une classe avec une méthode `handle` | Décoration pour les arguments de `@Middlewares`. Création pour une classe sans `handle` |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | Un middleware a renvoyé une valeur qui n'est pas un résultat de son application : une `Response` pour HTTP, un code de sortie pour une commande | Exécution |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | Une option d'un décorateur ou de `configure()` a le mauvais type : une option de liste qui n'est pas un tableau, une dépendance ou un export qui n'est ni une classe, ni un symbole, ni un jeton, un import ou un contrôleur qui n'est pas une classe, un `name` de `configure()` qui n'est pas une chaîne non vide | Décoration |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | Une entrée de `overrides` n'est pas un objet fournisseur créé avec `provider()` | Création |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | Un objet fournisseur est mal formé : ce n'est pas un objet, il n'a pas de `provide` ou pas de `factory`, ou son `deps` n'est pas une liste de jetons | Décoration, par `@Module` et `configure()` |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | Un décorateur est posé sur quelque chose qu'il ne peut pas décorer : `@Middlewares` ou `@Catch` sur une méthode statique, privée ou nommée par un symbole, ou un décorateur sur ce qui n'est ni une classe ni une méthode | Décoration |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | Les métadonnées d'une classe ont été écrites par une copie de `@chojs/core` dont le format de métadonnées est différent : deux versions du cœur sont chargées dans un même processus | Décoration ou création, partout où un enregistrement est lu ou écrit |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | Un contrôleur ou un module figure dans `providers` | Création |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | Un middleware d'une route HTTP ou d'une commande n'a rien renvoyé et n'a pas appelé `next()` | Exécution |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | Un middleware a appelé `next()` plus d'une fois | Exécution |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | Le module racine donné à `create` ou à `new Injector()` n'est pas une classe. Le même code sert pour une entrée de `controllers` qui n'est pas une classe, quand le graphe est lu | Création |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | Une classe de `controllers` n'a pas de `@Controller` | Création |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | La racine ou une classe importée n'a pas de `@Module`, ou `configure()` reçoit une classe qui n'est pas un module | Création. Décoration pour `configure()` |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | Une classe de `providers` n'a pas de `@Injectable` | Création |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | `injector.resolve(token, module)` demande un jeton qui n'est pas dans la portée de ce module | Rejette `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | `injector.resolve(token, module)` nomme un module qui ne fait pas partie de l'application | Rejette `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | Un décorateur ou une fonction qui vérifie ses options reçoit une option qui n'existe pas, par exemple `deps` à la place de `dependencies`. Le message liste les options connues | Décoration pour un décorateur. Sinon, quand la fonction est appelée : `configure()`, `validate()`, `ChoMessage.create`, `app.mount`, `new HttpError()`, `openApi()`, le constructeur d'un linker et d'autres |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | Une entrée de `overrides` remplace un jeton qu'aucun module de l'application ne fournit | Création |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | Une dépendance d'un fournisseur ou d'un contrôleur n'est pas fournie dans son module, et aucun module importé ne l'exporte. Le message nomme l'argument, le consommateur et le module | Création |

## @chojs/web {#chojs-web}

Les applications HTTP, le routeur intégré et `serve`. [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | `app.mount` est appelée sur une application qui a été fermée | Appel : `app.mount`. Une requête vers une application fermée reçoit `503`, sans erreur |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | Une classe de middleware ou de gestionnaire d'erreurs n'a pas pu être créée. L'erreur de l'injecteur est la `cause` | Création |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | Une méthode porte un deuxième décorateur de méthode HTTP, un deuxième `@Args` ou un deuxième `@Doc`, ou elle porte à la fois un décorateur de requête et un décorateur d'événement de socket. Une classe porte un deuxième `@Doc` | Décoration |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | Deux gestionnaires ont la même méthode et le même chemin, un contrôleur est déclaré par deux modules, ou `app.mount` ajoute une route qui existe déjà. Deux chemins qui ne diffèrent que par un nom de paramètre sont le même chemin | Création. Appel : `app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | Un argument de `@Args` n'est pas une fonction. Ou bien `Param`, `Query`, `Header`, `Body` ou `Form` reçoit une clé qui n'est pas une chaîne, un validateur qui n'en est pas un, ou quelque chose après le validateur | Décoration |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | Un gestionnaire `@Sse` a produit ce qui n'est pas un événement : ni une chaîne ni un objet avec `data`, un `event` ou un `id` contenant un saut de ligne, un `retry` qui n'est pas un nombre entier de millisecondes, ou des `data` qui ne peuvent pas être sérialisées en JSON | Exécution. Le flux est coupé. Aucun gestionnaire d'erreurs n'est appelé, car la réponse a commencé |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | `app.mount` reçoit un gestionnaire qui n'est pas une fonction. Ou bien `serve`, `bunOptions` ou `nodeUpgrade` reçoit ce qui n'est ni une application ni un gestionnaire de requêtes | Appel : `app.mount`, `bunOptions`, `nodeUpgrade`. Démarrage : `serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | `app.mount` reçoit une méthode qui n'est pas `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` ou `OPTIONS` | Appel : `app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | Un middleware dans les options de `app.mount` ou de `ChoLinker` n'est pas une fonction | Appel : `app.mount`. Création pour `ChoLinker` |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | Une option a une valeur qu'elle ne peut pas avoir. `@Doc` : une option de gestionnaire sur une classe, `operationId`, `security`, un `contentType`. `@Sse` : `method`, `keepAlive`. `new HttpError()` : le message, les options, les en-têtes. `serve` : `closeTimeout`, `maxPayload` | Décoration pour `@Doc` et `@Sse`. Exécution pour `new HttpError()`, levée par le constructeur. Démarrage pour `serve` |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | Une route n'est pas une chaîne, ou elle enfreint une règle de la syntaxe des routes : un `/` initial ou final, un segment vide, `.` ou `..`, un caractère qu'un segment de chemin d'URL ne peut pas contenir, un caractère générique, un paramètre mal formé, un nom de paramètre utilisé deux fois | Décoration pour la route d'un gestionnaire. Création pour le préfixe, pour la route d'un module ou d'un contrôleur, et pour le chemin complet. Appel : `app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | Le socket d'un contrôleur est mal déclaré : deux méthodes pour un même décorateur de socket, des méthodes d'événement sans méthode `@Ws`, ou `@Middlewares`, `@Catch`, `@Args` ou `@Doc` sur une méthode d'événement. Également, `accept()` d'une mise à niveau appelée deux fois | Création. Appel pour `accept()`, que seule une intégration de serveur personnalisée appelle |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | Un gestionnaire `@Ws` ou une méthode d'événement a renvoyé une valeur qui ne peut pas être envoyée sur un socket, ou `socket.send` en a reçu une. Une chaîne, des octets et une valeur que JSON peut contenir sont acceptés | Exécution. Depuis le gestionnaire `@Ws`, elle fait échouer la requête et va au gestionnaire d'erreurs. Depuis une méthode d'événement ou `socket.send`, le socket est fermé avec `1011` |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | Un gestionnaire `@Sse` a renvoyé ce qui n'est ni un itérable asynchrone ni une `Response` | Exécution |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | `new HttpError(status)` reçoit un statut qui n'est pas un nombre entier de 400 à 599 | Exécution, levée par le constructeur |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | Un décorateur de méthode HTTP ou un décorateur de socket est posé sur une méthode statique, privée ou nommée par un symbole | Décoration |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | `serve` est appelée sur un runtime pour lequel elle n'a pas de serveur. Elle sert sur Deno, Node.js et Bun | Démarrage. Sur un autre runtime, donnez `app.handler` au point d'entrée du runtime |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | Le routeur intégré a besoin de l'API URL Pattern (`URLPattern`), et le runtime ne l'a pas | Création, avec le linker par défaut. Un autre linker, comme `HonoLinker`, n'en a pas besoin |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | `Param("x")` dans `@Args` nomme un paramètre qui n'est pas dans le chemin de sa route | Création |

## @chojs/command {#chojs-command}

Les applications en ligne de commande. `ChoCommand.create` est synchrone, donc elle lève l'erreur. [Signaler les échecs et les codes de sortie](/fr/command/errors)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | Une classe de middleware ou de gestionnaire d'erreurs est exportée par plusieurs imports du module qui l'utilise | Création |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | Deux méthodes `@Action` ont le même nom, ou un contrôleur avec une action est déclaré par deux modules | Création |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | Une méthode porte un deuxième `@Main` ou `@Action` | Décoration |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | L'application a plus d'une méthode `@Main` | Création |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | Le nom d'une `@Action` est vide, n'est pas une chaîne, contient des espaces ou commence par `-`. Ou bien le texte de `@Help` est vide ou n'est pas une chaîne | Décoration |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | Les flags de `@Main` ou de `@Action` ne sont pas un objet, `boolean`, `string`, `collect` ou `negatable` n'est pas un tableau de noms de flags, ou `alias`, `default` ou `describe` n'est pas un objet | Décoration |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | L'instance du contrôleur n'a pas de fonction sous le nom de la méthode de commande : quelque chose l'a remplacée | Exécution. Sans gestionnaire d'erreurs, `run()` affiche `Error:` avec le message et se résout à `1` |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` ou `@Action` est posé sur une méthode statique, privée ou nommée par un symbole | Décoration |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | L'application a à la fois une méthode `@Main` et des méthodes `@Action` | Création |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | Une classe de middleware ou de gestionnaire d'erreurs n'est pas fournie dans le module qui l'utilise, et aucun import de ce module ne l'exporte. Pour l'option `onError`, le module est la racine | Création |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | Aucun contrôleur de l'application n'a de méthode `@Main` ou `@Action` | Création |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | Une commande déclare le flag `help` ou `version`, que l'application se réserve | Décoration |

Une action inconnue n'est pas une erreur. `run()` affiche un message et se résout à `1`. Rien n'est levé, et il n'y a pas de code.

## @chojs/message {#chojs-message}

Les consommateurs de messages, les contrats et le client typé. [Décider si une livraison en échec est réglée](/fr/message/error-handling)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | `app.start()` ou `app.handle()` est appelée après `app.close()` | Rejette `app.start()` et `app.handle()` |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | Une classe de middleware ou de gestionnaire d'erreurs n'a pas pu être créée. L'erreur de l'injecteur est la `cause` | Création |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | Une méthode porte un deuxième `@Subscribe`, un deuxième `@Args` ou un deuxième `@Doc`, ou `@Args` est posé sur le gestionnaire d'un contrat. Une classe porte un deuxième `@Doc` | Décoration |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | Deux gestionnaires ont le même topic complet | Création |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | Un argument de `@Args` n'est pas une fonction. Ou bien `Value`, `Key` ou `Header` reçoit une clé ou un validateur qu'il n'accepte pas. Ou bien `validate()` reçoit des options qui ne sont pas un objet, ou un `onInvalid` qui n'est pas une fonction | Décoration |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | `new ChoMessageClient()` reçoit ce qui n'est pas un émetteur, ou des options qui ne sont pas valides. Ou bien un `timeout` n'est pas un nombre de millisecondes supérieur à 0. Ou bien `localSender()` reçoit ce qui n'est pas une application | Appel : le constructeur et `localSender()` lèvent l'erreur. Un `timeout` erroné sur une requête rejette `client.request()` |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | `contract()` reçoit des options qui ne sont pas un objet, ou un `request` ou un `reply` qui n'est pas un validateur. Ou bien le client reçoit ce qui n'est pas un contrat | Décoration pour `contract()`. Exécution pour le client : rejette `client.publish()` et `client.request()` |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | `ChoMessage.from` reçoit ce qui n'est pas un injecteur | Création |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | Un argument d'un gestionnaire validé n'est pas valide, ou sa valeur n'est pas du JSON, et `onInvalid` n'a pas réglé le message. Ce qu'une méthode `parse` a levé est la `cause` | Exécution. Les adaptateurs Kafka et JetStream ne livrent pas de nouveau un tel message |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | Une option du `@Doc` de message a une valeur qu'elle ne peut pas avoir : une option de gestionnaire sur une classe, un `operationId` qui n'est pas une chaîne, un `reply` qui n'est pas un objet, un `schema` qui n'est pas un validateur. Ou bien `@Doc` donne un schéma de réplique au gestionnaire d'un contrat qui en a déjà un | Décoration. Création pour le schéma de réplique d'un gestionnaire de contrat |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | Ce qu'un gestionnaire a renvoyé ne peut pas être une réplique : ce ne sont ni des octets, ni une chaîne, ni une valeur que JSON peut contenir. Ou bien `new ChoMessageReply()` reçoit des en-têtes qui ne sont pas des chaînes, un en-tête sans nom, ou une autre réplique comme valeur | Exécution |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | `new ReplyError()` reçoit un code qui n'est pas un nombre entier supérieur ou égal à 1, ou une description ou des options du mauvais type | Exécution, levée par le constructeur |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` est posé sur une méthode statique, privée ou nommée par un symbole | Décoration |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | Un topic n'est pas une chaîne, ou il enfreint une règle de la syntaxe des topics : un caractère générique, un caractère autre que des lettres, des chiffres, `_` et `-` dans un segment, un `.` initial ou final, un segment vide. Ou bien un gestionnaire n'a de topic à aucun niveau, ou le topic d'un contrat est absent | Décoration pour `@Subscribe` et `contract()`. Création pour le préfixe, pour le topic d'un module ou d'un contrôleur, et pour le topic complet |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | La valeur d'une livraison n'est ni des octets ni une chaîne. Ou bien le client reçoit une valeur que JSON ne peut pas contenir | Exécution. Rejette `app.handle()`, `client.publish()` et `client.request()` |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | `app.start()` est appelée sur une application qui a été créée sans linker | Démarrage |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | `client.request()` est appelée sur un émetteur dont le broker n'a pas de répliques, comme l'émetteur Kafka | Exécution. Rejette `client.request()` |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | Personne n'écoute le topic d'une requête. L'erreur de la bibliothèque cliente est la `cause` | Exécution. Rejette `client.request()`. C'est l'émetteur de l'adaptateur qui la crée |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | Aucune réponse à une requête n'est arrivée à temps | Exécution. Rejette `client.request()`. C'est l'émetteur de l'adaptateur qui la crée |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | La réplique à une requête n'est pas du JSON, ou le validateur de réplique du contrat l'a refusée | Exécution. Rejette `client.request()` |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | `app.handle()` est appelée pour un topic qui n'a pas de gestionnaire | Rejette `app.handle()` |

## @chojs/openapi {#chojs-openapi}

`openApi` produit le document quand elle est appelée, donc elle lève ce que lève `openApiDocument`. Une route qui n'est pas valide ou qui est déjà prise a le code de `app.mount` : [`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) ou [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE). [Publier un document OpenAPI](/fr/web/openapi)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | Deux opérations ont le même `operationId` | Appel : `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | Il n'y a pas d'options, ou `info` n'a pas de titre ou pas de version. Pour `docsPage`, il n'y a pas de `url` | Appel : `openApiDocument`, `openApi`, `docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | Le `security` d'un `@Doc`, ou l'option `security`, nomme un schéma de sécurité qui n'est pas dans `securitySchemes` | Appel : `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` n'est ni `"redoc"`, ni `"scalar"`, ni `"swagger"`, ni une fonction qui renvoie le HTML. `openApi` accepte aussi `false` | Appel : `openApi`, `docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

`asyncApi` produit le document quand elle est appelée, donc elle lève ce que lève `asyncApiDocument`. Une erreur dans un `@Doc` de message est [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION). [Publier la documentation AsyncAPI des consommateurs de messages](/fr/message/asyncapi)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | Deux opérations ont le même identifiant | Appel : `asyncApiDocument`, `asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | Un argument ou une option n'est pas ce qu'il doit être. `asyncApiDocument` : le premier argument n'est pas une application de messages, il n'y a pas d'options, `info` n'a pas de titre ou pas de version, `servers` n'est pas un objet de serveurs avec un `host` et un `protocol`, `sends` n'est pas un objet de contrats. `asyncApi` : le premier argument n'est pas une application web, ou `ui` n'est ni une fonction ni `false`. `docsPage` : le premier argument n'est pas un document AsyncAPI, ou `title` ou `url` n'est pas une chaîne | Appel : `asyncApiDocument`, `asyncApi`, `docsPage` |

## @chojs/dev {#chojs-dev}

Les outils de développement lèvent leurs erreurs quand ils sont appelés. Une application dont les dépendances ne peuvent pas être liées ne lève rien : son erreur est dans `graph.error`. Des métadonnées invalides ont le code du cœur, et une route de `devRoutes` qui n'est pas valide ou qui est déjà prise a le code de `app.mount`. [Inspecter une application](/fr/advanced/inspect-application)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | Les options ou une règle d'un filtre ne sont pas ce qu'elles doivent être : `title` ou `assets` n'est pas une chaîne, `types` ou `kinds` n'est pas un tableau ou nomme une valeur qui n'existe pas, `search` n'est pas une chaîne, `around` n'est pas l'identifiant d'un nœud, `depth` n'est pas un nombre entier supérieur ou égal à 0 | Appel : toute fonction qui prend des options ou un filtre |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | La cible n'est ni une classe de module racine, ni un injecteur, ni une application, ni un graphe produit par `inspect` | Appel : toute fonction du paquet |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | `around` nomme un nœud que le graphe n'a pas | Appel : `filterGraph`, ainsi que `toMermaid` et `toDot` avec un filtre |

## @chojs/prompt {#chojs-prompt}

Les questions dans un terminal. [Poser des questions dans un terminal](/fr/command/prompts)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | Une question est posée alors qu'une autre est ouverte | Exécution. Rejette la question |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | La question a été annulée avec Ctrl+C, ou avec Ctrl+D sur un texte vide | Exécution. Rejette la question |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | Une option d'une question n'est pas ce qu'elle doit être : les options ne sont pas un objet, `message` est vide ou n'est pas un texte, `choices` est vide ou n'est pas une liste, un choix n'est pas un objet avec une `value`, deux choix ont la même valeur, ou le `default` de `select` n'est pas la valeur d'un choix | Exécution. Levée, et non rejetée, quand la question est posée et avant que quoi que ce soit ne soit affiché |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | Le terminal n'est pas interactif, donc personne ne peut répondre | Exécution. Rejette la question |

## @chojs/vendor-cho {#chojs-vendor-cho}

Les middlewares HTTP intégrés. Une requête qu'un middleware refuse est une `Response`, pas une erreur. [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | Un corps que `bodyLimit` mesure pendant sa lecture a dépassé `maxSize` | Exécution. La lecture du corps dans le gestionnaire échoue avec cette erreur. Elle n'est jamais l'issue de la requête : `bodyLimit` répond par son refus, `413` par défaut |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | Une option de `cors`, `bodyLimit`, `secureHeaders`, `timeout`, `basicAuth`, `bearerAuth` ou `compress` échoue à sa vérification | Décoration : quand le middleware est créé, là où l'application est déclarée |

## @chojs/vendor-hono {#chojs-vendor-hono}

L'adaptateur Hono. L'erreur de Hono pour une route montée trop tard, et ce qu'un middleware Hono lève, restent ce qu'ils sont. [Servir des routes chō avec Hono](/fr/adapters/hono)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | Un même `HonoLinker` est donné à une deuxième application | Création |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | Un middleware créé par `fromHono()` s'exécute dans une application qui n'a pas été créée avec un `HonoLinker` | Exécution |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

L'adaptateur Fastify. [Servir des routes chō avec Fastify](/fr/adapters/fastify)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | Un même `FastifyLinker` est donné à une deuxième application | Création |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | Un hook enveloppé par `fromFastify()` a levé ou rejeté sans valeur d'erreur | Exécution |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | `app.mount` est appelée après que l'application Fastify est prête : après `listen()`, `ready()` ou la première requête | Appel : `app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | Une route met à niveau sa requête vers un WebSocket (`@Ws`), et cet adaptateur ne met pas à niveau les connexions | Création. Appel : `app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | Un middleware créé par `fromFastify()` s'exécute dans une application qui n'a pas été créée avec un `FastifyLinker` | Exécution |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

L'adaptateur Kafka. Une erreur de la bibliothèque cliente qui n'est pas l'une de celles-ci arrive à `onFatal` telle quelle, sans code. [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | Un même `KafkaLinker` est donné à une deuxième application | Création |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | Le flux de messages s'est terminé, et le consommateur n'a pas pu s'abonner de nouveau aux topics. L'erreur d'origine est la `cause` | Exécution. Le consommateur s'arrête et l'erreur arrive à `onFatal` |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | Un message mort n'a pas pu être envoyé au topic de dead letter. L'offset n'est pas validé | Exécution. Le consommateur s'arrête et l'erreur arrive à `onFatal` |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | Le topic de dead letter d'un topic est ce topic lui-même | Création |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | Une option de `KafkaLinker` est absente ou erronée, par exemple pas de `brokers` | Appel : `new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | Un topic dépasse les 249 caractères que Kafka accepte | Création |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | Un message a échoué à chaque tentative, et il n'y a pas d'option `deadLetter`. L'offset n'est pas validé. L'erreur du gestionnaire est la `cause` | Exécution. Le consommateur s'arrête et l'erreur arrive à `onFatal` |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | `linker.sender` est utilisé avant la création de l'application : il n'y a pas encore de producteur | Exécution. Rejette la publication |

## @chojs/vendor-nats {#chojs-vendor-nats}

L'adaptateur NATS, pour Core NATS et JetStream. Une erreur de l'option `connect` rejette `app.start()` telle quelle, sans code. [Demander une réplique à un service via NATS](/fr/message/nats) · [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | Un même `NatsLinker` est donné à une deuxième application | Création |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | La connexion à NATS s'est fermée, et le client ne se reconnecte pas. L'application ne reçoit plus de messages | Exécution. L'erreur arrive à `onFatal` |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | Un consommateur JetStream n'a pas pu être créé. L'erreur du client est la `cause` | Démarrage |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | Un message mort n'a pas pu être publié sur son sujet de dead letter. Le message est livré de nouveau | Exécution. Elle est journalisée dans `cho:nats`, et elle n'arrête rien |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | Deux topics donnent le même nom de consommateur durable. Un `.` d'un topic devient un `_` dans le nom, donc `a.b_c` et `a_b.c` entrent en collision | Démarrage |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | L'option `connect` ne s'est pas résolue en une connexion NATS | Démarrage |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | Le sujet de dead letter d'un topic est ce topic lui-même | Création |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | L'option `client` de `jetstream` n'a pas renvoyé un client JetStream | Démarrage |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | Une option de `NatsLinker` est absente ou erronée, par exemple pas de `queue` | Appel : `new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | `app.linked.instance` est lu avant que `app.start()` ne soit résolue, ou `linker.sender` est utilisé avant l'appel de `app.start()` | Exécution. La lecture de `instance` lève l'erreur. L'émetteur rejette |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | Une réplique n'a pas pu être envoyée au demandeur, par exemple parce qu'elle dépasse la taille que le serveur accepte. L'erreur du client est la `cause` | Exécution. Elle est journalisée et donnée à `errorReply`, donc le demandeur reçoit une réplique d'erreur |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | Un flux nommé dans `jetstream.streams` ne peut pas être lu, ou JetStream est injoignable. L'adaptateur ne crée pas de flux | Démarrage |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | Un abonnement ou un consommateur JetStream a échoué, ou s'est terminé de lui-même | Exécution. L'application cesse de recevoir et l'erreur arrive à `onFatal` |

## @chojs/cli {#chojs-cli}

L'outil `cho` affiche une erreur sous la forme `Error:` suivi du message, et se termine avec `1`. Il n'affiche pas le code : le code est ce que l'outil compare en interne, et ce que sa spécification nomme. Une question annulée ([`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)) affiche `Cancelled.` et se termine avec `130`. [Créer un espace de travail avec la CLI chō](/fr/guide/create-workspace) · [Ajouter et lancer des projets de l'espace de travail](/fr/guide/workspace-projects)

| Code | Ce qui ne va pas | Quand l'erreur est levée |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` n'est pas du JSON, a un champ inconnu ou erroné, ou nomme une entrée qui n'est pas un fichier. Le message nomme le champ | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | Le `package.json` de la racine de l'espace de travail est absent, n'est pas du JSON, ou n'a pas de `name` ou de `workspaces` que l'outil puisse utiliser | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | Le nom d'un espace de travail, d'un projet ou d'un élément généré ne respecte pas sa règle | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | Un flag que la commande n'a pas, une valeur qui ne fait pas partie des choix de son flag, un mot en trop, ou un `--path` qui n'est pas un dossier du projet | Toute commande, quand elle lit ses arguments |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | Il n'y a pas de `cho.json` dans le dossier courant ni dans un dossier parent | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | Le projet est une bibliothèque : il ne s'exécute pas, et aucun élément n'y est généré | `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | L'espace de travail a un `package.json` et pas de `node_modules` : les paquets ne sont pas installés | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | Le programme du runtime n'a pas pu être démarré, en général parce qu'il n'est pas installé | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | L'espace de travail a déjà un projet de ce nom | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | Un dossier ou un fichier à créer existe déjà : le dossier d'un espace de travail ou d'un projet, le fichier d'un élément. Rien n'est écrit | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | L'espace de travail n'a pas de projet de ce nom, ou aucun nom n'a été donné et rien n'indique de quel projet il s'agit | `cho serve`, `cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | Un fichier n'a pas pu être écrit. La `cause` dit pourquoi. Ce qui avait été écrit avant est annulé | `cho new`, `cho add`, `cho generate` |
