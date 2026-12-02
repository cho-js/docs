---
description: "Envoyez un rapport généré ou un fichier du disque en téléchargement depuis une route chō, avec Content-Disposition, sur Deno, Node.js et Bun."
---

# Envoyer un fichier en téléchargement

Définissez `Content-Disposition` à `attachment` et choisissez un `Content-Type` adapté aux octets. Le corps de la réponse peut venir de la mémoire ou d'un flux de fichier.

L'exemple est un fichier complet, avec son propre module et son propre écouteur. Il n'a besoin que d'un projet doté de `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le `app.ts` de ce projet. Enregistrez-le sous `downloads.ts`. Il a deux routes : un petit rapport généré en mémoire, et un fichier existant diffusé en flux depuis le disque avec `node:fs`, que Deno, Node.js et Bun fournissent tous.

```ts
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

const archivePath = "./exports/catalog.zip"; // a fixed path the application owns

@Controller()
class Downloads {
  @Get("inventory.csv")
  inventory() {
    const report = "id,title\r\n41,The Iliad\r\n42,The Odyssey\r\n";
    return new Response(report, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inventory.csv"',
      },
    });
  }

  @Get("archive")
  async archive() {
    let size: number;
    try {
      size = (await stat(archivePath)).size;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        return new Response("Export unavailable", { status: 404 });
      }
      throw error;
    }
    const body = Readable.toWeb(createReadStream(archivePath)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "content-type": "application/zip",
        "content-length": String(size),
        "content-disposition": 'attachment; filename="catalog 2026.zip"',
      },
    });
  }
}

@Module({ controllers: [Downloads] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

Créez un fichier pour la seconde route, puis démarrez le serveur. Sur Deno, le processus a besoin d'un accès en lecture au dossier.

```sh
mkdir -p exports
head -c 300000 /dev/urandom > exports/catalog.zip
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env --allow-read=exports downloads.ts
```

```sh [Node.js]
npx tsx downloads.ts
```

```sh [Bun]
bun run downloads.ts
```

:::

## Vérifier le rapport généré {#check-the-generated-report}

```console
$ curl -D - -o inventory.csv http://127.0.0.1:3000/inventory.csv
HTTP/1.1 200 OK
content-type: text/csv; charset=utf-8
content-disposition: attachment; filename="inventory.csv"
content-length: 40

$ cat inventory.csv
id,title
41,The Iliad
42,The Odyssey
```

C'est la sortie de Deno, sans sa ligne `date`. Les deux en-têtes définis par la route sont les mêmes sur Node.js et Bun ; les autres lignes d'en-tête diffèrent selon le runtime. Pour du CSV généré dynamiquement, mettez entre guillemets et échappez les valeurs des champs avec une bibliothèque d'écriture CSV.

## Vérifier le fichier du disque {#check-the-file-from-disk}

```console
$ curl -s -D - -o got.zip http://127.0.0.1:3000/archive
HTTP/1.1 200 OK
content-type: application/zip
content-disposition: attachment; filename="catalog 2026.zip"
content-length: 300000

$ cmp got.zip exports/catalog.zip && echo identical
identical
$ mv exports/catalog.zip exports/away.zip
$ curl -i http://127.0.0.1:3000/archive
HTTP/1.1 404 Not Found
```

- `stat` s'exécute avant la création de la réponse, un fichier manquant devient donc un `404`. Une fois le corps commencé, une erreur ne peut qu'interrompre le téléchargement.
- `Readable.toWeb(createReadStream(path))` donne le `ReadableStream` qu'accepte une `Response`. Le fichier est lu à mesure que le client le consomme, et non chargé en entier.
- La route déclare `content-length` à partir de `stat`. Deno et Node.js l'envoient ; Bun envoie un flux par blocs (chunked), sans la longueur.
- Le nom du téléchargement est choisi indépendamment du chemin de stockage. Un nom contenant une espace, comme ici, doit être entre guillemets doubles. Pour un export choisi par l'utilisateur, retrouvez par un identifiant un chemin que l'application possède ; ne construisez jamais le chemin à partir de la requête.
- Si un navigateur affiche le fichier dans la page, vérifiez `Content-Disposition` avant de modifier le flux.

Utilisez l'écouteur natif pour tester un téléchargement sur [Fastify](/fr/adapters/fastify) : `app.handler` y met le corps en tampon.
