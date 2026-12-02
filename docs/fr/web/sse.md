---
description: "Déclarez un flux d'événements envoyés par le serveur avec @Sse, refusez avant son début, maintenez-le ouvert et testez-le en mémoire et avec curl."
---

# Envoyer des événements depuis le serveur

Utilisez [`@Sse`](/api/web#symbol-Sse) lorsqu'un client doit recevoir plusieurs événements dans une seule réponse HTTP. Un générateur asynchrone est un producteur commode. Chaque `yield` écrit un événement, et la fin de l'itérateur termine la réponse.

Cette page utilise trois fichiers qui lui sont propres, `sse.ts`, `sse-main.ts` et `sse_test.ts`. Ils n'ont besoin que d'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et ne modifient ni son `app.ts` ni son `main.ts`.

## Déclarer trois flux {#declare-three-streams}

Enregistrez ce code sous `sse.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Header, Module, Param, Sse,
} from "@chojs/web";

const imports = new Set(["7"]);

@Controller({ route: "imports" })
class Imports {
  // A finite stream: every yield is one event.
  @Sse("progress")
  async *progress() {
    yield { event: "progress", id: "1", data: { rows: 25 } };
    yield { event: "complete", id: "2", data: { rows: 50 } };
  }

  // A plain method can refuse before the stream starts.
  @Sse(":id/events")
  @Args(Param("id"), Header("last-event-id"))
  events(id: string, last: string | undefined) {
    if (!imports.has(id)) return new Response("No such import", { status: 404 });
    if (last === "2") return new Response(null, { status: 204 }); // nothing more: stop reconnecting
    return this.progress();
  }

  // A stream that answers a POST, stays open and keeps the connection alive.
  @Sse("watch", { method: "POST", keepAlive: 1000 })
  @Args(Body<{ shelf: string }>())
  async *watch(body: { shelf: string }, ctx: ChoWebContext) {
    try {
      yield { event: "watching", data: body.shelf };
      await new Promise((resolve) => ctx.req.signal.addEventListener("abort", resolve));
    } finally {
      console.log("stopped watching", body.shelf);
    }
  }
}

@Module({ controllers: [Imports] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Enregistrez ce point d'entrée à côté, sous `sse-main.ts`, et démarrez-le.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./sse.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env sse-main.ts
```

```sh [Node.js]
npx tsx sse-main.ts
```

```sh [Bun]
bun run sse-main.ts
```

:::

## Observer le flux d'événements {#observe-the-event-stream}

Dans un second terminal, demandez le flux fini. Le flag `-N` désactive la mise en tampon de la sortie de curl.

```console
$ curl -iN http://127.0.0.1:3000/imports/progress
HTTP/1.1 200 OK
content-type: text/event-stream
cache-control: no-cache, no-transform
x-accel-buffering: no

event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

Le runtime ajoute ses propres lignes, comme `date` et `transfer-encoding`. chō définit trois en-têtes sur chaque flux d'événements :

| En-tête | Valeur | Pourquoi |
| --- | --- | --- |
| `content-type` | `text/event-stream` | Ce qu'attend `EventSource` |
| `cache-control` | `no-cache, no-transform` | Rien sur le trajet ne conserve ni ne réécrit les événements |
| `x-accel-buffering` | `no` | nginx, en tant que proxy inverse, transmet chaque événement aussitôt au lieu d'accumuler la réponse. Tout le reste ignore cet en-tête |

Un navigateur s'abonne aux événements nommés :

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**`EventSource` se reconnecte après une fin normale.** Lorsque l'itérateur se termine, la réponse prend fin, et le navigateur rouvre le flux. Pour l'arrêter, le client appelle `source.close()`, comme ci-dessus, ou le serveur répond à la requête suivante avec le statut `204`, comme le fait `events` dans l'exemple une fois que le client signale le dernier événement :

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## Choisir les champs de l'événement {#choose-the-event-fields}

| Champ | Signification sur le réseau |
| --- | --- |
| `data` | Obligatoire. Les chaînes sont écrites telles quelles et les autres valeurs sont encodées en JSON |
| `event` | Nomme l'événement du navigateur. Sans lui, le navigateur déclenche `message` |
| `id` | Identifiant du dernier événement. Un client qui se reconnecte le renvoie dans `Last-Event-ID` |
| `retry` | Délai de reconnexion du client, en millisecondes |

Produire une simple chaîne avec `yield` est un raccourci pour un événement qui n'a que `data`. Pour prendre en charge la reprise, lisez `Header("last-event-id")` et reprenez à la position correspondante dans votre propre source de données. Toute autre valeur produite coupe le flux avec `CHO_WEB_INVALID_EVENT`.

## Refuser avant le début du flux {#refuse-before-the-stream-starts}

Tout ce qui s'exécute avant le gestionnaire fonctionne comme pour n'importe quelle route : les middlewares, `@Args` et [`validate()`](/fr/web/validation) répondent `401` ou `400` à une requête qu'ils refusent.

Le corps d'une méthode `async *` est différent. Il démarre à l'itération, après que chō a envoyé le `200`, et ne peut donc pas répondre avec un autre statut. Un gestionnaire qui doit pouvoir refuser est une méthode ordinaire décorée avec `@Sse` qui renvoie soit une `Response`, soit un itérable asynchrone, comme le fait `events` :

```console
$ curl -i http://127.0.0.1:3000/imports/9/events
HTTP/1.1 404 Not Found
Content-Type: text/plain;charset=UTF-8

No such import
$ curl -N http://127.0.0.1:3000/imports/7/events
event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

Un échec pendant l'itération met fin au flux. Aucun `@Catch` ni aucun `onError` n'est appelé, car la réponse a déjà commencé : interceptez l'erreur dans le générateur pour la journaliser, ou pour produire avec `yield` un événement qui en informe le client. chō signale le flux coupé au contexte de débogage `cho:web`. [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling)

## Gérer les connexions de longue durée {#handle-long-lived-connections}

`@Sse(route, options)` accepte deux options :

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `method` | `"GET"` | La méthode HTTP : `GET`, `POST`, `PUT`, `PATCH` ou `DELETE`. `EventSource` n'envoie que des `GET` ; un flux qui répond à une requête avec un corps se lit avec `fetch` |
| `keepAlive` | aucune | Envoie une ligne de commentaire lorsque ce nombre de millisecondes s'écoule sans aucun envoi, afin qu'un proxy ne ferme pas une connexion inactive. Les clients l'ignorent |

`watch`, dans l'exemple, utilise les deux. Il lit un corps JSON, envoie un événement, puis attend que le client s'en aille. Arrêtez curl avec Ctrl+C après quelques secondes :

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

Chaque ligne `:` est un commentaire de maintien de connexion, un par seconde ici ; `15000` est une valeur courante en production. Lorsque curl s'arrête, le terminal du serveur affiche :

```text
stopped watching B7
```

Lorsque le client se déconnecte, chō met fin à l'itération, de sorte que le `finally` du générateur s'exécute, et le serveur interrompt `ctx.req.signal`. Une méthode `async *` en attente ne se termine que lorsque ce qu'elle attend est résolu ; reliez donc les longues attentes au signal, comme le fait `watch`, et libérez les abonnements dans `finally`. Sur Deno, la première lecture de `request.signal` fait afficher au runtime un avis ponctuel sur son ancien comportement d'interruption ; il vient de Deno, ce n'est pas une erreur.

Deux autres faits à propos d'un flux ouvert :

- **Un middleware voit la réponse à l'ouverture du flux, pas à sa fin.** Après `await next()`, il peut ajouter des en-têtes, et ce qu'il mesure est le délai jusqu'au premier octet. Il ne doit pas lire le corps, ce qui reviendrait à attendre la fin du flux. Les middlewares `etag` et `compress` de `@chojs/vendor-cho` transmettent un flux d'événements tel quel.
- **Un flux ouvert est une requête en cours.** `server.close()` l'attend, indéfiniment lorsque le flux n'a pas de fin. Donnez un `closeTimeout` à `serve`. [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown)

Pour les flux d'octets bruts, consultez [Diffuser une réponse à mesure que les enregistrements sont disponibles](/fr/recipes/streaming).

## Tester des événements un par un {#test-individual-events}

Comme le flux `progress` se termine, un test peut lire son corps en entier. Pour un flux qui reste ouvert, ne lisez que les événements testés, puis annulez le lecteur ; `response.text()` sur un tel flux attendrait indéfiniment. Enregistrez ce code sous `sse_test.ts`, à côté de `sse.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./sse.ts";

test("the import stream sends two events and ends", async () => {
  const app = await createApp();
  try {
    const response = await app.handler(new Request("http://library/imports/progress"));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
    const frames = (await response.text()).trimEnd().split("\n\n");
    assert.equal(frames.length, 2);
    assert.ok(frames[0]?.includes("event: progress\n"));
    assert.ok(frames[1]?.includes('data: {"rows":50}'));
  } finally {
    await app.close();
  }
});

test("an open stream is read one event at a time", async () => {
  const app = await createApp();
  const client = new AbortController();
  const response = await app.handler(new Request("http://library/imports/watch", {
    method: "POST",
    body: JSON.stringify({ shelf: "B7" }),
    signal: client.signal,
  }));
  const reader = response.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.equal(new TextDecoder().decode(value), "event: watching\ndata: B7\n\n");
  } finally {
    client.abort(); // the client goes away: the handler's wait ends
    await reader.cancel();
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test sse_test.ts
```

```sh [Node.js]
npx tsx --test sse_test.ts
```

```sh [Bun]
bun test sse_test.ts
```

:::

Chaque lanceur de tests signale deux tests réussis, et affiche la ligne `stopped watching B7` du gestionnaire. Sur Deno :

```text
running 2 tests from ./sse_test.ts
the import stream sends two events and ends ... ok (11ms)
an open stream is read one event at a time ...
------- output -------
stopped watching B7
----- output end -----
an open stream is read one event at a time ... ok (1ms)

ok | 2 passed | 0 failed (13ms)
```

En mémoire, rien n'interrompt le signal de la requête ; le second test passe donc son propre `AbortSignal` et l'interrompt, comme le fait un serveur lorsqu'un client se déconnecte. Avec Fastify, testez un flux ouvert sur son écouteur natif : `app.handler` passe par l'injection de Fastify, qui collecte toute la réponse. [Servir des routes chō avec Fastify](/fr/adapters/fastify)
