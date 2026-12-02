---
description: "Lleva una funcionalidad de NestJS a chō ruta a ruta: controladores, proveedores, módulos, el pipeline de la petición y el transporte."
---

# Migra de NestJS a chō

Empieza por una sola operación pública. Mantén fijos su URL, su entrada, su respuesta de éxito y su comportamiento ante fallos mientras mueves la implementación. Un servicio de dominio que ya acepta valores ordinarios y devuelve valores ordinarios es un buen primer candidato. El controlador, las declaraciones de dependencias y el punto de entrada del proceso son los lugares donde se concentra la mayor parte de la traducción.

## Haz inventario de la funcionalidad antes del primer traslado {#inventory-the-feature-before-the-first-port}

Trabaja en porciones que puedan enrutarse de forma independiente. En una biblioteca, la primera porción puede ser un endpoint de lectura. Mover todo el `BooksModule` de una vez también movería las escrituras, los permisos y todos los consumidores que dependen de sus proveedores.

- <label><input type="checkbox"> Elige la primera operación, su responsable y un conmutador de enrutamiento que pueda devolverla a la aplicación Nest.</label>
- <label><input type="checkbox"> Captura un caso de éxito real y cada fallo público. En HTTP, registra el método, la ruta, el prefijo, la versión, el estado, las cabeceras y el cuerpo. En un mensaje, registra el subject, los bytes exactos, las cabeceras, la clave, el sobre de la réplica y el tiempo de espera.</label>
- <label><input type="checkbox"> Sigue las dependencias del constructor del manejador hasta los módulos que las declaran. Marca los recursos que deben compartirse, los datos por petición, la configuración dinámica y los hooks de inicialización.</label>
- <label><input type="checkbox"> Lista el comportamiento que se añade desde fuera de la funcionalidad. Incluye pipes, filtros, guards e interceptores globales, la serialización, el middleware y los plugins del host.</label>
- <label><input type="checkbox"> Elige el runtime y el adaptador de esta porción. Mantén el almacén existente y los contratos con los servicios de origen accesibles para ambos despliegues durante el cambio.</label> [Configura un proyecto chō](/es/guide/getting-started) · [Elige un adaptador HTTP](/es/adapters/)

## Traslada una búsqueda sin cambiar a quien la llama {#port-a-lookup-without-changing-the-caller}

El endpoint NestJS existente devuelve `{"id":"42","shelf":"B2"}` para `GET /books/42`. Para un ID desconocido devuelve HTTP 404 con `{"error":"Unknown book"}`. Ambas respuestas forman parte del contrato con el cliente.

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

