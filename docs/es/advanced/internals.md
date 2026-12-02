---
description: "Las cuatro etapas entre un decorador y una llamada despachada en chō, para autores de adaptadores y extensiones."
---

# Sigue un punto de entrada de la declaración al despacho

::: warning Para autores de adaptadores y extensiones
Esta página describe cómo funciona chō por dentro, para quien escribe un adaptador o amplía el framework. Una aplicación no la necesita. El código detrás de estas etapas es `@chojs/core`, que es interno: su API puede cambiar en cualquier versión, sin una versión mayor.
:::

Usa esta página al depurar un adaptador nuevo o al ampliar chō. Un fallo en el cableado de un proveedor, una ruta duplicada y una excepción dentro de un manejador surgen en etapas distintas, aunque mencionen el mismo controlador.

## 1. Registrar las declaraciones {#_1-record-declarations}

Los decoradores de clase registran los proveedores, las dependencias del constructor y las opciones del módulo. Los decoradores de método adjuntan metadatos propios del transporte. Los ayudantes de decoradores de chō manejan las convenciones estándar y heredada. Los manejadores siguen siendo métodos de instancia ordinarios y los metadatos describen cómo puede alcanzarlos el runner.

## 2. Resolver la propiedad {#_2-resolve-ownership}

A partir de la raíz, el grafo de metadatos normaliza las declaraciones. El grafo de dependencias calcula lo que cada módulo puede ver y enlaza cada dependencia con la declaración que es su dueña. Un token ausente, una exportación ambigua o una dependencia circular detienen la construcción del grafo.

En este punto chō puede validar el cableado antes de ejecutar los constructores. Durante la resolución, el inyector guarda en caché la promesa de creación de cada declaración. Los consumidores concurrentes esperan el mismo resultado de la factoría. Un proveedor depende de la declaración visible en su propio módulo.

## 3. Construir la aplicación propia del transporte {#_3-build-the-transport-specific-application}

| Paquete | Resultado de la compilación | Primer despacho |
| --- | --- | --- |
| Web | Un árbol de módulos, controladores y métodos, y una lista plana de rutas completas de método y ruta | El linker encuentra la ruta de una petición y llama a su ruta compuesta |
| Command | Un grafo de un solo comando o de acciones con nombre, y un pipeline por comando | El analizador selecciona una acción. El pipeline resuelve sus dependencias de forma perezosa |
| Message | Un grafo de topics y una función manejadora con seguimiento por cada topic completo | La entrega manual o el adaptador invoca la ruta. Su promesa determina el resultado de la entrega |

`ChoWeb.create` y `ChoMessage.create` inicializan sus inyectores de forma anticipada. La compilación de HTTP o de topics todavía puede fallar después de la inicialización de los proveedores. Esas factorías limpian las instancias creadas cuando hay un fallo. `ChoMessage.from` usa el inyector de otro propietario y deja su tiempo de vida a ese propietario.

## 4. Despachar dentro de un contexto {#_4-dispatch-within-one-context}

Una operación que coincide crea un contexto nuevo con su propio mapa de estado. La cadena de middleware compilada rodea al endpoint. El endpoint HTTP evalúa los argumentos de la petición y convierte el valor de retorno del método en una respuesta. El pipeline de comandos produce un estado. Un pipeline de mensajes se resuelve con una réplica codificada opcional o se rechaza con el error de la entrega. Mantener el contexto local permite que una instancia de servicio compartida atienda operaciones concurrentes.

## Localiza la implementación {#locate-the-implementation}

Los paquetes de `extras/` consumen elementos internos del framework, como el grafo de declaraciones, y se mantienen junto con el framework. Por ejemplo, `extras/openapi` recorre `app.graph` para generar un contrato de API y luego usa `app.mount` para servirlo. Los dos endpoints montados aparecen en la lista de rutas en tiempo de ejecución, mientras que el grafo sigue describiendo los controladores originales. Las aplicaciones lo activan instalando el extra. [Publica un documento OpenAPI](/es/web/openapi)

Las especificaciones de los paquetes están junto a los constructores de grafos y las pruebas. Sigue el paquete más cercano al límite que falla. [Core](https://github.com/cho-js/cho/blob/main/core/specs.md) · [Web](https://github.com/cho-js/cho/blob/main/web/specs.md) · [Command](https://github.com/cho-js/cho/blob/main/command/specs.md) · [Message](https://github.com/cho-js/cho/blob/main/message/specs.md)

Una extensión empieza en la primera etapa cuya entrada cambia. Un router HTTP o un broker nuevos consumen las rutas compiladas de la etapa 3 a través de la interfaz del linker: [Implementa un linker HTTP](/es/adapters/custom) · [Conecta un broker a las suscripciones compiladas](/es/message/adapters). Un nuevo tipo de punto de entrada, como un trabajo programado, necesita un formato de declaración y un paso de descubrimiento propios, desde la etapa 1: [Construye un runner para métodos decorados](/es/advanced/cho-module).
