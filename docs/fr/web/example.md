---
description: "Étendez le démarrage rapide avec un store injecté, une route POST validée et un en-tête Location, puis vérifiez chaque réponse avec curl."
---

# Construire un catalogue de livres modifiable

Étendez l'application de [Servir un livre en JSON](/fr/web/quick-start) pour qu'un client puisse créer un livre, suivre son `Location` et récupérer l'enregistrement stocké. Vous ajoutez `catalog.ts`, remplacez `app.ts` et gardez `main.ts`. Cet exemple garde son état en mémoire pendant la durée de vie d'une application.

## 1. Donner un propriétaire au store {#_1-give-the-store-an-owner}

Créez `catalog.ts` à côté de `main.ts`. Le store attribue les identifiants et possède les enregistrements. Il peut être testé indépendamment de HTTP.

<<< @/examples/catalog/catalog.ts

## 2. Enregistrer le store et les routes {#_2-register-the-store-and-routes}

Remplacez `app.ts` par ce qui suit ; `main.ts` reste tel quel. Les deux méthodes utilisent la même instance injectée de `Catalog`. Le gestionnaire POST ne reçoit le titre, débarrassé de ses espaces, qu'une fois le validateur passé. Sa déclaration [`@Doc`](/api/web#symbol-Doc) enregistre la réponse `201` pour les outils qui lisent la description de l'API.

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` demande à l'injecteur de passer le store enregistré dans `Library` au constructeur du contrôleur. Un POST et un GET ultérieur peuvent donc trouver le même identifiant généré.
2. `Body("title", bookTitle)` sélectionne le champ. `validate()` appelle `bookTitle.parse` et passe la chaîne sans ses espaces à `create`. Une entrée invalide s'arrête avant que la map ne change.
3. `this.catalog.add(title)` crée l'enregistrement. `Response.json` définit le statut réel et l'en-tête `Location`. `@Doc` décrit cette réponse pour OpenAPI.
4. `Param("id")` lit l'identifiant lors d'un GET. La valeur de repli après `??` ne fournit un 404 que lorsque la recherche ne trouve aucun enregistrement.

## 3. Créer et récupérer un enregistrement {#_3-create-and-retrieve-a-record}

Démarrez le serveur avec le `main.ts` du démarrage rapide, inchangé :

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

Dans un autre terminal, créez un livre :

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

La sortie est celle de Deno, sans ses lignes `date` et `content-length` ; les autres runtimes écrivent le même statut, le même `Location` et le même corps. Votre identifiant diffère : le store en génère un pour chaque livre. Le titre arrive sans ses espaces. Copiez le chemin de l'en-tête `Location` et demandez-le au même serveur :

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. Vérifier deux échecs distincts {#_4-check-two-distinct-failures}

Un titre fait d'espaces est refusé par le middleware de validation, avant l'exécution de `create` :

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

Un identifiant inconnu correspond à la route, et c'est le contrôleur qui répond :

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| Envoi | Réponse attendue | Composant qui a répondu |
| --- | --- | --- |
| `POST /api/books` avec `{"title":" "}` | `400` avec `key: "title"` | Le middleware de validation |
| `GET /api/books/missing` | `404` avec `{"error":"Book not found"}` | Le contrôleur, après une correspondance de route réussie |

## Essayez : redémarrer le processus {#try-it-restart-the-process}

Arrêtez le serveur avec Ctrl+C, redémarrez-le et demandez le chemin que vous avez copié à l'étape 3 :

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

Le nouveau processus a un nouveau `Catalog` avec une map vide. Pour ajouter un stockage durable, enregistrez un store adossé à une base de données sous le jeton `Catalog` et implémentez la [libération](/fr/di/lifecycle) sur l'objet qui possède la connexion.

## Et ensuite {#next}

- [Tester une application HTTP en mémoire](/fr/web/testing) vérifie cette écriture et cette lecture sans port.
- [Publier un document OpenAPI](/fr/web/openapi) sert une page où les clients explorent ces deux opérations.
