---
description: "Recetas HTTP orientadas a tareas para chō, cada una un archivo completo: streaming, descargas, subidas, reenvío a un upstream y cierre ordenado."
---

# Recetas HTTP

Cada receta es un archivo completo: un controlador, su módulo y un listener en `http://127.0.0.1:3000`. Necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Una receta que necesita un paquete más o un segundo archivo lo indica. Cada página da el nombre del archivo, el comando de ejecución para Deno, Node.js y Bun, y la salida esperada. Detén una receta con Ctrl+C antes de iniciar la siguiente: comparten el puerto.

| Necesito… | Receta | Verifica con |
| --- | --- | --- |
| Entregar registros mientras se producen | [Envía una respuesta en stream a medida que hay registros disponibles](/es/recipes/streaming) | `curl -N` |
| Ofrecer un archivo con un nombre sugerido | [Envía un archivo para descargar](/es/recipes/downloads) | Las cabeceras de la respuesta y los bytes descargados |
| Recibir un formulario multipart | [Acepta la subida de un archivo multipart](/es/recipes/uploads) | `curl -F` |
| Exponer un servicio upstream fijo a través de una ruta | [Reenvía una búsqueda de catálogo a un servicio upstream](/es/recipes/proxy) | El estado y el cuerpo del upstream |
| Drenar las conexiones antes de liberar los recursos | [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown) | Una petición activa durante el cierre |

Para las políticas de petición que se aplican a varios endpoints, como el manejo de preflight, la autenticación, los límites de cuerpo y la compresión de respuestas, consulta [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares).

Para las suscripciones del navegador con eventos con nombre y reconexión automática, consulta [Enviar eventos del servidor](/es/web/sse).
