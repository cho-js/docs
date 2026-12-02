---
description: "Configura a mano un proyecto chō en Deno, Node.js o Bun, desde la versión del runtime hasta el primer tutorial."
---

# Configura un proyecto chō

Esta página configura un proyecto a mano, en un directorio vacío o en un proyecto que ya tienes. Si prefieres que los archivos se escriban por ti, usa [Crear un espacio de trabajo con la CLI de chō](/es/guide/create-workspace): genera una aplicación web, una herramienta de línea de comandos o un consumidor de Kafka que funciona tal cual.

## 1. Comprueba el runtime {#_1-check-the-runtime}

| Runtime | Versión |
| --- | --- |
| Deno | 2 o posterior |
| Node.js | 24 o posterior |
| Bun | 1.3.4 o posterior |

chō se prueba en estas versiones. El router HTTP integrado necesita la API global `URLPattern`, que todas ellas proporcionan.

:::: details Comprueba un runtime que no instalaste tú

Ejecuta la línea de tu runtime. Si el resultado es `function`, el router integrado está disponible. En un runtime sin `URLPattern`, usa el [adaptador de Hono](/es/adapters/hono). Las aplicaciones de línea de comandos y la entrega de mensajes en memoria no usan el router HTTP.

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. Crea un directorio {#_2-create-a-directory}

```sh
mkdir library
cd library
```

## 3. Inicializa el proyecto {#_3-initialize-the-project}

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

En Node.js, la segunda línea escribe `"type": "module"` en `package.json`. Los puntos de entrada de este sitio usan `await` de nivel superior, y sin esa línea `tsx` se detiene con `Top-level await is currently not supported with the "cjs" output format`. `tsx` ejecuta los archivos TypeScript: Node.js no ejecuta por sí mismo los decoradores de TypeScript. `typescript` y `@types/node` son para el editor y para la [comprobación de tipos](/es/guide/runtimes#node-js).

## 4. Instala el paquete de tu aplicación {#_4-install-the-package-of-your-application}

Cada tipo de aplicación tiene un paquete, que trae todo lo que la aplicación importa. Ejecuta la línea que corresponde a lo que vas a construir. Para darle más adelante una segunda interfaz a la aplicación, añade su paquete en ese momento.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. Elimina los archivos iniciales {#_5-remove-the-starter-files}

Los tutoriales nombran cada archivo que usan, casi siempre `app.ts` y `main.ts`. Limpia lo que generó el runtime para que no estorbe.

| Runtime | Generado | Qué hacer |
| --- | --- | --- |
| Deno | `main.ts` y `main_test.ts` | Borra `main_test.ts`: prueba el `main.ts` generado y deja de compilar en cuanto un tutorial reemplaza ese archivo. Reemplaza `main.ts` cuando un tutorial lo pida. Conserva `deno.json`. |
| Node.js | `package.json` | No hay nada que eliminar. |
| Bun | `index.ts`, entre otros | Borra `index.ts`: los tutoriales no lo usan. Conserva `package.json` y `tsconfig.json`. |

En Deno, ejecuta los tutoriales con los comandos que indican y no con la tarea `dev` que `deno init` escribió en `deno.json`. Los comandos de este sitio pasan `--allow-env`: chō lee sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, cuando se crea una aplicación, y sin ese flag Deno se detiene en la terminal para pedir el permiso.

## 6. Ejecuta tu primera aplicación {#_6-run-your-first-application}

Abre el tutorial del paquete que instalaste. Cada uno tiene una aplicación completa, el comando que la ejecuta en cada runtime y el resultado esperado.

| Qué construyes | Paquete | Primer tutorial |
| --- | --- | --- |
| API HTTP | `@chojs/web` | [Sirve un libro como JSON](/es/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers) |
| Herramienta de línea de comandos | `@chojs/command` | [Crea una CLI de etiquetas de estante](/es/command/quick-start) |
| Consumidor de mensajes | `@chojs/message` | [Recibe un mensaje de inventario](/es/message/quick-start) |

El tutorial de HTTP también muestra cómo enviar una petición a la aplicación antes de que abra un puerto.
