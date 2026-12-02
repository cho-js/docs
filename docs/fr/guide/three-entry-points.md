---
description: "Un même service de catalogue appelé depuis une route HTTP, une action en ligne de commande et un abonnement, en mémoire sur Deno, Node.js ou Bun."
---

# Exposer un même catalogue par HTTP, une CLI et des messages

Dans cet exemple, les contrôleurs HTTP, de commande et de messages appellent tous `Catalog.shelf(id)`. Chacun lit l'identifiant dans son propre format d'entrée et traduit le résultat en réponse HTTP, en code de sortie de CLI ou en réplique de message. Les trois exemples s'exécutent en mémoire.

## Donner un module au catalogue {#give-the-catalog-a-module}

Commencez dans un répertoire de projet : [Mettre en place un projet chō](/fr/guide/getting-started) en crée un pour chaque runtime. Cette page utilise les trois paquets d'application.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
deno add jsr:@chojs/command
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web
npx jsr add @chojs/command
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web
bunx jsr add @chojs/command
bunx jsr add @chojs/message
```

:::

Enregistrez ce code partagé sous le nom `catalog.ts`.

```ts
import { Injectable, Module } from "@chojs/web";

@Injectable()
export class Catalog {
  private readonly shelves = new Map([["42", "B2"]]);

  shelf(id: string) {
    return this.shelves.get(id);
  }
}

@Module({ providers: [Catalog], exports: [Catalog] })
export class CatalogModule {}
```

`@Injectable()` déclare un catalogue sans dépendances de constructeur. L'enregistrer et l'exporter sous le même jeton de classe permet à chaque module qui l'importe de demander un catalogue dans son propre contrôleur. La recherche renvoie soit une étagère, soit `undefined`, de sorte que chaque contrôleur peut exprimer un livre introuvable dans le vocabulaire de son appelant.

Chaque paquet d'application exporte `Injectable` et `Module`, et un module déclaré avec l'un d'eux peut être importé par une application d'un autre type. Ici, le fichier les importe depuis `@chojs/web` ; `@chojs/command` ou `@chojs/message` conviendraient tout autant. Une application n'installe pas `@chojs/core`, le paquet interne sur lequel ils sont construits.

Chaque racine ci-dessous importe le module et déclare son propre contrôleur. Vous pouvez les déployer indépendamment. Chaque application créée de cette façon possède ses instances. Pour partager un état modifiable entre plusieurs processus, utilisez un stockage externe. Pour deux points d'entrée dans un seul processus, consultez [Partager un magasin entre HTTP et les messages](/fr/message/with-web).

## Renvoyer une ressource à un navigateur {#return-a-resource-to-a-browser}

Enregistrez sous le nom `http.ts`. Un identifiant introuvable est ici une affaire HTTP. Le catalogue n'a pas à construire d'erreur HTTP.

```ts
import { Args, ChoWeb, Controller, Get, HttpError, Module, Param } from "@chojs/web";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new HttpError(404, "Unknown book");
    return { id, shelf };
  }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
class HttpRoot {}

const web = await ChoWeb.create(HttpRoot);
try {
  for (const id of ["42", "99"]) {
    const response = await web.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await web.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env http.ts
```

```sh [Node.js]
npx tsx http.ts
```

```sh [Bun]
bun run http.ts
```

:::

```text
200 {"id":"42","shelf":"B2"}
404 {"error":"Unknown book"}
```

Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

`@Args(Param("id"))` extrait l'identifiant de l'URL. `catalog.shelf(id)` effectue la recherche partagée. Lever une `HttpError` donne un statut HTTP à un résultat introuvable, tandis qu'un objet renvoyé avec succès devient une réponse JSON.

Pour exposer le même gestionnaire sur un socket ou un événement Fetch, poursuivez avec [Exécuter chō sur votre plateforme](/fr/guide/runtimes).

## Rapporter un résultat au shell {#report-a-result-to-the-shell}

Enregistrez sous le nom `cli.ts`. L'appelant a besoin d'une ligne de texte et d'un code de sortie. Utilisez un flag nommé de type chaîne pour conserver à l'identique des identifiants comme `0042`.

```ts
import { Action, ChoCommand, type ChoCommandContext, Controller, Module } from "@chojs/command";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ dependencies: [Catalog] })
class Desk {
  constructor(readonly catalog: Catalog) {}

