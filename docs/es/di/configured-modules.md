---
description: "Da a un módulo de biblioteca su configuración con configure, comparte el módulo configurado entre consumidores y conoce lo que configure no cambia."
---

# Configura un módulo de biblioteca para una aplicación

Usa [`configure`](/api/core#symbol-configure) para suministrar a un módulo la configuración propia de una aplicación. En este ejemplo, `LabelsModule` registra una impresora de etiquetas y un nombre de sucursal por defecto. La aplicación reemplaza la sucursal y reutiliza la clase de la impresora.

## Publica un valor por defecto {#publish-a-default}

En un [proyecto con `@chojs/web` instalado](/es/guide/getting-started), guarda este archivo como `labels.ts`. Es el lado de la biblioteca.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

El módulo exporta la impresora. Su configuración sigue siendo privada del ámbito del inyector del módulo, aunque el archivo TypeScript exporte el token para que quien lo use pueda configurarlo.

## Suministra la sucursal y usa la impresora {#supply-the-branch-and-use-the-printer}

Guarda la aplicación a su lado como `main.ts`.

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Imprime `[east] Odyssey`. Con `imports: [LabelsModule]` en lugar de `EastLabels`, imprime `[central] Odyssey`. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

El reemplazo se empareja con el proveedor original por su token. La clase configurada hereda los controladores, los exports, los middleware y las opciones del módulo. Si la factory de reemplazo necesita un servicio de configuración, incluye su módulo en `imports` en la misma llamada a `configure` y pon el token del servicio en los `deps` del proveedor. El módulo importado debe exportar ese token.

## Decide qué consumidores comparten la instancia {#decide-which-consumers-share-the-instance}

Importa la misma constante `EastLabels` allí donde los consumidores deban compartir la impresora. Cada llamada a `configure` crea un módulo distinto con sus propios proveedores. Un módulo que importa el `LabelsModule` original sigue recibiendo la sucursal central. Da nombres significativos a las configuraciones distintas para que los diagnósticos de dependencias identifiquen la que corresponde.

Para una prueba que sustituye un proveedor en todo el grafo de una aplicación, pasa `overrides` al crear la aplicación. Para la configuración de producción que pertenece a un módulo, importa el módulo configurado allí donde se usa. [Inicialización y liberación de dependencias](/es/di/lifecycle) · [API de configuración](/api/core#symbol-configure)

## Lo que configure no hace {#what-configure-does-not-do}

- **Acepta `imports`, `providers` y `name`, y nada más.** Los controladores, los exports y las opciones como `route` se quedan como los declara el módulo. Otra clave no compila, y en tiempo de ejecución lanza `CHO_CORE_UNKNOWN_OPTION`: `configure(): unknown option "controllers". Known options: imports, name, providers`.
- **No cambia el módulo original.** El resultado es un módulo nuevo que lo extiende. Un módulo que importa el original no recibe los proveedores configurados.
- **El módulo original y el configurado no se mezclan en un mismo importador.** Con `imports: [LabelsModule, EastLabels]`, los dos exportan impresoras distintas bajo un mismo token, e inyectar `Labels` falla en el arranque con `CHO_CORE_AMBIGUOUS_TOKEN`:

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  Guarda el resultado de `configure` en una sola constante exportada e importa esa constante en todas partes.

## Exige un ajuste en lugar de darle un valor por defecto {#require-a-setting-instead-of-defaulting-it}

`LabelsModule` trae una sucursal por defecto. Un módulo de biblioteca que no tiene un valor por defecto razonable declara un marcador de posición: un proveedor cuya factory lanza un error, con un mensaje que dice qué hay que suministrar. `configure` reemplaza el marcador, así que nunca se ejecuta en una aplicación que configuró el módulo.

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

Una aplicación que importa el módulo sin configurarlo no arranca. Su creación se rechaza con `CHO_CORE_CREATE_FAILED` y el mensaje `Failed to create InjectionToken(branch) in module LabelsModule`. El error lanzado por la factory es su `cause`.
