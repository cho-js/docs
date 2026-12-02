import { ChoMessage, isChoError } from "@chojs/message";
import {
  type Delivery, type Linked, type Linker, request_error, type Route,
  type Sender,
} from "@chojs/message/linker";
import { Library } from "./app.ts";

/** A broker in memory: three attempts, then the delivery is dead. */
class MemoryLinker implements Linker<Map<string, Route>> {
  readonly #routes = new Map<string, Route>();
  #started = false;

  // The sender exists from construction, before link() and start().
  readonly sender: Sender = {
    publish: (topic, delivery) => this.#deliver(topic, delivery),
    request: async (topic, delivery) => {
      const route = this.#started ? this.#routes.get(topic) : undefined;
      if (!route) throw request_error("CHO_MESSAGE_NO_RESPONDERS", topic);
      return await route.handle(delivery);
    },
  };

  // No I/O here: ChoMessage.create calls link(), and needs no broker.
  link(routes: readonly Route[]): Linked<Map<string, Route>> {
    for (const route of routes) this.#routes.set(route.topic, route);
    return {
      instance: this.#routes,
      start: () => {
        this.#started = true; // a real adapter connects and subscribes here
        return Promise.resolve();
      },
      // Also called when start() was not called, or failed.
      stop: () => {
        this.#started = false;
        return Promise.resolve();
      },
    };
  }

  async #deliver(topic: string, delivery: Delivery, attempt = 1): Promise<void> {
    const route = this.#started ? this.#routes.get(topic) : undefined;
    if (!route) return; // nobody listens: this broker drops the message
    try {
      await route.handle(delivery, { attempt }); // the second argument: ctx.native
      // resolved: a real adapter acknowledges here
    } catch (error) {
      // An invalid message will not be valid next time: no retry.
      const invalid = isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE");
      if (invalid || attempt === 3) {
        console.log("dead after", attempt, "attempt(s):", (error as Error).message);
        return;
      }
      await this.#deliver(topic, delivery, attempt + 1);
    }
  }
}

const linker = new MemoryLinker();
const app = await ChoMessage.create(Library, { linker });
await app.start();
await linker.sender.publish("books.received", { value: '{"isbn":"9780140268867"}' });
await linker.sender.publish("books.received", { value: '{"isbn":17}' });
await app.close();
