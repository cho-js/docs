---
description: "Définir une route avec @chojs/web, la servir sur Deno, Node.js ou Bun, et vérifier la réponse avec curl et en mémoire."
---

# Servir un livre en JSON

Construisez un endpoint en lecture seule à `GET /api/books/:id`. Vous allez définir une route, démarrer le serveur et envoyer une requête. Commencez dans un répertoire de projet : [Mettre en place un projet chō](/fr/guide/getting-started) en crée un pour chaque runtime. Le seul paquet dont ce tutoriel a besoin est `@chojs/web` :

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

Sur Node.js, le projet doit aussi être un module ES (`"type": "module"` dans `package.json`) et avoir `tsx` installé, comme le fait la page de mise en place : les points d'entrée de ce site utilisent `await` au niveau supérieur, et `tsx` exécute les décorateurs TypeScript.

## 1. Définir l'application {#_1-define-the-application}

Enregistrez ce fichier sous le nom `app.ts`.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` fournit le segment de chemin partagé par les méthodes du contrôleur.
2. `@Get(":id")` correspond à un segment de plus. `@Args(Param("id"))` lit sa valeur décodée dans le premier paramètre de `find`. L'URL `/api/books/42` fournit donc la chaîne `"42"`.
3. `return { id, title: "The Odyssey" }` fournit le corps de la réponse. chō sérialise l'objet et définit le type de contenu JSON.
4. `@Module` enregistre le contrôleur. `ChoWeb.create(Library, { prefix: "api" })` compile ses routes sous le préfixe commun.

## 2. Démarrer un serveur local {#_2-start-a-local-server}

Enregistrez ce fichier à côté du premier, sous le nom `main.ts`. Garder l'écouteur dans un fichier séparé permet à un test d'importer directement `app.ts`.

<<< @/examples/web/main.ts

`await createApp()` termine l'initialisation avant que le processus n'ouvre un port. `serve(app, …)` transmet les requêtes entrantes au gestionnaire de l'application, la même fonction que celle utilisée en mémoire plus bas. Le serveur renvoyé expose le port d'écoute.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Chaque commande affiche `Library listening on http://127.0.0.1:3000`. Sur Deno, `--allow-env` est nécessaire parce que chō lit les variables `CHO_DEBUG` et `CHO_DEBUGLOG` lorsqu'il crée l'application ; sans ce flag, Deno s'arrête et demande la permission.

## 3. Vérifier la route {#_3-check-the-route}

Dans un second terminal, exécutez :

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

C'est la sortie de Deno, sans sa ligne `date`. La ligne de statut et le corps sont identiques sur Node.js et Bun ; les lignes d'en-tête diffèrent selon le runtime (Node.js envoie par exemple `Transfer-Encoding: chunked` à la place d'une longueur). Demandez `/books/42`, sans le préfixe de l'application, pour voir le `404 Not Found` du routeur. Arrêtez le serveur avec Ctrl+C.

## 4. Envoyer la même requête en mémoire {#_4-send-the-same-request-in-memory}

`app.handler` prend une `Request` standard et renvoie une `Response`, ce qui permet de vérifier la route sans port. Enregistrez ce fichier sous le nom `check.ts`, à côté de `app.ts`.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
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

```text
200 {"id":"42","title":"The Odyssey"}
```

## Essayez : déplacer toutes les routes d'un coup {#try-it-move-every-route-at-once}

Dans `app.ts`, remplacez `prefix: "api"` par `prefix: "v2"`, redémarrez le serveur et exécutez :

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

Le préfixe appartient à l'application, donc tous les contrôleurs se déplacent ensemble. Pour ne déplacer que les endpoints des livres, modifiez plutôt la `route` du contrôleur. Remettez le préfixe à `api` avant la page suivante.

## Et ensuite {#next}

- [Construire un catalogue de livres modifiable](/fr/web/example) ajoute à cette application un magasin de données et une route `POST`.
- [Tester une application HTTP en mémoire](/fr/web/testing) transforme la vérification ci-dessus en test.
- [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers) exporte le même gestionnaire en tant que Worker.