  @Action("locate", { string: ["id"], describe: { id: "Book identifier" } })
  locate({ args }: ChoCommandContext) {
    const shelf = typeof args.id === "string" ? this.catalog.shelf(args.id) : undefined;
    if (shelf === undefined) {
      console.error("Unknown book");
      return 1;
    }
    console.log(shelf);
    return 0;
  }
}

@Module({ imports: [CatalogModule], controllers: [Desk] })
class CommandRoot {}

const cli = ChoCommand.create(CommandRoot, { name: "library" });
try {
  console.log(await cli.run(["locate", "--id", "42"]));
} finally {
  await cli.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env cli.ts
```

```sh [Node.js]
npx tsx cli.ts
```

```sh [Bun]
bun run cli.ts
```

:::

```text
B2
0
```

`string: ["id"]` indique au parseur comment lire le flag. L'action passe sa valeur de type chaîne à la même recherche. En cas de succès, l'action affiche l'étagère et renvoie `0`, que `run` restitue et que la dernière ligne affiche. Une étagère introuvable écrit un diagnostic sur stderr et renvoie le statut `1` : avec `"99"` à la place de `"42"`, la sortie est `Unknown book`, puis `1`.

Passez `["locate", "--help"]` pour voir l'interface construite à partir de la déclaration :

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

Pour un exécutable distribué, le lanceur passe les arguments du processus à `run` et transmet le code de sortie. [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start)

## Répondre à un autre service {#answer-another-service}

Enregistrez sous le nom `subscriber.ts`. Placez le topic et les types de requête et de réplique dans un contrat que le service appelant peut lui aussi importer. Un livre introuvable est une erreur métier que le demandeur peut identifier par son code.

```ts
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Module, ReplyError, Subscribe,
} from "@chojs/message";
import { Catalog, CatalogModule } from "./catalog.ts";

const Locate = contract<string, string>({ topic: "books.locate" });

@Controller({ dependencies: [Catalog] })
class Lookups {
  constructor(readonly catalog: Catalog) {}

  @Subscribe(Locate)
  locate(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new ReplyError(404, "Unknown book");
    return shelf;
  }
}

@Module({ imports: [CatalogModule], controllers: [Lookups] })
class MessageRoot {}

const messages = await ChoMessage.create(MessageRoot);
try {
  const client = new ChoMessageClient(localSender(messages));
  console.log(await client.request(Locate, "42"));
} finally {
  await messages.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env subscriber.ts
```

```sh [Node.js]
npx tsx subscriber.ts
```

```sh [Bun]
bun run subscriber.ts
```

:::

Il affiche `B2`.

`@Subscribe(Locate)` lie la méthode au topic partagé et fournit la chaîne JSON décodée. La méthode renvoie une étagère pour une requête réussie ou lève une `ReplyError` publique. Le client local effectue les mêmes conversions JSON que celles qu'utilise l'appelant typé sur NATS. Avec `"99"` dans la requête, `client.request` est rejeté avec cette `ReplyError`. Rien ne l'intercepte ici, donc le runtime signale `ReplyError: Unknown book` et une trace de pile.

Quand l'appelant devient un processus séparé, utilisez un [émetteur NATS](/fr/message/nats). Pour un événement sans réplique, définissez un contrat d'événement et publiez-le par [Kafka](/fr/message/kafka) ou [JetStream](/fr/message/jetstream). Pour accepter des charges utiles non fiables, ajoutez des validateurs d'exécution au [contrat partagé](/fr/message/contracts).
