---
description: "Da al inyector una cadena, una implementación de una interfaz o un valor construido de forma asíncrona con un token tipado y un proveedor de fábrica."
---

# Suministrar valores con tokens y fábricas

Un **proveedor** declara cómo obtiene el inyector un valor para un token. Registra una clase directamente para usarla a la vez como token y como constructor. Usa `provider({ provide, deps, factory })` para suministrar un valor desde una fábrica. Llamar a `provider()` crea la declaración. El inyector llama a la fábrica cuando resuelve esa declaración.

Usa un token tipado para valores como cadenas de configuración, implementaciones de interfaces o dos clientes de la misma clase configurados por separado. Exporta y reutiliza el mismo objeto token. Dos llamadas a `token()` producen claves distintas, incluso con descripciones idénticas.

## Construir un proveedor a partir de dependencias {#build-a-provider-from-dependencies}

En un [proyecto con `@chojs/web` instalado](/es/guide/getting-started), guarda este archivo como `labels.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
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
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

Imprime `[CENTRAL] The Odyssey`. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

1. `provide: BRANCH` vincula el token de la sucursal a una fábrica que devuelve `"central"`. Esta fábrica no necesita dependencias, así que la declaración omite `deps`.
2. `provide: LABEL_PREFIX` declara una segunda vinculación. Su `deps: [BRANCH]` indica al inyector que resuelva la sucursal y pase esa cadena como primer argumento de la fábrica. El resultado es `"[CENTRAL]"`.
3. `Printer`, en la lista `providers` del módulo, registra la clase bajo su propio token. `@Injectable([LABEL_PREFIX])` declara el argumento de su constructor. La instancia resultante usa el prefijo cada vez que se ejecuta su método `label(title)`.
4. `Desk` recibe la impresora a través de `dependencies: [Printer]`. Su módulo importa `LabelsModule`, que exporta la impresora y mantiene privados los dos tokens.

Una fábrica también puede devolver una promesa. El inyector espera el valor resuelto antes de pasarlo a una fábrica o a un constructor que dependa de él.

## Hacer coincidir la declaración con el consumidor {#match-the-declaration-to-the-consumer}

| Consumidor | Dónde declarar sus entradas | Qué recibe los valores |
| --- | --- | --- |
| Clase proveedora | `@Injectable([A, B])` | Constructor |
| Controlador o módulo | `dependencies: [A, B]` en las opciones del decorador | Constructor |
| Proveedor de fábrica | `deps: [A, B]` en `provider({...})` | Función fábrica |

Para tres parámetros del constructor, enumera los tres tokens en el mismo orden. TypeScript puede detectar tipos incompatibles. Dos tokens de cadena tienen el mismo tipo de valor, así que su orden relativo sigue necesitando revisión. Usa tokens tipados para la inferencia de valores. Los símbolos también funcionan como claves en tiempo de ejecución.

Para reemplazar una de estas declaraciones en una prueba, pasa un proveedor con el token `provide` original en [`overrides`](/es/di/lifecycle#overrides-for-tests).

NestJS y Angular llaman a sus formas de proveedor `useValue`, `useClass`, `useExisting` y `useFactory`, y llaman multiproveedor a varios proveedores bajo un mismo token. chō tiene una única forma, `factory`. [Suministrar un valor, una clase, un alias o una fábrica](/es/di/recipes/bindings) tiene el equivalente de cada una.

## Reglas de los tokens y las dependencias {#rules-of-tokens-and-dependencies}

- **Una cadena no es un token.** Dos paquetes podrían elegir la misma cadena. Un token es una clase, un valor creado con `token<T>()` o un símbolo. `@Injectable(["branch"])` no compila, y en tiempo de ejecución el decorador lanza `CHO_CORE_INVALID_OPTION` con `all dependencies must be classes, symbols or injection tokens: "branch"`.
- **Toda dependencia es obligatoria.** No existen las dependencias opcionales. Un token que nadie provee detiene la aplicación al arrancar con [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/es/di/overview#read-a-wiring-error). Para un valor que puede faltar, provee un valor por defecto.
- **Escribe la lista en el decorador.** El compilador comprueba el constructor contra una lista escrita como `@Injectable([A, B])` o `dependencies: [A, B]`, así que un orden incorrecto de dos tipos distintos no compila. Una lista guardada en una variable, como en `const deps = [B, A]` y `@Injectable(deps)`, no se comprueba.
- **Un valor por declaración.** El inyector llama a una fábrica o a un constructor una sola vez y da el mismo valor a todos los consumidores. [Compartir una instancia o crear una por operación](/es/di/recipes/lifetimes) muestra cómo obtener un objeto nuevo.

## Pruébalo: leer la sucursal desde el entorno {#try-it-read-the-branch-from-the-environment}

Los consumidores no cambian cuando cambia un proveedor. Añade `env` a la importación de `@chojs/web` en `labels.ts`, y reemplaza el primer proveedor por uno que lea un ajuste del despliegue:

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

Imprime `[EAST] The Odyssey`, y de nuevo `[CENTRAL] The Odyssey` sin la variable. Si obtener un ajuste requiere E/S, devuelve una promesa desde la fábrica. Los consumidores reciben el valor resuelto.
