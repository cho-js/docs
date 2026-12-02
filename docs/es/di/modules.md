---
description: "Cómo exporta un módulo un token, qué puede inyectar un módulo que lo importa y qué informa chō ante uno privado, ambiguo o reexportado."
---

# Comparte proveedores entre módulos

Un módulo controla qué tokens de dependencia pueden resolver los demás módulos. En este ejemplo, el módulo del catálogo exporta el token `Catalog` y mantiene privado su ajuste de sucursal. El módulo de informes importa el módulo del catálogo para usar el almacén.

## Reglas de ámbito {#scope-rules}

En un [proyecto con `@chojs/web` instalado](/es/guide/getting-started), guarda este archivo como `reports.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

Imprime `central`. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

`Reports` puede inyectar `Catalog` porque su módulo importa directamente `CatalogModule` y ese módulo exporta el token. `BRANCH` sigue siendo privado. El catálogo sigue recibiendo el ajuste de su propio módulo, aunque el módulo de informes declare otro proveedor para `BRANCH`.

Para ver el límite, pide el token privado desde fuera. Cambia `Reports` a `@Injectable([Catalog, BRANCH])` con un segundo parámetro del constructor, `readonly branch: string`, y ejecuta el archivo otra vez. La aplicación no arranca:

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

[Leer un error de cableado](/es/di/overview#read-a-wiring-error) explica cada parte de ese mensaje.

## Sigue una búsqueda {#follow-a-lookup}

1. Empieza en el módulo que declara el consumidor. Una declaración local tiene prioridad.
2. Inspecciona los exports de sus imports directos. Un módulo puede reexportar un token visible para que esté disponible un nivel más allá.
3. Si dos imports exportan declaraciones distintas para el token pedido, la resolución es ambigua. Usa tokens distintos para valores distintos, o declara un proveedor local para seleccionar el valor deseado.

Importar el mismo módulo por dos caminos comparte sus declaraciones. Registrar la misma clase de proveedor en dos módulos crea dos instancias. Esta distinción importa para los pools de conexiones y los almacenes en memoria.

De estas reglas se siguen dos límites, y cada uno tiene su propio error en el arranque.

| Declaración | Código | Mensaje |
| --- | --- | --- |
| `exports: [CatalogModule]` en un módulo que importa `CatalogModule` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| Dos imports, `CatalogModule` y `Archive`, que proveen y exportan `Catalog` cada uno | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

Un módulo reexporta tokens, no módulos: escribe `exports: [Catalog]` en el módulo que importa `CatalogModule`. Un token ambiguo es un error solo cuando algo lo inyecta o lo exporta.

## Añade un controlador {#add-a-controller}

Registra un controlador en la lista `controllers` del módulo al que pertenecen sus puntos de entrada. Registra sus servicios en `providers` o impórtalos de otro módulo. Un módulo puede poner tokens visibles en `dependencies` para recibir sus valores resueltos en su propio constructor.

Los imports de módulos controlan la visibilidad, no las URL. Para poner las rutas de un módulo bajo un segmento de ruta común, da una ruta al módulo: con `@Module({ route: "v1", controllers: [Books] })`, un controlador cuya ruta es `books` responde en `/v1/books`. Un módulo de mensajes recibe una opción `topic` de la misma forma. Para un segmento compartido por todos los módulos de la aplicación, usa el `prefix` de la aplicación web, y para un espacio de nombres de topics común, el `prefix` de la aplicación de mensajes. [Asocia métodos a URL](/es/web/routing) · [Nombra un topic](/es/message/topics)

## Configura dos instancias de un mismo cliente {#configure-two-instances-of-one-client}

Un token de clase identifica una declaración visible. Cuando un módulo necesita dos clientes configurados de forma distinta, da a cada uno un token distinto y suministra los dos desde un mismo módulo. Los tipos siguen siendo los mismos, mientras que las identidades distinguen las búsquedas. Este módulo puede reemplazar a `CatalogModule` en un archivo como el de arriba.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

Un módulo consumidor puede importar `EditionsModule` e inyectar `CompareEditions`. Un controlador de ese módulo que devuelve `[compare.archive.base.host, compare.current.base.host]` responde `["archive.example","catalog.example"]`. Mantener privados los tokens de los clientes permite que el módulo propietario cambie los detalles de conexión sin cambiar todos los módulos que lo importan. Si uno de ellos necesita una configuración distinta, declara un proveedor aparte para él y usa el token de ese proveedor de forma explícita.

Cuando un módulo de biblioteca es dueño de un proveedor por defecto, usa la [configuración de módulos](/es/di/configured-modules) para suministrar los ajustes del despliegue y compartir la instancia configurada entre consumidores.
