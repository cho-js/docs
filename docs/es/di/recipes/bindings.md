---
description: "Recetas de proveedores para un valor fijo, una implementación de una interfaz, un alias, una fábrica y una colección, en un solo archivo ejecutable."
---

# Suministrar un valor, una clase, un alias o una fábrica

chō acepta una clase [`@Injectable`](/api/core#symbol-Injectable) directamente en `providers` cuando los consumidores la buscan por clase. Para una vinculación explícita, chō tiene una única forma de objeto proveedor. `provide` es el token que piden los consumidores, `deps` enumera las entradas en orden y `factory` devuelve el valor que reciben.

La columna izquierda usa los nombres que NestJS y Angular dan a estas vinculaciones. chō no tiene esas opciones: cada una es una fábrica.

| Patrón de vinculación | En chō |
| --- | --- |
| `useValue` | Devuelve el valor de configuración o el objeto existente desde una fábrica sin argumentos |
| `useClass` | Construye la implementación elegida en la fábrica del token público |
| `useExisting` | Depende del token original y devuelve el objeto resuelto |
| `useFactory` | Enumera los tokens de entrada y calcula o carga de forma asíncrona el resultado |
| Un multiproveedor, varios proveedores bajo un mismo token | Da a cada aportación su propio token y reúnelas con una fábrica de array |

Las cuatro primeras recetas construyen una impresora de etiquetas para una biblioteca. Cada fragmento forma parte del mismo ejemplo ejecutable, `labels.ts`, que se ejecuta en [Conectar las recetas](#wire-the-recipes-together).

## Inyectar un valor fijo {#inject-a-fixed-value}

<<< @/examples/di/labels.ts#value

Ahora un consumidor puede pedir `BRANCH` como cadena. Para suministrar un objeto existente, captúralo en la fábrica, por ejemplo `factory: () => settings`. Todos los consumidores de esa declaración reciben el objeto que suministraste.

## Seleccionar una implementación para una interfaz {#select-an-implementation-for-an-interface}

<<< @/examples/di/labels.ts#class

Los consumidores piden `PRINTER` y dependen solo de `LabelPrinter`. La fábrica se encarga de la construcción, así que `ShelfPrinter` puede ser una clase TypeScript corriente. Para usar otra implementación, cambia la fábrica. Para sustituirla por una impresora que registra las llamadas en una prueba, sustituye `PRINTER` con `provider({ provide: PRINTER, factory: () => recordingPrinter })`. [Overrides para las pruebas](/es/di/lifecycle#overrides-for-tests)

## Dar un segundo token a una instancia existente {#give-an-existing-instance-a-second-token}

<<< @/examples/di/labels.ts#alias

Los dos mostradores reciben el mismo objeto. Construir otro `ShelfPrinter` en la fábrica del alias daría al mostrador de devoluciones una segunda instancia. Si el original ya está registrado como clase `@Injectable`, pon esa clase en `deps` y devuelve su instancia de la misma manera.

## Construir un valor a partir de otros proveedores {#build-a-value-from-other-providers}

<<< @/examples/di/labels.ts#factory

chō resuelve la impresora antes de llamar a la función exterior. Guarda en caché la función de lote resultante, que el mostrador puede llamar con títulos distintos cada vez. Para una preparación asíncrona, una fábrica puede devolver una promesa. El inyector espera el resultado antes de pasarlo a un constructor o a una fábrica que dependa de él.

## Conectar las recetas {#wire-the-recipes-together}

<<< @/examples/di/labels.ts#consumer

El controlador enumera tres tokens en `dependencies` y recibe sus valores en el mismo orden. Para ejecutarlo, copia el ejemplo completo de abajo en `labels.ts`, en un [proyecto con `@chojs/web` instalado](/es/guide/getting-started).

::: details labels.ts completo
<<< @/examples/di/labels.ts
:::

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

```text
Central | The Odyssey
true
```

La primera línea es la etiqueta. La segunda confirma que los dos tokens de impresora se resuelven a la misma instancia. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

## Reunir varias implementaciones {#collect-several-implementations}

Para un mostrador que imprime en dos dispositivos **distintos**, da a cada uno su propia vinculación. Pide ambos en la fábrica de una colección tipada. En `labels.ts`, pon estas declaraciones antes del controlador y añade los dos proveedores a los `providers` de `Library`.

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

Inyecta `ALL_PRINTERS` para recorrer los dispositivos en el orden declarado. Registrar el mismo token dos veces en un módulo es una declaración duplicada, que chō rechaza al arrancar con `CHO_CORE_DUPLICATE_TOKEN`. Cuando las aportaciones viven en módulos separados, exporta cada token e importa esos módulos donde declares la colección. [Comparte proveedores entre módulos](/es/di/modules)

## Pruébalo: un alias o una segunda instancia {#try-it-an-alias-or-a-second-instance}

En `labels.ts`, haz que el alias construya su propia impresora. Reemplaza las líneas `deps` y `factory` de `returnsPrinterProvider` por:

```ts
  factory: () => new ShelfPrinter("Returns"),
```

Ejecuta el archivo de nuevo con el mismo comando. La salida pasa a ser:

```text
Central | The Odyssey
false
```

Ahora los dos tokens contienen dos impresoras. Usa un alias, como antes del cambio, cuando ambos nombres deban llegar a un mismo objeto, y un segundo token con su propia fábrica cuando no deban.
