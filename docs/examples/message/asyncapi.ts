import {
  Args, ChoMessage, Controller, Doc, Header, Module, Subscribe, Value,
} from "@chojs/message";
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { asyncApi } from "@chojs/asyncapi";

@Doc({ tags: ["circulation"] })
@Controller({ topic: "books" })
class Returns {
  @Doc({ operationId: "recordReturn", summary: "Record a returned copy" })
  @Subscribe("returned")
  @Args(Value("copyId"), Header("branch"))
  record(copyId: unknown, branch: string | undefined) {
    console.log(copyId, branch);
  }
}

@Module({ controllers: [Returns] })
class Library {}

const web = await ChoWeb.create(Library);
const messages = await ChoMessage.from(web.injector);
asyncApi(web, messages, { info: { title: "Library events", version: "1.0" } });
const server = await serve(web, { port: 3000 });
console.log(`Catalog on http://localhost:${server.port}/asyncapi`);
