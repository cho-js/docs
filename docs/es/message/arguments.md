---
description: "Declara lo que recibe un manejador de mensajes con @Args, valídalo con un esquema y decide qué hace un mensaje no válido."
---

# Lee y valida los argumentos de un mensaje

Usa [`@Args`](/api/message#symbol-Args) cuando un manejador necesita campos concretos de la entrega. En un aviso de envío, el cuerpo puede contener el ISBN, la clave puede identificar el ejemplar y una cabecera puede indicar la sucursal. El siguiente suscriptor recorta el ISBN y rechaza un envío no válido antes de que se ejecute el método de inventario.

Guarda el archivo como `arguments.ts` en un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start). Está completo: declara el suscriptor y le entrega dos envíos.

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` selecciona una propiedad JSON. El primer `isbn` es el nombre del campo, y el segundo es el analizador que recorta una cadena válida.
2. `Key()` y `Header("branch")` rellenan el segundo y el tercer parámetro. Cualquiera de los dos puede dar `undefined` si el productor lo omitió.
3. `@Middlewares(validate())` activa el analizador en este controlador. El ISBN numérico de la segunda llamada falla antes de que se ejecute `receive`.
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` comprueba el motivo de ese rechazo. Los demás fallos se propagan a quien llama.

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

La entrega válida imprime la primera línea, y la segunda entrega imprime el código de su rechazo. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin una solicitud de permiso.

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| Lector de `@chojs/message` | Valor que se pasa al método |
| --- | --- |
| `Value()` o `Value("isbn")` | El cuerpo JSON decodificado o una propiedad. Un cuerpo vacío da `undefined` |
| `Key()` | La clave como cadena, o `undefined` |
| `Header()` o `Header("branch")` | Todas las cabeceras o la cabecera con ese nombre exacto. Una cabecera con nombre que falta da `undefined` |
| Un lector propio como `ctx => ctx.text()` | El valor devuelto, esperado si es asíncrono. Usa `ctx.value` para datos binarios |

Enumera los lectores en el orden de los parámetros. El método también puede recibir [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) como último parámetro. Una suscripción con topic de cadena sin `@Args` recibe solo el contexto. Los lectores se ejecutan después del middleware, justo antes del método. El compilador comprueba cada parámetro contra su lector: un método que espera otro tipo u otro orden no compila.

## Escribe tu propio lector {#write-a-reader-of-your-own}

Un lector es cualquier función del contexto. En `arguments.ts`, importa el tipo `ChoMessageContext` desde `@chojs/message`, declara `Branch` encima del controlador y úsalo en lugar de `Header("branch")`. El tercer parámetro pasa a ser un simple `string`.

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

La salida de la ejecución no cambia, y una entrega sin cabecera `branch` ahora imprime `central` donde antes imprimía `undefined`. Un lector propio no admite validador y no se describe en un [documento AsyncAPI](/es/message/asyncapi). Es la forma de pasar lo que un middleware guardó en `ctx.state`.

## Decide qué hace una entrada no válida {#decide-what-invalid-input-does}

Usa un [validador Standard Schema o basado en parse](/es/guide/standard-schema). El hook de entrada no válida recibe incidencias normalizadas. Una excepción lanzada por una función de validación de Standard Schema sigue la política normal de errores de entrega.

Pasa un validador como último argumento a un lector integrado. Puede analizar, transformar o comprobar el valor de forma asíncrona. [`validate()`](/api/message#symbol-validate) activa los validadores en el método, el controlador o el módulo de funcionalidad que lo declara. Cuando se aplican varios, el más cercano aporta la política.

Con `validate()` en la ruta, un campo no válido o un JSON mal formado leído por [`Value`](/api/message#symbol-Value) hace fallar la entrega con [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). El [`@Catch`](/api/message#symbol-Catch) seleccionado puede manejar el error. Si sigue fallida, Kafka y JetStream omiten los reintentos ordinarios y aplican su política de dead letter. Una petición de Core NATS recibe por defecto una réplica de servicio `400 Bad Request`.

Sin `validate()` en la ruta, nada de esto se aplica. Los validadores no se ejecutan y el manejador recibe los resultados en bruto de los lectores. Un JSON mal formado es entonces el simple `SyntaxError` de `JSON.parse`, que un broker reintenta como cualquier otro fallo. El log de depuración `cho:message` nombra, cuando se crea la aplicación, cada manejador que tiene un validador y ningún `validate()`.

Para omitir deliberadamente un evento mal formado, proporciona una función `onInvalid` al middleware de validación. En `arguments.ts` reemplaza a `validate()` en `@Middlewares(...)`.

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

Devolver `true` resuelve la entrega sin réplica. Devolver `false` o `undefined` mantiene el fallo. Cualquier otro valor codificable proporciona una réplica de reserva. [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) tiene los mismos tres resultados para `@Catch`.

## Pruébalo: quita la validación {#try-it-remove-the-validation}

Elimina la línea `@Middlewares(validate())` de `arguments.ts` y ejecútalo de nuevo. Ahora ambas entregas llegan a `receive` con lo que envió el productor: el ISBN conserva sus espacios, el número `17` llega donde el método declara un `string`, y ninguna entrega se rechaza.

```text
 9780140268867  copy-17 central
17 undefined undefined
```

Los tipos de los parámetros siguen viniendo de los validadores, así que solo son ciertos para un manejador cubierto por `validate()`.
