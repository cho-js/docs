---
description: "Renvoyez du JSON délimité par des sauts de ligne depuis une route chō sous forme de ReadableStream : le client lit chaque enregistrement dès qu'il est produit."
---

# Diffuser une réponse à mesure que les enregistrements sont disponibles

Utilisez du JSON délimité par des sauts de ligne quand un client peut traiter chaque enregistrement indépendamment. Renvoyez une `Response` dont le corps est un `ReadableStream<Uint8Array>`. Chaque appel à `pull` ci-dessous lit un enregistrement, de sorte que le producteur n'a pas à construire un grand tableau JSON.

## Encoder une source de données asynchrone {#encode-an-async-data-source}

L'exemple est un fichier complet, avec son propre module et son propre écouteur. Il ne demande qu'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le fichier `app.ts` de ce projet. Enregistrez-le sous le nom `streaming.ts`.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

function asNdjson(records: AsyncIterable<unknown>): Response {
  const iterator = records[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const row = await iterator.next();
        if (row.done) controller.close();
        else controller.enqueue(encoder.encode(JSON.stringify(row.value) + "\n"));
      } catch (error) {
        controller.error(error);
        await iterator.return?.();
      }
    },
    async cancel() { await iterator.return?.(); },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8" },
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
class Exports {
  @Get("export")
  export() {
    async function* books() {
      try {
        yield { id: "41", title: "The Iliad" };
        await pause(2000); // stands for a slow source
        yield { id: "42", title: "The Odyssey" };
      } finally {
        console.log("source released"); // also when the client leaves early
      }
    }
    return asNdjson(books());
  }
}

@Module({ controllers: [Exports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

`asNdjson` transforme n'importe quel `AsyncIterable` en réponse. `pull` demande à la source un enregistrement à la fois, de sorte qu'un client lent ralentit la source. `cancel` s'exécute quand le client part, et donne à la source l'occasion de libérer ce qu'elle détient.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streaming.ts
```

```sh [Node.js]
npx tsx streaming.ts
```

```sh [Bun]
bun run streaming.ts
```

:::

## Essayez : regarder les enregistrements arriver {#try-it-watch-the-records-arrive}

Dans un second terminal, `-N` fait afficher à `curl` les octets à mesure qu'ils arrivent :

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

La première ligne apparaît aussitôt et la seconde deux secondes plus tard, alors que la requête est encore ouverte. Le terminal du serveur affiche `source released` quand le flux se termine.

Partez maintenant plus tôt : `--max-time 1` ferme la connexion après une seconde.

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

Le serveur affiche de nouveau `source released` environ une seconde plus tard : le flux a été annulé, et le `finally` du générateur s'est exécuté à la fin de son étape en attente.

## Ce dont un client et une source réelle ont besoin {#what-a-client-and-a-real-source-need}

Chaque ligne peut être analysée seule, mais les fragments réseau peuvent couper une ligne ou en contenir plusieurs. Un client garde en tampon les lignes incomplètes entre deux lectures.

Pour un curseur de base de données, passez `ctx.req.signal` aux opérations qui peuvent bloquer, et libérez le curseur dans le `finally` du producteur, comme le fait le générateur ci-dessus. Vérifiez les permissions et acquérez les ressources qui peuvent échouer **avant** de renvoyer la réponse en flux si le client a besoin d'un statut HTTP significatif. Une fois le corps commencé, le statut est envoyé : une erreur du producteur ne peut que mettre fin au flux.

Sur [Fastify](/fr/adapters/fastify), `app.handler` met le corps en tampon. Utilisez l'écouteur natif pour voir les enregistrements arriver un par un.
