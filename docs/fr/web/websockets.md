---
description: "Passez une requête en WebSocket avec @Ws, gérez ses événements avec @WsOpen, @WsMessage et @WsClose, servez-la et testez-la sans connexion."
---

# Ajouter un point de terminaison WebSocket

Utilisez un WebSocket lorsqu'un client doit envoyer des messages et recevoir des événements sur une seule connexion de longue durée. Pour un flux à sens unique qu'un navigateur consomme avec `EventSource`, utilisez les [événements envoyés par le serveur](/fr/web/sse).

Cette page utilise quatre fichiers qui lui sont propres : `rooms.ts`, `rooms-main.ts`, `rooms-client.ts` et `rooms_test.ts`. Ils n'ont besoin que d'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et ne modifient ni son `app.ts` ni son `main.ts`.

## Déclarer un salon et ses événements de connexion {#declare-a-room-and-its-connection-events}

Enregistrez ce code sous `rooms.ts`. La poignée de main sélectionne un salon. Une fois connecté, le client reçoit le nom du salon et peut envoyer des messages texte ou binaires au gestionnaire d'écho.

```ts
import {
  Args, ChoWeb, type ChoWebSocket, Controller, HttpError, Module, Param,
  Ws, WsClose, WsMessage, WsOpen,
} from "@chojs/web";

const rooms = new Set(["catalog", "archive"]);

@Controller({ route: "rooms" })
class Rooms {
  @Ws(":room")
  @Args(Param("room"))
  join(room: string) {
    if (!rooms.has(room)) throw new HttpError(404, "No such room"); // refused: no socket
    return { joined: room }; // the first message on the socket
  }

  @WsOpen()
  opened(socket: ChoWebSocket) { console.log("Joined", socket.ctx.params.room); }

  @WsMessage()
  echo(data: string | Uint8Array) { return data; }

  @WsClose()
  left(code: number, reason: string, socket: ChoWebSocket) {
    console.log("Left", socket.ctx.params.room, code, reason);
  }
}

@Module({ controllers: [Rooms] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

| Décorateur | La méthode | Elle reçoit |
| --- | --- | --- |
| `@Ws(route?)` | Traite la requête qui est mise à niveau, une fois par connexion | Comme tout gestionnaire : le contexte, ou ses `@Args` |
| `@WsOpen()` | S'exécute à l'ouverture du socket | `socket` |
| `@WsMessage()` | Traite chaque message | `data`, `socket` |
| `@WsClose()` | S'exécute une fois à la fermeture du socket, par l'un ou l'autre côté | `code`, `reason`, `socket` |

Chaque contrôleur peut déclarer une méthode de mise à niveau et au plus un gestionnaire par événement ; un second socket va dans un contrôleur à part. L'instance du contrôleur est partagée entre les connexions. Conservez les valeurs propres à une connexion dans `socket.ctx.state` ou dans un stockage indexé par le socket. Le contexte conserve l'URL, les paramètres et les en-têtes d'origine.

## Le servir et se connecter {#serve-it-and-connect}

Passez à `serve` l'application elle-même, et non `app.handler` : sur Node.js et Bun, l'écouteur a besoin de `app.upgrade` pour achever la mise à niveau. Enregistrez ce code sous `rooms-main.ts`, à côté de `rooms.ts`.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./rooms.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env rooms-main.ts
```

```sh [Node.js]
npx tsx rooms-main.ts
```

```sh [Bun]
bun run rooms-main.ts
```

:::

Deno, Node.js et Bun intègrent un client `WebSocket` ; un script peut donc tenir lieu de navigateur. Enregistrez ce code sous `rooms-client.ts` ; les mêmes lignes fonctionnent dans une page de navigateur.

```ts
const ws = new WebSocket("ws://127.0.0.1:3000/rooms/catalog");
ws.onmessage = ({ data }) => {
  console.log("received", data);
  if (data === "hello") ws.close(1000, "Finished");
};
ws.onopen = () => ws.send("hello");
ws.onclose = ({ code, reason }) => console.log("closed", code, reason);
```

::: code-group

```sh [Deno]
deno run --allow-net rooms-client.ts
```

```sh [Node.js]
npx tsx rooms-client.ts
```

```sh [Bun]
bun run rooms-client.ts
```

:::

Le client affiche :

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

et le terminal du serveur :

```text
Joined catalog
Left catalog 1000 Finished
```

La mise à niveau passe par le pipeline ordinaire d'une route GET : les middlewares du module fonctionnel, du contrôleur et de la méthode `@Ws` s'exécutent avant elle, et elle dispose de `@Args`, de `validate()` et de `@Catch`. Servez-vous-en pour décider qui peut entrer. Renvoyez une réponse Fetch ou levez une `HttpError` pour refuser la poignée de main, comme le fait `join` pour un salon inconnu. Un simple GET, sans en-tête `Upgrade: websocket`, reçoit le statut 426 :

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

Un navigateur n'applique pas CORS à un WebSocket : n'importe quelle page peut en ouvrir un vers votre application, avec les cookies de l'utilisateur. Pour un point de terminaison authentifié par cookie, vérifiez l'en-tête `Origin` de la requête dans un middleware de la méthode `@Ws`.

