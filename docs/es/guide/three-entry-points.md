---
description: "Un servicio de catálogo llamado desde una ruta HTTP, una acción de línea de comandos y una suscripción de mensajes, en memoria en Deno, Node.js o Bun."
---

# Expón un catálogo por HTTP, una CLI y mensajes

Los controladores de HTTP, de comandos y de mensajes de este ejemplo llaman todos a `Catalog.shelf(id)`. Cada uno lee el ID de su propio formato de entrada y traduce el resultado a una respuesta HTTP, un código de salida de CLI o una réplica de mensaje. Los tres ejemplos se ejecutan en memoria.

## Dale un módulo al catálogo {#give-the-catalog-a-module}

Empieza en un directorio de proyecto: [Configura un proyecto chō](/es/guide/getting-started) crea uno para cada runtime. Esta página usa los tres paquetes de aplicación.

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

Guarda este código compartido como `catalog.ts`.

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

`@Injectable()` declara un catálogo sin dependencias en el constructor. Al registrarlo y exportarlo con el mismo token de clase, cada módulo que lo importa puede pedir un catálogo en su propio controlador. La búsqueda devuelve un estante o `undefined`, de modo que cada controlador puede expresar un libro que no existe en el vocabulario de quien lo llama.

Cada paquete de aplicación exporta `Injectable` y `Module`, y un módulo declarado con uno de ellos puede importarse desde una aplicación de otro tipo. Aquí el archivo los importa desde `@chojs/web`; `@chojs/command` o `@chojs/message` servirían igual. Una aplicación no instala `@chojs/core`, el paquete interno sobre el que están construidos.

Cada raíz de las que siguen importa el módulo y declara su propio controlador. Puedes desplegarlas de forma independiente. Cada aplicación que creas así es dueña de sus instancias. Para compartir estado mutable entre procesos, usa un almacén externo. Para dos puntos de entrada dentro de un mismo proceso, consulta [Comparte un almacén entre HTTP y mensajes](/es/message/with-web).

## Devuelve un recurso a un navegador {#return-a-resource-to-a-browser}

Guárdalo como `http.ts`. Aquí un ID que no existe es un asunto de HTTP. El catálogo no necesita construir un error HTTP.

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

En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin ese flag, Deno se detiene y pide el permiso.

`@Args(Param("id"))` extrae el ID de la URL. `catalog.shelf(id)` realiza la búsqueda compartida. Lanzar `HttpError` da un estado HTTP a un resultado inexistente, mientras que un objeto devuelto con éxito se convierte en una respuesta JSON.

Para exponer el mismo manejador mediante un socket o un evento Fetch, continúa con [Ejecuta chō en tu plataforma](/es/guide/runtimes).

## Informa de un resultado a la shell {#report-a-result-to-the-shell}

Guárdalo como `cli.ts`. Quien llama necesita una línea de texto y un código de salida. Usa un flag de cadena con nombre para conservar con exactitud identificadores como `0042`.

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

`string: ["id"]` le indica al analizador cómo leer el flag. La acción pasa su valor de cadena a la misma búsqueda. Si tiene éxito, la acción imprime el estante y devuelve `0`, que `run` devuelve a su vez y la última línea imprime. Si el estante no existe, escribe un diagnóstico en stderr y devuelve el código `1`: con `"99"` en lugar de `"42"`, la salida es `Unknown book` y después `1`.

Pasa `["locate", "--help"]` para ver la interfaz construida a partir de la declaración:

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

En un ejecutable distribuido, el lanzador pasa los argumentos del proceso a `run` y reenvía el código de salida. [Crea una CLI de etiquetas de estante](/es/command/quick-start)

## Responde a otro servicio {#answer-another-service}

Guárdalo como `subscriber.ts`. Pon el topic y los tipos de petición y réplica en un contrato que también pueda importar el servicio que llama. Un libro que no existe es un error de dominio que el solicitante puede identificar por su código.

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

Imprime `B2`.

`@Subscribe(Locate)` vincula el método al topic compartido y le entrega la cadena JSON ya decodificada. El método devuelve un estante si la petición tiene éxito o lanza un `ReplyError` público. El cliente local realiza las mismas conversiones JSON que usa el cliente tipado sobre NATS. Con `"99"` en la petición, `client.request` se rechaza con ese `ReplyError`. Aquí nada lo captura, así que el runtime informa de `ReplyError: Unknown book` y de una traza de pila.

Cuando quien llama pase a ser un proceso aparte, usa un [emisor de NATS](/es/message/nats). Para un evento sin réplica, define un contrato de evento y publícalo mediante [Kafka](/es/message/kafka) o [JetStream](/es/message/jetstream). Para aceptar cargas no confiables, añade validadores en tiempo de ejecución al [contrato compartido](/es/message/contracts).
