---
description: "Migrer une fonctionnalité NestJS vers chō, une route à la fois : contrôleurs, fournisseurs, modules, pipeline de requête et transport."
---

# Migrer de NestJS vers chō

Commencez par une seule opération publique. Gardez inchangés son URL, son entrée, sa réponse en cas de succès et son comportement en cas d'échec pendant que vous déplacez l'implémentation. Un service métier qui accepte déjà des valeurs ordinaires et renvoie des valeurs ordinaires est un bon premier candidat. L'essentiel de la traduction se fait dans le contrôleur, les déclarations de dépendances et le point d'entrée du processus.

## Inventorier la fonctionnalité avant le premier portage {#inventory-the-feature-before-the-first-port}

Travaillez par tranches qui peuvent être routées indépendamment. Pour une bibliothèque, la première tranche peut être un seul endpoint de lecture. Déplacer tout le `BooksModule` d'un coup déplacerait aussi les écritures, les permissions et tous les consommateurs qui dépendent de ses fournisseurs.

- <label><input type="checkbox"> Choisissez la première opération, son responsable et un commutateur de routage capable de la renvoyer vers l'application Nest.</label>
- <label><input type="checkbox"> Capturez un succès réel et chaque échec public. Pour HTTP, relevez la méthode, le chemin, le préfixe, la version, le statut, les en-têtes et le corps. Pour un message, relevez le subject, les octets exacts, les en-têtes, la clé, l'enveloppe de réplique et le délai d'expiration.</label>
- <label><input type="checkbox"> Remontez des dépendances du constructeur du gestionnaire jusqu'aux modules qui les déclarent. Repérez les ressources qui doivent être partagées, les données propres à chaque requête, la configuration dynamique et les hooks d'initialisation.</label>
- <label><input type="checkbox"> Listez le comportement attaché en dehors de la fonctionnalité. Incluez les pipes, filtres, guards et intercepteurs globaux, la sérialisation, les middlewares et les plugins de l'hôte.</label>
- <label><input type="checkbox"> Choisissez le runtime et l'adaptateur pour cette tranche. Gardez le stockage existant et les contrats amont accessibles aux deux déploiements pendant la bascule.</label> [Mettre en place un projet chō](/fr/guide/getting-started) · [Choisir un adaptateur HTTP](/fr/adapters/)

## Porter une recherche sans changer l'appelant {#port-a-lookup-without-changing-the-caller}

L'endpoint NestJS existant renvoie `{"id":"42","shelf":"B2"}` pour `GET /books/42`. Pour un identifiant inconnu, il renvoie HTTP 404 avec `{"error":"Unknown book"}`. Les deux réponses font partie du contrat avec le client.

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

Dans chō, la route déclare ses lecteurs d'arguments sur la méthode. Le contrôleur déclare ses dépendances dans l'ordre du constructeur. Cela fonctionne avec les décorateurs TypeScript standard et donne à l'injecteur les véritables clés de recherche au démarrage. La méthode du catalogue, elle, ne change pas. [Contrôleurs NestJS](https://docs.nestjs.com/controllers) · [Configurer les décorateurs](/fr/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Lisez les déclarations modifiées dans l'ordre où une recherche les utilise.

1. `providers: [Catalog]` enregistre la classe du catalogue. Le contrôleur déclare `dependencies: [Catalog]` pour que l'injecteur passe l'instance du catalogue à son constructeur. TypeScript efface le type du paramètre à l'exécution.
2. `route: "books"` et `@Get(":id")` conservent le chemin public. `@Args(Param("id"))` déplace le lecteur de paramètre sur la méthode. S'il y a plusieurs lecteurs, listez-les dans l'ordre des paramètres.
3. `shelf(id)` reste dans le service métier. Renvoyer un objet depuis `find` produit la réponse JSON de succès. Le `Response.json` explicite fournit à la fois le corps et le statut d'échec hérités.
4. `createApp` exporte une fabrique pour que le lanceur et une vérification locale du contrat puissent chacun créer et fermer leur propre instance.

`ChoWeb.create` prépare une application dotée d'un gestionnaire Fetch. Passez directement une `Request` à `app.handler`, passez l'application à `serve` dans un processus serveur, ou exportez le gestionnaire comme point d'entrée fetch d'un Worker. Si l'ancien bootstrap définit un préfixe global, fournissez `{ prefix: "api" }` à la création. Pour les endpoints d'écriture, définissez explicitement un `201` requis avec `Response.json(value, { status: 201 })`. Le statut POST par défaut de Nest et le résultat JSON ordinaire de chō diffèrent. [Définir le statut, le corps et les en-têtes de la réponse](/fr/web/responses) · [Exécuter chō sur votre plateforme](/fr/guide/runtimes)