**Les méthodes d'événement n'ont pas de requête.** `@Middlewares`, `@Catch`, `@Args` ou `@Doc` sur une méthode `@WsOpen`, `@WsMessage` ou `@WsClose` arrête `ChoWeb.create` avec `CHO_WEB_INVALID_SOCKET`. Placez-les sur la méthode `@Ws`. Le même code signale deux méthodes pour un même événement, ainsi que des méthodes d'événement dans un contrôleur sans méthode `@Ws`.

## Envoyer, fermer et nettoyer {#send-close-and-clean-up}

Une méthode peut renvoyer du texte, des octets ou une valeur sérialisable en JSON, et ce qu'elle renvoie est envoyé sur le socket. Ne rien renvoyer n'envoie rien. Ce que renvoie `@Ws` est le premier message, envoyé avant l'exécution de `@WsOpen`. Appelez `socket.send(data)` pour envoyer indépendamment d'un message entrant. `socket.open` indique l'état de la connexion et `socket.close(1000, "Finished")` engage une fermeture ordonnée ; une raison de plus de 123 octets en UTF-8 est coupée à cette longueur, qui est ce que contient une trame de fermeture. Une connexion traite ses événements dans l'ordre, gestionnaires asynchrones compris.

`@WsClose` s'exécute une fois pour chaque socket qui a été ouvert, quel que soit le côté qui l'a fermé. Utilisez-le pour retirer des abonnements ou l'appartenance à un salon.

| Qui a fermé | `code`, `reason` |
| --- | --- |
| Le client | Ce qu'il a donné ; `1005` lorsqu'il n'a donné aucun code |
| L'application, avec `socket.close()` | Ce qu'elle a donné ; `1000` et aucune raison par défaut |
| Une méthode d'événement qui a levé une exception | `1011`, `Internal Error` |
| `app.close()`, ou le `close()` de `serve` | `1001`, `Going Away` |
| La connexion a été coupée | `1006` |
| Un message au-delà de `maxPayload`, sur Node.js et Bun | `1009` |

Une erreur d'une méthode d'événement n'est jamais silencieuse : elle est journalisée dans le contexte de débogage `cho:web` lorsqu'il est activé, et avec `console.error` sinon. L'arrêt de l'application ferme les connexions avant de libérer les fournisseurs.

## Tester un socket sans connexion {#test-a-socket-without-a-connection}

`app.upgrade(request)` exécute la route pour une requête qui demande une mise à niveau. Il se résout avec la mise à niveau acceptée par la route, ou avec la `Response` qui la refuse. `upgrade.accept` prend une connexion, ici une connexion qui enregistre ce qui est envoyé, et renvoie l'objet auquel remettre les messages et la fermeture. Enregistrez ce code sous `rooms_test.ts`, à côté de `rooms.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./rooms.ts";

const upgradeRequest = (room: string) =>
  new Request("http://library/rooms/" + room, { headers: { upgrade: "websocket" } });

test("a room greets, echoes and closes", async () => {
  const app = await createApp();
  try {
    const upgrade = await app.upgrade(upgradeRequest("catalog"));
    assert.ok(!(upgrade instanceof Response)); // the route accepted

    const sent: unknown[] = [];
    const events = upgrade.accept({
      send: (data) => void sent.push(data),
      close() {},
      native: undefined,
    });
    events.message("hello");
    events.closed(1000, "Finished");
    assert.deepEqual(sent, ['{"joined":"catalog"}', "hello"]);
  } finally {
    await app.close();
  }
});

test("an unknown room refuses the upgrade", async () => {
  const app = await createApp();
  try {
    const refused = await app.upgrade(upgradeRequest("cellar"));
    assert.ok(refused instanceof Response);
    assert.equal(refused.status, 404);
    assert.deepEqual(await refused.json(), { error: "No such room" });
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test rooms_test.ts
```

```sh [Node.js]
npx tsx --test rooms_test.ts
```

```sh [Bun]
bun test rooms_test.ts
```

:::

Chaque lanceur de tests signale deux tests réussis, et affiche les lignes `Joined catalog` et `Left catalog 1000 Finished` du contrôleur.

## Choisir l'hôte {#choose-the-host}

| Hôte | Point d'entrée |
| --- | --- |
| Deno | `serve(app)` ou `Deno.serve(app.handler)` |
| Node.js | `serve(app)`, ou attachez `nodeUpgrade(app)` à l'événement `upgrade` d'un serveur HTTP existant |
| Bun | `serve(app)` ou `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | Exportez `{ fetch: app.handler }`. Le runtime fournit la paire de sockets |

`serve(app.handler)`, avec le gestionnaire seul, ne met rien à niveau sur Node.js et Bun : un client WebSocket reçoit alors `426`.

Le routeur intégré et Hono prennent en charge ces routes. Le linker Fastify rejette une route de socket au démarrage avec `CHO_FASTIFY_NO_SOCKET`. Sur Node.js et Bun, `maxPayload` vaut 1 Mio par défaut. Le serveur Node.js implémente le protocole sans compression des messages ni négociation de sous-protocole. La couverture des Workers s'applique aux gestionnaires fetch ordinaires d'un Worker ; l'hibernation des Durable Objects est hors de la matrice. La génération OpenAPI omet les poignées de main WebSocket. [Compatibilité des runtimes](/fr/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [Exemple complet de chat](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
