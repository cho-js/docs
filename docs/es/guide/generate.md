---
description: "Genera un controlador, un servicio o un módulo con cho generate, lee lo que imprime el comando y registra tú mismo la nueva clase."
---

# Generar un controlador, un servicio o un módulo

En un [espacio de trabajo creado con `cho new`](/es/guide/create-workspace), usa `cho generate` para generar una pieza de una aplicación web, de CLI o de mensajes. El tipo de proyecto determina los decoradores y las importaciones. El comando escribe archivos nuevos y no modifica ninguno: imprime lo que hay que añadir a un módulo, y tú decides a qué módulo pertenece la nueva clase.

## Añadir un endpoint HTTP a la plantilla inicial {#add-an-http-endpoint-to-the-starter}

Desde un espacio de trabajo con una aplicación web llamada `api`, previsualiza un controlador y después créalo:

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

El texto que sigue a `Created` es la instrucción. Nombra el archivo de módulo del proyecto, la importación que hay que añadir allí y la opción que recibe la clase. La última línea es el comando de pruebas para el runtime del espacio de trabajo: `npx tsx --test` en Node.js, `bun test` en Bun. En `apps/api/app.ts`, añade la importación y agrega la clase a la lista de controladores existente:

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

Arranca la aplicación con `cho serve api`. El controlador original sigue atendiendo `GET /`, y `curl http://localhost:3000/books` devuelve ahora `{"message":"Hello from books"}`. En un proyecto de CLI, el mismo generador crea una acción `books`. En un proyecto de mensajes, crea una suscripción a `books.hello`.

## Elegir la pieza y su propietario {#choose-the-part-and-its-owner}

| Pieza | Qué escribe la CLI | Qué te indica que añadas |
| --- | --- | --- |
| `controller` | `<name>.ts` con un controlador y un endpoint, y `<name>_test.ts` | `controllers: [Name]` en un módulo |
| `service` | `<name>.ts` con una clase inyectable y un método, y `<name>_test.ts` | `providers: [Name]` en un módulo, y `dependencies: [Name]` en cada clase que lo use |
| `module` | `<name>.ts` con una clase decorada con `@Module({})` | `imports: [Name]` en el módulo que lo consume |

Por ejemplo, agrupa un servicio y su módulo en el mismo directorio de funcionalidad:

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

El primer comando escribe la clase `BookStore` en `apps/api/catalog/book-store.ts`, con su prueba. El segundo escribe `CatalogModule` en `apps/api/catalog/catalog-module.ts`. Registra `BookStore` en los `providers` de `CatalogModule`. Si otros módulos necesitan inyectarlo, inclúyelo también en `exports` y después importa `CatalogModule` en esos módulos, como sugiere el comando para `apps/api/app.ts`:

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[Comparte proveedores entre módulos](/es/di/modules)

## Nombres, carpetas y uso desatendido {#names-folders-and-unattended-use}

Ejecuta `cho generate` para responder a las preguntas de forma interactiva, o `cho help generate` para ver la sintaxis del comando. Con `--yes` (o `-y`), indica tanto la pieza como su nombre. Un espacio de trabajo con una sola aplicación la selecciona automáticamente. Con varias aplicaciones, ejecuta el comando dentro de la aplicación deseada o pasa `--project`. Las bibliotecas no son destinos de generación.

Los nombres empiezan por una letra y pueden contener letras, dígitos y palabras separadas por guiones, hasta 64 caracteres. Por ejemplo, `userProfile`, `UserProfile` y `user-profile` producen la clase `UserProfile` en `user-profile.ts`. No se añade automáticamente ningún sufijo de controlador o de servicio. El destino por defecto es la raíz de la aplicación. Da `--path` relativo a la raíz del espacio de trabajo, dentro de la aplicación seleccionada. La CLI crea los directorios que falten y se niega a sobrescribir un archivo existente.

## Qué rechaza el comando {#what-the-command-refuses}

Cada rechazo imprime una línea que empieza por `Error:`, no escribe nada y sale con el estado 1.

| Lo que escribiste | Por qué se rechaza |
| --- | --- |
| `cho generate module module` | La clase sería `Module`, un nombre que el archivo generado importa del framework. Lo mismo vale para `Action`, `Controller`, `Get`, `Help`, `Injectable` y `Subscribe`. Elige un nombre más largo, como `catalogModule`. |
| `cho generate service books` después de `cho generate controller books`, en una misma carpeta | Ambas piezas serían `books.ts`. Un controlador y un servicio de una misma funcionalidad necesitan dos nombres, o dos carpetas. |
| `cho generate controller 9lives` | Un nombre empieza por una letra. |
| `--path libs` para una pieza de `api` | La carpeta debe ser la del proyecto o una que esté dentro de ella. |
| `--project shared`, donde `shared` es una biblioteca | Una biblioteca no tiene paquete de chō, así que no hay decoradores que importar. |
| Un comando con una pregunta abierta y sin terminal | Da todas las respuestas en la línea de comandos, o `--yes` para los valores por defecto. La pieza y el nombre no tienen valor por defecto. |

Por ejemplo:

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
