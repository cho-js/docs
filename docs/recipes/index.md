---
description: Task-oriented HTTP recipes for chō, each a complete file to run - streaming, downloads, uploads, forwarding to an upstream and graceful shutdown.
---

# HTTP recipes

Each recipe is a complete file: a controller, its module and a listener on `http://127.0.0.1:3000`. It needs a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. A recipe that needs one more package or a second file says so. Each page gives the file name, the run command for Deno, Node.js and Bun, and the output to expect. Stop one recipe with Ctrl+C before starting the next: they share the port.

| I need to… | Recipe | Verify with |
| --- | --- | --- |
| Deliver records while producing them | [Stream a response as records become available](/recipes/streaming) | `curl -N` |
| Offer a file with a suggested name | [Send a file for download](/recipes/downloads) | Response headers and downloaded bytes |
| Receive a multipart form | [Accept a multipart file upload](/recipes/uploads) | `curl -F` |
| Expose a fixed upstream service through a route | [Forward a catalog lookup to an upstream service](/recipes/proxy) | Upstream status and body |
| Drain connections before disposing resources | [Drain HTTP requests before releasing resources](/recipes/shutdown) | A request active during shutdown |

For request policies that apply across endpoints, such as preflight handling, authentication, body limits and response compression, see [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares).

For browser subscriptions with named events and automatic reconnection, see [Send server-sent events](/web/sse).
