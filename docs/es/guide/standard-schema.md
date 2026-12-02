---
description: "Valida y convierte la entrada HTTP y de mensajes con un validador Standard Schema como Zod, y mira cómo chō separa una entrada no válida de un fallo."
---

# Usa un solo esquema en el límite de la aplicación

Web y Message aceptan validadores Standard Schema V1, incluidas las versiones compatibles de Zod, Valibot y ArkType. Un esquema puede validar, transformar o hacer ambas cosas. chō también acepta objetos existentes con un método `parse(value)` síncrono o asíncrono. Cuando un validador ofrece las dos interfaces, chō elige `~standard.validate`.

## Convierte una query string antes de que se ejecute el manejador {#convert-a-query-string-before-the-handler-runs}

Este ejemplo usa Zod 4. chō no depende de ninguna biblioteca de esquemas, así que instálala junto a `@chojs/web`:

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

El cliente envía dígitos en una query string y el manejador recibe un número. Guarda esto como `books.ts`:

```ts
import { z } from "zod";
import {
  Args, type ChoInput, type ChoOutput, ChoWeb, Controller, Get, Middlewares, Module, Query, validate,
} from "@chojs/web";

const Page = z.string().regex(/^[1-9]\d*$/).transform(Number);
type PageText = ChoInput<typeof Page>;    // string
type PageNumber = ChoOutput<typeof Page>; // number

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Get("")
  @Args(Query("page", Page))
  list(page: PageNumber) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const page of ["2", "zero"] satisfies PageText[]) {
    const response = await app.handler(new Request("http://library/books?page=" + page));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env books.ts
```

```sh [Node.js]
npx tsx books.ts
```

```sh [Bun]
bun run books.ts
```

:::

```text
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"Invalid string: must match pattern /^[1-9]\\d*$/"}]}
```

Con `?page=2`, el manejador recibe el número `2`. Con `?page=zero`, el lector informa de un problema en la query y la política de validación por defecto devuelve HTTP 400. El texto del problema es el de Zod. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin ese flag, Deno se detiene y pide el permiso.

Coloca `validate()` en el método, en el controlador o en el módulo que declara el controlador. Sin él, el lector entrega su valor sin procesar. La misma regla se aplica a los lectores de argumentos de mensajes. [Validar y transformar la entrada](/es/web/validation) · [Lee y valida los argumentos de un mensaje](/es/message/arguments)

## Separa la entrada no válida de un fallo del validador {#separate-invalid-input-from-a-validator-failure}

| Qué hace el validador | Qué hace chō |
| --- | --- |
| Standard Schema devuelve `{ value }` | Pasa el valor transformado al siguiente paso |
| Standard Schema devuelve `{ issues }` | Normaliza cada problema en un mensaje y una ruta opcional, y después invoca la política de entrada no válida |
| Standard Schema lanza una excepción o su promesa se rechaza | Propaga la excepción por el manejo de errores ordinario. Así, la caída de una dependencia dentro de un validador puede tratarse como un fallo del servicio |
| Un método `parse` heredado lanza una excepción | Trata la entrada como no válida, normaliza los problemas y deja la excepción original disponible en `invalid.error` |

En `onInvalid`, lee `issues` con cualquier validador. Las rutas usan nombres de campo como cadenas e índices de array numéricos, por ejemplo `["items", 0, "isbn"]`. Un problema en la raíz puede omitir la ruta. Usa el `error` opcional para el diagnóstico cuando el análisis realmente lanzó una excepción. No expongas las excepciones en bruto en las respuestas públicas.

## Nombra los tipos de un validador {#name-the-types-of-a-validator}

Tipa tus propias funciones auxiliares con `ChoValidator<T>`, que exportan `@chojs/web` y `@chojs/message`. Usa `ChoParseValidator<T>` cuando tu código necesite específicamente invocar `parse`. Los objetos basados en `parse` no necesitan envoltorio. Los tipos del protocolo ponen primero la entrada (`StandardSchemaV1<Input, Output>`), mientras que el tipo de conveniencia pone primero la salida (`ChoValidator<Output, Input>`). [Notas de actualización](/es/guide/upgrade-notes) lista los nombres de tipo a los que estos sustituyeron.

En los contratos, el cliente envía la entrada del esquema de la petición y recibe la salida del esquema de la réplica. Activa la validación en el suscriptor para entregar a su método las peticiones transformadas. Para OpenAPI, un validador también puede implementar la conversión Standard JSON Schema, o la aplicación puede proporcionar un conversor. La validación en tiempo de ejecución y la generación de documentos usan hooks distintos. [Ejemplo de contrato](/es/message/contracts#use-different-types-on-the-wire-and-in-the-handler) · [Publica un documento OpenAPI](/es/web/openapi) · [Tipos de validador compartidos](/api/core#symbol-ChoValidator)