## Déplacer les liaisons de dépendances et les durées de vie {#move-dependency-bindings-and-lifetimes}

Les deux frameworks organisent les fonctionnalités en modules, avec des imports, des fournisseurs et des exports. Reprenez le module qui **possède** un service et exportez son jeton vers les modules qui le consomment. chō utilise comme clé de recherche une classe ou un jeton explicitement partagé. Importez le même objet jeton des deux côtés. [Modules NestJS](https://docs.nestjs.com/modules) · [Partager des fournisseurs entre modules](/fr/di/modules)

| Liaison NestJS existante | Déclaration chō |
| --- | --- |
| Fournisseur de classe | Listez la classe dans `providers`. Déclarez les entrées de son constructeur avec `@Injectable([A, B])` |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| `useFactory` avec `inject: [Config]` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | Enregistrez `Client`, puis créez un alias avec `provider({ provide: T, deps: [Client], factory: client => client })` |
| `useClass: Client` | Construisez l'implémentation dans la fabrique du jeton, en déclarant ses entrées dans `deps`. Utilisez un alias quand les deux jetons doivent se résoudre vers la même instance |
| Module dynamique comme `forRoot(options)` | Liez le jeton des réglages avec `configure(Module, { providers: [...] })` et importez la constante de module renvoyée |
| `exports: [SharedModule]`, qui réexporte un module importé entier | Non pris en charge : le démarrage échoue avec `CHO_CORE_INVALID_EXPORT`. Listez plutôt les jetons, comme dans `exports: [Catalog]`. Un module peut réexporter n'importe quel jeton qu'il importe |
| Un jeton sous forme de chaîne, `@Inject("CONFIG")` | Une chaîne n'est pas un jeton. Créez-en un avec `token<Config>("config")`, exportez-le et importez cet objet des deux côtés |
| `@Optional()` | Toute dépendance est obligatoire. Fournissez plutôt une valeur par défaut pour le jeton |
| Module `@Global()` | Pas de portée globale. Importez le module partout où ses exports sont injectés |

Chaque injecteur chō met en cache un résultat par déclaration de fournisseur. Déplacez les données Nest de portée requête, comme l'utilisateur courant, dans le `ctx.state` de l'invocation et passez-les à la méthode du service. Pour obtenir un nouvel objet à chaque opération, injectez une fonction fabrique et appelez-la à cette frontière. Laissez les pools et les clients partagés sous la responsabilité de l'injecteur. [Fournisseurs personnalisés NestJS](https://docs.nestjs.com/fundamentals/custom-providers) · [Fournir une valeur, une classe, un alias ou une fabrique](/fr/di/recipes/bindings) · [Partager une instance ou en créer une par opération](/fr/di/recipes/lifetimes) · [Configurer un module de bibliothèque pour une application](/fr/di/configured-modules)

### Porter la configuration et les hooks de démarrage {#port-configuration-and-startup-hooks}

Pour un `ConfigService` Nest résolu dans une fabrique de base de données, introduisez un jeton de réglages dans le module qui possède la connexion. Lisez et validez l'environnement dans la fabrique des réglages. Listez ce jeton dans les `deps` du fournisseur de connexion. Sa fabrique asynchrone peut attendre la connexion avant de la renvoyer. Les consommateurs reçoivent alors une connexion prête. Pour une bibliothèque configurée par plusieurs appelants, créez le module configuré une seule fois et importez cette même constante de module partout où l'instance doit être partagée. [Lire la configuration sur tous les runtimes](/fr/guide/environment) · [Configurer un module de bibliothèque pour une application](/fr/di/configured-modules)

Déplacez le travail de `onModuleInit` ou de `onApplicationBootstrap` vers la frontière dont il dépend. L'acquisition d'une ressource a sa place dans la fabrique du fournisseur qui la possède. Une tâche qui a besoin de toute l'application initialisée a sa place dans le lanceur, après la création. Un consommateur de messages est prêt une fois que son `start()` est résolu. Pour une ressource possédée par l'injecteur, implémentez la libération sur la valeur renvoyée par la fabrique. Si c'est le lanceur qui possède la ressource, fermez-la à cet endroit. [Événements de cycle de vie Nest](https://docs.nestjs.com/fundamentals/lifecycle-events) · [Initialisation et libération des dépendances](/fr/di/lifecycle)

- <label><input type="checkbox"> Donnez aux valeurs d'interface et de configuration des objets jetons stables et partagés. Vérifiez l'ordre des `deps` et des dépendances du constructeur.</label>
- <label><input type="checkbox"> Remplacez la visibilité implicite ou globale des fournisseurs par des imports et des exports explicites. Si deux modules dépendent l'un de l'autre, extrayez la dépendance commune dans un troisième module qui a un seul propriétaire.</label>
- <label><input type="checkbox"> Déplacez les champs de portée requête dans le contexte ou dans des arguments explicites. Conservez tout comportement transitoire voulu avec une fabrique qui crée une nouvelle valeur au point d'appel.</label> [Portées d'injection Nest](https://docs.nestjs.com/fundamentals/injection-scopes) · [Partager une instance ou en créer une par opération](/fr/di/recipes/lifetimes)
- <label><input type="checkbox"> Identifiez qui vide les entrées en cours et qui libère chaque pool, client ou tâche d'arrière-plan en cas d'échec au démarrage et à l'arrêt.</label>

## Traduire le pipeline de requête par comportement {#translate-the-request-pipeline-by-behavior}

| Fonctionnalité NestJS dans la route existante | Où va ce comportement dans chō |
| --- | --- |
| `@Body()`, `@Query()`, `@Param()` | Placez les lecteurs dans `@Args(...)`, dans l'ordre des paramètres de la méthode. Pour l'entrée Fetch brute, lisez `ctx.req` |
| DTO avec pipe de validation ou de transformation | Placez un schéma sur un lecteur et appliquez `@Middlewares(validate())`. Le gestionnaire reçoit la sortie du schéma. Encodez dans le schéma les règles de liste blanche, de conversion et de champs inconnus |
| Guard | Un middleware peut inspecter la requête et renvoyer une réponse `401` ou `403` avant d'appeler `next()`. Placez l'identité authentifiée dans l'état de la requête |
| Intercepteur | Attendez `next()` dans un middleware pour observer la durée, les en-têtes ou la réponse en aval. Produisez une représentation publique particulière dans le gestionnaire au moment de renvoyer le JSON |
| Filtre d'exceptions | Appliquez `@Catch` dans la portée concernée ou définissez `onError` sur l'application. Renvoyez le statut, les en-têtes et le corps que vos clients attendent |
| Extensions de la requête ou de la réponse Express/Fastify | Utilisez les API Fetch pour des gestionnaires portables. Choisissez un adaptateur précis et lisez `ctx.native` là où la fonctionnalité dépend d'un plugin natif |

Par exemple, remplacez un pipe numérique de query par un schéma sur `Query("page", schema)`. Décidez ce que signifie un champ absent, si `"02"` est valide, et quel corps d'erreur reçoivent les appelants. La réponse de validation par défaut de chō inclut la source de l'argument et des problèmes normalisés. Utilisez `onInvalid` pour conserver une enveloppe de réponse existante. [Valider et transformer les entrées](/fr/web/validation) · [Exécuter un middleware autour d'une route](/fr/web/middlewares) · [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling)

### Faire passer un échec de validation par le nouveau pipeline {#carry-a-validation-failure-through-the-new-pipeline}

Dans cet exemple, le pipe NestJS accepte des nombres d'exemplaires entiers positifs et rejette une entrée invalide avec HTTP 422 et un corps JSON fixe. Cet endpoint chō conserve ce comportement ainsi que le statut de création 201. Ajoutez le contrôleur à la liste `controllers` du module qui possède la fonctionnalité.

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` sélectionne la propriété `copies` du corps JSON. `validate()` applique le parseur avant d'appeler `receive`. Une chaîne comme `"2"` échoue à la vérification numérique. La réponse de `onInvalid` conserve l'enveloppe d'erreur héritée. Pour `{"copies":2}`, la méthode reçoit le nombre et définit explicitement le statut de succès. Un `POST /shipments` avec le corps `{"copies":2}` répond `201 {"accepted":2}`, et avec `{"copies":"2"}` il répond `422 {"error":"Invalid copies"}`. Si l'ancien DTO rejetait aussi les propriétés inconnues, attachez le validateur à `Body(schema)` pour qu'il voie l'objet entier. [Valider et transformer les entrées](/fr/web/validation)

- <label><input type="checkbox"> Reproduisez l'ordre de l'authentification, de l'autorisation et de l'analyse de l'entrée. Vérifiez quelle réponse l'emporte quand une requête est à la fois non autorisée et mal formée.</label>
- <label><input type="checkbox"> Passez en revue, pour chaque route, la sérialisation automatique, les redirections, les cookies, les codes de statut et les en-têtes. Définissez-les explicitement partout où les anciens clients en dépendent.</label>
- <label><input type="checkbox"> Placez au niveau du routeur les middlewares nécessaires aux requêtes sans correspondance et au preflight. Un module racine qui ne fait qu'importer des fonctionnalités n'enveloppe pas leurs routes.</label> [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)

## Déplacer l'hôte et le transport en dernier {#move-the-host-and-transport-last}

Une application HTTP Nest démarre généralement avec `NestFactory` sur Node.js. chō propose des points d'entrée Web, Command et Message avec un modèle commun de modules et d'injection de dépendances. Ses quatre runtimes officiels sont Node.js, Deno, Bun et Cloudflare Workers. Choisissez un hôte compatible pour chaque point d'entrée. Fastify utilise Node.js, tandis que le routeur intégré et le routeur Hono, fondés sur Fetch, servent aussi les Workers. À l'arrêt, laissez l'écoute se vider, puis fermez l'application chō pour que son injecteur puisse libérer les ressources qu'il a initialisées. [Choisir un adaptateur HTTP](/fr/adapters/) · [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown)

Pour un gestionnaire d'événements Nest, portez d'abord le travail métier et déclarez le nouvel abonnement avec `@Subscribe`. Pour le requête/réplique, définissez un contrat partagé et choisissez un transport qui prend en charge les répliques, comme Core NATS. Conservez le subject réel du producteur, son encodage, ses en-têtes, sa politique d'acquittement et ses attentes en matière de nouvelles tentatives. Un contrat typé chō utilise JSON et n'implique aucune compatibilité avec une enveloppe de transport Nest existante. Kafka cible Node.js, avec une compatibilité testée contre un broker sur Deno et Bun. [Partager un contrat de message entre services](/fr/message/contracts) · [NATS](/fr/message/nats) · [Kafka](/fr/message/kafka)

### Traduire les patterns de microservices Nest {#translate-nest-microservice-patterns}

| Frontière existante | Équivalent chō | Décision de compatibilité |
| --- | --- | --- |
| `@EventPattern` et `ClientProxy.emit` | `@Subscribe` et un émetteur | Choisissez un topic littéral. Si le pattern Nest était un objet, définissez comment les producteurs existants l'adressent. Conservez l'identifiant de l'événement, la clé et le format de la charge utile |
| `@MessagePattern` et `ClientProxy.send` | Un `contract` partagé, `@Subscribe(contract)` et `client.request` sur Core NATS | Convenez d'une réplique JSON unique et de codes d'erreur publics. Si l'ancien gestionnaire diffusait plusieurs valeurs d'Observable, gardez l'ancien endpoint jusqu'à ce que les appelants adoptent un autre protocole |
| Contexte natif ou sérialiseur personnalisé | Lisez `ctx.native` dans une frontière propre à l'adaptateur, ou traduisez avec un adaptateur personnalisé | Capturez une ancienne requête et une ancienne réplique réelles. Faites correspondre explicitement les en-têtes, la charge utile, la corrélation et le statut |
| Requête/réplique Kafka ou transport sans adaptateur chō fourni | Gardez une passerelle, [écrivez un adaptateur](/fr/message/adapters) ou déplacez l'appelant et le service ensemble | L'émetteur Kafka de chō publie des événements. Un service qui a besoin d'une réponse directe peut utiliser Core NATS |

Nest associe la publication d'événements et le requête/réponse à des API client différentes. Un gestionnaire d'événements chō peut renvoyer une valeur même sur un transport qui l'ignore. Rendez explicite l'attente de l'appelant avant de porter l'un ou l'autre côté. [Microservices Nest](https://docs.nestjs.com/microservices/basics) · [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports)

- <label><input type="checkbox"> Définissez le topic et le préfixe de déploiement des deux côtés. Pour un abonnement à un contrat, activez `validate()` là où le schéma de la requête doit s'exécuter.</label>
- <label><input type="checkbox"> Choisissez le groupe ou le nom durable, la position de relecture, la concurrence et la destination des nouvelles tentatives. Réutiliser un groupe peut répartir le travail entre les anciens et les nouveaux consommateurs. Un nouveau groupe peut répéter les effets de bord de l'historique conservé.</label>
- <label><input type="checkbox"> Faites fonctionner un ancien producteur avec le nouveau consommateur et, pour les requêtes, l'ancien appelant avec une réplique réussie et une réplique en échec. Incluez les cas d'absence de répondeur, de délai dépassé, de doublon et de nouvelle livraison là où le transport les prend en charge.</label>
- <label><input type="checkbox"> Attribuez un seul responsable à chaque effet de bord pendant la bascule. Pour une application hybride HTTP et messages, partagez l'injecteur avec `ChoMessage.from(web.injector)` et laissez le consommateur se vider avant de fermer l'application web qui le possède.</label> [Partager un magasin entre HTTP et les messages](/fr/message/with-web)

### Déplacer les tâches planifiées, les jobs CLI et la documentation générée {#move-scheduled-work-cli-jobs-and-generated-documentation}

Pour une application qui utilisait un contexte autonome Nest pour du traitement par lots, placez l'analyse des arguments et le code de sortie dans un contrôleur de commande chō. Gardez son service métier appelable depuis HTTP ou les messages. Enregistrez les minuteurs, le cron ou les consommateurs de file auprès de leur véritable planificateur et confiez l'arrêt au propriétaire de cette ressource. Pour des clients Swagger existants, comparez les chemins OpenAPI, les identifiants d'opération, les schémas de requête et les schémas de réponse avant de publier le document de remplacement. Utilisez AsyncAPI pour les contrats côté messages. [Comment s'exécute une commande](/fr/command/) · [Publier un document OpenAPI](/fr/web/openapi) · [Publier la documentation AsyncAPI des consommateurs de messages](/fr/message/asyncapi)

## Basculer une route à la fois {#hand-off-one-route-at-a-time}

Pour l'exemple du catalogue, comparez le statut, le type de contenu et le corps JSON pour `/books/42` et pour un identifiant introuvable. Incluez une requête non autorisée et une entrée invalide si la route d'origine les traite. Pour les écritures, comparez aussi les effets de bord et les en-têtes comme `Location`. Dirigez le trafic vers la fonctionnalité migrée une fois que son comportement observable correspond, puis déplacez la fonctionnalité suivante qui importe le catalogue. [Tester une application HTTP en mémoire](/fr/web/testing)

Enregistrez la recherche chō ci-dessus sous le nom `library.ts`, dans un projet où `@chojs/web` est installé, et ce script à côté sous le nom `check.ts`. Il vérifie le résultat public sans ouvrir de port. Les deux mêmes attentes peuvent s'appliquer aux réponses de l'endpoint Nest en cours d'exécution.

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

Le script n'affiche rien et se termine avec le statut 0 quand les deux lignes correspondent. Une différence le termine avec une `AssertionError` qui montre la valeur attendue et la valeur réelle. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

Chaque ligne vérifie une partie du contrat HTTP existant. Passer une requête Fetch exerce le routage et la sérialisation. Vérifier le statut avant d'analyser le corps distingue un livre introuvable d'une charge utile d'erreur JSON renvoyée avec succès. La fermeture dans `finally` libère aussi les ressources initialisées quand une vérification échoue.

### Liste de contrôle de la bascule {#cutover-checklist}

- <label><input type="checkbox"> Remplacez les substitutions du module de test Nest par `overrides` dans le `create` de l'application chō concernée. Comparez les sorties publiques et les écritures pour les mêmes jeux de données.</label>
- <label><input type="checkbox"> Faites passer la tranche par sa véritable écoute ou son véritable broker. Confirmez l'état prêt, l'arrêt propre et le comportement d'une requête ou d'une livraison en cours.</label>
- <label><input type="checkbox"> Basculez délibérément la route ou le consommateur choisi. Comparez les codes de réponse, la latence, le nombre de nouvelles tentatives et les résultats stockés avec la référence capturée avant le portage.</label>
- <label><input type="checkbox"> Gardez la route ou le worker Nest disponible pour un retour arrière. Pour un consommateur, laissez le worker actif se vider avant de rétablir l'ancien et utilisez un point de reprise et un format de charge utile compatibles.</label>
- <label><input type="checkbox"> Ne supprimez l'ancien enregistrement, les hooks globaux et les paquets Nest inutilisés qu'une fois que tous les appelants ont migré et que la fenêtre de retour arrière est fermée. Conservez les réglages de métadonnées des décorateurs tant que du code Nest restant en dépend.</label>
