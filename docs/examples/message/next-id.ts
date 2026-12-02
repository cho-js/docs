import { z } from "zod";
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Middlewares, Module, Subscribe, validate,
} from "@chojs/message";

const Decimal = z.string().regex(/^\d+$/).transform(Number);
export const NextId = contract({
  topic: "catalog.next",
  request: Decimal,
  reply: Decimal,
});

@Middlewares(validate())
@Controller({ topic: "catalog" })
class Numbers {
  @Subscribe(NextId)
  next(id: number): string {
    return String(id + 1);
  }
}

@Module({ controllers: [Numbers] })
class Catalog {}

const app = await ChoMessage.create(Catalog);
try {
  const client = new ChoMessageClient(localSender(app));
  const next = await client.request(NextId, "41");
  console.log(typeof next, next);
} finally {
  await app.close();
}