En chō, la ruta declara sus lectores de argumentos en el método. El controlador declara sus dependencias en el orden del constructor. Esto funciona con los decoradores estándar de TypeScript y le da al inyector las claves de búsqueda reales al arrancar. El método del catálogo no cambia. [Controladores de NestJS](https://docs.nestjs.com/controllers) · [Configurar los decoradores](/es/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Lee las declaraciones que cambiaron en el orden en que las usa una búsqueda.

1. `providers: [Catalog]` registra la clase del catálogo. El controlador declara `dependencies: [Catalog]` para que el inyector pase la instancia del catálogo a su constructor. TypeScript borra el tipo del parámetro en tiempo de ejecución.
2. `route: "books"` y `@Get(":id")` conservan la ruta pública. `@Args(Param("id"))` traslada el lector del parámetro al método. Si hay varios lectores, lístalos en el orden de los parámetros.
3. `shelf(id)` se queda en el servicio de dominio. Devolver un objeto desde `find` produce la respuesta JSON de éxito. El `Response.json` explícito aporta tanto el cuerpo como el estado del fallo heredado.
4. `createApp` exporta una factoría para que el lanzador y una comprobación local del contrato puedan crear y cerrar cada uno su propia instancia.

`ChoWeb.create` prepara una aplicación con un manejador Fetch. Pasa una `Request` directamente a `app.handler`, pasa la aplicación a `serve` en un proceso servidor o exporta el manejador como punto de entrada fetch de un Worker. Si el arranque antiguo define un prefijo global, indica `{ prefix: "api" }` al crear la aplicación. En los endpoints de escritura, fija explícitamente un `201` obligatorio con `Response.json(value, { status: 201 })`. El estado por defecto de POST en Nest y el resultado JSON ordinario de chō difieren. [Fija el estado, el cuerpo y las cabeceras de la respuesta](/es/web/responses) · [Ejecuta chō en tu plataforma](/es/guide/runtimes)

## Traslada los enlaces de dependencias y sus tiempos de vida {#move-dependency-bindings-and-lifetimes}

Ambos frameworks organizan las funcionalidades en módulos con importaciones, proveedores y exportaciones. Traslada el módulo que **es dueño** de un servicio y exporta su token a los módulos que lo consumen. chō usa como clave de búsqueda una clase o un token compartido explícitamente. Importa el mismo objeto token en ambos lados. [Módulos de NestJS](https://docs.nestjs.com/modules) · [Comparte proveedores entre módulos](/es/di/modules)

| Enlace existente en NestJS | Declaración en chō |
| --- | --- |
| Proveedor de clase | Lista la clase en `providers`. Declara las entradas de su constructor con `@Injectable([A, B])` |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| `useFactory` con `inject: [Config]` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | Registra `Client` y después créale un alias con `provider({ provide: T, deps: [Client], factory: client => client })` |
| `useClass: Client` | Construye la implementación en la factoría del token y declara sus entradas en `deps`. Usa un alias cuando ambos tokens deban resolverse a la misma instancia |
| Módulo dinámico como `forRoot(options)` | Enlaza el token de ajustes mediante `configure(Module, { providers: [...] })` e importa la constante de módulo devuelta |
| `exports: [SharedModule]`, que reexporta un módulo importado entero | No se admite: el arranque falla con `CHO_CORE_INVALID_EXPORT`. Lista los tokens en su lugar, como en `exports: [Catalog]`. Un módulo puede reexportar cualquier token que importe |
| Un token de cadena, `@Inject("CONFIG")` | Una cadena no es un token. Crea uno con `token<Config>("config")`, expórtalo e importa ese objeto en ambos lados |
| `@Optional()` | Todas las dependencias son obligatorias. Proporciona en su lugar un valor por defecto para el token |
| Módulo `@Global()` | No hay ámbito global. Importa el módulo allí donde se inyecten sus exportaciones |

Cada inyector de chō guarda en caché un resultado por declaración de proveedor. Traslada los datos de ámbito de petición de Nest, como el usuario actual, al `ctx.state` de la invocación y pásalos al método del servicio. Para obtener un objeto nuevo en cada operación, inyecta una función factoría y llámala en ese límite. Deja los pools y los clientes compartidos en manos del inyector. [Proveedores personalizados de NestJS](https://docs.nestjs.com/fundamentals/custom-providers) · [Suministrar un valor, una clase, un alias o una fábrica](/es/di/recipes/bindings) · [Compartir una instancia o crear una por operación](/es/di/recipes/lifetimes) · [Configura un módulo de biblioteca para una aplicación](/es/di/configured-modules)

### Traslada la configuración y los hooks de arranque {#port-configuration-and-startup-hooks}

Si un `ConfigService` de Nest se resuelve en una factoría de base de datos, introduce un token de ajustes en el módulo que es dueño de la conexión. Lee y valida el entorno en la factoría de los ajustes. Lista ese token en los `deps` del proveedor de la conexión. Su factoría asíncrona puede esperar la conexión antes de devolverla. Los consumidores reciben así una conexión lista. Para una biblioteca que configuran varios llamadores, crea el módulo configurado una sola vez e importa esa misma constante de módulo allí donde deba compartirse la instancia. [Leer la configuración en distintos runtimes](/es/guide/environment) · [Configura un módulo de biblioteca para una aplicación](/es/di/configured-modules)

Traslada el trabajo de `onModuleInit` o de `onApplicationBootstrap` al límite del que depende. La adquisición de recursos corresponde a la factoría del proveedor que es su dueño. Una tarea que necesita toda la aplicación inicializada corresponde al lanzador, después de la creación. Un consumidor de mensajes está listo cuando su `start()` se resuelve. Para un recurso que pertenece al inyector, implementa la liberación en el valor que devuelve la factoría. Si el recurso pertenece al lanzador, ciérralo allí. [Eventos del ciclo de vida de Nest](https://docs.nestjs.com/fundamentals/lifecycle-events) · [Inicialización y liberación de dependencias](/es/di/lifecycle)

- <label><input type="checkbox"> Da a los valores de interfaz y de configuración objetos token estables y compartidos. Verifica el orden de `deps` y de las dependencias del constructor.</label>
- <label><input type="checkbox"> Sustituye la visibilidad implícita o global de los proveedores por importaciones y exportaciones explícitas. Si dos módulos dependen el uno del otro, extrae la dependencia compartida a un tercer módulo con un único dueño.</label>
- <label><input type="checkbox"> Traslada los campos de ámbito de petición al contexto o a argumentos explícitos. Conserva cualquier comportamiento transitorio intencionado con una factoría que cree un valor nuevo en el punto de la llamada.</label> [Ámbitos de inyección de Nest](https://docs.nestjs.com/fundamentals/injection-scopes) · [Compartir una instancia o crear una por operación](/es/di/recipes/lifetimes)
- <label><input type="checkbox"> Identifica quién drena la entrada y quién libera cada pool, cliente o tarea en segundo plano cuando falla el arranque y al apagar.</label>

## Traduce el pipeline de la petición según su comportamiento {#translate-the-request-pipeline-by-behavior}

| Característica de NestJS en la ruta existente | Dónde va ese comportamiento en chō |
| --- | --- |
| `@Body()`, `@Query()`, `@Param()` | Pon los lectores en `@Args(...)` en el orden de los parámetros del método. Para la entrada Fetch sin procesar, lee `ctx.req` |
| DTO con un pipe de validación o de transformación | Pon un esquema en un lector y aplica `@Middlewares(validate())`. El manejador recibe la salida del esquema. Codifica en el esquema las reglas de lista blanca, de coerción y de campos desconocidos |
| Guard | El middleware puede inspeccionar la petición y devolver una respuesta `401` o `403` antes de llamar a `next()`. Pon el principal autenticado en el estado de la petición |
| Interceptor | Espera `next()` en el middleware para observar los tiempos, las cabeceras o la respuesta posterior. Mapea una representación pública específica en el manejador al devolver JSON |
| Filtro de excepciones | Aplica `@Catch` en el ámbito correspondiente o define `onError` en la aplicación. Devuelve el estado, las cabeceras y el cuerpo que esperan tus clientes |
| Extensiones de la petición o la respuesta de Express/Fastify | Usa las API de Fetch para tener manejadores portables. Elige un adaptador concreto y lee `ctx.native` donde la característica dependa de un plugin nativo |

Por ejemplo, sustituye un pipe numérico de query por un esquema en `Query("page", schema)`. Decide qué significa un campo ausente, si `"02"` es válido y qué cuerpo de error reciben los llamadores. La respuesta de validación por defecto de chō incluye el origen del argumento y los problemas normalizados. Usa `onInvalid` para conservar un sobre de respuesta existente. [Validar y transformar la entrada](/es/web/validation) · [Ejecuta middleware alrededor de una ruta](/es/web/middlewares) · [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling)

### Lleva un fallo de validación por el nuevo pipeline {#carry-a-validation-failure-through-the-new-pipeline}

El pipe de NestJS de este ejemplo acepta cantidades de ejemplares que sean enteros positivos y rechaza la entrada no válida con HTTP 422 y un cuerpo JSON fijo. Este endpoint de chō conserva ese comportamiento y el estado de creación 201. Añade el controlador a la lista `controllers` del módulo que es dueño de la funcionalidad.

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` selecciona la propiedad `copies` del cuerpo JSON. `validate()` aplica el analizador antes de llamar a `receive`. Una cadena como `"2"` no supera la comprobación numérica. La respuesta de `onInvalid` mantiene el sobre de error heredado. Con `{"copies":2}`, el método recibe el número y fija explícitamente el estado de éxito. Un `POST /shipments` con el cuerpo `{"copies":2}` responde `201 {"accepted":2}`, y con `{"copies":"2"}` responde `422 {"error":"Invalid copies"}`. Si el DTO antiguo también rechazaba las propiedades desconocidas, asocia el validador a `Body(schema)` para que vea el objeto entero. [Validar y transformar la entrada](/es/web/validation)

- <label><input type="checkbox"> Reproduce el orden de la autenticación, la autorización y el análisis de la entrada. Comprueba qué respuesta prevalece cuando una petición no está autorizada y además está mal formada.</label>
- <label><input type="checkbox"> Revisa la serialización automática, las redirecciones, las cookies, los códigos de estado y las cabeceras de cada ruta. Fíjalos explícitamente allí donde los clientes antiguos dependan de ellos.</label>
- <label><input type="checkbox"> Coloca en el nivel del router el middleware necesario para las peticiones sin coincidencia y para el preflight. Un módulo raíz que solo importa funcionalidades no envuelve sus rutas.</label> [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)

## Traslada el host y el transporte al final {#move-the-host-and-transport-last}

Una aplicación HTTP de Nest suele arrancar mediante `NestFactory` en Node.js. chō ofrece los puntos de entrada Web, Command y Message con un modelo común de módulos y de inyección de dependencias. Sus cuatro runtimes oficiales son Node.js, Deno, Bun y Cloudflare Workers. Elige un host compatible para cada punto de entrada. Fastify usa Node.js, mientras que el router integrado y el de Hono, basados en Fetch, también sirven en Workers. Al apagar, drena el listener y después cierra la aplicación chō para que su inyector pueda liberar los recursos que inicializó. [Elige un adaptador HTTP](/es/adapters/) · [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown)

Para un manejador de eventos de Nest, traslada primero el trabajo de dominio y declara la nueva suscripción con `@Subscribe`. Para petición/réplica, define un contrato compartido y elige un transporte que admita réplicas, como Core NATS. Conserva el subject real del productor, la codificación, las cabeceras, la política de confirmación y las expectativas de reintento. Un contrato tipado de chō usa JSON y no implica compatibilidad con un sobre de transporte de Nest ya existente. Kafka está pensado para Node.js, con compatibilidad probada con broker en Deno y Bun. [Comparte un contrato de mensajes entre servicios](/es/message/contracts) · [NATS](/es/message/nats) · [Kafka](/es/message/kafka)

### Traduce los patrones de microservicios de Nest {#translate-nest-microservice-patterns}

| Límite existente | Equivalente en chō | Decisión de compatibilidad |
| --- | --- | --- |
| `@EventPattern` y `ClientProxy.emit` | `@Subscribe` más un publicador | Elige un topic literal. Si el patrón de Nest era un objeto, define cómo lo direccionan los productores existentes. Conserva el ID del evento, la clave y el formato de la carga |
| `@MessagePattern` y `ClientProxy.send` | Un `contract` compartido, `@Subscribe(contract)` y `client.request` sobre Core NATS | Acuerda una única réplica JSON y los códigos de error públicos. Si el manejador antiguo emitía varios valores de un Observable, mantén el endpoint antiguo hasta que los llamadores adopten otro protocolo |
| Contexto nativo o serializador personalizado | Lee `ctx.native` en un límite específico del adaptador, o traduce con un adaptador personalizado | Captura una petición y una réplica antiguas reales. Mapea explícitamente las cabeceras, la carga, la correlación y el estado |
| Petición/réplica sobre Kafka o un transporte sin adaptador de chō incluido | Mantén un puente, [escribe un adaptador](/es/message/adapters) o mueve juntos el llamador y el servicio | El emisor de Kafka de chō publica eventos. Un servicio que necesite una respuesta directa puede usar Core NATS |

Nest asocia la publicación de eventos y la petición/respuesta a API de cliente distintas. Un manejador de eventos de chō puede devolver un valor incluso sobre un transporte que lo descarta. Haz explícito lo que espera el llamador antes de trasladar cualquiera de los dos lados. [Microservicios de Nest](https://docs.nestjs.com/microservices/basics) · [Compara el soporte de entrega y de réplicas](/es/message/transports)

- <label><input type="checkbox"> Define el topic y el prefijo de despliegue en ambos extremos. En una suscripción con contrato, activa `validate()` donde deba ejecutarse el esquema de la petición.</label>
- <label><input type="checkbox"> Elige el nombre del grupo o del consumidor duradero, la posición de relectura, la concurrencia y el destino de los reintentos. Reutilizar un grupo puede repartir el trabajo entre consumidores antiguos y nuevos. Un grupo nuevo puede repetir efectos secundarios a partir del historial retenido.</label>
- <label><input type="checkbox"> Prueba un productor antiguo contra el consumidor nuevo y, para las peticiones, el llamador antiguo contra una réplica de éxito y otra de fallo. Incluye los casos sin respondedor, de tiempo de espera agotado, de duplicado y de reentrega donde el transporte los admita.</label>
- <label><input type="checkbox"> Asigna un único dueño a cada efecto secundario durante el cambio. En una aplicación híbrida de HTTP y mensajes, comparte el inyector con `ChoMessage.from(web.injector)` y drena el consumidor antes de cerrar el propietario web.</label> [Comparte un almacén entre HTTP y mensajes](/es/message/with-web)

### Traslada el trabajo programado, las tareas de CLI y la documentación generada {#move-scheduled-work-cli-jobs-and-generated-documentation}

Si una aplicación usaba un contexto independiente de Nest para el trabajo por lotes, pon el análisis de argumentos y el código de salida en un controlador de comandos de chō. Mantén su servicio de dominio invocable desde HTTP o desde mensajes. Registra los temporizadores, el cron o los consumidores de colas en su planificador real y asigna el apagado al dueño de ese recurso. Para los clientes de Swagger existentes, compara las rutas, los ID de operación, los esquemas de petición y los esquemas de respuesta de OpenAPI antes de publicar el documento que lo sustituye. Usa AsyncAPI para los contratos del lado de los mensajes. [Cómo se ejecuta un comando](/es/command/) · [Publica un documento OpenAPI](/es/web/openapi) · [Publica documentación AsyncAPI para consumidores de mensajes](/es/message/asyncapi)

## Entrega una ruta cada vez {#hand-off-one-route-at-a-time}

En el ejemplo del catálogo, compara el estado, el tipo de contenido y el cuerpo JSON tanto para `/books/42` como para un ID que no existe. Incluye una petición no autorizada y una entrada no válida si la ruta original las trata. En las escrituras, compara también los efectos secundarios y cabeceras como `Location`. Dirige el tráfico a la funcionalidad migrada cuando su comportamiento observable coincida, y después traslada la siguiente funcionalidad que importe el catálogo. [Probar una aplicación HTTP en memoria](/es/web/testing)

Guarda la búsqueda de chō de más arriba como `library.ts`, en un proyecto con `@chojs/web` instalado, y este script a su lado como `check.ts`. Comprueba el resultado público sin abrir ningún puerto. Las mismas dos expectativas pueden aplicarse a las respuestas del endpoint de Nest en ejecución.

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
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

El script no imprime nada y termina con el código 0 cuando ambas filas coinciden. Una discrepancia lo termina con un `AssertionError` que muestra el valor esperado y el real. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin ese flag, Deno se detiene y pide el permiso.

Cada fila comprueba una parte del contrato HTTP existente. Pasar una petición Fetch ejercita el enrutamiento y la serialización. Comprobar el estado antes de analizar el cuerpo distingue un libro que no existe de una carga de error JSON devuelta con éxito. Cerrar en `finally` también libera los recursos inicializados cuando una comprobación falla.

### Lista de comprobación del cambio {#cutover-checklist}

- <label><input type="checkbox"> Sustituye las sobrescrituras del módulo de pruebas de Nest por `overrides` en el `create` de la aplicación chō correspondiente. Compara las salidas públicas y las escrituras con los mismos datos de prueba.</label>
- <label><input type="checkbox"> Ejecuta la porción a través de su listener o broker real. Confirma la disponibilidad, el apagado ordenado y el comportamiento de una petición o una entrega en curso.</label>
- <label><input type="checkbox"> Cambia de forma deliberada la ruta o el consumidor seleccionados. Compara los códigos de respuesta, la latencia, el número de reintentos y los resultados almacenados con la referencia capturada antes del traslado.</label>
- <label><input type="checkbox"> Mantén disponible la ruta o el worker de Nest para poder dar marcha atrás. En un consumidor, drena el worker activo antes de restaurar el antiguo y usa un punto de control y un formato de carga compatibles.</label>
- <label><input type="checkbox"> Elimina el registro antiguo, los hooks globales y los paquetes de Nest sin usar solo cuando todos los llamadores se hayan movido y la ventana de marcha atrás se haya cerrado. Conserva los ajustes de metadatos de decoradores mientras quede código de Nest que dependa de ellos.</label>
